import { apiError, json } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { dayKey, query } from "@/lib/db";
import { buildLegs } from "@/lib/ai/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Aggregate capacity only. Provider names, models and per-provider budgets
 * stay server-side; the dashboard shows a single honest health signal.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiError("Sign in to see usage.", 401, "AUTH_REQUIRED");

  try {
    const legs = buildLegs();
    const budget = legs.reduce((sum, leg) => sum + leg.dailyCap, 0);

    const rows = await query<{ requests: number; tokens: number }>(
      "SELECT COALESCE(SUM(requests), 0) AS requests, COALESCE(SUM(tokens), 0) AS tokens FROM quota_ledger WHERE day = ?",
      [dayKey()]
    );
    const used = Number(rows[0]?.requests ?? 0);
    const tokens = Number(rows[0]?.tokens ?? 0);

    const mine = await query<{ count: number }>(
      "SELECT COUNT(*) AS count FROM messages WHERE user_id = ? AND role = 'assistant' AND created_at >= ?",
      [user.id, `${dayKey()}T00:00:00`]
    );

    const percent = budget > 0 ? Math.min(100, Math.round((used / budget) * 100)) : 0;
    const status = percent >= 95 ? "limited" : percent >= 70 ? "busy" : "healthy";

    return json({
      day: dayKey(),
      requests: used,
      tokens,
      budget,
      percent,
      status,
      yourRequestsToday: Number(mine[0]?.count ?? 0),
    });
  } catch (err) {
    console.error("quota read failed", err instanceof Error ? err.message : err);
    return apiError("Usage is temporarily unavailable.", 503);
  }
}
