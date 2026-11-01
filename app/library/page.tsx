import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bookmark, BookOpen } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getT } from "@/lib/locale-server";
import { LibraryList, type SavedArticleRow } from "@/components/library-list";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your library",
  description: "Every article you have saved, with its citation ready to copy.",
  robots: { index: false, follow: false },
};

export default async function LibraryPage() {
  const user = await requireUser("/library");
  const { t } = getT();

  let articles: SavedArticleRow[] = [];
  try {
    articles = await query<SavedArticleRow>(
      `SELECT id, source, external_id, title, authors, journal, year, url, abstract, created_at
         FROM saved_articles
        WHERE user_id = ?
        ORDER BY created_at DESC`,
      [user.id]
    );
  } catch (err) {
    console.error("library load failed", err instanceof Error ? err.message : err);
  }

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-10 sm:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <Badge variant="teal" className="px-3 py-1">
                <Bookmark className="h-3 w-3" />
                {articles.length} saved
              </Badge>
              <h1 className="display mt-4 text-[2.4rem] text-foreground sm:text-[3.2rem]">
                Your reading.
              </h1>
              <p className="mt-3 max-w-lg text-[14px] leading-7 text-muted-foreground">
                Published abstracts and full citations, kept for when you want to read again or show
                a clinician. Nothing here is rewritten by a model.
              </p>
            </div>

            <Link
              href="/articles"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card px-4 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/35 hover:text-primary sm:self-auto"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.8} />
              {t("dashboard.browseLibrary")}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <section className="container py-8 sm:py-12">
        <LibraryList initialArticles={articles} />
      </section>
    </div>
  );
}
