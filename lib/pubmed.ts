/**
 * PubMed (NCBI E-utilities) fallback for the library.
 *
 * No API key required (anonymous use is rate-limited to ~3 req/s, which is
 * fine for a fallback). Used only when Europe PMC is unreachable, so the
 * library still returns real records during an upstream outage. Records are
 * labelled source "PUBMED" so the UI can say honestly which index answered.
 */
import type { Article } from "./europepmc";

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

type EsummaryRecord = {
  title?: string;
  authors?: { name?: string }[];
  fulljournalname?: string;
  pubdate?: string;
  articleids?: { idtype?: string; value?: string }[];
};

type EsummaryResponse = {
  result?: {
    uids?: string[];
    [uid: string]: EsummaryRecord | string[] | undefined;
  };
};

function toArticle(uid: string, r: EsummaryRecord): Article {
  const doi = r.articleids?.find((a) => a.idtype === "doi")?.value ?? null;
  return {
    id: uid,
    source: "PUBMED",
    pmid: uid,
    pmcid: null,
    doi,
    title: r.title?.trim() || "Untitled record",
    authors: (r.authors ?? []).map((a) => a.name).filter(Boolean).join(", ") || "Authors not listed",
    journal: r.fulljournalname?.trim() || null,
    year: r.pubdate ? Number(r.pubdate.slice(0, 4)) || null : null,
    abstract: null,
    citedBy: 0,
    // The fallback query filters on "free full text[sb]", so every hit is OA.
    openAccess: true,
    url: `https://pubmed.ncbi.nlm.nih.gov/${uid}/`,
    publishedDate: r.pubdate || null,
  };
}

async function getJson(url: string, timeoutMs = 10_000): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`pubmed http ${res.status}`);
  return res.json();
}

function parseSummaries(data: unknown): Map<string, EsummaryRecord> {
  const result = (data as EsummaryResponse).result ?? {};
  const map = new Map<string, EsummaryRecord>();
  for (const uid of result.uids ?? []) {
    const rec = result[uid];
    if (rec && typeof rec === "object" && !Array.isArray(rec)) map.set(uid, rec);
  }
  return map;
}

/** Search PubMed for free-full-text records matching the query. */
export async function searchPubmed(
  query: string,
  pageSize: number
): Promise<{ articles: Article[]; hitCount: number }> {
  const term = `${query} AND free full text[sb]`;
  const search = (await getJson(
    `${EUTILS}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(term)}&retmode=json&retmax=${pageSize}`
  )) as { esearchresult?: { count?: string; idlist?: string[] } };
  const ids = search.esearchresult?.idlist ?? [];
  const hitCount = Number(search.esearchresult?.count ?? ids.length) || 0;
  if (!ids.length) return { articles: [], hitCount };

  const summaries = parseSummaries(
    await getJson(`${EUTILS}/esummary.fcgi?db=pubmed&id=${ids.join(",")}&retmode=json`)
  );
  const articles = ids
    .map((id) => ({ id, rec: summaries.get(id) }))
    .filter((x): x is { id: string; rec: EsummaryRecord } => Boolean(x.rec))
    .map((x) => toArticle(x.id, x.rec));
  return { articles, hitCount };
}

/** Single-record lookup: by PMID (numeric) or by DOI. */
export async function getPubmedArticle(id: string): Promise<Article | null> {
  let ids: string[] = [];
  if (/^\d{5,9}$/.test(id)) {
    ids = [id];
  } else {
    const search = (await getJson(
      `${EUTILS}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(`${id}[doi]`)}&retmode=json&retmax=1`
    )) as { esearchresult?: { idlist?: string[] } };
    ids = search.esearchresult?.idlist ?? [];
  }
  if (!ids.length) return null;
  const summaries = parseSummaries(
    await getJson(`${EUTILS}/esummary.fcgi?db=pubmed&id=${ids.join(",")}&retmode=json`)
  );
  const rec = summaries.get(ids[0]!);
  return rec ? toArticle(ids[0]!, rec) : null;
}
