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
  /** The same property row as the summary, normalised to numbers. */
  properties: CompoundProperties | null;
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

/**
 * NCBI asks automated clients to identify themselves. The string names the
 * client and nothing about the person using it.
 */
const USER_AGENT = "structural-analog-explorer/1.0 (educational medical reference app)";

async function pcFetch(url: string, revalidate = 86_400, timeoutMs = 9_000): Promise<Response> {
  return throttled(() =>
    fetch(url, {
      headers: {
        Accept: "application/json, text/plain, */*",
        "User-Agent": USER_AGENT,
      },
      next: { revalidate },
      signal: AbortSignal.timeout(timeoutMs),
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

  // Brand names are often not exact synonyms, so autocomplete gets a turn —
  // but only for suggestions that actually contain what was typed.
  for (const term of await searchCompounds(q, 3)) {
    if (!plausibleMatch(q, term)) continue;
    try {
      const res = await pcFetch(`${BASE}/compound/name/${encodeURIComponent(term)}/cids/JSON`);
      if (!res.ok) continue;
      const data = (await res.json()) as { IdentifierList?: { CID?: number[] } };
      const cid = data.IdentifierList?.CID?.[0];
      if (cid) return cid;
    } catch {
      continue;
    }
  }
  return null;
}

function squash(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * PubChem's autocomplete is fuzzy, and it answers even when nothing matches:
 * verified live, "dolo 650" suggests "Dolostop" (which resolves to phenacetin,
 * a different medicine entirely) and a nonsense string suggests "Itch-Targeting
 * Compound 1". Taking the first suggestion therefore shows a confident, wrong
 * compound. A suggestion is only used when one side contains the other, so an
 * unresolvable name ends as "not found" and the page says so.
 */
function plausibleMatch(query: string, term: string): boolean {
  const a = squash(query);
  const b = squash(term);
  if (a.length < 3 || b.length < 3) return false;
  if (a === b) return true;
  if (a.length >= 4 && b.includes(a)) return true;
  return b.length >= 4 && a.includes(b);
}

/**
 * One row of PubChem's PropertyTable. Every field is optional on purpose:
 * PubChem omits keys it has no value for (verified live — e.g. CID 14219,
 * metformin hydrochloride, comes back with no XLogP key at all).
 */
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
  TPSA?: string | number;
  Complexity?: string | number;
  Charge?: string | number;
  HBondDonorCount?: string | number;
  HBondAcceptorCount?: string | number;
  RotatableBondCount?: string | number;
  HeavyAtomCount?: string | number;
};

/**
 * Asked for in one batched request. "CanonicalSMILES" is PubChem's legacy
 * alias — it answers 200 but returns the value under "ConnectivitySMILES", so
 * both key names are read back below.
 */
const PROPERTIES = [
  "Title",
  "IUPACName",
  "MolecularFormula",
  "MolecularWeight",
  "SMILES",
  "ConnectivitySMILES",
  "InChIKey",
  "XLogP",
  "ExactMass",
  "TPSA",
  "Complexity",
  "Charge",
  "HBondDonorCount",
  "HBondAcceptorCount",
  "RotatableBondCount",
  "HeavyAtomCount",
].join(",");

/**
 * PubChem's own computed properties for one compound, normalised to numbers.
 * A null means PubChem did not return the field — never a guessed value.
 */
export type CompoundProperties = {
  cid: number;
  title: string | null;
  iupacName: string | null;
  formula: string | null;
  /** g/mol */
  molecularWeight: number | null;
  exactMass: number | null;
  /** PubChem's computed octanol/water partition estimate, returned as XLogP. */
  xlogp: number | null;
  /** Topological polar surface area, Å². */
  tpsa: number | null;
  hBondDonors: number | null;
  hBondAcceptors: number | null;
  rotatableBonds: number | null;
  complexity: number | null;
  heavyAtoms: number | null;
  charge: number | null;
  smiles: string | null;
  inchiKey: string | null;
  /** SMILES contains a "." — the record is a salt, hydrate or mixture. */
  multiComponent: boolean;
  image2d: string;
  pubchemUrl: string;
};

function pickNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function rowSmiles(row: PropertyRow): string | null {
  return (
    pickString(row.SMILES) ?? pickString(row.ConnectivitySMILES) ?? pickString(row.CanonicalSMILES)
  );
}

function toProperties(row: PropertyRow): CompoundProperties | null {
  const cid = pickNumber(row.CID);
  if (cid === null || cid <= 0) return null;
  const smiles = rowSmiles(row);
  return {
    cid,
    title: pickString(row.Title),
    iupacName: pickString(row.IUPACName),
    formula: pickString(row.MolecularFormula),
    molecularWeight: pickNumber(row.MolecularWeight),
    exactMass: pickNumber(row.ExactMass),
    xlogp: pickNumber(row.XLogP),
    tpsa: pickNumber(row.TPSA),
    hBondDonors: pickNumber(row.HBondDonorCount),
    hBondAcceptors: pickNumber(row.HBondAcceptorCount),
    rotatableBonds: pickNumber(row.RotatableBondCount),
    complexity: pickNumber(row.Complexity),
    heavyAtoms: pickNumber(row.HeavyAtomCount),
    charge: pickNumber(row.Charge),
    smiles,
    inchiKey: pickString(row.InChIKey),
    multiComponent: smiles !== null && smiles.includes("."),
    image2d: imageUrl(cid, "small"),
    pubchemUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`,
  };
}

function readPropertyTable(data: unknown): PropertyRow[] {
  if (!data || typeof data !== "object") return [];
  const table = (data as { PropertyTable?: { Properties?: unknown } }).PropertyTable;
  const rows = table?.Properties;
  return Array.isArray(rows) ? (rows.filter((r) => r && typeof r === "object") as PropertyRow[]) : [];
}

async function fetchProperties(cid: number): Promise<PropertyRow | null> {
  try {
    const res = await pcFetch(`${BASE}/compound/cid/${cid}/property/${PROPERTIES}/JSON`);
    if (!res.ok) return null;
    return readPropertyTable(await res.json())[0] ?? null;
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
  return (await loadCompound(cid, name))?.summary ?? null;
}

/** One property request, two views of it: the legacy summary and the numbers. */
async function loadCompound(
  cid: number,
  fallbackName: string
): Promise<{ summary: DrugSummary; properties: CompoundProperties | null } | null> {
  const row = await fetchProperties(cid);
  if (!row) return null;

  const summary: DrugSummary = {
    cid,
    name: cleanName(fallbackName) || row.Title || `CID ${cid}`,
    title: row.Title || row.IUPACName || cleanName(fallbackName),
    formula: pickString(row.MolecularFormula),
    weight: pickString(row.MolecularWeight),
    smiles: rowSmiles(row),
    inchikey: pickString(row.InChIKey),
    xlogp: pickString(row.XLogP),
    exactMass: pickString(row.ExactMass),
    heavyAtoms: pickNumber(row.HeavyAtomCount),
    iupac: pickString(row.IUPACName),
    image2d: imageUrl(cid),
    pubchemUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`,
  };

  return { summary, properties: toProperties({ ...row, CID: cid }) };
}

export async function getDrugDetail(name: string): Promise<DrugDetail | null> {
  const cid = await resolveCid(name);
  if (!cid) return null;
  return getDrugByCid(cid, name);
}

export async function getDrugByCid(cid: number, fallbackName?: string): Promise<DrugDetail | null> {
  if (!Number.isInteger(cid) || cid <= 0) return null;

  const [loaded, synonyms, molecule3d] = await Promise.all([
    loadCompound(cid, fallbackName ?? `CID ${cid}`),
    fetchSynonyms(cid),
    getMolecule3D(cid),
  ]);

  if (!loaded) return null;
  return { ...loaded.summary, synonyms, molecule3d, properties: loaded.properties };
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

/**
 * A PubChem 2D-similarity neighbour, with the properties PubChem computed for
 * it. `minSimilarity` is the Tanimoto floor of the search that returned it —
 * PubChem does not return a per-record score, so no score is shown anywhere.
 */
export type StructuralAnalog = CompoundProperties & {
  minSimilarity: number;
};

export type AnalogSearch =
  /** PubChem answered and returned usable neighbours. */
  | { status: "ok"; analogs: StructuralAnalog[]; parent: CompoundProperties | null; thresholds: number[] }
  /** PubChem answered, but there was nothing left to show after filtering. */
  | { status: "empty"; thresholds: number[] }
  /** PubChem did not answer, or answered with a fault. */
  | { status: "error" };

/**
 * The InChIKey's first block is a hash of the skeleton (connectivity). Records
 * that share it are the same molecule under another label — a translated name,
 * an isotopologue, a duplicate deposition — so they are not shown as analogs.
 */
function skeleton(inchiKey: string | null): string | null {
  return inchiKey && inchiKey.length >= 14 ? inchiKey.slice(0, 14) : null;
}

/** Titles PubChem auto-generates when a record has no common name. */
function isUnnamed(title: string | null): boolean {
  return title === null || /^(schembl|cid\s*\d|dtxsid|unii|chembl|zinc)/i.test(title);
}

async function similarityPage(
  cid: number,
  threshold: number,
  maxRecords: number
): Promise<PropertyRow[] | null> {
  try {
    const res = await pcFetch(
      `${BASE}/compound/fastsimilarity_2d/cid/${cid}/property/${PROPERTIES}/JSON` +
        `?Threshold=${threshold}&MaxRecords=${maxRecords}`,
      86_400,
      15_000
    );
    if (!res.ok) return null;
    return readPropertyTable(await res.json());
  } catch {
    return null;
  }
}

/**
 * Structural analogs from PubChem's 2D fingerprint search, with every property
 * PubChem computed for them, in one request per similarity threshold.
 *
 * Structural likeness is not therapeutic equivalence; callers must say so.
 */
export async function getStructuralAnalogs(cid: number, limit = 6): Promise<AnalogSearch> {
  if (!Number.isInteger(cid) || cid <= 0) return { status: "error" };

  const thresholds: number[] = [];
  const picked: StructuralAnalog[] = [];
  const spare: StructuralAnalog[] = [];
  const seen = new Set<string>();
  let parent: CompoundProperties | null = null;
  let answered = false;

  // 95% first. Only widen to 90% when the tight search is too thin to be
  // interesting — for most medicines it never runs.
  for (const threshold of [95, 90]) {
    if (picked.length >= limit) break;
    if (threshold === 90 && picked.length + spare.length >= Math.min(4, limit)) break;

    const rows = await similarityPage(cid, threshold, 25);
    if (rows === null) {
      if (answered) break; // keep what the first page gave us
      return { status: "error" };
    }
    answered = true;
    thresholds.push(threshold);

    const all = rows.map(toProperties).filter((p): p is CompoundProperties => p !== null);

    // The query compound comes back inside its own result set, but not always
    // first (verified: insulin human, CID 118984375, comes back second). Its
    // skeleton has to be registered before anything is kept.
    const self = all.find((p) => p.cid === cid);
    if (self) {
      parent ??= self;
      const own = skeleton(self.inchiKey);
      if (own) seen.add(own);
    }

    for (const props of all) {
      if (props.cid === cid) continue;
      const key = skeleton(props.inchiKey);
      if (key) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      // Records with no common name are real, but they read as noise; keep
      // them only to fill out a short list.
      (isUnnamed(props.title) ? spare : picked).push({ ...props, minSimilarity: threshold });
    }
  }

  if (!answered) return { status: "error" };

  const analogs = [...picked, ...spare].slice(0, limit);
  if (!analogs.length) return { status: "empty", thresholds };
  return { status: "ok", analogs, parent, thresholds };
}
