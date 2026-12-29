import { z } from "zod";
import { cookies } from "next/headers";
import { apiError, isSameOrigin, json, readJson } from "@/lib/api";
import { createSession, getSessionUser, publicUser, SESSION_COOKIE } from "@/lib/auth";
import { execute, nowIso, query } from "@/lib/db";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";
import { isLocale } from "@/lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  locale: z.string().optional(),
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().max(200).optional(),
});

const DeleteSchema = z.object({
  email: z.string().trim().min(3).max(254),
});

export async function PATCH(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to manage your account.", 401, "AUTH_REQUIRED");

  const parsed = PatchSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("That change could not be saved.");
  const body = parsed.data;

  try {
    if (body.newPassword) {
      const rows = await query<{ password_hash: string | null }>(
        "SELECT password_hash FROM users WHERE id = ? LIMIT 1",
        [user.id]
      );
      const stored = rows[0]?.password_hash ?? null;
      const current = body.currentPassword ?? "";
      // Google-only accounts have no password yet; the signed-in user may set one.
      const valid = stored ? await verifyPassword(current, stored) : true;
      if (!valid) return apiError("Your current password is incorrect.", 403, "BAD_PASSWORD");

      const problem = passwordProblem(body.newPassword);
      if (problem) return apiError(problem);

      const hash = await hashPassword(body.newPassword);
      await execute("UPDATE users SET password_hash = ?, last_seen_at = ? WHERE id = ?", [
        hash,
        nowIso(),
        user.id,
      ]);

      // Rotate every session on password change, then issue a fresh one.
      await execute("DELETE FROM sessions WHERE user_id = ?", [user.id]);
      await createSession(user.id);
    }

    if (body.name || body.locale) {
      const name = body.name ?? user.name;
      const locale = isLocale(body.locale) ? body.locale : user.locale;
      await execute("UPDATE users SET name = ?, locale = ?, last_seen_at = ? WHERE id = ?", [
        name,
        locale,
        nowIso(),
        user.id,
      ]);
    }

    return json({
      user: publicUser({
        ...user,
        name: body.name ?? user.name,
        locale: isLocale(body.locale) ? body.locale : user.locale,
      }),
      passwordChanged: Boolean(body.newPassword),
    });
  } catch (err) {
    console.error("account update failed", err instanceof Error ? err.message : err);
    return apiError("Could not save that change.", 503);
  }
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const user = await getSessionUser();
  if (!user) return apiError("Sign in to delete your account.", 401, "AUTH_REQUIRED");

  const parsed = DeleteSchema.safeParse(await readJson<unknown>(req));
  if (!parsed.success) return apiError("Type your email to confirm.");

  if (parsed.data.email.toLowerCase() !== user.email.toLowerCase()) {
    return apiError("That email does not match the account.", 403, "EMAIL_MISMATCH");
  }

  try {
    // Hard delete, every table, scoped by user_id. No soft-delete leftovers.
    await execute("DELETE FROM messages WHERE user_id = ?", [user.id]);
    await execute("DELETE FROM conversations WHERE user_id = ?", [user.id]);
    await execute("DELETE FROM triage_records WHERE user_id = ?", [user.id]);
    await execute("DELETE FROM saved_articles WHERE user_id = ?", [user.id]);
    await execute("DELETE FROM reminders WHERE user_id = ?", [user.id]);
    await execute("DELETE FROM cabinet_items WHERE user_id = ?", [user.id]);
    await execute("DELETE FROM sessions WHERE user_id = ?", [user.id]);
    await execute("DELETE FROM users WHERE id = ?", [user.id]);

    cookies().set({
      name: SESSION_COOKIE,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });

    return json({ deleted: true });
  } catch (err) {
    console.error("account delete failed", err instanceof Error ? err.message : err);
    return apiError("Could not delete the account right now.", 503);
  }
}
