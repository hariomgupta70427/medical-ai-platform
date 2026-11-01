import { apiError, getClientIp, json, safeText } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { getDrugByCid, getDrugDetail } from "@/lib/pubchem";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Structure endpoint. Returns the parsed PubChem 3D record when it exists and
 * `molecule: null` when it does not — the UI then shows the honest 2D image
 * instead of a fabricated model.
 */
export async function GET(req: Request) {
  const ip = getClientIp(req);
  const limit = await checkRateLimit(`molecule:${ip}`, 90, 60);
  if (!limit.ok) return apiError("Too many requests. Please wait a moment.", 429);

  const params = new URL(req.url).searchParams;
  const name = safeText(params.get("name"), 120);
  const cidParam = safeText(params.get("cid"), 20);
  const cid = cidParam ? Number.parseInt(cidParam, 10) : null;

  try {
    const drug = cid && Number.isFinite(cid)
      ? await getDrugByCid(cid, name || undefined)
      : name
        ? await getDrugDetail(name)
        : null;

    if (!drug) return json({ drug: null, molecule: null });

    return json({
      drug: {
        cid: drug.cid,
        name: drug.name,
        title: drug.title,
        formula: drug.formula,
        weight: drug.weight,
        image2d: drug.image2d,
        pubchemUrl: drug.pubchemUrl,
      },
      molecule: drug.molecule3d,
    });
  } catch (err) {
    console.error("molecule lookup failed", err instanceof Error ? err.message : err);
    return apiError("The structure database is temporarily unavailable.", 503);
  }
}
