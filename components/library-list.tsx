"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Bookmark,
  ExternalLink,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type SavedArticleRow = {
  id: string;
  source: string;
  external_id: string;
  title: string;
  authors: string | null;
  journal: string | null;
  year: number | null;
  url: string;
  abstract: string | null;
  created_at: string;
};

function citation(row: SavedArticleRow): string {
  const authors = row.authors?.trim() || "Authors not listed";
  const journal = row.journal?.trim();
  const year = row.year ? `(${row.year})` : "";
  return `${authors}. ${row.title}. ${journal ? `${journal} ` : ""}${year} ${row.url}`.replace(/\s+/g, " ").trim();
}

function shortAuthors(authors: string | null): string {
  if (!authors) return "Authors not listed";
  const parts = authors.split(",").map((a) => a.trim()).filter(Boolean);
  if (parts.length <= 3) return authors;
  return `${parts.slice(0, 3).join(", ")} et al.`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function LibraryList({ initialArticles }: { initialArticles: SavedArticleRow[] }) {
  const { t } = useI18n();
  const [articles, setArticles] = useState(initialArticles);
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter((row) =>
      [row.title, row.authors, row.journal, row.source, String(row.year ?? "")]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [articles, query]);

  async function remove(id: string) {
    if (removing) return;
    setRemoving(id);
    setError(null);
    try {
      const res = await fetch(`/api/saved?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        setError(t("auth.genericError"));
        return;
      }
      setArticles((rows) => rows.filter((row) => row.id !== id));
    } catch {
      setError(t("auth.genericError"));
    } finally {
      setRemoving(null);
    }
  }

  if (!articles.length) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/[0.08] text-primary">
          <Bookmark className="h-5 w-5" strokeWidth={1.6} />
        </span>
        <h2 className="mt-5 text-[17px] font-semibold tracking-tight text-foreground">
          {t("dashboard.noSaved")}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-[13px] leading-6 text-muted-foreground">
          Save a paper from the library and it will wait here with its full citation, ready to show a
          clinician or paste into your notes.
        </p>
        <Button asChild className="mt-6 gap-2">
          <Link href="/articles">
            <BookOpen className="h-4 w-4" strokeWidth={1.8} />
            {t("dashboard.browseLibrary")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.8}
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter your library"
            aria-label="Filter saved articles"
            className="h-10 rounded-full pl-10 text-[13px]"
          />
        </div>
        <p className="text-[11.5px] text-muted-foreground">
          {filtered.length} of {articles.length} saved
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-4 py-3 text-[12.5px] text-foreground/85"
        >
          {error}
        </p>
      ) : null}

      {filtered.length ? (
        <ul className="mt-5 space-y-3">
          {filtered.map((row) => {
            const open = expanded === row.id;
            return (
              <li
                key={row.id}
                className="group rounded-2xl border border-border bg-card p-5 shadow-soft transition-colors hover:border-primary/25"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="teal">{row.source}</Badge>
                  {row.year ? <Badge variant="outline">{row.year}</Badge> : null}
                  <span className="text-[11px] text-muted-foreground">
                    Saved {formatDate(row.created_at)}
                  </span>
                  <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
                    {row.external_id}
                  </span>
                </div>

                <h3 className="mt-3 text-[16px] font-semibold leading-6 tracking-tight text-foreground">
                  {row.title}
                </h3>
                <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
                  {shortAuthors(row.authors)}
                  {row.journal ? (
                    <>
                      {" · "}
                      <span className="italic">{row.journal}</span>
                    </>
                  ) : null}
                </p>

                {row.abstract ? (
                  <p className={cn("mt-3 text-[12.5px] leading-6 text-foreground/75", !open && "line-clamp-2")}>
                    {row.abstract}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3.5">
                  <CopyButton value={citation(row)} label="Copy citation" />
                  <Button asChild variant="ghost" size="sm" className="gap-1.5 px-2.5">
                    <a href={row.url} target="_blank" rel="noreferrer noopener">
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.8} />
                      Source
                    </a>
                  </Button>
                  {row.abstract ? (
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : row.id)}
                      className="text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {open ? t("common.close") : t("articles.abstract")}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void remove(row.id)}
                    disabled={removing === row.id}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-data-emergency/[0.07] hover:text-data-emergency disabled:opacity-50"
                  >
                    {removing === row.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" strokeWidth={1.8} />
                    )}
                    {t("common.remove")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
          <p className="text-[13.5px] font-medium text-foreground">No saved article matches that filter.</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-2 text-[12px] font-medium text-primary hover:underline"
          >
            {t("common.clear")}
          </button>
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/25 px-4 py-3.5">
        <p className="flex items-center gap-2 text-[11.5px] leading-5 text-muted-foreground">
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary/70" strokeWidth={1.8} />
          Saved records keep the publisher&apos;s metadata. MediAI never re-hosts full text.
        </p>
        <Link href="/articles" className="text-[12px] font-medium text-primary hover:underline">
          {t("dashboard.browseLibrary")}
        </Link>
      </div>
    </div>
  );
}
