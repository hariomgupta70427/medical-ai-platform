import { apiError, getClientIp, json, safeText } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { getInteractionSections } from "@/lib/openfda";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOTE =
  "These are label sections from the US FDA, shown one drug at a time. They are not a pairwise interaction checker and cannot tell you whether two specific medicines are safe together. Ask a pharmacist or doctor before combining medicines.";

/** Label-based interaction reading. Deliberately not a pairwise checker. */
export async function GET(req: Request) {
  const ip = getClientIp(req);
  const limit = await checkRateLimit(`interactions:${ip}`, 30, 60);
  if (!limit.ok) return apiError("Too many requests. Please wait a moment.", 429);

  const params = new URL(req.url).searchParams;
  const raw = safeText(params.get("drugs"), 240);
  const names = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  if (!names.length) return apiError("Add at least one medicine name.");

  try {
    const drugs = await Promise.all(names.map((name) => getInteractionSections(name)));
    return json({ drugs, note: NOTE });
  } catch (err) {
    console.error("interaction lookup failed", err instanceof Error ? err.message : err);
    return apiError("The label database is temporarily unavailable.", 503);
  }
}
