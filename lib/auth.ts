import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { execute, nowIso, query } from "@/lib/db";

export const SESSION_COOKIE = "mediai_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  locale: string;
  created_at: string;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function sessionExpiry(): Date {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

export async function createSession(userId: string): Promise<void> {
  const id = randomUUID();
  const token = randomBytes(32).toString("hex");
  const expiresAt = sessionExpiry().toISOString();

  await execute(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, userId, hashToken(token), expiresAt, nowIso()]
  );

  cookies().set({
    name: SESSION_COOKIE,
    value: `${id}.${token}`,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroyCurrentSession(): Promise<void> {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (raw) {
    const [id] = raw.split(".");
    if (id) {
      await execute("DELETE FROM sessions WHERE id = ?", [id]).catch(() => undefined);
    }
  }
  cookies().set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [id, token] = raw.split(".");
  if (!id || !token) return null;

  const rows = await query<SessionUser & { expires_at: string }>(
    `SELECT u.id, u.email, u.name, u.locale, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.token_hash = ?
      LIMIT 1`,
    [id, hashToken(token)]
  ).catch(() => []);

  const row = rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await execute("DELETE FROM sessions WHERE id = ?", [id]).catch(() => undefined);
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    locale: row.locale,
    created_at: row.created_at,
  };
}

export async function requireUser(returnTo?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    const next = returnTo ? `?next=${encodeURIComponent(returnTo)}` : "";
    redirect(`/login${next}`);
  }
  return user;
}

export function publicUser(user: SessionUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    locale: user.locale,
    createdAt: user.created_at,
  };
}
