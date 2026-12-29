import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, MessageCircle, Pill } from "lucide-react";
import { getT } from "@/lib/locale-server";
import { getNewsItem } from "@/lib/news";
import { findMedicineMentions, resolveMedicine } from "@/lib/medicines";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const { t } = getT();
  const item = await getNewsItem(params.id).catch(() => null);
  if (!item) return { title: t("news.title") };
  return {
    title: item.title,
    description: item.summary.slice(0, 180) || t("meta.newsDesc"),
    // The article lives on the publisher's site; point crawlers there.
    alternates: { canonical: item.url },
  };
}

function formatDate(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(ms));
}

/**
 * A reading page for one headline.
 *
 * It deliberately does not reproduce the article. What a feed carries is the
 * publisher's own summary, offered for syndication, so that is what is shown —
 * with their name on it, in their words, and with the full piece one click
 * away on their site. The value this page adds is ours, not theirs: the
 * medicines named in the headline become links into our own drug pages, and
 * the question goes straight into the assistant.
 */
export default async function NewsItemPage({ params }: { params: { id: string } }) {
  const { t, locale } = getT();
  const item = await getNewsItem(params.id).catch(() => null);
  if (!item) notFound();

  const date = formatDate(item.publishedAt, locale);

  const mentioned = Array.from(
    new Map(
      findMedicineMentions(`${item.title} ${item.summary}`)
        .flatMap((mention) => resolveMedicine(mention).ingredients)
        .map((ingredient) => [ingredient.lookup, ingredient])
    ).values()
  ).slice(0, 6);

  const askHref = `/chat?q=${encodeURIComponent(
    t("news.askPrefix", { title: item.title.slice(0, 180) })
  )}`;

  return (
    <article className="container max-w-3xl py-10 sm:py-14">
      <Link
        href={`/news?c=${item.category}`}
        className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t("news.backToNews")}
      </Link>

      <header className="mt-5">
        {/* A Badge renders a div, which a paragraph element cannot legally
            contain — this causes a hydration mismatch, so this metadata row
            uses a div instead. */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
          <span className="font-medium text-foreground/80">{item.publisher}</span>
          {date ? (
            <>
              <span aria-hidden>·</span>
              <time dateTime={item.publishedAt ?? undefined}>{date}</time>
            </>
          ) : null}
          {item.category === "alerts" ? (
            <Badge variant="warning">{t("news.filterAlerts")}</Badge>
          ) : null}
        </div>
        <h1 className="display mt-3 text-[1.9rem] leading-[1.18] text-foreground sm:text-[2.5rem]">
          {item.title}
        </h1>
      </header>

      {item.summary ? (
        <section className="mt-7">
          <p className="eyebrow">{t("news.summaryFrom", { publisher: item.publisher })}</p>
          <blockquote className="mt-3 border-l-2 border-primary/30 pl-4 text-[15px] leading-[1.75] text-foreground/88">
            {item.summary}
          </blockquote>
        </section>
      ) : null}

      <div className="mt-7 flex flex-wrap items-center gap-2.5">
        <Button asChild className="gap-2">
          <a href={item.url} target="_blank" rel="noopener noreferrer nofollow">
            {t("news.readAt", { publisher: item.publisher })}
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </Button>
        <Button asChild variant="outline" className="gap-2">
          <Link href={askHref}>
            <MessageCircle className="h-4 w-4" />
            {t("news.askMediAI")}
          </Link>
        </Button>
      </div>

      <p className="mt-4 rounded-xl border border-border bg-muted/40 px-4 py-3 text-[11.5px] leading-5 text-muted-foreground">
        {t("news.attribution", { publisher: item.publisher })}
      </p>

      {mentioned.length ? (
        <section className="mt-9 border-t border-border pt-7">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
            <Pill className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
            {t("news.mentioned")}
          </p>
          <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">
            {t("news.mentionedBody")}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {mentioned.map((ingredient) => (
              <li key={ingredient.lookup}>
                <Link
                  href={`/drugs/${encodeURIComponent(ingredient.lookup)}`}
                  className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-[12px] text-foreground/85 transition-colors hover:border-primary/30 hover:text-primary"
                >
                  {ingredient.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-9 border-t border-border pt-5 text-[11px] leading-5 text-muted-foreground">
        {t("chat.disclaimer")}
      </p>
    </article>
  );
}
