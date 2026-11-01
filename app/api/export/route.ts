import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getSessionUser, publicUser } from "@/lib/auth";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One JSON file with everything the account holds. Scoped by user_id. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Sign in to export your data.", 401, "AUTH_REQUIRED");

  try {
    const [conversations, messages, triage, saved, cabinet, reminders] = await Promise.all([
      query("SELECT id, title, locale, created_at, updated_at FROM conversations WHERE user_id = ?", [
        user.id,
      ]),
      query(
        `SELECT id, conversation_id, role, content, sources_json, degraded, created_at
           FROM messages WHERE user_id = ? ORDER BY created_at ASC`,
        [user.id]
      ),
      query(
        `SELECT id, symptoms_json, urgency, red_flags_json, created_at
           FROM triage_records WHERE user_id = ? ORDER BY created_at ASC`,
        [user.id]
      ),
      query(
        `SELECT id, source, external_id, title, authors, journal, year, url, abstract, created_at
           FROM saved_articles WHERE user_id = ? ORDER BY created_at ASC`,
        [user.id]
      ),
      query(
        `SELECT id, drug_name, dose_text, start_date, end_date, notes, created_at
           FROM cabinet_items WHERE user_id = ? ORDER BY created_at ASC`,
        [user.id]
      ),
      query(
        `SELECT id, cabinet_item_id, title, time_of_day, days_json, taken_log_json, created_at
           FROM reminders WHERE user_id = ? ORDER BY created_at ASC`,
        [user.id]
      ),
    ]);

    const body = {
      exportedAt: new Date().toISOString(),
      account: publicUser(user),
      conversations,
      messages,
      triage,
      savedArticles: saved,
      cabinet,
      reminders,
      note:
        "This export contains your account data. It is general health information, not a medical record. Keep it private.",
    };

    return new NextResponse(JSON.stringify(body, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="mediai-export-${new Date()
          .toISOString()
          .slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("export failed", err instanceof Error ? err.message : err);
    return apiError("Could not build the export right now.", 503);
  }
}
