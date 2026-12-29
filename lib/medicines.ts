/**
 * Indian brand name → salt (ingredient) resolution.
 *
 * Public data sources are US-centric and do not know "Dolo 650" or
 * "Combiflam". This is a short, hand-maintained list of very common brands.
 * Formulations change and brands have variants, so every match tells the user
 * to confirm with the composition printed on the pack.
 */

export type DrugClass =
  | "nsaid"
  | "anticoagulant"
  | "antiplatelet"
  | "ppi"
  | "pde5"
  | "nitrate"
  | "acei"
  | "arb"
  | "potassium-raising"
  | "ssri"
  | "serotonergic"
  | "opioid"
  | "benzodiazepine"
  | "statin-cyp3a4"
  | "macrolide-inhibitor";

export type Ingredient = {
  id: string;
  name: string;
  /** Name used by US sources (openFDA, PubChem) when it differs. */
  lookup: string;
  classes: DrugClass[];
  aliases: string[];
};

function ing(
  id: string,
  name: string,
  classes: DrugClass[] = [],
  aliases: string[] = [],
  lookup = id
): [string, Ingredient] {
  return [id, { id, name, lookup, classes, aliases }];
}

export const INGREDIENTS: Record<string, Ingredient> = Object.fromEntries([
  ing("paracetamol", "Paracetamol", [], ["acetaminophen", "पैरासिटामोल"], "acetaminophen"),
  ing("ibuprofen", "Ibuprofen", ["nsaid"], ["आइबुप्रोफेन"]),
  ing("aspirin", "Aspirin", ["nsaid", "antiplatelet"], ["acetylsalicylic acid", "एस्पिरिन"]),
  ing("diclofenac", "Diclofenac", ["nsaid"]),
  ing("aceclofenac", "Aceclofenac", ["nsaid"]),
  ing("naproxen", "Naproxen", ["nsaid"]),
  ing("mefenamic-acid", "Mefenamic acid", ["nsaid"], ["mefenamic acid"], "mefenamic acid"),
  ing("nimesulide", "Nimesulide", ["nsaid"]),
  ing("warfarin", "Warfarin", ["anticoagulant"]),
  ing("apixaban", "Apixaban", ["anticoagulant"]),
  ing("rivaroxaban", "Rivaroxaban", ["anticoagulant"]),
  ing("dabigatran", "Dabigatran", ["anticoagulant"]),
  ing("clopidogrel", "Clopidogrel", ["antiplatelet"]),
  ing("omeprazole", "Omeprazole", ["ppi"]),
  ing("esomeprazole", "Esomeprazole", ["ppi"]),
  ing("pantoprazole", "Pantoprazole", ["ppi"]),
  ing("sildenafil", "Sildenafil", ["pde5"]),
  ing("tadalafil", "Tadalafil", ["pde5"]),
  ing("nitroglycerin", "Nitroglycerin", ["nitrate"], ["glyceryl trinitrate"]),
  ing("isosorbide", "Isosorbide mononitrate / dinitrate", ["nitrate"], [
    "isosorbide mononitrate",
    "isosorbide dinitrate",
  ], "isosorbide mononitrate"),
  ing("ramipril", "Ramipril", ["acei"]),
  ing("enalapril", "Enalapril", ["acei"]),
  ing("lisinopril", "Lisinopril", ["acei"]),
  ing("losartan", "Losartan", ["arb"]),
  ing("telmisartan", "Telmisartan", ["arb"]),
  ing("spironolactone", "Spironolactone", ["potassium-raising"]),
  ing("potassium-chloride", "Potassium chloride", ["potassium-raising"], ["potassium chloride", "potassium"], "potassium chloride"),
  ing("sertraline", "Sertraline", ["ssri", "serotonergic"]),
  ing("fluoxetine", "Fluoxetine", ["ssri", "serotonergic"]),
  ing("escitalopram", "Escitalopram", ["ssri", "serotonergic"]),
  ing("paroxetine", "Paroxetine", ["ssri", "serotonergic"]),
  ing("tramadol", "Tramadol", ["opioid", "serotonergic"]),
  ing("morphine", "Morphine", ["opioid"]),
  ing("codeine", "Codeine", ["opioid"]),
  ing("diazepam", "Diazepam", ["benzodiazepine"]),
  ing("alprazolam", "Alprazolam", ["benzodiazepine"]),
  ing("clonazepam", "Clonazepam", ["benzodiazepine"]),
  ing("lorazepam", "Lorazepam", ["benzodiazepine"]),
  ing("methotrexate", "Methotrexate"),
  ing("atorvastatin", "Atorvastatin", ["statin-cyp3a4"]),
  ing("simvastatin", "Simvastatin", ["statin-cyp3a4"]),
  ing("rosuvastatin", "Rosuvastatin"),
  ing("clarithromycin", "Clarithromycin", ["macrolide-inhibitor"]),
  ing("erythromycin", "Erythromycin", ["macrolide-inhibitor"]),
  ing("azithromycin", "Azithromycin"),
  ing("amoxicillin", "Amoxicillin"),
  ing("clavulanic-acid", "Clavulanic acid", [], ["clavulanate", "clavulanic acid"], "clavulanate potassium"),
  ing("cefixime", "Cefixime"),
  ing("ciprofloxacin", "Ciprofloxacin"),
  ing("metronidazole", "Metronidazole"),
  ing("cetirizine", "Cetirizine"),
  ing("levocetirizine", "Levocetirizine"),
  ing("fexofenadine", "Fexofenadine"),
  ing("chlorpheniramine", "Chlorpheniramine"),
  ing("pheniramine", "Pheniramine"),
  ing("phenylephrine", "Phenylephrine"),
  ing("montelukast", "Montelukast"),
  ing("salbutamol", "Salbutamol", [], ["albuterol"], "albuterol"),
  ing("formoterol", "Formoterol"),
  ing("budesonide", "Budesonide"),
  ing("domperidone", "Domperidone"),
  ing("dicyclomine", "Dicyclomine"),
  ing("ranitidine", "Ranitidine"),
  ing("ondansetron", "Ondansetron"),
  ing("hydrochlorothiazide", "Hydrochlorothiazide"),
  ing("amlodipine", "Amlodipine"),
  ing("metformin", "Metformin"),
  ing("glimepiride", "Glimepiride"),
  ing("sitagliptin", "Sitagliptin"),
  ing("dapagliflozin", "Dapagliflozin"),
  ing("semaglutide", "Semaglutide"),
  ing("levothyroxine", "Levothyroxine", [], ["thyroxine"]),
  ing("calcium-carbonate", "Calcium carbonate", [], ["calcium carbonate", "calcium"], "calcium carbonate"),
  ing("cholecalciferol", "Vitamin D3", [], ["vitamin d3", "vitamin d"]),
  ing("ascorbic-acid", "Vitamin C", [], ["vitamin c", "ascorbic acid"], "ascorbic acid"),
  ing("prednisolone", "Prednisolone"),
  ing("dexamethasone", "Dexamethasone"),
  ing("caffeine", "Caffeine"),
  ing("digoxin", "Digoxin"),
  ing("amitriptyline", "Amitriptyline", ["serotonergic"]),
  ing("furosemide", "Furosemide"),
  ing("metoprolol", "Metoprolol"),
  ing("atenolol", "Atenolol"),
]);

/** Keys are normalised brand names (see `normaliseName`). */
export const BRANDS: Record<string, string[]> = {
  dolo: ["paracetamol"],
  crocin: ["paracetamol"],
  "crocin pain relief": ["paracetamol", "caffeine"],
  calpol: ["paracetamol"],
  combiflam: ["ibuprofen", "paracetamol"],
  brufen: ["ibuprofen"],
  disprin: ["aspirin"],
  ecosprin: ["aspirin"],
  voveran: ["diclofenac"],
  zerodol: ["aceclofenac"],
  "zerodol p": ["aceclofenac", "paracetamol"],
  meftal: ["mefenamic-acid"],
  "meftal spas": ["mefenamic-acid", "dicyclomine"],
  "meftal forte": ["mefenamic-acid", "paracetamol"],
  augmentin: ["amoxicillin", "clavulanic-acid"],
  azithral: ["azithromycin"],
  azee: ["azithromycin"],
  zifi: ["cefixime"],
  "taxim o": ["cefixime"],
  ciplox: ["ciprofloxacin"],
  flagyl: ["metronidazole"],
  allegra: ["fexofenadine"],
  cetzine: ["cetirizine"],
  okacet: ["cetirizine"],
  avil: ["pheniramine"],
  montek: ["montelukast"],
  "montek lc": ["montelukast", "levocetirizine"],
  sinarest: ["paracetamol", "phenylephrine", "chlorpheniramine"],
  asthalin: ["salbutamol"],
  foracort: ["formoterol", "budesonide"],
  pan: ["pantoprazole"],
  "pan d": ["pantoprazole", "domperidone"],
  pantocid: ["pantoprazole"],
  "pantocid d": ["pantoprazole", "domperidone"],
  omez: ["omeprazole"],
  rantac: ["ranitidine"],
  aciloc: ["ranitidine"],
  emeset: ["ondansetron"],
  ondem: ["ondansetron"],
  domstal: ["domperidone"],
  telma: ["telmisartan"],
  "telma h": ["telmisartan", "hydrochlorothiazide"],
  "telma am": ["telmisartan", "amlodipine"],
  amlong: ["amlodipine"],
  stamlo: ["amlodipine"],
  losar: ["losartan"],
  atorva: ["atorvastatin"],
  rozavel: ["rosuvastatin"],
  clopilet: ["clopidogrel"],
  glycomet: ["metformin"],
  "glycomet gp": ["metformin", "glimepiride"],
  januvia: ["sitagliptin"],
  forxiga: ["dapagliflozin"],
  ozempic: ["semaglutide"],
  rybelsus: ["semaglutide"],
  thyronorm: ["levothyroxine"],
  eltroxin: ["levothyroxine"],
  shelcal: ["calcium-carbonate", "cholecalciferol"],
  limcee: ["ascorbic-acid"],
  wysolone: ["prednisolone"],
  omnacortil: ["prednisolone"],
  dexona: ["dexamethasone"],
  sorbitrate: ["isosorbide"],
  monotrate: ["isosorbide"],
  angised: ["nitroglycerin"],
  viagra: ["sildenafil"],
  manforce: ["sildenafil"],
  suhagra: ["sildenafil"],
  cialis: ["tadalafil"],
  megalis: ["tadalafil"],
};

/** Suffixes that change release speed or strength but not what is inside. */
// Not "forte": e.g. Meftal Forte adds paracetamol.
const HARMLESS_SUFFIX = new Set(["sr", "xr", "er", "od", "ds", "advance"]);

const FORM_WORDS =
  /\b(tablets?|tabs?|capsules?|caps?|syrup|suspension|injection|drops|gel|ointment|cream|strip)\b/g;

export function normaliseName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[-_.()]/g, " ")
    .replace(/\b\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|k)?\b/g, " ")
    .replace(FORM_WORDS, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type ResolvedMedicine = {
  /** Exactly what the user typed. */
  input: string;
  kind: "brand" | "ingredient" | "unknown";
  ingredients: Ingredient[];
  /** The name carries a suffix we do not know, so it may contain more. */
  variantUnknown: boolean;
};

const BRAND_NAMES = Object.keys(BRANDS).sort((a, b) => b.length - a.length);

const INGREDIENT_BY_NAME = new Map<string, Ingredient>();
for (const item of Object.values(INGREDIENTS)) {
  for (const label of [item.id, item.name, item.lookup, ...item.aliases]) {
    INGREDIENT_BY_NAME.set(normaliseName(label), item);
  }
}

const SEPARATORS = /\s*(?:\+|&|,|\/|\band\b|\bwith\b)\s*/i;

/** "Dolo 650 + Combiflam" typed as one entry is two medicines. */
export function splitEntry(input: string): string[] {
  const parts = input.split(SEPARATORS).filter((part) => normaliseName(part));
  return parts.length > 1 ? parts : [input];
}

function resolveOne(input: string): ResolvedMedicine {
  const clean = normaliseName(input);
  const unknown: ResolvedMedicine = { input, kind: "unknown", ingredients: [], variantUnknown: false };
  if (!clean) return unknown;

  const exact = INGREDIENT_BY_NAME.get(clean);
  if (exact) return { input, kind: "ingredient", ingredients: [exact], variantUnknown: false };

  const brand = BRAND_NAMES.find((name) => clean === name || clean.startsWith(`${name} `));
  if (!brand) return unknown;
  const rest = clean.slice(brand.length).split(" ").filter(Boolean);
  return {
    input,
    kind: "brand",
    ingredients: BRANDS[brand]!.map((id) => INGREDIENTS[id]!),
    variantUnknown: rest.some((word) => !HARMLESS_SUFFIX.has(word)),
  };
}

export function resolveMedicine(input: string): ResolvedMedicine {
  const parts = splitEntry(input);
  if (parts.length === 1) return resolveOne(input);

  const resolved = parts.map(resolveOne);
  const known = resolved.filter((r) => r.kind !== "unknown");
  if (!known.length) return resolveOne(input);
  return {
    input,
    kind: known.some((r) => r.kind === "brand") ? "brand" : "ingredient",
    ingredients: Array.from(new Set(known.flatMap((r) => r.ingredients))),
    variantUnknown: known.length < resolved.length || known.some((r) => r.variantUnknown),
  };
}

/** Brand names that are also ordinary words need a strength or form beside them. */
const AMBIGUOUS = new Set(["pan", "avil", "mox"]);

/** Brand or ingredient names mentioned inside free text, whole words only. */
export function findMedicineMentions(text: string): string[] {
  const haystack = ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")} `;
  const names = [...BRAND_NAMES, ...INGREDIENT_BY_NAME.keys()];
  const found = names.filter((name) =>
    AMBIGUOUS.has(name)
      ? new RegExp(` ${name} (\\d+|tab|tablet|capsule) `).test(haystack)
      : haystack.includes(` ${name} `)
  );
  // Keep "montek lc" and drop the shorter "montek" it contains.
  return found.filter((name) => !found.some((o) => o !== name && ` ${o} `.includes(` ${name} `)));
}
