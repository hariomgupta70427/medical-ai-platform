import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Newspaper, Radio } from "lucide-react";
import { getT } from "@/lib/locale-server";
import { getNews, NEWS_SOURCES, type NewsCategory } from "@/lib/news";
import { Badge } from "@/components/ui/badge";

// Feeds are cached by the fetch layer for 15 minutes; the page itself can be
// rendered fresh cheaply because there is no per-user content on it.
export const revalidate = 300;

const CATEGORIES: { key: NewsCategory | "all"; label: string }[] = [
  { key: "all", label: "news.filterAll" },
  { key: "alerts", label: "news.filterAlerts" },
  { key: "india", label: "news.filterIndia" },
  { key: "global", label: "news.filterGlobal" },
  { key: "research", label: "news.filterResearch" },
];

export function generateMetadata(): Metadata {
  const { t } = getT();
  return { title: t("news.title"), description: t("meta.newsDesc") };
}

function isCategory(value: string | undefined): value is NewsCategory {
  return value === "india" || value === "global" || value === "research" || value === "alerts";
}

function relativeDay(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const tag = locale === "hi" ? "hi-IN" : "en-IN";
  return new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(ms)
  );
}

export default async function NewsPage({
  searchParams,
}: {
  searchParams: { c?: string };
}) {
  const { t, locale } = getT();
  const category = isCategory(searchParams.c) ? searchParams.c : "all";
  const { items, okSources, failedSources } = await getNews(category, 42);

  const totalSources = NEWS_SOURCES.filter(
    (s) => category === "all" || s.category === category
  ).length;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-12 sm:py-16">
          <Badge variant="teal" className="px-3 py-1">
            <Radio className="h-3 w-3" />
            {t("news.badge")}
          </Badge>
          <h1 className="display mt-5 max-w-2xl text-[2.5rem] text-foreground sm:text-[3.4rem]">
            {t("news.title")}
          </h1>
          <p className="mt-4 max-w-2xl text-[14.5px] leading-7 text-muted-foreground">
            {t("news.subtitle")}
          </p>

          <nav aria-label={t("news.filterLabel")} className="mt-7 flex flex-wrap gap-2">
            {CATEGORIES.map((item) => {
              const active = item.key === category;
              return (
                <Link
                  key={item.key}
                  href={item.key === "all" ? "/news" : `/news?c=${item.key}`}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "inline-flex h-9 items-center rounded-full bg-primary px-4 text-[12.5px] font-medium text-primary-foreground"
                      : "inline-flex h-9 items-center rounded-full border border-border px-4 text-[12.5px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
                  }
                >
                  {t(item.label)}
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      <section className="container py-10 sm:py-14">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-6">
            <p className="text-[14px] font-medium text-foreground">{t("news.emptyTitle")}</p>
            <p className="mt-1.5 text-[13px] leading-6 text-muted-foreground">
              {t("news.emptyBody")}
            </p>
          </div>
        ) : (
          <>
            <p className="eyebrow">
              {t("news.counted", { count: items.length, sources: okSources.length })}
            </p>

            <ol className="mt-5 grid gap-3 lg:grid-cols-2">
              {items.map((item) => {
                const date = relativeDay(item.publishedAt, locale);
                return (
                  <li key={item.id}>
                    <Link
                      href={`/news/${item.id}`}
                      className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/30 hover:bg-accent/20"
                    >
                      {/* A Badge renders a div, which a paragraph element
                          cannot legally contain — the browser closes the
                          paragraph early, giving React a different tree than
                          it rendered and causing a hydration mismatch. This
                          metadata row is not prose, so a div is correct here
                          regardless. */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                        <span className="font-medium text-foreground/75">{item.sourceName}</span>
                        {date ? (
                          <>
                            <span aria-hidden>·</span>
                            <time dateTime={item.publishedAt ?? undefined}>{date}</time>
                          </>
                        ) : null}
                        {item.category === "alerts" ? (
                          <Badge variant="warning" className="ml-1">
                            {t("news.filterAlerts")}
                          </Badge>
                        ) : null}
                      </div>
                      <h2 className="mt-2 text-[15px] font-semibold leading-6 text-foreground group-hover:text-primary">
                        {item.title}
                      </h2>
                      {item.summary ? (
                        <p className="mt-2 line-clamp-3 text-[13px] leading-6 text-muted-foreground">
                          {item.summary}
                        </p>
                      ) : null}
                      <span className="mt-auto pt-3 text-[11.5px] font-medium text-primary">
                        {t("news.read")} →
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </>
        )}

        {failedSources.length > 0 && items.length > 0 ? (
          <p className="mt-6 rounded-xl border border-border bg-muted/40 px-4 py-3 text-[11.5px] leading-5 text-muted-foreground">
            {t("news.partial", { ok: okSources.length, total: totalSources })}
          </p>
        ) : null}

        <div className="mt-10 rounded-2xl border border-border bg-card p-5">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-foreground">
            <Newspaper className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
            {t("news.sourcesTitle")}
          </p>
          <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
            {t("news.sourcesBody")}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {NEWS_SOURCES.map((source) => (
              <li key={source.id}>
                <a
                  href={source.homepage}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-[11.5px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
                >
                  {source.name}
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
