import { createSession, publicUser } from "@/lib/auth";
import { apiError, isSameOrigin, isValidEmail, json, readJson, safeText } from "@/lib/api";
import { execute, nowIso, query } from "@/lib/db";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/password";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

type Body = { email?: string; password?: string };

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  password_hash: string | null;
  locale: string;
  created_at: string;
};

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = await checkRateLimit(`login:${ip}`, 12, 15 * 60);
  if (!limit.ok) return apiError("Too many attempts. Please try again later.", 429);

  const body = await readJson<Body>(req);
  if (!body) return apiError("Invalid request body");

  const email = safeText(body.email, 254).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  if (!isValidEmail(email) || !password) {
    return apiError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
  }

  // Per-account throttle as well: an attacker can rotate addresses.
  const accountLimit = await checkRateLimit(`login-email:${email}`, 20, 15 * 60);
  if (!accountLimit.ok) return apiError("Too many attempts. Please try again later.", 429);

  try {
    const rows = await query<UserRow>(
      `SELECT id, email, name, password_hash, locale, created_at FROM users WHERE email = ? LIMIT 1`,
      [email]
    );
    const user = rows[0];
    const valid = user ? await verifyPassword(password, user.password_hash) : false;
    if (!user || !valid) {
      return apiError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
    }

    await createSession(user.id);
    await execute("UPDATE users SET last_seen_at = ? WHERE id = ?", [nowIso(), user.id]);

    // The password is in hand and already proven correct, so this is the one
    // moment an older, weaker hash can be upgraded without asking anyone to
    // reset anything. A failure here must never fail the sign-in.
    if (needsRehash(user.password_hash)) {
      try {
        const upgraded = await hashPassword(password);
        await execute("UPDATE users SET password_hash = ? WHERE id = ?", [upgraded, user.id]);
      } catch (err) {
        console.warn("password rehash skipped", err instanceof Error ? err.name : "unknown");
      }
    }

    return json({
      user: publicUser({
        id: user.id,
        email: user.email,
        name: user.name,
        locale: user.locale,
        created_at: user.created_at,
      }),
    });
  } catch (err) {
    console.error("login failed", err instanceof Error ? err.message : err);
    return apiError("Could not sign in. Please try again.", 500);
  }
}
