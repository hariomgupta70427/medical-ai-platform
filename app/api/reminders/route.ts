import { randomUUID } from "node:crypto";
import { z } from "zod";
import { apiError, isSameOrigin, json, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, nowIso, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type Reminder = {
  id: string;
  cabinet_item_id: string | null;
  title: string;
  time_of_day: string;
  days_json: string;
  taken_log_json: string;
  created_at: string;
};

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time like 08:30");
const Days = z.array(z.number().int().min(0).max(6)).min(1).max(7);

const CreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  timeOfDay: Time,
  days: Days,
  cabinetItemId: z.string().uuid().optional().nullable(),
});

const PatchSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["taken", "untaken", "update"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  timeOfDay: Time.optional(),
  days: Days.optional(),
});

function parseLog(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use reminders.", 401, "AUTH_REQUIRED");

  try {
    const reminders = await query<Reminder>(
      `SELECT id, cabinet_item_id, title, time_of_day, days_json, taken_log_json, created_at
         FROM reminders WHERE user_id = ? ORDER BY time_of_day ASC`,
      [user.id]
    );
    return json({ reminders });
  } catch (err) {
    console.error("reminders list failed", err instanceof Error ? err.message : err);
    return apiError("Reminders are temporarily unavailable.", 503);
  }
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use reminders.", 401, "AUTH_REQUIRED");

  const parsed = CreateSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("Add a title, a time and at least one day.");

  const body = parsed.data;
  const id = randomUUID();
  try {
    await execute(
      `INSERT INTO reminders
         (id, user_id, cabinet_item_id, title, time_of_day, days_json, taken_log_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, '[]', ?)`,
      [
        id,
        user.id,
        body.cabinetItemId ?? null,
        body.title,
        body.timeOfDay,
        JSON.stringify(Array.from(new Set(body.days)).sort()),
        nowIso(),
      ]
    );
    return json({ reminder: { id } });
  } catch (err) {
    console.error("reminder insert failed", err instanceof Error ? err.message : err);
    return apiError("Could not add that reminder.", 503);
  }
}

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use reminders.", 401, "AUTH_REQUIRED");

  const parsed = PatchSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("That change could not be saved.");

  const body = parsed.data;
  try {
    const rows = await query<Reminder>(
      `SELECT id, cabinet_item_id, title, time_of_day, days_json, taken_log_json, created_at
         FROM reminders WHERE id = ? AND user_id = ? LIMIT 1`,
      [body.id, user.id]
    );
    const existing = rows[0];
    if (!existing) return apiError("Reminder not found.", 404);

    if (body.action === "update") {
      await execute(
        `UPDATE reminders SET title = ?, time_of_day = ?, days_json = ?
          WHERE id = ? AND user_id = ?`,
        [
          body.title ?? existing.title,
          body.timeOfDay ?? existing.time_of_day,
          body.days ? JSON.stringify(Array.from(new Set(body.days)).sort()) : existing.days_json,
          body.id,
          user.id,
        ]
      );
      return json({ updated: true });
    }

    const today = body.date ?? new Date().toISOString().slice(0, 10);
    const log = parseLog(existing.taken_log_json);
    const next =
      body.action === "taken"
        ? Array.from(new Set([...log, today])).slice(-90)
        : log.filter((d) => d !== today);

    await execute("UPDATE reminders SET taken_log_json = ? WHERE id = ? AND user_id = ?", [
      JSON.stringify(next),
      body.id,
      user.id,
    ]);
    return json({ updated: true, taken: body.action === "taken", date: today });
  } catch (err) {
    console.error("reminder update failed", err instanceof Error ? err.message : err);
    return apiError("Could not update that reminder.", 503);
  }
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use reminders.", 401, "AUTH_REQUIRED");

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return apiError("Missing reminder id.");

  try {
    await execute("DELETE FROM reminders WHERE id = ? AND user_id = ?", [id, user.id]);
    return json({ removed: true });
  } catch (err) {
    console.error("reminder delete failed", err instanceof Error ? err.message : err);
    return apiError("Could not remove that reminder.", 503);
  }
}
