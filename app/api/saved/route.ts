import { randomUUID } from "node:crypto";
import { z } from "zod";
import { apiError, isSameOrigin, json, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, nowIso, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SaveSchema = z.object({
  source: z.string().trim().min(1).max(20),
  externalId: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(500),
  authors: z.string().trim().max(1_000).optional().nullable(),
  journal: z.string().trim().max(300).optional().nullable(),
  year: z.coerce.number().int().min(1800).max(2200).optional().nullable(),
  url: z.string().trim().url().max(1_000).startsWith("https://"),
  abstract: z.string().trim().max(8_000).optional().nullable(),
});

export type SavedArticle = {
  id: string;
  source: string;
  external_id: string;
  title: string;
  authors: string | null;
  journal: string | null;
  year: number | null;
  url: string;
  abstract: string | null;
  created_at: string;
};

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Sign in to see your library.", 401, "AUTH_REQUIRED");

  try {
    const articles = await query<SavedArticle>(
      `SELECT id, source, external_id, title, authors, journal, year, url, abstract, created_at
         FROM saved_articles
        WHERE user_id = ?
        ORDER BY created_at DESC`,
      [user.id]
    );
    return json({ articles });
  } catch (err) {
    console.error("saved list failed", err instanceof Error ? err.message : err);
    return apiError("Your library is temporarily unavailable.", 503);
  }
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to save articles.", 401, "AUTH_REQUIRED");

  const parsed = SaveSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("That article could not be saved.");

  const article = parsed.data;
  try {
    const existing = await query<{ id: string }>(
      `SELECT id FROM saved_articles
        WHERE user_id = ? AND source = ? AND external_id = ? LIMIT 1`,
      [user.id, article.source, article.externalId]
    );
    if (existing[0]) return json({ saved: true, id: existing[0].id });

    const id = randomUUID();
    await execute(
      `INSERT INTO saved_articles
         (id, user_id, source, external_id, title, authors, journal, year, url, abstract, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        user.id,
        article.source,
        article.externalId,
        article.title,
        article.authors ?? null,
        article.journal ?? null,
        article.year ?? null,
        article.url,
        article.abstract ?? null,
        nowIso(),
      ]
    );

    return json({ saved: true, id });
  } catch (err) {
    console.error("saved insert failed", err instanceof Error ? err.message : err);
    return apiError("Could not save that article.", 503);
  }
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to manage your library.", 401, "AUTH_REQUIRED");

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return apiError("Missing article id.");

  try {
    await execute("DELETE FROM saved_articles WHERE id = ? AND user_id = ?", [id, user.id]);
    return json({ removed: true });
  } catch (err) {
    console.error("saved delete failed", err instanceof Error ? err.message : err);
    return apiError("Could not remove that article.", 503);
  }
}
