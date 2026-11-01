import { randomUUID } from "node:crypto";
import { z } from "zod";
import { apiError, isSameOrigin, json, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, nowIso, query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type CabinetItem = {
  id: string;
  drug_name: string;
  dose_text: string | null;
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
  created_at: string;
};

const CreateSchema = z.object({
  drugName: z.string().trim().min(1).max(120),
  doseText: z.string().trim().max(160).optional().nullable(),
  startDate: z.string().trim().max(20).optional().nullable(),
  endDate: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(600).optional().nullable(),
});

const UpdateSchema = CreateSchema.partial().extend({ id: z.string().uuid() });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use your cabinet.", 401, "AUTH_REQUIRED");

  try {
    const items = await query<CabinetItem>(
      `SELECT id, drug_name, dose_text, start_date, end_date, notes, created_at
         FROM cabinet_items WHERE user_id = ? ORDER BY created_at DESC`,
      [user.id]
    );
    return json({ items });
  } catch (err) {
    console.error("cabinet list failed", err instanceof Error ? err.message : err);
    return apiError("Your cabinet is temporarily unavailable.", 503);
  }
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use your cabinet.", 401, "AUTH_REQUIRED");

  const parsed = CreateSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("Add a medicine name first.");

  const body = parsed.data;
  const id = randomUUID();
  try {
    await execute(
      `INSERT INTO cabinet_items
         (id, user_id, drug_name, dose_text, start_date, end_date, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        user.id,
        body.drugName,
        body.doseText ?? null,
        body.startDate ?? null,
        body.endDate ?? null,
        body.notes ?? null,
        nowIso(),
      ]
    );
    return json({ item: { id } });
  } catch (err) {
    console.error("cabinet insert failed", err instanceof Error ? err.message : err);
    return apiError("Could not add that medicine.", 503);
  }
}

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use your cabinet.", 401, "AUTH_REQUIRED");

  const parsed = UpdateSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("That change could not be saved.");

  const body = parsed.data;
  try {
    const rows = await query<CabinetItem>(
      `SELECT id, drug_name, dose_text, start_date, end_date, notes, created_at
         FROM cabinet_items WHERE id = ? AND user_id = ? LIMIT 1`,
      [body.id, user.id]
    );
    const existing = rows[0];
    if (!existing) return apiError("Medicine not found.", 404);

    await execute(
      `UPDATE cabinet_items
          SET drug_name = ?, dose_text = ?, start_date = ?, end_date = ?, notes = ?
        WHERE id = ? AND user_id = ?`,
      [
        body.drugName ?? existing.drug_name,
        body.doseText === undefined ? existing.dose_text : body.doseText,
        body.startDate === undefined ? existing.start_date : body.startDate,
        body.endDate === undefined ? existing.end_date : body.endDate,
        body.notes === undefined ? existing.notes : body.notes,
        body.id,
        user.id,
      ]
    );
    return json({ updated: true });
  } catch (err) {
    console.error("cabinet update failed", err instanceof Error ? err.message : err);
    return apiError("Could not update that medicine.", 503);
  }
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to use your cabinet.", 401, "AUTH_REQUIRED");

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return apiError("Missing medicine id.");

  try {
    await execute("DELETE FROM cabinet_items WHERE id = ? AND user_id = ?", [id, user.id]);
    await execute("DELETE FROM reminders WHERE cabinet_item_id = ? AND user_id = ?", [id, user.id]);
    return json({ removed: true });
  } catch (err) {
    console.error("cabinet delete failed", err instanceof Error ? err.message : err);
    return apiError("Could not remove that medicine.", 503);
  }
}
