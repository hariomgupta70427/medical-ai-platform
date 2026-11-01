import { apiError, json } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { Source } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MessageRow = {
  id: string;
  role: string;
  content: string;
  sources_json: string | null;
  degraded: number;
  created_at: string;
};

function parseSources(value: string | null): Source[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as Source[]) : [];
  } catch {
    return [];
  }
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return apiError("Sign in to see this chat.", 401, "AUTH_REQUIRED");

  try {
    const conversations = await query<{ id: string; title: string; created_at: string }>(
      "SELECT id, title, created_at FROM conversations WHERE id = ? AND user_id = ? LIMIT 1",
      [params.id, user.id]
    );
    if (!conversations[0]) return apiError("Chat not found.", 404);

    const rows = await query<MessageRow>(
      `SELECT id, role, content, sources_json, degraded, created_at
         FROM messages
        WHERE conversation_id = ? AND user_id = ?
        ORDER BY created_at ASC`,
      [params.id, user.id]
    );

    return json({
      conversation: conversations[0],
      messages: rows.map((m) => ({
        id: m.id,
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
        sources: parseSources(m.sources_json),
        degraded: Boolean(m.degraded),
        created_at: m.created_at,
      })),
    });
  } catch (err) {
    console.error("conversation load failed", err instanceof Error ? err.message : err);
    return apiError("That chat is temporarily unavailable.", 503);
  }
}
