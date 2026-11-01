/**
 * PubChem PUG-REST client (NLM/NIH, public domain data).
 *
 * Everything here is real data fetched live. Nothing is invented: if a
 * compound is missing or the 3D record does not exist, the caller gets null
 * and the UI says so instead of drawing a fake molecule.
 *
 * Calls are throttled to ~4/sec and cached for 24 h, per PRD §9.2.
 */

export type MoleculeAtom = [number, number, number, string];
export type MoleculeBond = [number, number, number];

export type Molecule3D = {
  atoms: MoleculeAtom[];
  bonds: MoleculeBond[];
  source: "pubchem-3d";
};

export type DrugSummary = {
  cid: number;
  name: string;
  title: string;
  formula: string | null;
  weight: string | null;
  smiles: string | null;
  inchikey: string | null;
  xlogp: string | null;
  exactMass: string | null;
  heavyAtoms: number | null;
  iupac: string | null;
  image2d: string;
  pubchemUrl: string;
};

export type DrugDetail = DrugSummary & {
  synonyms: string[];
  molecule3d: Molecule3D | null;
};

const BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug";
const AUTOCOMPLETE = "https://pubchem.ncbi.nlm.nih.gov/rest/autocomplete";

const MIN_INTERVAL_MS = 260;
let lastCall = 0;
let queue: Promise<unknown> = Promise.resolve();

function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = Math.max(0, MIN_INTERVAL_MS - (Date.now() - lastCall));
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fn();
  });
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function pcFetch(url: string, revalidate = 86_400): Promise<Response> {
  return throttled(() =>
    fetch(url, {
      headers: { Accept: "application/json, text/plain, */*" },
      next: { revalidate },
      signal: AbortSignal.timeout(9_000),
    })
  );
}

function cleanName(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, 120);
}

function pickString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

/** Autocomplete terms, exactly as PubChem returns them. */
export async function searchCompounds(query: string, limit = 8): Promise<string[]> {
  const q = cleanName(query);
  if (q.length < 2) return [];
  try {
    const res = await pcFetch(
      `${AUTOCOMPLETE}/compound/${encodeURIComponent(q)}/json?limit=${Math.min(limit, 10)}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { dictionary_terms?: { compound?: string[] } };
    return (data.dictionary_terms?.compound ?? []).filter(Boolean).slice(0, limit);
  } catch {
    return [];
  }
}

export async function resolveCid(name: string): Promise<number | null> {
  const q = cleanName(name);
  if (!q) return null;

  try {
    const res = await pcFetch(`${BASE}/compound/name/${encodeURIComponent(q)}/cids/JSON`);
    if (res.ok) {
      const data = (await res.json()) as { IdentifierList?: { CID?: number[] } };
      const cid = data.IdentifierList?.CID?.[0];
      if (cid) return cid;
    }
  } catch {
    // fall through to autocomplete
  }

  // Brand names are often not exact synonyms; try the first autocomplete hit.
  const terms = await searchCompounds(q, 3);
  if (!terms.length) return null;
  try {
    const res = await pcFetch(`${BASE}/compound/name/${encodeURIComponent(terms[0]!)}/cids/JSON`);
    if (!res.ok) return null;
    const data = (await res.json()) as { IdentifierList?: { CID?: number[] } };
    return data.IdentifierList?.CID?.[0] ?? null;
  } catch {
    return null;
  }
}

type PropertyRow = {
  CID?: number;
  Title?: string;
  IUPACName?: string;
  MolecularFormula?: string;
  MolecularWeight?: string | number;
  ConnectivitySMILES?: string;
  CanonicalSMILES?: string;
  SMILES?: string;
  InChIKey?: string;
  XLogP?: string | number;
  ExactMass?: string | number;
  HeavyAtomCount?: string | number;
};

const PROPERTIES = [
  "Title",
  "IUPACName",
  "MolecularFormula",
  "MolecularWeight",
  "ConnectivitySMILES",
  "CanonicalSMILES",
  "InChIKey",
  "XLogP",
  "ExactMass",
  "HeavyAtomCount",
].join(",");

async function fetchProperties(cid: number): Promise<PropertyRow | null> {
  try {
    const res = await pcFetch(`${BASE}/compound/cid/${cid}/property/${PROPERTIES}/JSON`);
    if (!res.ok) return null;
    const data = (await res.json()) as { PropertyTable?: { Properties?: PropertyRow[] } };
    return data.PropertyTable?.Properties?.[0] ?? null;
  } catch {
    return null;
  }
}

async function fetchSynonyms(cid: number): Promise<string[]> {
  try {
    const res = await pcFetch(`${BASE}/compound/cid/${cid}/synonyms/JSON`);
    if (!res.ok) return [];
    const data = (await res.json()) as { InformationList?: { Information?: { Synonym?: string[] }[] } };
    return (data.InformationList?.Information?.[0]?.Synonym ?? []).slice(0, 24);
  } catch {
    return [];
  }
}

export function imageUrl(cid: number, size: "small" | "large" = "large"): string {
  return `${BASE}/compound/cid/${cid}/PNG?record_type=2d&image_size=${size}`;
}

/** Parse a V2000 MDL molfile (the 3D SDF PubChem returns). */
export function parseSdf(sdf: string): Molecule3D | null {
  if (!sdf || !sdf.includes("V2000")) return null;
  const lines = sdf.split(/\r?\n/);
  if (lines.length < 5) return null;

  const counts = lines[3] ?? "";
  const atomCount = Number.parseInt(counts.slice(0, 3).trim(), 10);
  const bondCount = Number.parseInt(counts.slice(3, 6).trim(), 10);
  if (!Number.isFinite(atomCount) || atomCount <= 0 || atomCount > 400) return null;
  if (!Number.isFinite(bondCount) || bondCount < 0 || bondCount > 600) return null;

  const atoms: MoleculeAtom[] = [];
  for (let i = 0; i < atomCount; i++) {
    const line = lines[4 + i];
    if (!line) return null;
    const x = Number.parseFloat(line.slice(0, 10));
    const y = Number.parseFloat(line.slice(10, 20));
    const z = Number.parseFloat(line.slice(20, 30));
    const el = line.slice(31, 34).trim();
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    atoms.push([x, y, z, el || "C"]);
  }

  const bonds: MoleculeBond[] = [];
  for (let i = 0; i < bondCount; i++) {
    const line = lines[4 + atomCount + i];
    if (!line) break;
    const a = Number.parseInt(line.slice(0, 3).trim(), 10) - 1;
    const b = Number.parseInt(line.slice(3, 6).trim(), 10) - 1;
    const order = Number.parseInt(line.slice(6, 9).trim(), 10) || 1;
    if (a >= 0 && b >= 0 && a < atoms.length && b < atoms.length) {
      bonds.push([a, b, Math.min(order, 3)]);
    }
  }

  if (!atoms.length) return null;
  return { atoms, bonds, source: "pubchem-3d" };
}

export async function getMolecule3D(cid: number): Promise<Molecule3D | null> {
  try {
    const res = await pcFetch(
      `${BASE}/compound/cid/${cid}/record/SDF?record_type=3d`,
      86_400
    );
    if (!res.ok) return null;
    const text = await res.text();
    return parseSdf(text);
  } catch {
    return null;
  }
}

export async function getDrugSummary(name: string): Promise<DrugSummary | null> {
  const cid = await resolveCid(name);
  if (!cid) return null;
  return summaryFromCid(cid, name);
}

async function summaryFromCid(cid: number, fallbackName: string): Promise<DrugSummary | null> {
  const props = await fetchProperties(cid);
  if (!props) return null;

  return {
    cid,
    name: cleanName(fallbackName) || props.Title || `CID ${cid}`,
    title: props.Title || props.IUPACName || cleanName(fallbackName),
    formula: pickString(props.MolecularFormula),
    weight: pickString(props.MolecularWeight),
    smiles:
      pickString(props.ConnectivitySMILES) ??
      pickString(props.CanonicalSMILES) ??
      pickString(props.SMILES),
    inchikey: pickString(props.InChIKey),
    xlogp: pickString(props.XLogP),
    exactMass: pickString(props.ExactMass),
    heavyAtoms: props.HeavyAtomCount != null ? Number(props.HeavyAtomCount) : null,
    iupac: pickString(props.IUPACName),
    image2d: imageUrl(cid),
    pubchemUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`,
  };
}

export async function getDrugDetail(name: string): Promise<DrugDetail | null> {
  const cid = await resolveCid(name);
  if (!cid) return null;
  return getDrugByCid(cid, name);
}

export async function getDrugByCid(cid: number, fallbackName?: string): Promise<DrugDetail | null> {
  if (!Number.isFinite(cid) || cid <= 0) return null;

  const [summary, synonyms, molecule3d] = await Promise.all([
    summaryFromCid(cid, fallbackName ?? `CID ${cid}`),
    fetchSynonyms(cid),
    getMolecule3D(cid),
  ]);

  if (!summary) return null;
  return { ...summary, synonyms, molecule3d };
}

/** Curated starting points — names only, so every link resolves live. */
export const POPULAR_DRUGS: { label: string; query: string }[] = [
  { label: "Aspirin", query: "aspirin" },
  { label: "Paracetamol", query: "acetaminophen" },
  { label: "Metformin", query: "metformin" },
  { label: "Ibuprofen", query: "ibuprofen" },
  { label: "Caffeine", query: "caffeine" },
  { label: "Amoxicillin", query: "amoxicillin" },
  { label: "Atorvastatin", query: "atorvastatin" },
  { label: "Omeprazole", query: "omeprazole" },
  { label: "Cetirizine", query: "cetirizine" },
  { label: "Losartan", query: "losartan" },
  { label: "Azithromycin", query: "azithromycin" },
  { label: "Vitamin D3", query: "cholecalciferol" },
];
