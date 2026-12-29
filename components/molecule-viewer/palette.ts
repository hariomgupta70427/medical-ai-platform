// Element palette for the molecule viewer. Pure data + pure functions: this
// module is imported by the 2D fallback (which ships in the main bundle) as
// well as by the 3D scene, so it must never import three.
//
// Two colour ramps per element rather than one. The usual CPK convention puts
// carbon at near-black, which disappears against a dark card; the dark ramp
// lifts carbon and hydrogen into light greys while keeping the hue identity of
// the coloured heteroatoms (teal nitrogen, red oxygen, yellow sulfur …) so a
// reader who knows the convention still reads the structure correctly.

export type ElementStyle = {
  /** Ball radius in the same Angstrom-ish display units as the coordinates. */
  radius: number;
  light: string;
  dark: string;
};

const ELEMENTS: Record<string, ElementStyle> = {
  H: { radius: 0.13, light: "#9fa6ae", dark: "#e4eaef" },
  C: { radius: 0.34, light: "#2f343b", dark: "#c2cbd4" },
  N: { radius: 0.31, light: "#1d7a78", dark: "#45c2bb" },
  O: { radius: 0.3, light: "#c2402e", dark: "#f0735c" },
  F: { radius: 0.26, light: "#3f8f5c", dark: "#78d48c" },
  P: { radius: 0.37, light: "#c2711f", dark: "#f0a05c" },
  S: { radius: 0.36, light: "#b08512", dark: "#e8c257" },
  Cl: { radius: 0.33, light: "#3d8a3d", dark: "#7cd47c" },
  Br: { radius: 0.37, light: "#8a4a2a", dark: "#d08a62" },
  I: { radius: 0.4, light: "#6b3fa0", dark: "#b48ae0" },
  B: { radius: 0.32, light: "#a87c6a", dark: "#d9a894" },
  Si: { radius: 0.37, light: "#7b7f86", dark: "#b4bac2" },
  Se: { radius: 0.37, light: "#8a6a12", dark: "#d4b45c" },
  Li: { radius: 0.3, light: "#6b58c4", dark: "#a596ee" },
  Na: { radius: 0.36, light: "#6b58c4", dark: "#a596ee" },
  K: { radius: 0.4, light: "#6b58c4", dark: "#a596ee" },
  Mg: { radius: 0.34, light: "#2f7d4f", dark: "#6fc08f" },
  Ca: { radius: 0.38, light: "#2f7d4f", dark: "#6fc08f" },
  Fe: { radius: 0.36, light: "#b05a1f", dark: "#e08a4a" },
  Zn: { radius: 0.35, light: "#5f7d8c", dark: "#9bb6c4" },
  Mn: { radius: 0.36, light: "#8f4f7a", dark: "#cf93b8" },
  Cu: { radius: 0.35, light: "#a2552b", dark: "#dd8f63" },
  Pt: { radius: 0.38, light: "#6e7a85", dark: "#a8b5c0" },
  Au: { radius: 0.38, light: "#9a7b14", dark: "#dcbd56" },
};

const DEFAULT_ELEMENT: ElementStyle = {
  radius: 0.32,
  light: "#7a8089",
  dark: "#a9b1ba",
};

/** Neutral stick colour each half-bond is blended toward. */
const BOND_NEUTRAL = { light: "#5b6169", dark: "#8d959d" } as const;

export function elementStyle(symbol: string): ElementStyle {
  return ELEMENTS[symbol] ?? ELEMENTS[normalise(symbol)] ?? DEFAULT_ELEMENT;
}

function normalise(symbol: string): string {
  if (!symbol) return "";
  return symbol.charAt(0).toUpperCase() + symbol.slice(1).toLowerCase();
}

export function atomColor(symbol: string, dark: boolean): string {
  const style = elementStyle(symbol);
  return dark ? style.dark : style.light;
}

export function atomRadius(symbol: string): number {
  return elementStyle(symbol).radius;
}

export function bondNeutral(dark: boolean): string {
  return dark ? BOND_NEUTRAL.dark : BOND_NEUTRAL.light;
}

/** #rrggbb -> [r, g, b] in 0..1. Returns mid grey for anything unparseable. */
export function hexToRgb(hex: string): [number, number, number] {
  const value = hex.startsWith("#") ? hex.slice(1) : hex;
  if (value.length !== 6) return [0.5, 0.5, 0.5];
  const n = Number.parseInt(value, 16);
  if (Number.isNaN(n)) return [0.5, 0.5, 0.5];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Half-bond colour: the atom's own colour pulled part-way toward the neutral
 * stick grey, so sticks read as sticks while still carrying atom identity.
 */
export function halfBondColor(symbol: string, dark: boolean): [number, number, number] {
  const atom = hexToRgb(atomColor(symbol, dark));
  const neutral = hexToRgb(bondNeutral(dark));
  const mix = 0.45;
  return [
    atom[0] * (1 - mix) + neutral[0] * mix,
    atom[1] * (1 - mix) + neutral[1] * mix,
    atom[2] * (1 - mix) + neutral[2] * mix,
  ];
}

const SUBSCRIPTS = "₀₁₂₃₄₅₆₇₈₉";

/** Hill order (C, then H, then alphabetical) — the chemistry convention. */
export function hillFormula(elements: readonly string[], subscript = false): string {
  const counts = new Map<string, number>();
  for (const raw of elements) {
    const symbol = normalise(raw) || "?";
    counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  }

  const rest = [...counts.keys()].filter((s) => s !== "C" && s !== "H").sort();
  const order = [
    ...(counts.has("C") ? ["C"] : []),
    ...(counts.has("H") ? ["H"] : []),
    ...rest,
  ];

  let out = "";
  for (const symbol of order) {
    const count = counts.get(symbol) ?? 0;
    out += symbol;
    if (count > 1) out += subscript ? toSubscript(count) : String(count);
  }
  return out;
}

function toSubscript(n: number): string {
  let out = "";
  for (const digit of String(n)) {
    const index = Number(digit);
    out += Number.isNaN(index) ? digit : SUBSCRIPTS.charAt(index);
  }
  return out;
}
