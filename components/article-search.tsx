"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  Loader2,
  Quote,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { ArticleSaveButton, type SaveableArticle } from "@/components/article-save-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Article } from "@/lib/europepmc";

const TOPICS: { key: string; query: string }[] = [
  { key: "articles.topic.nutrition", query: "nutrition diet" },
  { key: "articles.topic.heart", query: "cardiovascular disease prevention" },
  { key: "articles.topic.diabetes", query: "diabetes mellitus management" },
  { key: "articles.topic.mental", query: "mental health depression anxiety" },
  { key: "articles.topic.drugs", query: "adverse drug reactions pharmacovigilance" },
  { key: "articles.topic.sleep", query: "sleep disorders insomnia" },
];

function toSaveable(article: Article): SaveableArticle {
  return {
    source: article.source,
    externalId: article.id,
    title: article.title,
    authors: article.authors,
    journal: article.journal,
    year: article.year,
    url: article.url,
    abstract: article.abstract,
  };
}

function shortAuthors(authors: string): string {
  const parts = authors.split(",").map((a) => a.trim()).filter(Boolean);
  if (parts.length <= 3) return authors;
  return `${parts.slice(0, 3).join(", ")} et al.`;
}

function ArticleRow({
  article,
  signedIn,
}: {
  article: Article;
  signedIn: boolean;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  return (
    <li className="group rounded-2xl border border-border bg-card p-5 shadow-soft transition-colors hover:border-primary/25">
      <div className="flex flex-wrap items-center gap-2">
        {article.openAccess ? (
          <Badge variant="teal">
            <Sparkles className="h-3 w-3" />
            {t("articles.openAccess")}
          </Badge>
        ) : null}
        {article.year ? <Badge variant="outline">{article.year}</Badge> : null}
        {article.citedBy > 0 ? (
          <span className="text-[11px] text-muted-foreground">
            {article.citedBy.toLocaleString("en-IN")} citations
          </span>
        ) : null}
        <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
          {article.source} · {article.id}
        </span>
      </div>

      <h3 className="mt-3 text-[16.5px] font-semibold leading-6 tracking-tight text-foreground">
        <Link href={`/articles/${encodeURIComponent(article.id)}`} className="hover:text-primary">
          {article.title}
        </Link>
      </h3>

      <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
        {shortAuthors(article.authors)}
        {article.journal ? (
          <>
            {" · "}
            <span className="italic">{article.journal}</span>
          </>
        ) : null}
      </p>

      {article.abstract ? (
        <p
          className={cn(
            "mt-3 text-[13px] leading-6 text-foreground/75",
            !expanded && "line-clamp-3"
          )}
        >
          {article.abstract}
        </p>
      ) : (
        <p className="mt-3 text-[12.5px] text-muted-foreground">
          No abstract is available for this record.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 px-2.5">
          <Link href={`/articles/${encodeURIComponent(article.id)}`}>
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.8} />
            {t("articles.readMore")}
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </Button>
        <ArticleSaveButton article={toSaveable(article)} signedIn={signedIn} />
        {article.abstract ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="ml-auto text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
          >
            {expanded ? t("common.close") : t("common.learnMore")}
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function ArticleSearch({
  initialQuery,
  initialArticles,
  initialHitCount,
  initialSource,
  initialUnavailable,
  signedIn,
}: {
  initialQuery: string;
  initialArticles: Article[];
  initialHitCount: number;
  initialSource: "europepmc" | "pubmed";
  initialUnavailable: boolean;
  signedIn: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();

  const [value, setValue] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [articles, setArticles] = useState<Article[]>(initialArticles);
  const [hitCount, setHitCount] = useState(initialHitCount);
  const [source, setSource] = useState<"europepmc" | "pubmed">(initialSource);
  const [unavailable, setUnavailable] = useState(initialUnavailable);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastRequest = useRef(0);

  const run = useCallback(
    async (raw: string) => {
      const q = raw.trim().slice(0, 200);
      if (q.length < 2) return;

      const id = Date.now();
      lastRequest.current = id;
      setLoading(true);
      setError(null);
      setUnavailable(false);

      try {
        const res = await fetch(`/api/articles?q=${encodeURIComponent(q)}`, {
          cache: "no-store",
        });
        const data = (await res.json().catch(() => ({}))) as {
          articles?: Article[];
          hitCount?: number;
          source?: "europepmc" | "pubmed";
          unavailable?: boolean;
          error?: string;
        };
        if (lastRequest.current !== id) return;

        if (!res.ok) {
          setError(data.error || t("articles.unavailable"));
          return;
        }

        setArticles(Array.isArray(data.articles) ? data.articles : []);
        setHitCount(Number(data.hitCount ?? 0));
        setSource(data.source === "pubmed" ? "pubmed" : "europepmc");
        setUnavailable(Boolean(data.unavailable));
        setError(null);
        setQuery(q);
        router.replace(`/articles?q=${encodeURIComponent(q)}`, { scroll: false });
      } catch {
        if (lastRequest.current === id) {
          setUnavailable(true);
          setError(t("articles.unavailable"));
        }
      } finally {
        if (lastRequest.current === id) setLoading(false);
      }
    },
    [router, t]
  );

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(value);
        }}
        role="search"
        className="flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.8}
          />
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t("articles.searchPlaceholder")}
            aria-label={t("articles.searchPlaceholder")}
            className="h-12 rounded-full pl-11 pr-4 text-[14px]"
          />
        </div>
        <Button type="submit" size="lg" disabled={loading} className="gap-2 rounded-full px-6">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {t("common.search")}
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[10.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {t("articles.topics")}
        </span>
        {TOPICS.map((topic) => (
          <button
            key={topic.key}
            type="button"
            onClick={() => {
              setValue(topic.query);
              void run(topic.query);
            }}
            className="rounded-full border border-border bg-card px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
          >
            {t(topic.key)}
          </button>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="eyebrow">{t("articles.results")}</p>
          <h2 className="mt-1.5 text-[19px] font-semibold tracking-tight text-foreground">
            {query ? `“${query}”` : t("articles.title")}
          </h2>
        </div>
        <p className="text-[11.5px] text-muted-foreground">
          {hitCount > 0
            ? `${hitCount.toLocaleString("en-IN")} ${t("articles.results")} · ${
                source === "pubmed" ? t("articles.sourcePubmed") : "Europe PMC"
              }`
            : source === "pubmed"
              ? t("articles.sourcePubmed")
              : "Europe PMC"}
        </p>
      </div>

      {error ? (
        <p className="mt-5 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-4 py-3 text-[12.5px] text-foreground/85">
          {error}
        </p>
      ) : null}

      {loading ? (
        <ul className="mt-5 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="rounded-2xl border border-border bg-card p-5">
              <div className="h-3 w-24 animate-shimmer rounded-full" />
              <div className="mt-3 h-4 w-4/5 animate-shimmer rounded-full" />
              <div className="mt-2 h-3 w-2/5 animate-shimmer rounded-full" />
              <div className="mt-4 space-y-1.5">
                <div className="h-3 w-full animate-shimmer rounded-full" />
                <div className="h-3 w-11/12 animate-shimmer rounded-full" />
              </div>
            </li>
          ))}
        </ul>
      ) : articles.length ? (
        <ul className="mt-5 space-y-3">
          {articles.map((article) => (
            <ArticleRow key={`${article.source}-${article.id}`} article={article} signedIn={signedIn} />
          ))}
        </ul>
      ) : unavailable ? (
        <div className="mt-5 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <RefreshCw className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <p className="mt-4 text-[14px] font-medium text-foreground">{t("articles.unavailable")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4 gap-1.5"
            onClick={() => void run(query || value)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t("articles.retry")}
          </Button>
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <BookOpen className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <p className="mt-4 text-[14px] font-medium text-foreground">{t("articles.noResults")}</p>
          <p className="mt-1.5 text-[12px] text-muted-foreground">
            Try a broader topic, or search the generic name of a medicine.
          </p>
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-muted/30 px-4 py-3">
        <Quote className="h-4 w-4 shrink-0 text-primary/70" strokeWidth={1.8} />
        <p className="flex-1 text-[11.5px] leading-5 text-muted-foreground">
          Only open-access records are searched. Abstracts are shown as published — MediAI does not
          rewrite them.
        </p>
        <a
          href="https://europepmc.org/"
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-primary hover:underline"
        >
          Europe PMC <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
