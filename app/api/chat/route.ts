import { randomUUID } from "node:crypto";
import { apiError, getClientIp, isSameOrigin, json, readJson, safeText } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, nowIso, query } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { detectRedFlags, emergencyText } from "@/lib/safety";
import { runCascade } from "@/lib/ai/cascade";
import { buildChatMessages, degradedChatText, PROMPT_VERSION } from "@/lib/ai/prompts";
import { retrieveContext } from "@/lib/ai/retrieval";
import { isLocale, translate, type Locale } from "@/lib/i18n";
import type { ChatPayload, EmergencyPayload, Source } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Body = { message?: string; conversationId?: string; locale?: string };

type HistoryRow = { role: string; content: string };

function pickLocale(body: Body, userLocale?: string): Locale {
  if (isLocale(body.locale)) return body.locale;
  if (isLocale(userLocale)) return userLocale;
  return "en";
}

async function saveMessage(input: {
  userId: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  provider?: string | null;
  degraded?: boolean;
}): Promise<string> {
  const id = randomUUID();
  await execute(
    `INSERT INTO messages
       (id, conversation_id, user_id, role, content, triage_json, sources_json, provider, degraded, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
    [
      id,
      input.conversationId,
      input.userId,
      input.role,
      input.content,
      input.sources ? JSON.stringify(input.sources) : null,
      input.provider ?? null,
      input.degraded ? 1 : 0,
      nowIso(),
    ]
  );
  return id;
}

async function ensureConversation(
  userId: string,
  conversationId: string | null,
  title: string,
  locale: Locale
): Promise<string> {
  if (conversationId) {
    const rows = await query<{ id: string }>(
      "SELECT id FROM conversations WHERE id = ? AND user_id = ? LIMIT 1",
      [conversationId, userId]
    );
    if (rows.length) {
      await execute("UPDATE conversations SET updated_at = ? WHERE id = ? AND user_id = ?", [
        nowIso(),
        conversationId,
        userId,
      ]);
      return conversationId;
    }
  }

  const id = randomUUID();
  const now = nowIso();
  await execute(
    `INSERT INTO conversations (id, user_id, title, locale, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, userId, title.slice(0, 80), locale, now, now]
  );
  return id;
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const body = await readJson<Body>(req);
  if (!body) return apiError("Invalid request body");

  const message = safeText(body.message, 2_000);
  if (!message) return apiError("Type a question first.");

  const user = await getSessionUser();
  const locale = pickLocale(body, user?.locale);
  const who = user ? `user:${user.id}` : `ip:${getClientIp(req)}`;

  const limit = await checkRateLimit(
    `chat:${who}`,
    user ? 40 : 10,
    60 * 60
  );
  if (!limit.ok) return apiError(translate(locale, "common.slowDown"), 429, "SLOW_DOWN");

  // Safety runs before retrieval and before any model call.
  const safety = detectRedFlags(message);

  let conversationId: string | null = null;
  let history: HistoryRow[] = [];

  if (user) {
    try {
      conversationId = await ensureConversation(
        user.id,
        safeText(body.conversationId, 60) || null,
        message,
        locale
      );
      const rows = await query<HistoryRow>(
        `SELECT role, content FROM messages
          WHERE conversation_id = ? AND user_id = ?
          ORDER BY created_at DESC LIMIT 8`,
        [conversationId, user.id]
      );
      history = rows.reverse();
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
    history: history.map((h) => ({
      role: h.role === "assistant" ? "assistant" : "user",
      content: h.content,
    })),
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
