/**
 * openFDA client (US FDA, public domain).
 *
 * Honesty rules baked in:
 *  - A label is the US label, not Indian prescribing information.
 *  - FAERS adverse-event counts are reports, not proof of causation.
 *  - Label sections are not a pairwise interaction database.
 */

const BASE = "https://api.fda.gov/drug";

function keyParam(): string {
  const key = process.env.OPENFDA_API_KEY;
  return key ? `&api_key=${encodeURIComponent(key)}` : "";
}

/** openFDA could not be reached; this is not the same as "no records". */
export class FdaUnavailable extends Error {}

/** openFDA answers 404 when a search matches nothing. */
async function fdaFetch(path: string, revalidate = 86_400): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}${keyParam()}`, {
      headers: { Accept: "application/json" },
      next: { revalidate },
      signal: AbortSignal.timeout(9_000),
    });
  } catch {
    throw new FdaUnavailable("openFDA unreachable");
  }
  if (!res.ok && res.status !== 404) throw new FdaUnavailable(`openFDA ${res.status}`);
  return res;
}

export type LabelSections = {
  brandName: string | null;
  genericName: string | null;
  manufacturer: string | null;
  effectiveTime: string | null;
  indications: string | null;
  dosage: string | null;
  warnings: string | null;
  boxedWarning: string | null;
  interactions: string | null;
  contraindications: string | null;
  adverseReactions: string | null;
  doNotUse: string | null;
  purpose: string | null;
  activeIngredient: string | null;
};

export type Recall = {
  recallingFirm: string | null;
  productDescription: string | null;
  classification: string | null;
  reason: string | null;
  reportDate: string | null;
  status: string | null;
  distribution: string | null;
};

export type AdverseReaction = { term: string; count: number };

type FdaLabelResult = Record<string, unknown> & {
  openfda?: {
    brand_name?: string[];
    generic_name?: string[];
    manufacturer_name?: string[];
  };
  effective_time?: string;
};

function firstText(value: unknown): string | null {
  if (Array.isArray(value)) {
    const joined = value.filter((v) => typeof v === "string" && v.trim()).join("\n\n");
    return joined.trim() || null;
  }
  if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}

function firstValue(value: unknown): string | null {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : null;
  return typeof value === "string" ? value : null;
}

async function queryLabel(search: string): Promise<FdaLabelResult | null> {
  const res = await fdaFetch(`label.json?search=${encodeURIComponent(search)}&limit=1`);
  if (!res.ok) return null;
  const data = (await res.json()) as { results?: FdaLabelResult[] };
  return data.results?.[0] ?? null;
}

export async function getLabel(drugName: string): Promise<LabelSections | null> {
  const name = drugName.trim().replace(/["\\]/g, "").slice(0, 80);
  if (!name) return null;

  let result = await queryLabel(`openfda.generic_name:"${name}"`);
  if (!result) result = await queryLabel(`openfda.brand_name:"${name}"`);
  if (!result) result = await queryLabel(`openfda.substance_name:"${name}"`);
  if (!result) return null;

  return {
    brandName: firstValue(result.openfda?.brand_name),
    genericName: firstValue(result.openfda?.generic_name),
    manufacturer: firstValue(result.openfda?.manufacturer_name),
    effectiveTime: firstText(result.effective_time),
    indications: firstText(result.indications_and_usage),
    dosage: firstText(result.dosage_and_administration),
    warnings: firstText(result.warnings) ?? firstText(result.warnings_and_cautions),
    boxedWarning: firstText(result.boxed_warning),
    interactions: firstText(result.drug_interactions),
    contraindications: firstText(result.contraindications),
    adverseReactions: firstText(result.adverse_reactions),
    doNotUse: firstText(result.do_not_use),
    purpose: firstText(result.purpose),
    activeIngredient: firstText(result.active_ingredient),
  };
}

export async function getRecalls(drugName: string, limit = 5): Promise<Recall[]> {
  const name = drugName.trim().replace(/["\\]/g, "").slice(0, 80);
  if (!name) return [];

  const searches = [
    `openfda.generic_name:"${name}"`,
    `openfda.brand_name:"${name}"`,
    `product_description:"${name}"`,
  ];

  for (const search of searches) {
    {
      const res = await fdaFetch(
        `enforcement.json?search=${encodeURIComponent(search)}&limit=${limit}&sort=report_date:desc`
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { results?: Record<string, unknown>[] };
      if (!data.results?.length) continue;
      return data.results.map((r) => ({
        recallingFirm: firstValue(r.recalling_firm),
        productDescription: firstValue(r.product_description),
        classification: firstValue(r.classification),
        reason: firstValue(r.reason_for_recall),
        reportDate: firstValue(r.report_date),
        status: firstValue(r.status),
        distribution: firstValue(r.distribution_pattern),
      }));
    }
  }
  return [];
}

export async function getAdverseReactions(drugName: string, limit = 8): Promise<AdverseReaction[]> {
  const name = drugName.trim().replace(/["\\]/g, "").slice(0, 80);
  if (!name) return [];

  const searches = [
    `patient.drug.medicinalproduct:"${name}"`,
    `patient.drug.openfda.generic_name:"${name}"`,
    `patient.drug.openfda.brand_name:"${name}"`,
  ];

  for (const search of searches) {
    {
      const res = await fdaFetch(
        `event.json?search=${encodeURIComponent(search)}&count=patient.reaction.reactionmeddrapt.exact&limit=${limit}`
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { results?: { term?: string; count?: number }[] };
      if (!data.results?.length) continue;
      return data.results
        .filter((r) => r.term)
        .map((r) => ({ term: String(r.term), count: Number(r.count ?? 0) }));
    }
  }
  return [];
}

export type InteractionSections = {
  name: string;
  found: boolean;
  brandName: string | null;
  genericName: string | null;
  interactions: string | null;
  warnings: string | null;
  boxedWarning: string | null;
  contraindications: string | null;
};

export async function getInteractionSections(drugName: string): Promise<InteractionSections> {
  const label = await getLabel(drugName);
  if (!label) {
    return {
      name: drugName,
      found: false,
      brandName: null,
      genericName: null,
      interactions: null,
      warnings: null,
      boxedWarning: null,
      contraindications: null,
    };
  }
  return {
    name: drugName,
    found: true,
    brandName: label.brandName,
    genericName: label.genericName,
    interactions: label.interactions,
    warnings: label.warnings,
    boxedWarning: label.boxedWarning,
    contraindications: label.contraindications,
  };
}
