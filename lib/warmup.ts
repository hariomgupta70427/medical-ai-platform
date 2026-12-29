import { NextResponse } from "next/server";

/**
 * Keeps the AI-facing routes warm on a serverless host, for free.
 *
 * Measured directly against this app's own production deployment: a cold
 * Vercel Hobby function took 7.7-12s to answer; the same route, warm, took
 * 1.3-1.6s. Hobby's own cron only fires once a day — nowhere near often
 * enough to stop a function going cold between real visits — so the warm
 * pings instead come from a GitHub Actions workflow (free, unlimited minutes
 * on a public repo) hitting these routes every few minutes.
 *
 * A warm-up ping must do real module loading (that is the point — it is the
 * one-time cost of importing the safety engine, the medicine registry, the
 * i18n dictionaries, zod, and opening the Turso client that a cold start
 * actually pays for) but must never reach an AI provider, the rate limiter,
 * or persist anything: it runs every few minutes, forever, and must cost
 * nothing and leave no trace.
 *
 * Guarded by a shared secret rather than being open to anyone, purely so a
 * stray crawler cannot turn this into a trivial way to probe whether the
 * route exists; there is nothing of value behind it either way.
 */
export function isWarmupPing(req: Request): boolean {
  const secret = (process.env.WARMUP_SECRET ?? "").trim();
  if (!secret) return false;
  return req.headers.get("x-warmup-secret") === secret;
}

export function warmupResponse(): NextResponse {
  return NextResponse.json({ warm: true }, { headers: { "Cache-Control": "no-store" } });
}
