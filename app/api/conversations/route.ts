import { apiError, isSameOrigin, json } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ConversationRow = {
  id: string;
  title: string;
  locale: string;
  created_at: string;
  updated_at: string;
  preview: string | null;
  message_count: number;
};

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Sign in to see your chats.", 401, "AUTH_REQUIRED");

  try {
    const conversations = await query<ConversationRow>(
      `SELECT c.id, c.title, c.locale, c.created_at, c.updated_at,
              (SELECT m.content FROM messages m
                WHERE m.conversation_id = c.id AND m.user_id = c.user_id
                ORDER BY m.created_at DESC LIMIT 1) AS preview,
              (SELECT COUNT(*) FROM messages m2
                WHERE m2.conversation_id = c.id AND m2.user_id = c.user_id) AS message_count
         FROM conversations c
        WHERE c.user_id = ?
        ORDER BY c.updated_at DESC
        LIMIT 50`,
      [user.id]
    );
    return json({ conversations });
  } catch (err) {
    console.error("conversations list failed", err instanceof Error ? err.message : err);
    return apiError("Your chats are temporarily unavailable.", 503);
  }
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to manage your chats.", 401, "AUTH_REQUIRED");

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return apiError("Missing conversation id.");

  try {
    await execute("DELETE FROM messages WHERE conversation_id = ? AND user_id = ?", [id, user.id]);
    await execute("DELETE FROM conversations WHERE id = ? AND user_id = ?", [id, user.id]);
    return json({ removed: true });
  } catch (err) {
    console.error("conversation delete failed", err instanceof Error ? err.message : err);
    return apiError("Could not remove that chat.", 503);
  }
}
