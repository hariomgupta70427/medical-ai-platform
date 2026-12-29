/**
 * Arithmetic over properties PubChem already computed — nothing here predicts,
 * models or estimates anything.
 *
 * Two kinds of thing live in this file:
 *  1. Differences between two compounds' PubChem property rows.
 *  2. Published rule-of-thumb filters (Lipinski's rule of five, the Veber
 *     criteria) evaluated against those same rows.
 *
 * A rule result is a statement about the arithmetic, never about safety,
 * efficacy, or whether a compound works as a medicine. Callers must present it
 * that way.
 */

import type { CompoundProperties } from "@/lib/pubchem";

export type NumericPropertyId =
  | "molecularWeight"
  | "xlogp"
  | "tpsa"
  | "hBondDonors"
  | "hBondAcceptors"
  | "rotatableBonds"
  | "complexity"
  | "heavyAtoms"
  | "charge";

export type TextPropertyId = "formula" | "inchiKey" | "smiles";

export type PropertySpec =
  | { id: NumericPropertyId; kind: "number"; labelKey: string; unit: string | null; decimals: number }
  | { id: TextPropertyId; kind: "text"; labelKey: string; mono: boolean };

/**
 * Display order. Every label is one of PubChem's own computed properties; the
 * UI says so once, above the table.
 */
export const PROPERTY_SPECS: readonly PropertySpec[] = [
  { id: "formula", kind: "text", labelKey: "analog.prop.formula", mono: true },
  { id: "molecularWeight", kind: "number", labelKey: "analog.prop.weight", unit: "g/mol", decimals: 2 },
  { id: "xlogp", kind: "number", labelKey: "analog.prop.xlogp", unit: null, decimals: 1 },
  { id: "tpsa", kind: "number", labelKey: "analog.prop.tpsa", unit: "Å²", decimals: 1 },
  { id: "hBondDonors", kind: "number", labelKey: "analog.prop.hbd", unit: null, decimals: 0 },
  { id: "hBondAcceptors", kind: "number", labelKey: "analog.prop.hba", unit: null, decimals: 0 },
  { id: "rotatableBonds", kind: "number", labelKey: "analog.prop.rotatable", unit: null, decimals: 0 },
  { id: "complexity", kind: "number", labelKey: "analog.prop.complexity", unit: null, decimals: 0 },
  { id: "heavyAtoms", kind: "number", labelKey: "analog.prop.heavyAtoms", unit: null, decimals: 0 },
  { id: "charge", kind: "number", labelKey: "analog.prop.charge", unit: null, decimals: 0 },
  { id: "inchiKey", kind: "text", labelKey: "analog.prop.inchikey", mono: true },
  { id: "smiles", kind: "text", labelKey: "analog.prop.smiles", mono: true },
] as const;

/** The short set shown on an analog card before the full table is opened. */
export const HEADLINE_PROPERTY_IDS: readonly NumericPropertyId[] = [
  "molecularWeight",
  "xlogp",
  "tpsa",
  "hBondDonors",
  "hBondAcceptors",
  "rotatableBonds",
];

export function formatNumber(value: number, decimals: number): string {
  // toFixed then strip trailing zeros: 180.16, 1.2, 63.6, 212.
  const fixed = value.toFixed(decimals);
  return decimals > 0 ? fixed.replace(/\.?0+$/, "") : fixed;
}

function formatSigned(value: number, decimals: number): string {
  const text = formatNumber(Math.abs(value), decimals);
  if (value > 0) return `+${text}`;
  if (value < 0) return `-${text}`;
  return "0";
}

export type PropertyDelta = {
  spec: PropertySpec;
  /** Formatted for display, or null when PubChem returned no value. */
  parentText: string | null;
  analogText: string | null;
  /** Numeric difference (analog - parent), only when both sides are numbers. */
  delta: number | null;
  deltaText: string | null;
  direction: "higher" | "lower" | "same" | "unknown";
};

function valueOf(props: CompoundProperties, spec: PropertySpec): number | string | null {
  return spec.kind === "number" ? props[spec.id] : props[spec.id];
}

function textOf(value: number | string | null, spec: PropertySpec): string | null {
  if (value === null) return null;
  if (typeof value === "number") {
    return spec.kind === "number" ? formatNumber(value, spec.decimals) : String(value);
  }
  return value;
}

/**
 * Every listed property for one analog against the parent compound: what each
 * side is, and the direction and size of the difference where both sides have
 * a number.
 */
export function compareProperties(
  parent: CompoundProperties | null,
  analog: CompoundProperties,
  specs: readonly PropertySpec[] = PROPERTY_SPECS
): PropertyDelta[] {
  return specs.map((spec) => {
    const parentValue = parent ? valueOf(parent, spec) : null;
    const analogValue = valueOf(analog, spec);
    const parentText = textOf(parentValue, spec);
    const analogText = textOf(analogValue, spec);

    let delta: number | null = null;
    let deltaText: string | null = null;
    let direction: PropertyDelta["direction"] = "unknown";

    if (typeof parentValue === "number" && typeof analogValue === "number") {
      delta = analogValue - parentValue;
      const decimals = spec.kind === "number" ? spec.decimals : 0;
      // Round before comparing so 63.6 vs 63.6 never shows as a difference.
      const rounded = Number(delta.toFixed(decimals));
      delta = rounded;
      if (rounded === 0) {
        direction = "same";
      } else {
        direction = rounded > 0 ? "higher" : "lower";
        deltaText = formatSigned(rounded, decimals);
      }
    } else if (parentText !== null && analogText !== null) {
      direction = parentText === analogText ? "same" : "unknown";
    }

    return { spec, parentText, analogText, delta, deltaText, direction };
  });
}

/** The headline differences, with the ones that actually differ first. */
export function headlineDeltas(
  parent: CompoundProperties | null,
  analog: CompoundProperties
): PropertyDelta[] {
  const specs = PROPERTY_SPECS.filter(
    (spec): spec is Extract<PropertySpec, { kind: "number" }> =>
      spec.kind === "number" && (HEADLINE_PROPERTY_IDS as readonly string[]).includes(spec.id)
  );
  const deltas = compareProperties(parent, analog, specs);
  const rank = (d: PropertyDelta) =>
    d.direction === "higher" || d.direction === "lower" ? 0 : d.direction === "same" ? 1 : 2;
  return [...deltas].sort((a, b) => rank(a) - rank(b));
}

/* ---------------------------------------------------------------------- */
/* Published rule-of-thumb filters                                          */
/* ---------------------------------------------------------------------- */

export type RuleCheck = {
  id: string;
  labelKey: string;
  /** The published cut-off, written as arithmetic. */
  limitText: string;
  /** PubChem's value, formatted — null when PubChem returned none. */
  valueText: string | null;
  /** null means "cannot be evaluated", never "fails". */
  pass: boolean | null;
};

export type RuleSet = {
  id: "lipinski" | "veber";
  nameKey: string;
  /** Who published the rule, for the UI to print verbatim. */
  citation: string;
  checks: RuleCheck[];
  passed: number;
  failed: number;
  unknown: number;
};

function check(
  id: string,
  labelKey: string,
  value: number | null,
  limit: number,
  decimals: number
): RuleCheck {
  return {
    id,
    labelKey,
    limitText: `≤ ${formatNumber(limit, decimals)}`,
    valueText: value === null ? null : formatNumber(value, decimals),
    pass: value === null ? null : value <= limit,
  };
}

function tally(id: RuleSet["id"], nameKey: string, citation: string, checks: RuleCheck[]): RuleSet {
  return {
    id,
    nameKey,
    citation,
    checks,
    passed: checks.filter((c) => c.pass === true).length,
    failed: checks.filter((c) => c.pass === false).length,
    unknown: checks.filter((c) => c.pass === null).length,
  };
}

/**
 * Lipinski's rule of five and the Veber criteria, evaluated against PubChem's
 * numbers. Both are medicinal-chemistry filters for orally absorbed small
 * molecules; plenty of approved medicines fail them. Nothing here is a claim
 * about any medicine.
 */
export function drugLikeness(props: CompoundProperties): RuleSet[] {
  const lipinski = tally(
    "lipinski",
    "analog.rule.lipinski",
    "Lipinski et al., Advanced Drug Delivery Reviews, 1997",
    [
      check("mw", "analog.prop.weight", props.molecularWeight, 500, 2),
      check("xlogp", "analog.prop.xlogp", props.xlogp, 5, 1),
      check("hbd", "analog.prop.hbd", props.hBondDonors, 5, 0),
      check("hba", "analog.prop.hba", props.hBondAcceptors, 10, 0),
    ]
  );

  const veber = tally("veber", "analog.rule.veber", "Veber et al., Journal of Medicinal Chemistry, 2002", [
    check("rotatable", "analog.prop.rotatable", props.rotatableBonds, 10, 0),
    check("tpsa", "analog.prop.tpsa", props.tpsa, 140, 1),
  ]);

  return [lipinski, veber];
}
