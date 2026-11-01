import { apiError, getClientIp, json, safeText } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { getDrugDetail, getDrugSummary, searchCompounds } from "@/lib/pubchem";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public drug lookup. Real PubChem data only; a miss returns drug: null. */
export async function GET(req: Request) {
  const ip = getClientIp(req);
  const limit = await checkRateLimit(`pubchem:${ip}`, 90, 60);
  if (!limit.ok) return apiError("Too many lookups. Please wait a moment.", 429, "SLOW_DOWN");

  const params = new URL(req.url).searchParams;
  const name = safeText(params.get("name"), 120);
  const q = safeText(params.get("q"), 120);
  const detail = params.get("detail") === "1";

  try {
    if (name) {
      const drug = detail ? await getDrugDetail(name) : await getDrugSummary(name);
      return json({ drug });
    }

    if (q) {
      if (q.length < 2) return json({ results: [] });
      const results = await searchCompounds(q, 8);
      return json({ results });
    }

    return apiError("Provide a search term or a drug name.");
  } catch (err) {
    console.error("pubchem lookup failed", err instanceof Error ? err.message : err);
    return apiError("The drug database is temporarily unavailable.", 503, "UNAVAILABLE");
  }
}
