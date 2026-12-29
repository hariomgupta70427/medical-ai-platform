/**
 * Conversation and message persistence, shared by the typed chat and the voice
 * call so a spoken turn lands in exactly the same history a typed one does.
 *
 * Every query is scoped by `user_id` as well as `conversation_id`: the id alone
 * is never treated as proof of ownership.
 */

import { randomUUID } from "node:crypto";
import { execute, nowIso, query } from "@/lib/db";
import type { Locale } from "@/lib/i18n";
import type { EmergencyPayload, Source } from "@/lib/types";

export type HistoryTurn = { role: "user" | "assistant"; content: string };

export async function saveMessage(input: {
  userId: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  emergency?: EmergencyPayload | null;
  provider?: string | null;
  degraded?: boolean;
}): Promise<string> {
  const id = randomUUID();
  await execute(
    `INSERT INTO messages
       (id, conversation_id, user_id, role, content, triage_json, sources_json, provider, degraded, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.conversationId,
      input.userId,
      input.role,
      input.content,
      input.emergency ? JSON.stringify(input.emergency) : null,
      input.sources ? JSON.stringify(input.sources) : null,
      input.provider ?? null,
      input.degraded ? 1 : 0,
      nowIso(),
    ]
  );
  return id;
}

export async function ensureConversation(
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

/** The last few turns of a conversation, oldest first. */
export async function recentTurns(
  userId: string,
  conversationId: string,
  limit = 8
): Promise<HistoryTurn[]> {
  const rows = await query<{ role: string; content: string }>(
    `SELECT role, content FROM messages
      WHERE conversation_id = ? AND user_id = ?
      ORDER BY created_at DESC LIMIT ?`,
    [conversationId, userId, Math.min(Math.max(limit, 1), 20)]
  );
  return rows
    .reverse()
    .map((r) => ({ role: r.role === "assistant" ? "assistant" : "user", content: r.content }));
}
