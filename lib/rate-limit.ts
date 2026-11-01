import { execute, query } from "@/lib/db";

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
    const rows = await query<{ window_start: number; count: number }>(
      "SELECT window_start, count FROM rate_limits WHERE key = ? LIMIT 1",
      [key]
    );
    const row = rows[0];

    if (!row || now - Number(row.window_start) >= windowSeconds) {
      await execute(
        `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
         ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, count = 1`,
        [key, now]
      );
      return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
    }

    const count = Number(row.count);
    if (count >= limit) {
      return {
        ok: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, windowSeconds - (now - Number(row.window_start))),
      };
    }

    await execute("UPDATE rate_limits SET count = count + 1 WHERE key = ?", [key]);
    return { ok: true, remaining: limit - count - 1, retryAfterSeconds: 0 };
  } catch {
    // Never let the limiter itself take the app down. Fail open, log nothing
    // user-specific.
    return { ok: true, remaining: limit, retryAfterSeconds: 0 };
  }
}
