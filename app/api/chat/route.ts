import { apiError, getClientIp, isSameOrigin, json, readJson, safeText } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { ensureConversation, recentTurns, saveMessage, type HistoryTurn } from "@/lib/conversations";
import { checkRateLimit } from "@/lib/rate-limit";
import { detectRedFlags, emergencyText } from "@/lib/safety";
import { runCascade } from "@/lib/ai/cascade";
import { buildChatMessages, degradedChatText, PROMPT_VERSION } from "@/lib/ai/prompts";
import { retrieveContext } from "@/lib/ai/retrieval";
import { isLocale, translate, type Locale } from "@/lib/i18n";
import type { ChatPayload, EmergencyPayload, Source } from "@/lib/types";
import { isWarmupPing, warmupResponse } from "@/lib/warmup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Body = { message?: string; conversationId?: string; locale?: string };

function pickLocale(body: Body, userLocale?: string): Locale {
  if (isLocale(body.locale)) return body.locale;
  if (isLocale(userLocale)) return userLocale;
  return "en";
}

export async function POST(req: Request) {
  // A keep-warm ping: real module loading, zero AI calls, zero persistence.
  if (isWarmupPing(req)) return warmupResponse();

  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const body = await readJson<Body>(req);
  if (!body) return apiError("Invalid request body");

  const message = safeText(body.message, 2_000);
  if (!message) return apiError("Type a question first.");

  const user = await getSessionUser();
  const locale = pickLocale(body, user?.locale);
  const who = user ? `user:${user.id}` : `ip:${getClientIp(req)}`;

  // Safety runs before the rate limit, retrieval and any model call: emergency
  // guidance costs nothing and must never be answered with "slow down".
  const safety = detectRedFlags(message);

  if (!safety.emergency) {
    const limit = await checkRateLimit(`chat:${who}`, user ? 40 : 10, 60 * 60);
    if (!limit.ok) return apiError(translate(locale, "common.slowDown"), 429, "SLOW_DOWN");
    if (!user) {
      // Shared ceiling so rotating addresses cannot drain the whole free tier.
      const global = await checkRateLimit("chat:anon:global", 600, 24 * 60 * 60);
      if (!global.ok) return apiError(translate(locale, "common.slowDown"), 429, "SLOW_DOWN");
    }
  }

  let conversationId: string | null = null;
  let history: HistoryTurn[] = [];

  if (user) {
    try {
      conversationId = await ensureConversation(
        user.id,
        safeText(body.conversationId, 60) || null,
        message,
        locale
      );
      history = await recentTurns(user.id, conversationId, 8);
    } catch (err) {
      console.error("chat persistence failed", err instanceof Error ? err.message : err);
      conversationId = null;
    }
  }

  if (safety.emergency) {
    const emergency = emergencyText(locale);
    const flags = safety.hits.map((h) => h.label[locale]);
    const answer = [
      emergency.title,
      "",
      emergency.body,
      "",
      ...flags.map((flag) => `• ${flag}`),
      "",
      emergency.call,
      "",
      translate(locale, "chat.disclaimer"),
    ].join("\n");

    const sources: Source[] = [
      {
        id: 1,
        kind: "static",
        title: translate(locale, "nav.safety"),
        url: "/safety",
        detail: "Deterministic red-flag guidance",
      },
    ];

    const payload: ChatPayload = {
      answer,
      degraded: false,
      sources,
      conversationId,
      messageId: null,
      notice: null,
      triage: null,
      emergency: {
        title: emergency.title,
        body: emergency.body,
        call: emergency.call,
        flags,
        crisis: safety.hits.some((h) => h.id === "suicidal"),
      } satisfies EmergencyPayload,
    };

    if (user && conversationId) {
      try {
        await saveMessage({
          userId: user.id,
          conversationId,
          role: "user",
          content: message,
        });
        payload.messageId = await saveMessage({
          userId: user.id,
          conversationId,
          role: "assistant",
          content: answer,
          sources,
          emergency: payload.emergency,
        });
      } catch (err) {
        console.error("chat persistence failed", err instanceof Error ? err.message : err);
      }
    }

    return json(payload);
  }

  const retrieval = await retrieveContext(message);
  const urgentPrefix =
    safety.level === "urgent" && safety.hits[0]
      ? `${safety.hits[0].guidance[locale]}\n\n`
      : "";

  const messages = buildChatMessages({
    question: message,
    locale,
    context: retrieval.text,
    history,
  });

  const result = await runCascade({
    messages,
    fallback: degradedChatText(locale),
    budgetMs: 28_000,
    temperature: 0.35,
    maxTokens: 1_400,
  });

  const answer = urgentPrefix ? `${urgentPrefix}${result.text}` : result.text;
  const notice = result.degraded ? translate(locale, "common.aiBusy") : null;

  let messageId: string | null = null;
  if (user && conversationId) {
    try {
      await saveMessage({ userId: user.id, conversationId, role: "user", content: message });
      messageId = await saveMessage({
        userId: user.id,
        conversationId,
        role: "assistant",
        content: answer,
        sources: retrieval.sources,
        provider: result.provider,
        degraded: result.degraded,
      });
    } catch (err) {
      console.error("chat persistence failed", err instanceof Error ? err.message : err);
    }
  }

  const payload: ChatPayload = {
    answer,
    degraded: result.degraded,
    sources: retrieval.sources,
    conversationId,
    messageId,
    notice,
    triage: null,
    emergency: null,
  };

  // Keep the prompt version in server logs only; useful when tuning.
  if (result.degraded) {
    console.warn("[chat] degraded answer", { prompt: PROMPT_VERSION, ms: result.latencyMs });
  }

  return json(payload);
}
