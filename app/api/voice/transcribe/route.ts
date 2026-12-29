import { apiError, getClientIp, isSameOrigin, json } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// About two minutes of compressed speech, and under the Vercel body limit.
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Speech-to-text fallback. The browser's Web Speech API is tried first on the
 * client; this route is used only when that is unavailable. If the key is not
 * configured or the provider fails, the client silently keeps the browser
 * path — no error UI.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  const who = user ? `user:${user.id}` : `ip:${getClientIp(req)}`;
  const limit = await checkRateLimit(`stt:${who}`, user ? 40 : 15, 60 * 60);
  if (!limit.ok) return json({ available: false, transcript: null });

  const key = (process.env.GROQ_API_KEY ?? "").trim();
  if (!key) return json({ available: false, transcript: null });

  let form: FormData | null = null;
  try {
    form = await req.formData();
  } catch {
    return apiError("Send an audio clip.");
  }

  const audio = form.get("audio");
  if (!audio || typeof audio === "string") return apiError("Send an audio clip.");
  if (audio.size === 0) return apiError("The clip was empty.");
  if (audio.size > MAX_BYTES) return apiError("That clip is too long. Keep it under a minute.", 413);

  const upstream = new FormData();
  upstream.append("file", audio, audio.name || "clip.webm");
  upstream.append("model", process.env.GROQ_STT_MODEL || "whisper-large-v3-turbo");
  upstream.append("response_format", "json");
  upstream.append("temperature", "0");

  const language = form.get("language");
  if (typeof language === "string" && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(language)) {
    upstream.append("language", language);
  }

  try {
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: upstream,
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });

    if (!res.ok) {
      console.warn("[voice] stt unavailable", { status: res.status });
      return json({ available: false, transcript: null });
    }

    const data = (await res.json()) as { text?: string; language?: string };
    return json({
      available: true,
      transcript: (data.text ?? "").trim(),
      language: data.language ?? null,
    });
  } catch (err) {
    console.warn("[voice] stt failed", err instanceof Error ? err.name : "unknown");
    return json({ available: false, transcript: null });
  }
}
