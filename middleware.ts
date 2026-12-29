import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/library", "/cabinet", "/reminders", "/settings", "/chats"];

/**
 * Cookie presence check only — it is a redirect optimisation, not the auth
 * boundary. Every protected page and API route re-validates the session
 * server-side against Turso.
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const needsAuth =
    PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    /^\/chat\/[^/]+$/.test(pathname);

  if (!needsAuth) return NextResponse.next();

  const token = req.cookies.get("mediai_session")?.value;
  if (token) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/library/:path*",
    "/cabinet/:path*",
    "/reminders/:path*",
    "/settings/:path*",
    "/chats/:path*",
    "/chat/:path+",
  ],
};
