import { z } from "zod";
import { apiError, isSameOrigin, json, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Titles are stored sliced to 80 characters when a chat is created, so a rename
// may not exceed what the rest of the app can hold.
const PatchSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(80),
});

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

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to manage your chats.", 401, "AUTH_REQUIRED");

  const parsed = PatchSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("That change could not be saved.");

  const body = parsed.data;
  try {
    // The id alone is never proof of ownership; every statement carries user_id.
    const rows = await query<{ id: string }>(
      "SELECT id FROM conversations WHERE id = ? AND user_id = ? LIMIT 1",
      [body.id, user.id]
    );
    if (!rows[0]) return apiError("Chat not found.", 404);

    // updated_at tracks the last message, not the last rename, so the list stays
    // ordered by when the conversation actually moved.
    await execute("UPDATE conversations SET title = ? WHERE id = ? AND user_id = ?", [
      body.title,
      body.id,
      user.id,
    ]);
    return json({ updated: true, title: body.title });
  } catch (err) {
    console.error("conversation rename failed", err instanceof Error ? err.message : err);
    return apiError("Could not rename that chat.", 503);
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
