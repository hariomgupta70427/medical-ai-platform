import { query } from "@/lib/db";

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * Fixed-window token bucket persisted in Turso, so it survives serverless
 * instances. Used on every AI and auth route to protect shared org quota.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = Math.floor(Date.now() / 1000);
  try {
    // A single upsert: parallel requests cannot all read the same old count.
    const rows = await query<{ window_start: number; count: number }>(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN ? - rate_limits.window_start >= ? THEN 1 ELSE rate_limits.count + 1 END,
         window_start = CASE WHEN ? - rate_limits.window_start >= ? THEN ? ELSE rate_limits.window_start END
       RETURNING window_start, count`,
      [key, now, now, windowSeconds, now, windowSeconds, now]
    );
    const row = rows[0];
    const count = Number(row?.count ?? 1);
    if (count > limit) {
      return {
        ok: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, windowSeconds - (now - Number(row?.window_start ?? now))),
      };
    }
    return { ok: true, remaining: limit - count, retryAfterSeconds: 0 };
  } catch {
    // Never let the limiter itself take the app down. Fail open, log nothing
    // user-specific.
    return { ok: true, remaining: limit, retryAfterSeconds: 0 };
  }
}
