import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, getClientIp, isSameOrigin, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { isLocale, type Locale } from "@/lib/i18n";
import { synthesize } from "@/lib/voice/tts";
import { isWarmupPing, warmupResponse } from "@/lib/warmup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const BodySchema = z.object({
  text: z.string().trim().min(1).max(600),
  locale: z.string().max(10).optional(),
  /** Call mode asks for a tighter budget: a late clip is worse than none. */
  mode: z.enum(["read", "call"]).optional(),
});

/**
 * Speaks one short utterance through the free TTS cascade.
 *
 * Guests get a voice too — the owner asked for the call to work without an
 * account — but on a much smaller allowance, plus a shared daily ceiling so a
 * rotating address pool cannot drain the free tier. When anything is out of
 * budget the answer is a plain 503 and the browser falls back to the device's
 * own speech synthesiser, which costs nothing and works offline.
 *
 * Provider identity never reaches the client, by design.
 */
export async function POST(req: Request) {
  // Never let a keep-warm ping reach a real (metered, possibly paid) TTS call.
  if (isWarmupPing(req)) return warmupResponse();
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  const ip = getClientIp(req);
  const who = user ? `user:${user.id}` : `ip:${ip}`;

  // Call mode sends one request per sentence, so the hourly allowance is
  // counted in utterances, not answers.
  const perHour = user ? 400 : 120;
  const limit = await checkRateLimit(`tts:${who}`, perHour, 60 * 60);
  if (!limit.ok) return NextResponse.json({ available: false }, { status: 503 });

  if (!user) {
    const shared = await checkRateLimit("tts:anon:global", 6_000, 24 * 60 * 60);
    if (!shared.ok) return NextResponse.json({ available: false }, { status: 503 });
  }

  const parsed = BodySchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("Nothing to read aloud.");

  const locale: Locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";
  const budgetMs = parsed.data.mode === "call" ? 11_000 : 20_000;

  const result = await synthesize(parsed.data.text, locale, { budgetMs });
  if (!result.ok) return NextResponse.json({ available: false }, { status: 503 });

  return new NextResponse(new Uint8Array(result.audio), {
    headers: {
      "Content-Type": result.mime,
      "Content-Length": String(result.audio.length),
      // This is a POST, so no browser would cache it anyway, and the text came
      // from someone's own conversation. Reuse happens in the server-side
      // cache in lib/voice/tts.ts, keyed by the utterance.
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
