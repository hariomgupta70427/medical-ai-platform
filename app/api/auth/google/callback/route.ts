import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { execute, nowIso, query } from "@/lib/db";
import { appOrigin } from "@/lib/app-origin";
import { safeNext } from "@/lib/safe-next";

export const runtime = "nodejs";

type GoogleUser = { sub: string; email?: string; name?: string; email_verified?: boolean };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const providerError = url.searchParams.get("error");
  const savedState = cookies().get("mediai_oauth_state")?.value;
  const savedNext = cookies().get("mediai_oauth_next")?.value;
  const origin = appOrigin(req);

  cookies().set({ name: "mediai_oauth_state", value: "", path: "/", maxAge: 0 });
  cookies().set({ name: "mediai_oauth_next", value: "", path: "/", maxAge: 0 });

  // Google sends ?error=access_denied when the user cancels the consent screen.
  if (providerError) {
    return NextResponse.redirect(`${origin}/login?error=google_denied`);
  }

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${origin}/login?error=google_state`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/login?error=google_unavailable`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) return NextResponse.redirect(`${origin}/login?error=google_exchange`);
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) return NextResponse.redirect(`${origin}/login?error=google_exchange`);

    const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!infoRes.ok) return NextResponse.redirect(`${origin}/login?error=google_userinfo`);
    const info = (await infoRes.json()) as GoogleUser;

    if (!info.email || info.email_verified !== true) {
      return NextResponse.redirect(`${origin}/login?error=google_email`);
    }

    const email = info.email.toLowerCase();
    const rows = await query<{ id: string; password_hash: string | null }>(
      "SELECT id, password_hash FROM users WHERE email = ? LIMIT 1",
      [email]
    );
    let userId = rows[0]?.id;

    if (!userId) {
      userId = randomUUID();
      const now = nowIso();
      await execute(
        `INSERT INTO users (id, email, name, password_hash, locale, created_at, last_seen_at)
         VALUES (?, ?, ?, NULL, 'en', ?, ?)`,
        [userId, email, info.name?.slice(0, 80) || email.split("@")[0], now, now]
      );
    } else {
      // Email sign-up is not verified, so a password on this account may have
      // been set by someone who does not own the address. Google has now proved
      // ownership: drop that password and every session it opened.
      if (rows[0]?.password_hash) {
        await execute("UPDATE users SET password_hash = NULL WHERE id = ?", [userId]);
        await execute("DELETE FROM sessions WHERE user_id = ?", [userId]);
      }
      await execute("UPDATE users SET last_seen_at = ? WHERE id = ?", [nowIso(), userId]);
    }

    await createSession(userId);
    return NextResponse.redirect(`${origin}${safeNext(savedNext)}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=google_failed`);
  }
}
