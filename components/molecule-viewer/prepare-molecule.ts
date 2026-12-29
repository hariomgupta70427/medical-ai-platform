// Turns a PubChem 3D record into flat typed arrays the instanced scene can
// upload directly. Pure maths, no three and no React, so it can run before the
// 3D chunk has loaded and can be reasoned about (and unit-tested) on its own.
//
// Everything the render loop needs is computed exactly once, here. The frame
// callback never touches this module.

import type { MoleculeAtom, MoleculeBond } from "@/lib/pubchem";
import { atomRadius, hillFormula } from "./palette";

export type PrepareOptions = {
  /** Above this many atoms, hydrogens are dropped (heavy-atom view). */
  hydrogenLimit: number;
  /** Above this many rendered atoms we decline 3D entirely. */
  hardAtomCap: number;
};

export type PreparedMolecule = {
  status: "ok" | "too-large" | "empty";
  /** Rendered atoms (after any hydrogen cull). */
  atomCount: number;
  /** Rendered chemical bonds (not instances). */
  bondCount: number;
  hiddenHydrogens: number;
  /** Bounding radius from the centroid; drives camera, fog and clip planes. */
  radius: number;
  /** Hill-order formula of the *whole* record, hidden hydrogens included. */
  formula: string;
  formulaDisplay: string;
  /** Element symbol per rendered atom. */
  elements: string[];
  /** xyz per rendered atom, centred on the centroid. */
  positions: Float32Array;
  /** Display radius per rendered atom. */
  radii: Float32Array;
  /** Instance count for the bond mesh (two halves per stick). */
  halfCount: number;
  /** Centre point of each half-stick. */
  halfMid: Float32Array;
  /** Unit direction of each half-stick. */
  halfDir: Float32Array;
  halfLength: Float32Array;
  halfRadius: Float32Array;
  /** Element of the atom each half-stick belongs to, for its colour. */
  halfElements: string[];
};

const EMPTY: PreparedMolecule = {
  status: "empty",
  atomCount: 0,
  bondCount: 0,
  hiddenHydrogens: 0,
  radius: 3,
  formula: "",
  formulaDisplay: "",
  elements: [],
  positions: new Float32Array(0),
  radii: new Float32Array(0),
  halfCount: 0,
  halfMid: new Float32Array(0),
  halfDir: new Float32Array(0),
  halfLength: new Float32Array(0),
  halfRadius: new Float32Array(0),
  halfElements: [],
};

const STICK_RADIUS = [0.085, 0.062, 0.052] as const;
const STICK_GAP = [0, 0.19, 0.17] as const;
/** Multi-order sticks are pulled in from the atom centres so they read apart. */
const STICK_SHRINK = [1, 0.88, 0.88] as const;

export function prepareMolecule(
  atoms: readonly MoleculeAtom[] | null | undefined,
  bonds: readonly MoleculeBond[] | null | undefined,
  options: PrepareOptions
): PreparedMolecule {
  if (!atoms || atoms.length === 0) return EMPTY;

  const formula = hillFormula(atoms.map((atom) => atom[3]));
  const formulaDisplay = hillFormula(
    atoms.map((atom) => atom[3]),
    true
  );

  // Heavy-atom view for big records. Chemists read these every day, so this is
  // a real simplification rather than a visual apology.
  const dropHydrogens = atoms.length > options.hydrogenLimit;

  const keep = new Int32Array(atoms.length).fill(-1);
  let kept = 0;
  let hiddenHydrogens = 0;
  for (let i = 0; i < atoms.length; i += 1) {
    const element = atoms[i][3];
    if (dropHydrogens && (element === "H" || element === "h")) {
      hiddenHydrogens += 1;
      continue;
    }
    keep[i] = kept;
    kept += 1;
  }

  if (kept === 0) return EMPTY;
  if (kept > options.hardAtomCap) {
    return { ...EMPTY, status: "too-large", atomCount: kept, formula, formulaDisplay };
  }

  const positions = new Float32Array(kept * 3);
  const radii = new Float32Array(kept);
  const elements: string[] = new Array<string>(kept);

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < atoms.length; i += 1) {
    const index = keep[i];
    if (index < 0) continue;
    const [x, y, z, element] = atoms[i];
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
    elements[index] = element;
    radii[index] = atomRadius(element);
    cx += x;
    cy += y;
    cz += z;
  }
  cx /= kept;
  cy /= kept;
  cz /= kept;

  let maxRadius = 0;
  for (let i = 0; i < kept; i += 1) {
    const x = positions[i * 3] - cx;
    const y = positions[i * 3 + 1] - cy;
    const z = positions[i * 3 + 2] - cz;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    maxRadius = Math.max(maxRadius, Math.hypot(x, y, z) + radii[i]);
  }

  // Count the sticks first so every buffer is allocated once, at the right size.
  const usable: { a: number; b: number; segments: number }[] = [];
  let segmentTotal = 0;
  for (const bond of bonds ?? []) {
    const a = keep[bond[0]] ?? -1;
    const b = keep[bond[1]] ?? -1;
    if (a < 0 || b < 0 || a === b) continue;
    const order = bond[2];
    const segments = order === 2 ? 2 : order === 3 ? 3 : 1;
    usable.push({ a, b, segments });
    segmentTotal += segments;
  }

  const halfCount = segmentTotal * 2;
  const halfMid = new Float32Array(halfCount * 3);
  const halfDir = new Float32Array(halfCount * 3);
  const halfLength = new Float32Array(halfCount);
  const halfRadius = new Float32Array(halfCount);
  const halfElements: string[] = new Array<string>(halfCount);

  let h = 0;
  let drawnBonds = 0;
  for (const { a, b, segments } of usable) {
    const ax = positions[a * 3];
    const ay = positions[a * 3 + 1];
    const az = positions[a * 3 + 2];
    const bx = positions[b * 3];
    const by = positions[b * 3 + 1];
    const bz = positions[b * 3 + 2];

    let dx = bx - ax;
    let dy = by - ay;
    let dz = bz - az;
    const length = Math.hypot(dx, dy, dz);
    if (length < 1e-4) continue;
    drawnBonds += 1;
    dx /= length;
    dy /= length;
    dz /= length;

    const [px, py, pz] = perpendicular(dx, dy, dz);
    const gap = STICK_GAP[segments - 1];
    const shrink = STICK_SHRINK[segments - 1];
    const radius = STICK_RADIUS[segments - 1];
    const trim = (length * (1 - shrink)) / 2;
    const segmentLength = length - trim * 2;
    const halfLengthValue = segmentLength / 2;

    for (let s = 0; s < segments; s += 1) {
      const offset = segments === 1 ? 0 : (s - (segments - 1) / 2) * gap;
      const ox = px * offset;
      const oy = py * offset;
      const oz = pz * offset;

      // Start of the stick, its midpoint, its end — then one instance per half,
      // each centred on its own quarter point so the two colours meet exactly
      // halfway along the stick.
      const sx = ax + ox + dx * trim;
      const sy = ay + oy + dy * trim;
      const sz = az + oz + dz * trim;

      for (let side = 0; side < 2; side += 1) {
        const t = halfLengthValue * (side + 0.5);
        halfMid[h * 3] = sx + dx * t;
        halfMid[h * 3 + 1] = sy + dy * t;
        halfMid[h * 3 + 2] = sz + dz * t;
        halfDir[h * 3] = dx;
        halfDir[h * 3 + 1] = dy;
        halfDir[h * 3 + 2] = dz;
        halfLength[h] = halfLengthValue;
        halfRadius[h] = radius;
        halfElements[h] = elements[side === 0 ? a : b];
        h += 1;
      }
    }
  }

  return {
    status: "ok",
    atomCount: kept,
    bondCount: drawnBonds,
    hiddenHydrogens,
    radius: Math.max(2.2, maxRadius),
    formula,
    formulaDisplay,
    elements,
    positions,
    radii,
    halfCount: h,
    halfMid,
    halfDir,
    halfLength,
    halfRadius,
    halfElements,
  };
}

/** Any unit vector perpendicular to (x, y, z); used to fan out double bonds. */
function perpendicular(x: number, y: number, z: number): [number, number, number] {
  // Cross with whichever axis the direction is least aligned to, so the result
  // never degenerates.
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const az = Math.abs(z);
  let ux = 0;
  let uy = 0;
  let uz = 0;
  if (ax <= ay && ax <= az) ux = 1;
  else if (ay <= az) uy = 1;
  else uz = 1;

  const cx = y * uz - z * uy;
  const cy = z * ux - x * uz;
  const cz = x * uy - y * ux;
  const length = Math.hypot(cx, cy, cz) || 1;
  return [cx / length, cy / length, cz / length];
}
