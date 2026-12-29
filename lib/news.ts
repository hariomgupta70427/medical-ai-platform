/**
 * Health news from public RSS feeds.
 *
 * No API key, no account, no vendor: every source here is a feed the publisher
 * offers for syndication, fetched server-side and cached. Each was checked
 * live on 2026-12-29 and the dead ones (MedlinePlus, Harvard Health, NHS
 * Behind the Headlines, EurekAlert, Medical News Today) were dropped rather
 * than left in to fail quietly.
 *
 * What we show is the publisher's own headline and their own summary, with
 * their name on it and a link to the full piece. We do not fetch, store, or
 * re-publish the body of anyone's article — the summary a feed carries is what
 * the publisher put there to be syndicated, and the reading happens on their
 * site, which is also where their corrections and context live.
 *
 * Everything in a feed is untrusted input: markup is stripped rather than
 * rendered, lengths are capped, and links are rejected unless they are plain
 * http(s).
 */

import { createHash } from "node:crypto";

export type NewsCategory = "india" | "global" | "research" | "alerts";

export type NewsSource = {
  id: string;
  name: string;
  /** Who stands behind the claim, shown next to every item. */
  publisher: string;
  url: string;
  homepage: string;
  category: NewsCategory;
  /** Fewer items from chattier feeds, so one source cannot flood the page. */
  take: number;
};

export type NewsItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  publishedAt: string | null;
  sourceId: string;
  sourceName: string;
  publisher: string;
  category: NewsCategory;
};

export const NEWS_SOURCES: NewsSource[] = [
  {
    id: "who",
    name: "WHO",
    publisher: "World Health Organization",
    url: "https://www.who.int/rss-feeds/news-english.xml",
    homepage: "https://www.who.int/news",
    category: "global",
    take: 10,
  },
  {
    id: "hindu-health",
    name: "The Hindu · Health",
    publisher: "The Hindu",
    url: "https://www.thehindu.com/sci-tech/health/feeder/default.rss",
    homepage: "https://www.thehindu.com/sci-tech/health/",
    category: "india",
    take: 12,
  },
  {
    id: "sciencedaily-health",
    name: "ScienceDaily · Health",
    publisher: "ScienceDaily",
    url: "https://www.sciencedaily.com/rss/health_medicine.xml",
    homepage: "https://www.sciencedaily.com/news/health_medicine/",
    category: "research",
    take: 10,
  },
  {
    id: "sciencedaily-pharma",
    name: "ScienceDaily · Pharmacology",
    publisher: "ScienceDaily",
    url: "https://www.sciencedaily.com/rss/health_medicine/pharmacology.xml",
    homepage: "https://www.sciencedaily.com/news/health_medicine/pharmacology/",
    category: "research",
    take: 8,
  },
  {
    id: "lancet",
    name: "The Lancet",
    publisher: "The Lancet",
    url: "https://www.thelancet.com/rssfeed/lancet_current.xml",
    homepage: "https://www.thelancet.com/journals/lancet/issue/current",
    category: "research",
    take: 8,
  },
  {
    id: "nih",
    name: "NIH",
    publisher: "US National Institutes of Health",
    url: "https://www.nih.gov/news-releases/feed.xml",
    homepage: "https://www.nih.gov/news-events/news-releases",
    category: "research",
    take: 8,
  },
  {
    id: "fda-medwatch",
    name: "FDA MedWatch",
    publisher: "US Food and Drug Administration",
    url: "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/medwatch/rss.xml",
    homepage: "https://www.fda.gov/safety/medwatch-fda-safety-information-and-adverse-event-reporting-program",
    category: "alerts",
    take: 10,
  },
  {
    id: "fda-recalls",
    name: "FDA recalls",
    publisher: "US Food and Drug Administration",
    url: "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/recalls/rss.xml",
    homepage: "https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts",
    category: "alerts",
    take: 10,
  },
  {
    id: "fda-drugs",
    name: "FDA drug safety",
    publisher: "US Food and Drug Administration",
    url: "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/drugs/rss.xml",
    homepage: "https://www.fda.gov/drugs/drug-safety-and-availability",
    category: "alerts",
    take: 8,
  },
  {
    id: "cdc",
    name: "CDC newsroom",
    publisher: "US Centers for Disease Control and Prevention",
    url: "https://tools.cdc.gov/api/v2/resources/media/316422.rss",
    homepage: "https://www.cdc.gov/media/",
    category: "alerts",
    take: 8,
  },
];

const SOURCE_BY_ID = new Map(NEWS_SOURCES.map((s) => [s.id, s]));

export function getNewsSource(id: string): NewsSource | null {
  return SOURCE_BY_ID.get(id) ?? null;
}

/* ------------------------------------------------------------------ *
 * Parsing
 * ------------------------------------------------------------------ */

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ldquo: "\u201c",
  rdquo: "\u201d",
  lsquo: "\u2018",
  rsquo: "\u2019",
  mdash: "\u2014",
  ndash: "\u2013",
  hellip: "\u2026",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith("#")) {
      const code = body[1] === "x" || body[1] === "X"
        ? Number.parseInt(body.slice(2), 16)
        : Number.parseInt(body.slice(1), 10);
      // Only decode into printable scalar values; control characters stay escaped.
      if (Number.isFinite(code) && code >= 32 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

/**
 * Feed text is markup from someone else's CMS. We never render it: tags are
 * removed, entities decoded once, and whitespace collapsed, so what reaches a
 * React tree is plain text.
 */
export function toPlainText(value: string, max = 600): string {
  return decodeEntities(
    value
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]*>/g, " ")
  )
    // A second strip: an encoded "&lt;b&gt;" becomes a tag only after decoding.
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function firstTag(block: string, names: string[]): string {
  for (const name of names) {
    const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(block);
    if (match?.[1]) return match[1];
  }
  return "";
}

/** Atom puts the link in an attribute rather than in the element body. */
function atomLink(block: string): string {
  const alternate = /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(block);
  if (alternate?.[1]) return alternate[1];
  const plain = /<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i.exec(block);
  return plain?.[1] ?? "";
}

/** Only plain web links survive; `javascript:` and friends are dropped. */
export function safeLink(value: string): string | null {
  const raw = decodeEntities(value.trim());
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function toIso(value: string): string | null {
  const raw = decodeEntities(value.trim());
  if (!raw) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  // Guard against feeds with a clock problem.
  if (ms > Date.now() + 2 * 86_400_000 || ms < Date.parse("2000-01-01")) return null;
  return new Date(ms).toISOString();
}

export function itemId(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 16);
}

export function parseFeed(xml: string, source: NewsSource): NewsItem[] {
  const blocks = xml.split(/<item(?:\s[^>]*)?>|<entry(?:\s[^>]*)?>/i).slice(1);
  const items: NewsItem[] = [];
  const seen = new Set<string>();

  for (const raw of blocks) {
    const block = raw.split(/<\/item>|<\/entry>/i)[0] ?? raw;

    const title = toPlainText(firstTag(block, ["title"]), 220);
    const link = safeLink(firstTag(block, ["link", "guid"]) || atomLink(block));
    if (!title || !link) continue;

    const id = itemId(link);
    if (seen.has(id)) continue;
    seen.add(id);

    items.push({
      id,
      title,
      summary: toPlainText(
        firstTag(block, ["description", "summary", "content:encoded", "content"]),
        700
      ),
      url: link,
      publishedAt: toIso(firstTag(block, ["pubDate", "published", "updated", "dc:date"])),
      sourceId: source.id,
      sourceName: source.name,
      publisher: source.publisher,
      category: source.category,
    });

    if (items.length >= source.take) break;
  }

  return items;
}

/* ------------------------------------------------------------------ *
 * Fetching
 * ------------------------------------------------------------------ */

const FETCH_TIMEOUT_MS = 9_000;
/** Feeds update a few times a day; a quarter hour is plenty fresh. */
const REVALIDATE_SECONDS = 900;
const MAX_FEED_BYTES = 3 * 1024 * 1024;

async function fetchFeed(source: NewsSource): Promise<NewsItem[]> {
  try {
    const res = await fetch(source.url, {
      headers: {
        // A plain, non-identifying client name. No user or project details.
        "User-Agent": "MediAI-news-reader/1.0 (+rss)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS },
    });

    if (!res.ok) {
      console.warn("[news] feed unavailable", { source: source.id, status: res.status });
      return [];
    }

    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > MAX_FEED_BYTES) {
      console.warn("[news] feed too large", { source: source.id, length });
      return [];
    }

    const xml = await res.text();
    if (xml.length > MAX_FEED_BYTES) return [];
    return parseFeed(xml, source);
  } catch (err) {
    console.warn("[news] feed failed", {
      source: source.id,
      error: err instanceof Error ? err.name : "unknown",
    });
    return [];
  }
}

export type NewsFeed = {
  items: NewsItem[];
  /** Sources that answered, so the UI can be honest about a partial page. */
  okSources: string[];
  failedSources: string[];
};

function sortByDate(items: NewsItem[]): NewsItem[] {
  return [...items].sort((a, b) => {
    const left = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const right = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return right - left;
  });
}

/**
 * Reads every selected feed in parallel. One slow or broken publisher costs
 * its own items and nothing else.
 */
export async function getNews(
  category: NewsCategory | "all" = "all",
  limit = 40
): Promise<NewsFeed> {
  const sources = NEWS_SOURCES.filter((s) => category === "all" || s.category === category);
  const results = await Promise.all(
    sources.map(async (source) => ({ source, items: await fetchFeed(source) }))
  );

  const okSources: string[] = [];
  const failedSources: string[] = [];
  const items: NewsItem[] = [];
  // `itemId` hashes the article URL, and more than one feed can carry the
  // exact same link — a recall notice is routinely syndicated by both the
  // agency that issued it and a newsroom that just mirrors it. Within one
  // feed `parseFeed` already dedupes; across feeds it has no way to know, so
  // the same id would otherwise reach React twice and collide as a list key.
  const seenIds = new Set<string>();

  for (const { source, items: got } of results) {
    if (got.length) {
      okSources.push(source.id);
      for (const item of got) {
        if (seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        items.push(item);
      }
    } else {
      failedSources.push(source.id);
    }
  }

  // Interleave by date, but never let one prolific feed take the whole top.
  const sorted = sortByDate(items);
  const perSource = new Map<string, number>();
  const spread: NewsItem[] = [];
  const overflow: NewsItem[] = [];

  for (const item of sorted) {
    const used = perSource.get(item.sourceId) ?? 0;
    if (used < 4) {
      perSource.set(item.sourceId, used + 1);
      spread.push(item);
    } else {
      overflow.push(item);
    }
  }

  return { items: [...spread, ...overflow].slice(0, limit), okSources, failedSources };
}

/** Finds one item again by id, for the reader page. */
export async function getNewsItem(id: string): Promise<NewsItem | null> {
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  const feed = await getNews("all", 400);
  return feed.items.find((item) => item.id === id) ?? null;
}
