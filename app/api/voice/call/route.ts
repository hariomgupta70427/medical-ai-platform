import { z } from "zod";
import { apiError, getClientIp, isSameOrigin, json, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { detectRedFlags, emergencyText } from "@/lib/safety";
import { runCascade } from "@/lib/ai/cascade";
import { buildCallMessages, degradedCallText } from "@/lib/ai/prompts";
import { extractDrugCandidates, retrieveContext } from "@/lib/ai/retrieval";
import { ensureConversation, saveMessage } from "@/lib/conversations";
import { splitForSpeech } from "@/lib/voice/tts";
import { isLocale, translate, type Locale } from "@/lib/i18n";
import type { EmergencyPayload, Source } from "@/lib/types";
import { isWarmupPing, warmupResponse } from "@/lib/warmup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const BodySchema = z.object({
  transcript: z.string().trim().min(1).max(1_000),
  locale: z.string().max(10).optional(),
  conversationId: z.string().max(60).optional(),
  /**
   * The browser holds the call's own history. Turns are short and capped, and
   * only the last few are used, so a long call cannot grow the prompt without
   * bound.
   */
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(800),
      })
    )
    .max(12)
    .optional(),
});

export type CallPayload = {
  /** The full spoken reply, for the on-screen transcript. */
  reply: string;
  /** The same reply split into utterances the client synthesises in order. */
  chunks: string[];
  emergency: EmergencyPayload | null;
  /** What the answer was grounded in, for the on-screen transcript. */
  sources: Source[];
  degraded: boolean;
  conversationId: string | null;
  /** Short, human, localized. Never a provider error. */
  notice: string | null;
};

/**
 * One turn of a spoken conversation.
 *
 * Shaped for latency, because this is the one route where a slow answer is
 * felt as a broken product rather than a slow one:
 *  - the deterministic safety engine runs first and answers emergencies with
 *    no model call at all, so the most important turn is also the fastest;
 *  - retrieval only runs when the caller actually named a medicine, and on a
 *    short leash, so ordinary conversation does not pay for three HTTP calls;
 *  - the model budget is a third of the typed chat's, and the reply is split
 *    into utterances here so the client can start speaking the first one while
 *    the rest are still being synthesised.
 */
export async function POST(req: Request) {
  if (isWarmupPing(req)) return warmupResponse();
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const parsed = BodySchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("Say that again?");

  const transcript = parsed.data.transcript;
  const user = await getSessionUser();
  const locale: Locale = isLocale(parsed.data.locale)
    ? parsed.data.locale
    : isLocale(user?.locale)
      ? user.locale
      : "en";
  const who = user ? `user:${user.id}` : `ip:${getClientIp(req)}`;

  // Safety before everything, including the rate limit: being told to slow
  // down is never the right answer to "mujhe saans nahi aa rahi".
  const safety = detectRedFlags(transcript);

  if (!safety.emergency) {
    const limit = await checkRateLimit(`call:${who}`, user ? 150 : 40, 60 * 60);
    if (!limit.ok) return apiError(translate(locale, "common.slowDown"), 429, "SLOW_DOWN");
    if (!user) {
      const shared = await checkRateLimit("call:anon:global", 2_000, 24 * 60 * 60);
      if (!shared.ok) return apiError(translate(locale, "common.slowDown"), 429, "SLOW_DOWN");
    }
  }

  let conversationId: string | null = null;
  if (user) {
    try {
      conversationId = await ensureConversation(
        user.id,
        parsed.data.conversationId || null,
        transcript,
        locale
      );
    } catch (err) {
      console.error("call persistence failed", err instanceof Error ? err.message : err);
    }
  }

  if (safety.emergency) {
    const emergency = emergencyText(locale);
    const flags = safety.hits.map((h) => h.label[locale]);
    const crisis = safety.hits.some((h) => h.id === "suicidal");

    // Spoken, not read off a card: one urgent sentence, then the number.
    const spoken = [
      emergency.title + ".",
      emergency.body,
      crisis ? translate(locale, "emergency.mentalHealthSpoken") : "",
    ]
      .filter(Boolean)
      .join(" ");

    const payload: CallPayload = {
      reply: spoken,
      chunks: splitForSpeech(spoken, { openerMinChars: 40, maxChars: 200 }),
      emergency: {
        title: emergency.title,
        body: emergency.body,
        call: emergency.call,
        flags,
        crisis,
      },
      sources: [
        {
          id: 1,
          kind: "static",
          title: translate(locale, "nav.safety"),
          url: "/safety",
          detail: "Deterministic red-flag guidance",
        },
      ],
      degraded: false,
      conversationId,
      notice: null,
    };

    if (user && conversationId) {
      try {
        await saveMessage({ userId: user.id, conversationId, role: "user", content: transcript });
        await saveMessage({
          userId: user.id,
          conversationId,
          role: "assistant",
          content: spoken,
          emergency: payload.emergency,
        });
      } catch (err) {
        console.error("call persistence failed", err instanceof Error ? err.message : err);
      }
    }

    return json(payload);
  }

  // Retrieval is the slowest part of a turn, so it only runs when the caller
  // named something a public source can actually answer about.
  let context = "";
  let sources: Source[] = [];
  if (extractDrugCandidates(transcript).length > 0) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const retrieval = await retrieveContext(transcript, controller.signal);
      context = retrieval.text;
      sources = retrieval.sources;
    } catch {
      // A call still answers without sources; the prompt is told to stay general.
    } finally {
      clearTimeout(timer);
    }
  }

  const urgentPrefix =
    safety.level === "urgent" && safety.hits[0] ? `${safety.hits[0].guidance[locale]} ` : "";

  const result = await runCascade({
    messages: buildCallMessages({
      question: transcript,
      locale,
      context,
      history: parsed.data.history ?? [],
    }),
    fallback: degradedCallText(locale),
    // A caller will not wait 28 seconds in silence. Two legs' worth, no more.
    budgetMs: 14_000,
    temperature: 0.4,
    maxTokens: 320,
  });

  const reply = `${urgentPrefix}${result.text}`.trim();

  if (user && conversationId) {
    try {
      await saveMessage({ userId: user.id, conversationId, role: "user", content: transcript });
      await saveMessage({
        userId: user.id,
        conversationId,
        role: "assistant",
        content: reply,
        sources,
        provider: result.provider,
        degraded: result.degraded,
      });
    } catch (err) {
      console.error("call persistence failed", err instanceof Error ? err.message : err);
    }
  }

  const payload: CallPayload = {
    reply,
    chunks: splitForSpeech(reply),
    emergency: null,
    sources,
    degraded: result.degraded,
    conversationId,
    notice: result.degraded ? translate(locale, "common.aiBusy") : null,
  };

  return json(payload);
}
