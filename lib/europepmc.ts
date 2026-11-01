/**
 * Europe PMC REST client. No API key. Open-access records only.
 * We store and display citation metadata + the publisher's abstract; we
 * never re-host paywalled full text.
 */

const BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";

export type Article = {
  id: string;
  source: string;
  pmid: string | null;
  pmcid: string | null;
  doi: string | null;
  title: string;
  authors: string;
  journal: string | null;
  year: number | null;
  abstract: string | null;
  citedBy: number;
  openAccess: boolean;
  url: string;
  publishedDate: string | null;
};

type EpmcResult = {
  id?: string;
  source?: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  journalTitle?: string;
  pubYear?: string;
  abstractText?: string;
  citedByCount?: number;
  isOpenAccess?: string;
  fullTextUrlList?: { fullTextUrl?: { url?: string; availability?: string }[] };
  firstPublicationDate?: string;
};

function stripTags(value: string | undefined): string | null {
  if (!value) return null;
  const text = value
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return text || null;
}

function toArticle(r: EpmcResult): Article {
  const id = r.id || r.pmid || r.pmcid || r.doi || "";
  const source = r.source || "MED";
  const pmcid = r.pmcid || null;
  const doi = r.doi || null;

  let url = `https://europepmc.org/article/${source}/${encodeURIComponent(id)}`;
  if (pmcid) url = `https://europepmc.org/articles/${pmcid}`;
  else if (doi) url = `https://doi.org/${doi}`;

  return {
    id,
    source,
    pmid: r.pmid || null,
    pmcid,
    doi,
    title: stripTags(r.title) || "Untitled record",
    authors: stripTags(r.authorString) || "Authors not listed",
    journal: stripTags(r.journalTitle),
    year: r.pubYear ? Number(r.pubYear) || null : null,
    abstract: stripTags(r.abstractText),
    citedBy: Number(r.citedByCount ?? 0) || 0,
    openAccess: r.isOpenAccess === "Y",
    url,
    publishedDate: r.firstPublicationDate || null,
  };
}

export async function searchArticles(
  query: string,
  options: { pageSize?: number; openAccessOnly?: boolean } = {}
): Promise<{ articles: Article[]; hitCount: number }> {
  const q = query.trim().slice(0, 240);
  if (!q) return { articles: [], hitCount: 0 };

  const pageSize = Math.min(Math.max(options.pageSize ?? 18, 1), 30);
  const openAccess = options.openAccessOnly !== false ? " AND OPEN_ACCESS:Y" : "";
  const url =
    `${BASE}?query=${encodeURIComponent(`(${q})${openAccess}`)}` +
    `&format=json&pageSize=${pageSize}&resultType=core&sort=CITED%20desc`;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3_600 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { articles: [], hitCount: 0 };
    const data = (await res.json()) as {
      hitCount?: number;
      resultList?: { result?: EpmcResult[] };
    };
    const articles = (data.resultList?.result ?? []).map(toArticle).filter((a) => a.id);
    return { articles, hitCount: Number(data.hitCount ?? articles.length) };
  } catch {
    return { articles: [], hitCount: 0 };
  }
}

export async function getArticle(id: string): Promise<Article | null> {
  const clean = id.trim().slice(0, 80).replace(/"/g, "");
  if (!clean) return null;

  const queries = [`EXT_ID:${clean}`, `PMCID:${clean}`, `DOI:"${clean}"`];
  for (const query of queries) {
    try {
      const res = await fetch(
        `${BASE}?query=${encodeURIComponent(query)}&format=json&pageSize=1&resultType=core`,
        {
          headers: { Accept: "application/json" },
          next: { revalidate: 86_400 },
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { resultList?: { result?: EpmcResult[] } };
      const result = data.resultList?.result?.[0];
      if (result) return toArticle(result);
    } catch {
      continue;
    }
  }
  return null;
}

export function citation(a: Article): string {
  const authors = a.authors.length > 160 ? `${a.authors.slice(0, 157)}…` : a.authors;
  const journal = a.journal ? ` ${a.journal}.` : "";
  const year = a.year ? ` ${a.year};` : "";
  const doi = a.doi ? ` doi:${a.doi}` : a.pmid ? ` PMID:${a.pmid}` : "";
  return `${authors}. ${a.title}.${journal}${year}${doi}`.replace(/\s+/g, " ").trim();
}
