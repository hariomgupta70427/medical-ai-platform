import { apiError, getClientIp, json, safeText } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { getArticle, searchArticles } from "@/lib/europepmc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Open-access literature search + single-record lookup (Europe PMC). */
export async function GET(req: Request) {
  const ip = getClientIp(req);
  const limit = await checkRateLimit(`articles:${ip}`, 60, 60);
  if (!limit.ok) return apiError("Too many searches. Please wait a moment.", 429);

  const params = new URL(req.url).searchParams;
  const id = safeText(params.get("id"), 80);
  const q = safeText(params.get("q"), 200);

  try {
    if (id) {
      const article = await getArticle(id);
      return json({ article });
    }

    if (q.length < 2) return json({ articles: [], hitCount: 0 });
    const result = await searchArticles(q, { pageSize: 18, openAccessOnly: true });
    return json(result);
  } catch (err) {
    console.error("article search failed", err instanceof Error ? err.message : err);
    return apiError("The literature search is temporarily unavailable.", 503);
  }
}
