import { randomUUID } from "node:crypto";
import { createSession, publicUser } from "@/lib/auth";
import { apiError, isSameOrigin, isValidEmail, json, readJson, safeText } from "@/lib/api";
import { execute, nowIso, query } from "@/lib/db";
import { hashPassword, passwordProblem } from "@/lib/password";
import { checkRateLimit } from "@/lib/rate-limit";
import { isLocale } from "@/lib/i18n";

export const runtime = "nodejs";

type Body = { name?: string; email?: string; password?: string; locale?: string };

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = await checkRateLimit(`signup:${ip}`, 8, 15 * 60);
  if (!limit.ok) return apiError("Too many attempts. Please try again later.", 429);

  const body = await readJson<Body>(req);
  if (!body) return apiError("Invalid request body");

  const name = safeText(body.name, 80);
  const email = safeText(body.email, 254).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!name || name.length < 2) return apiError("Please enter your name.");
  if (!isValidEmail(email)) return apiError("Please enter a valid email address.");
  const pwProblem = passwordProblem(password);
  if (pwProblem) return apiError(pwProblem);

  try {
    const existing = await query<{ id: string }>("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
    if (existing.length) return apiError("An account with that email already exists.", 409, "EMAIL_EXISTS");

    const id = randomUUID();
    const now = nowIso();
    const passwordHash = await hashPassword(password);
    const locale = isLocale(body.locale) ? body.locale : "en";

    await execute(
      `INSERT INTO users (id, email, name, password_hash, locale, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, email, name, passwordHash, locale, now, now]
    );

    await createSession(id);

    return json({
      user: publicUser({ id, email, name, locale, created_at: now }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/unique|constraint/i.test(message)) {
      return apiError("An account with that email already exists.", 409, "EMAIL_EXISTS");
    }
    console.error("signup failed", err);
    return apiError("Could not create the account. Please try again.", 500);
  }
}
