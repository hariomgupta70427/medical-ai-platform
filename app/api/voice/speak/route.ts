import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, getClientIp, isSameOrigin, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, query } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { isLocale, type Locale } from "@/lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BodySchema = z.object({
  text: z.string().trim().min(1).max(1_200),
  locale: z.string().optional(),
});

const CACHE_TTL_SECONDS = 86_400;

function cleanForSpeech(text: string): string {
  return text
    .replace(/\[(\d+)\]/g, "")
    .replace(/[*_#`>]/g, "")
    .replace(/[•·]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 550);
}

function speakerFor(locale: Locale): string {
  const override = (process.env.SARVAM_SPEAKER ?? "").trim();
  if (override) return override;
  return locale === "en" ? "aditya" : "ritu";
}

async function readCache(key: string): Promise<string | null> {
  try {
    const rows = await query<{ value: string; created_at: string }>(
      "SELECT value, created_at FROM ai_cache WHERE key = ? LIMIT 1",
      [key]
    );
    const row = rows[0];
    if (!row) return null;
    const age = (Date.now() - new Date(row.created_at).getTime()) / 1000;
    if (!Number.isFinite(age) || age > CACHE_TTL_SECONDS) return null;
    return row.value;
  } catch {
    return null;
  }
}

async function writeCache(key: string, value: string): Promise<void> {
  await execute(
    `INSERT INTO ai_cache (key, value, created_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, created_at = excluded.created_at`,
    [key, value, new Date().toISOString()]
  ).catch(() => undefined);
}

/**
 * Text-to-speech. Sarvam Bulbul v3 returns base64 WAV. On any failure the
 * client falls back to the browser voice and says so — this route never
 * surfaces a provider error.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  const who = user ? `user:${user.id}` : `ip:${getClientIp(req)}`;
  const limit = await checkRateLimit(`tts:${who}`, 60, 60 * 60);
  if (!limit.ok) return apiError("Too many read-aloud requests. Please wait a moment.", 429);

  const parsed = BodySchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("Nothing to read aloud.");

  const text = cleanForSpeech(parsed.data.text);
  if (!text) return apiError("Nothing to read aloud.");

  const locale: Locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";
  const speaker = speakerFor(locale);
  const target = locale === "en" ? "en-IN" : "hi-IN";

  const cacheKey = `tts:${createHash("sha256").update(`${target}|${speaker}|${text}`).digest("hex")}`;
  const cached = await readCache(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached, "base64"), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" },
    });
  }

  const key = (process.env.SARVAM_API_KEY ?? "").trim();
  if (!key) return NextResponse.json({ available: false }, { status: 503 });

  try {
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: target,
        speaker,
        model: process.env.SARVAM_TTS_MODEL || "bulbul:v3",
        speech_sample_rate: 22050,
        enable_preprocessing: true,
      }),
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });

    if (!res.ok) {
      console.warn("[voice] tts unavailable", { status: res.status });
      return NextResponse.json({ available: false }, { status: 503 });
    }

    const data = (await res.json()) as { audios?: string[] };
    const base64 = data.audios?.[0];
    if (!base64) return NextResponse.json({ available: false }, { status: 503 });

    await writeCache(cacheKey, base64);

    return new NextResponse(Buffer.from(base64, "base64"), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" },
    });
  } catch (err) {
    console.warn("[voice] tts failed", err instanceof Error ? err.name : "unknown");
    return NextResponse.json({ available: false }, { status: 503 });
  }
}
