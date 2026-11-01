/**
 * Retrieval for grounded answers. Everything here is a live public source:
 * PubChem (compound facts), openFDA (US label sections), Europe PMC
 * (open-access abstracts). We never invent a fact or a citation, and we
 * degrade to an empty context rather than failing the answer.
 */

import { getDrugSummary } from "@/lib/pubchem";
import { getLabel } from "@/lib/openfda";
import { searchArticles, type Article } from "@/lib/europepmc";
import type { Source } from "@/lib/types";

export type RetrievedContext = {
  text: string;
  sources: Source[];
  drugs: string[];
  articleCount: number;
};

const COMMON_DRUGS = [
  "paracetamol",
  "acetaminophen",
  "aspirin",
  "ibuprofen",
  "naproxen",
  "diclofenac",
  "metformin",
  "glimepiride",
  "insulin",
  "amoxicillin",
  "azithromycin",
  "doxycycline",
  "ciprofloxacin",
  "ceftriaxone",
  "atorvastatin",
  "rosuvastatin",
  "omeprazole",
  "pantoprazole",
  "ranitidine",
  "cetirizine",
  "levocetirizine",
  "loratadine",
  "fexofenadine",
  "montelukast",
  "losartan",
  "telmisartan",
  "amlodipine",
  "metoprolol",
  "atenolol",
  "ramipril",
  "enalapril",
  "hydrochlorothiazide",
  "furosemide",
  "spironolactone",
  "warfarin",
  "clopidogrel",
  "apixaban",
  "rivaroxaban",
  "levothyroxine",
  "salbutamol",
  "albuterol",
  "budesonide",
  "prednisolone",
  "dexamethasone",
  "sertraline",
  "fluoxetine",
  "escitalopram",
  "amitriptyline",
  "diazepam",
  "alprazolam",
  "tramadol",
  "morphine",
  "codeine",
  "hydroxychloroquine",
  "methotrexate",
  "allopurinol",
  "colchicine",
  "digoxin",
  "nitroglycerin",
  "sildenafil",
  "tadalafil",
  "finasteride",
  "tamsulosin",
  "ondansetron",
  "domperidone",
  "dextromethorphan",
  "guaifenesin",
  "caffeine",
  "nicotine",
  "cholecalciferol",
  "vitamin d",
  "vitamin d3",
  "ferrous sulfate",
  "folic acid",
  "calcium carbonate",
  "zinc",
  "oral rehydration salts",
  "ors",
  "dolo",
  "crocin",
  "combiflam",
  "augmentin",
  "azithral",
  "allegra",
  "montek",
  "telma",
  "ecosprin",
  "shelcal",
  "limcee",
  "thyronorm",
  "glycomet",
  "januvia",
  "forxiga",
  "dapagliflozin",
  "empagliflozin",
  "semaglutide",
  "liraglutide",
  "ozempic",
  "rybelsus",
];

const SUFFIX_PATTERN =
  /\b[a-z]{4,}(?:olol|pril|statin|mycin|cillin|prazole|sartan|dipine|formin|zepam|oxetine|triptan|parin|azole|vir|mab|tidine)\b/g;

const FILLER = new Set([
  "what",
  "which",
  "when",
  "where",
  "about",
  "does",
  "should",
  "could",
  "would",
  "there",
  "their",
  "medicine",
  "medicines",
  "tablet",
  "tablets",
  "drug",
  "drugs",
  "dose",
  "dosing",
  "safe",
  "safety",
  "side",
  "effect",
  "effects",
  "interaction",
  "interactions",
  "pregnancy",
  "alcohol",
  "with",
  "take",
  "taking",
  "used",
  "use",
  "works",
  "work",
]);

function dedupe(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

/** Cheap, deterministic drug-name detection. No LLM call, no extra latency. */
export function extractDrugCandidates(query: string): string[] {
  const text = query.toLowerCase();
  const found: string[] = [];

  for (const name of COMMON_DRUGS) {
    if (text.includes(name)) found.push(name);
  }

  for (const match of text.matchAll(SUFFIX_PATTERN)) {
    const word = match[0];
    if (!FILLER.has(word) && word.length >= 6) found.push(word);
  }

  // Quoted names: "tell me about 'augmentin'"
  for (const match of query.matchAll(/["“'']([a-zA-Z][a-zA-Z0-9 -]{2,40})["”'']/g)) {
    if (match[1]) found.push(match[1].trim().toLowerCase());
  }

  return dedupe(found).slice(0, 2);
}

function excerpt(text: string | null | undefined, max = 1_000): string | null {
  if (!text) return null;
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function articleSource(a: Article, id: number): Source {
  const year = a.year ? ` (${a.year})` : "";
  return {
    id,
    kind: "europepmc",
    title: `${a.title}${year}`,
    url: a.url,
    detail: [a.authors, a.journal].filter(Boolean).join(" · ").slice(0, 180),
  };
}

/**
 * Build a compact, citation-numbered context. Latency budget is 6 s for the
 * whole retrieval; missing pieces are simply omitted, never faked.
 */
export async function retrieveContext(query: string, signal?: AbortSignal): Promise<RetrievedContext> {
  const drugs = extractDrugCandidates(query);
  const articleQuery = query.replace(/\s+/g, " ").trim().slice(0, 180);

  const [articlesResult, drugResults] = await Promise.all([
    withTimeout(
      searchArticles(articleQuery, { pageSize: 4, openAccessOnly: true }),
      6_000
    ),
    Promise.all(
      drugs.map(async (name) => {
        const [summary, label] = await Promise.all([
          withTimeout(getDrugSummary(name), 6_000),
          withTimeout(getLabel(name), 6_000),
        ]);
        return { name, summary, label };
      })
    ),
  ]);

  if (signal?.aborted) {
    return { text: "", sources: [], drugs: [], articleCount: 0 };
  }

  const sources: Source[] = [];
  const blocks: string[] = [];
  let nextId = 1;

  for (const { name, summary, label } of drugResults) {
    if (!summary) continue;

    const id = nextId++;
    sources.push({
      id,
      kind: "pubchem",
      title: `${summary.title} — PubChem CID ${summary.cid}`,
      url: summary.pubchemUrl,
      detail: [summary.formula, summary.weight ? `${summary.weight} g/mol` : null]
        .filter(Boolean)
        .join(" · "),
    });

    const facts = [
      `### [${id}] PubChem: ${summary.title} (CID ${summary.cid})`,
      `URL: ${summary.pubchemUrl}`,
      summary.formula ? `Molecular formula: ${summary.formula}` : null,
      summary.weight ? `Molecular weight: ${summary.weight} g/mol` : null,
      summary.iupac ? `IUPAC name: ${summary.iupac}` : null,
      summary.smiles ? `SMILES: ${summary.smiles}` : null,
      summary.xlogp ? `XLogP: ${summary.xlogp}` : null,
    ]
      .filter(Boolean)
      .join("\n");
    blocks.push(facts);

    if (label) {
      const labelId = nextId++;
      const labelName = label.brandName ?? label.genericName ?? name;
      sources.push({
        id: labelId,
        kind: "openfda",
        title: `${labelName} — US FDA label`,
        url: `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(name)}`,
        detail: "US prescribing information (may differ from Indian labelling)",
      });

      const sections = [
        label.indications ? `Indications and usage: ${excerpt(label.indications)}` : null,
        label.boxedWarning ? `Boxed warning: ${excerpt(label.boxedWarning, 700)}` : null,
        label.warnings ? `Warnings and cautions: ${excerpt(label.warnings, 900)}` : null,
        label.interactions ? `Drug interactions: ${excerpt(label.interactions, 900)}` : null,
        label.contraindications ? `Contraindications: ${excerpt(label.contraindications, 700)}` : null,
        label.adverseReactions ? `Adverse reactions: ${excerpt(label.adverseReactions, 700)}` : null,
      ].filter(Boolean);

      if (sections.length) {
        blocks.push(
          [
            `### [${labelId}] US FDA label: ${labelName}`,
            "This is the US label, not Indian prescribing information. Label sections are not a pairwise interaction checker.",
            ...sections,
          ].join("\n")
        );
      }
    }
  }

  const articles = articlesResult?.articles ?? [];
  for (const article of articles) {
    const id = nextId++;
    sources.push(articleSource(article, id));
    const abstract = excerpt(article.abstract, 900);
    blocks.push(
      [
        `### [${id}] Europe PMC: ${article.title}`,
        `${article.authors}${article.journal ? ` · ${article.journal}` : ""}${article.year ? ` · ${article.year}` : ""}`,
        `URL: ${article.url}`,
        abstract ? `Abstract: ${abstract}` : null,
      ]
        .filter(Boolean)
        .join("\n")
    );
  }

  return {
    text: blocks.join("\n\n").slice(0, 12_000),
    sources,
    drugs,
    articleCount: articles.length,
  };
}
