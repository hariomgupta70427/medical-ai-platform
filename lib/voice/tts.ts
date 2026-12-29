/**
 * Text-to-speech cascade.
 *
 * Every leg here is free to use on the plans this app targets, and the order
 * is set by measured first-byte latency rather than by voice quality, because
 * a voice call that pauses for six seconds is worse than a plainer voice that
 * answers in one. Measured on 2026-12-29 from Delhi with the project's own
 * keys, for a one-sentence Hindi utterance:
 *
 *   sarvam  bulbul:v3                0.6 s (tiny) / 1.1 s (sentence) / 2.4 s (paragraph)
 *   gemini  3.8-flash-lite-tts       5.1-6.3 s, and it returned 503 and 429 under
 *                                    light use, so it is a fallback only
 *   groq    canopylabs/orpheus-v1    English only, and returns
 *                                    `model_terms_required` until the Groq org
 *                                    admin accepts the model terms once
 *
 * Nothing about which provider answered is sent to the browser: callers get
 * audio bytes or a plain "unavailable", and the client then uses the device's
 * own speech synthesiser. Provider names, models and statuses stay in logs.
 */

import { createHash } from "node:crypto";
import { dayKey, execute, nowIso, query } from "@/lib/db";
import type { Locale } from "@/lib/i18n";
import { cleanForSpeech } from "@/lib/voice/text";

export { cleanForSpeech, splitForSpeech } from "@/lib/voice/text";

export type TtsSuccess = {
  ok: true;
  audio: Buffer;
  mime: string;
  /** Server-side diagnostics only. Never serialise to a client. */
  provider: string;
  cached: boolean;
  latencyMs: number;
};

export type TtsFailure = {
  ok: false;
  /** Server-side diagnostics only. */
  attempts: { provider: string; status?: number; ms: number; reason: string }[];
};

export type TtsResult = TtsSuccess | TtsFailure;

type ProviderId = "sarvam" | "gemini" | "groq";

const env = (name: string): string => (process.env[name] ?? "").trim();

/**
 * Providers that have told us they will never work with this key until a human
 * does something (Groq's one-time model terms acceptance). Retrying those on
 * every utterance would add a round trip to every single turn of a call.
 */
const disabled = new Map<ProviderId, string>();

type SpeakLeg = {
  id: ProviderId;
  /** Daily request ceiling, well inside each free tier. */
  dailyCap: number;
  timeoutMs: number;
  /** Some voices only exist for some languages. */
  supports: (locale: Locale) => boolean;
  call: (text: string, locale: Locale, timeoutMs: number) => Promise<LegOutcome>;
};

type LegOutcome =
  | { ok: true; audio: Buffer; mime: string }
  | { ok: false; status?: number; reason: string; permanent?: boolean };

const CACHE_TTL_SECONDS = 86_400;
function sarvamTarget(locale: Locale): string {
  return locale === "en" ? "en-IN" : "hi-IN";
}

function sarvamSpeaker(locale: Locale): string {
  const override = env("SARVAM_SPEAKER");
  if (override) return override;
  // Both verified against bulbul:v3 on 2026-12-29.
  return locale === "en" ? "aditya" : "ritu";
}

async function callSarvam(text: string, locale: Locale, timeoutMs: number): Promise<LegOutcome> {
  const key = env("SARVAM_API_KEY");
  if (!key) return { ok: false, reason: "missing key", permanent: true };

  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      inputs: [text],
      target_language_code: sarvamTarget(locale),
      speaker: sarvamSpeaker(locale),
      model: env("SARVAM_TTS_MODEL") || "bulbul:v3",
      speech_sample_rate: 22_050,
      enable_preprocessing: true,
    }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  if (!res.ok) {
    return { ok: false, status: res.status, reason: `http ${res.status}`, permanent: res.status === 401 || res.status === 403 };
  }

  const data = (await res.json()) as { audios?: unknown };
  const first = Array.isArray(data.audios) ? data.audios[0] : null;
  if (typeof first !== "string" || first.length < 64) return { ok: false, reason: "empty" };

  return { ok: true, audio: Buffer.from(first, "base64"), mime: "audio/wav" };
}

/**
 * Gemini TTS goes through the Interactions API, which returns the clip as a
 * base64 WAV inside a step content block (verified 2026-12-29: `steps[].content[]`
 * with `type: "audio"`, `mime_type: "audio/wav"`).
 */
async function callGemini(text: string, _locale: Locale, timeoutMs: number): Promise<LegOutcome> {
  const key = env("GEMINI_API_KEY");
  if (!key) return { ok: false, reason: "missing key", permanent: true };

  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env("GEMINI_TTS_MODEL") || "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "user_input",
          content: [
            {
              type: "text",
              text,
              annotations: [{ type: "speech_metadata", style: "calm, warm and unhurried" }],
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: env("GEMINI_TTS_VOICE") || "Achird" }] },
    }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  if (!res.ok) {
    return { ok: false, status: res.status, reason: `http ${res.status}`, permanent: res.status === 401 || res.status === 403 };
  }

  const data = (await res.json()) as {
    steps?: { content?: { type?: string; data?: string; mime_type?: string }[] }[];
  };

  for (const step of data.steps ?? []) {
    for (const block of step.content ?? []) {
      if (block?.type === "audio" && typeof block.data === "string" && block.data.length > 64) {
        const mime = typeof block.mime_type === "string" && block.mime_type.startsWith("audio/")
          ? block.mime_type
          : "audio/wav";
        return { ok: true, audio: Buffer.from(block.data, "base64"), mime };
      }
    }
  }
  return { ok: false, reason: "empty" };
}

/**
 * Groq's Orpheus voices are expressive and very fast, but English-only and
 * gated behind a one-time terms acceptance in the Groq console. Until that is
 * accepted the API answers `model_terms_required`, which we treat as permanent
 * so it costs at most one request per cold start.
 */
async function callGroq(text: string, _locale: Locale, timeoutMs: number): Promise<LegOutcome> {
  const key = env("GROQ_API_KEY");
  if (!key) return { ok: false, reason: "missing key", permanent: true };

  const res = await fetch("https://api.groq.com/openai/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env("GROQ_TTS_MODEL") || "canopylabs/orpheus-v1-english",
      input: text,
      voice: env("GROQ_TTS_VOICE") || "hannah",
      response_format: "wav",
    }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  if (!res.ok) {
    let code = "";
    try {
      const body = (await res.json()) as { error?: { code?: string } };
      code = body.error?.code ?? "";
    } catch {
      /* body was not JSON */
    }
    if (code === "model_terms_required") {
      return {
        ok: false,
        status: res.status,
        reason: "model terms not accepted in the Groq console",
        permanent: true,
      };
    }
    return { ok: false, status: res.status, reason: `http ${res.status}`, permanent: res.status === 401 };
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 512) return { ok: false, reason: "empty" };
  return { ok: true, audio: buf, mime: "audio/wav" };
}

function buildLegs(): SpeakLeg[] {
  const legs: SpeakLeg[] = [];

  if (env("SARVAM_API_KEY")) {
    legs.push({
      id: "sarvam",
      dailyCap: Number(env("SARVAM_DAILY_CAP")) || 2_500,
      timeoutMs: 9_000,
      supports: () => true,
      call: callSarvam,
    });
  }

  // English-only, and only once the Groq terms are accepted.
  if (env("GROQ_API_KEY")) {
    legs.push({
      id: "groq",
      dailyCap: Number(env("GROQ_TTS_DAILY_CAP")) || 600,
      timeoutMs: 9_000,
      supports: (locale) => locale === "en",
      call: callGroq,
    });
  }

  if (env("GEMINI_API_KEY")) {
    legs.push({
      id: "gemini",
      dailyCap: Number(env("GEMINI_TTS_DAILY_CAP")) || 120,
      timeoutMs: 14_000,
      supports: () => true,
      call: callGemini,
    });
  }

  return legs;
}

function cacheKeyFor(text: string, locale: Locale): string {
  return `tts:${createHash("sha256")
    .update([locale, sarvamSpeaker(locale), text].join("\u0000"))
    .digest("hex")}`;
}

async function readCache(key: string): Promise<{ audio: Buffer; mime: string } | null> {
  try {
    const rows = await query<{ value: string; created_at: string }>(
      "SELECT value, created_at FROM ai_cache WHERE key = ? LIMIT 1",
      [key]
    );
    const row = rows[0];
    if (!row) return null;
    const age = (Date.now() - new Date(row.created_at).getTime()) / 1000;
    if (!Number.isFinite(age) || age > CACHE_TTL_SECONDS) return null;

    const sep = row.value.indexOf(":");
    if (sep <= 0) return null;
    const mime = row.value.slice(0, sep);
    if (!mime.startsWith("audio/")) return null;
    return { audio: Buffer.from(row.value.slice(sep + 1), "base64"), mime };
  } catch {
    return null;
  }
}

async function writeCache(key: string, audio: Buffer, mime: string): Promise<void> {
  // Audio rows are large, so expired ones are swept whenever a new one lands.
  await execute("DELETE FROM ai_cache WHERE key LIKE 'tts:%' AND created_at < ?", [
    new Date(Date.now() - CACHE_TTL_SECONDS * 1_000).toISOString(),
  ]).catch(() => undefined);
  await execute(
    `INSERT INTO ai_cache (key, value, created_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, created_at = excluded.created_at`,
    [key, `${mime}:${audio.toString("base64")}`, nowIso()]
  ).catch(() => undefined);
}

async function loadTtsQuota(): Promise<Map<string, number>> {
  try {
    const rows = await query<{ model: string; requests: number }>(
      "SELECT model, requests FROM quota_ledger WHERE provider = 'tts' AND day = ?",
      [dayKey()]
    );
    return new Map(rows.map((r) => [r.model, Number(r.requests)]));
  } catch {
    return new Map();
  }
}

function bumpTtsQuota(id: ProviderId): Promise<unknown> {
  return execute(
    `INSERT INTO quota_ledger (provider, model, day, requests, tokens)
     VALUES ('tts', ?, ?, 1, 0)
     ON CONFLICT(provider, model, day) DO UPDATE SET requests = quota_ledger.requests + 1`,
    [id, dayKey()]
  ).catch(() => undefined);
}

/**
 * Speaks one short utterance. Resolves inside `budgetMs` or gives up, because
 * the caller is a live conversation: a late clip is worse than no clip.
 */
export async function synthesize(
  rawText: string,
  locale: Locale,
  { budgetMs = 20_000, useCache = true }: { budgetMs?: number; useCache?: boolean } = {}
): Promise<TtsResult> {
  const started = Date.now();
  const text = cleanForSpeech(rawText);
  if (!text) return { ok: false, attempts: [{ provider: "none", ms: 0, reason: "empty text" }] };

  const key = cacheKeyFor(text, locale);
  if (useCache) {
    const hit = await readCache(key);
    if (hit) {
      return {
        ok: true,
        audio: hit.audio,
        mime: hit.mime,
        provider: "cache",
        cached: true,
        latencyMs: Date.now() - started,
      };
    }
  }

  const deadline = started + budgetMs;
  const quota = await loadTtsQuota();
  const attempts: TtsFailure["attempts"] = [];

  for (const leg of buildLegs()) {
    const permanent = disabled.get(leg.id);
    if (permanent) {
      attempts.push({ provider: leg.id, ms: 0, reason: `disabled: ${permanent}` });
      continue;
    }
    if (!leg.supports(locale)) {
      attempts.push({ provider: leg.id, ms: 0, reason: "language unsupported" });
      continue;
    }
    if ((quota.get(leg.id) ?? 0) >= leg.dailyCap) {
      attempts.push({ provider: leg.id, ms: 0, reason: "daily cap" });
      continue;
    }

    const remaining = deadline - Date.now();
    if (remaining <= 600) {
      attempts.push({ provider: leg.id, ms: 0, reason: "out of time" });
      break;
    }

    const legStarted = Date.now();
    try {
      const outcome = await leg.call(text, locale, Math.min(leg.timeoutMs, remaining));
      void bumpTtsQuota(leg.id);

      if (outcome.ok) {
        if (useCache) void writeCache(key, outcome.audio, outcome.mime);
        logTts(attempts, leg.id, Date.now() - legStarted);
        return {
          ok: true,
          audio: outcome.audio,
          mime: outcome.mime,
          provider: leg.id,
          cached: false,
          latencyMs: Date.now() - started,
        };
      }

      if (outcome.permanent) disabled.set(leg.id, outcome.reason);
      attempts.push({
        provider: leg.id,
        status: outcome.status,
        ms: Date.now() - legStarted,
        reason: outcome.reason,
      });
    } catch (err) {
      const aborted = err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
      attempts.push({
        provider: leg.id,
        ms: Date.now() - legStarted,
        reason: aborted ? "timeout" : "network",
      });
    }
  }

  logTts(attempts, null, Date.now() - started);
  return { ok: false, attempts };
}

function logTts(attempts: TtsFailure["attempts"], winner: ProviderId | null, ms: number) {
  if (!attempts.length && winner) return; // first leg answered — not worth a line
  console.warn(
    "[voice] tts",
    JSON.stringify({ winner, ms, tried: attempts.map((a) => `${a.provider}:${a.reason}`) })
  );
}
