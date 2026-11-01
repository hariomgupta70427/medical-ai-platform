import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ExternalLink,
  FileText,
  Quote,
  Users,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { citation, getArticle } from "@/lib/europepmc";
import { getT } from "@/lib/locale-server";
import { ArticleSaveButton } from "@/components/article-save-button";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const revalidate = 86_400;

type Params = { id: string };

function decodeId(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const article = await getArticle(decodeId(params.id)).catch(() => null);
  if (!article) return { title: "Article not found" };
  return {
    title: article.title,
    description: article.abstract?.slice(0, 180) ?? `Open-access record from Europe PMC: ${article.title}`,
  };
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { t } = getT();
  const id = decodeId(params.id);
  const [article, user] = await Promise.all([
    getArticle(id).catch(() => null),
    getSessionUser().catch(() => null),
  ]);

  if (!article) notFound();

  let saved = false;
  if (user) {
    try {
      const rows = await query<{ id: string }>(
        `SELECT id FROM saved_articles
          WHERE user_id = ? AND source = ? AND external_id = ? LIMIT 1`,
        [user.id, article.source, article.id]
      );
      saved = rows.length > 0;
    } catch {
      saved = false;
    }
  }

  const cite = citation(article);
  const saveable = {
    source: article.source,
    externalId: article.id,
    title: article.title,
    authors: article.authors,
    journal: article.journal,
    year: article.year,
    url: article.url,
    abstract: article.abstract,
  };

  return (
    <div>
      <section className="border-b border-border bg-muted/25">
        <div className="container py-8 sm:py-10">
          <Link
            href="/articles"
            className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("articles.backToLibrary")}
          </Link>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {article.openAccess ? (
              <Badge variant="teal">
                <BookOpen className="h-3 w-3" />
                {t("articles.openAccess")}
              </Badge>
            ) : (
              <Badge variant="outline">Abstract only</Badge>
            )}
            <Badge variant="outline">{article.source}</Badge>
            {article.year ? (
              <Badge variant="outline">
                <CalendarDays className="h-3 w-3" />
                {article.year}
              </Badge>
            ) : null}
            {article.citedBy > 0 ? (
              <Badge variant="secondary">
                {article.citedBy.toLocaleString("en-IN")} citations
              </Badge>
            ) : null}
          </div>

          <h1 className="display mt-4 max-w-4xl text-[2rem] leading-[1.1] text-foreground sm:text-[2.7rem]">
            {article.title}
          </h1>

          <p className="mt-4 flex items-start gap-2 text-[13px] leading-6 text-muted-foreground">
            <Users className="mt-1 h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
            <span className="max-w-3xl">{article.authors}</span>
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
            {article.journal ? <span className="italic">{article.journal}</span> : null}
            {article.publishedDate ? <span>Published {article.publishedDate}</span> : null}
            {article.doi ? <span className="font-mono text-[11px]">doi:{article.doi}</span> : null}
            {article.pmid ? <span className="font-mono text-[11px]">PMID:{article.pmid}</span> : null}
          </div>
        </div>
      </section>

      <div className="container py-8 sm:py-12">
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          <article className="min-w-0 lg:col-span-8">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="eyebrow">{t("articles.abstract")}</p>
                <CopyButton value={article.abstract ?? cite} label="Copy abstract" />
              </div>

              {article.abstract ? (
                <div className="prose-medical mt-4 max-w-none">
                  {article.abstract
                    .split(/\n{2,}/)
                    .filter(Boolean)
                    .map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                </div>
              ) : (
                <p className="mt-4 text-[13.5px] leading-6 text-muted-foreground">
                  No abstract is indexed for this record. Open the source to read the paper.
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border/70 pt-5">
                <ArticleSaveButton
                  article={saveable}
                  signedIn={Boolean(user)}
                  initiallySaved={saved}
                  size="default"
                />
                <Button asChild variant="outline" className="gap-1.5">
                  <a href={article.url} target="_blank" rel="noreferrer noopener">
                    {t("articles.openSource")}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </div>

            <p className="mt-4 rounded-xl border border-data-doctor/25 bg-data-doctor/[0.06] px-4 py-3 text-[11.5px] leading-5 text-foreground/80">
              {t("common.generalInfo")} · {t("common.notDiagnosis")}. A published study describes a
              population, not your body. Discuss any change in treatment with a clinician.
            </p>
          </article>

          <aside className="min-w-0 space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">{t("articles.citation")}</p>
                <CopyButton value={cite} />
              </div>
              <blockquote className="mt-3 border-l-2 border-primary/30 pl-3 text-[12.5px] leading-6 text-foreground/80">
                <Quote className="mb-1 h-3.5 w-3.5 text-primary/60" strokeWidth={1.8} />
                {cite}
              </blockquote>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <p className="eyebrow">Record</p>
              <dl className="mt-3 space-y-2.5 text-[12.5px]">
                {[
                  { label: "Source", value: article.source },
                  { label: "Record ID", value: article.id },
                  { label: "PMID", value: article.pmid },
                  { label: "PMCID", value: article.pmcid },
                  { label: "DOI", value: article.doi },
                  { label: "Journal", value: article.journal },
                  { label: "Year", value: article.year ? String(article.year) : null },
                ]
                  .filter((row) => row.value)
                  .map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
                      <dd className="break-all text-right font-medium text-foreground/90">
                        {row.value}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>

            <div className="rounded-2xl border border-border bg-muted/30 p-5">
              <p className="flex items-center gap-2 text-[12.5px] font-semibold text-foreground">
                <FileText className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
                Why we show the abstract
              </p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-muted-foreground">
                Full text often belongs to a publisher. We link to the source instead of copying it,
                so the authors keep control and you can verify the paper yourself.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
