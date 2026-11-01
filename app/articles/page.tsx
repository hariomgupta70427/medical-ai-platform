import type { Metadata } from "next";
import { BookOpen, Library } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getT } from "@/lib/locale-server";
import { searchArticles } from "@/lib/europepmc";
import { ArticleSearch } from "@/components/article-search";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Health library",
  description:
    "Search open-access medical literature from Europe PMC. Read the published abstract, keep the citation, and save it to your own library.",
};

const DEFAULT_QUERY = "health";

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const { t } = getT();
  const user = await getSessionUser().catch(() => null);
  const query =
    typeof searchParams.q === "string" && searchParams.q.trim().length >= 2
      ? searchParams.q.trim().slice(0, 200)
      : DEFAULT_QUERY;

  const { articles, hitCount, source, unavailable } = await searchArticles(query, {
    pageSize: 15,
    openAccessOnly: true,
  });

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-12 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div>
              <Badge variant="teal" className="px-3 py-1">
                <Library className="h-3 w-3" />
                Europe PMC · open access
              </Badge>
              <h1 className="display mt-5 text-[2.5rem] text-foreground sm:text-[3.4rem]">
                {t("articles.title")}
              </h1>
              <p className="mt-4 max-w-xl text-[14.5px] leading-7 text-muted-foreground">
                {t("articles.subtitle")}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
              <p className="flex items-center gap-2 text-[12px] font-medium text-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
                What you are reading
              </p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-muted-foreground">
                Citation metadata and the publisher&apos;s abstract, exactly as indexed. MediAI never
                re-hosts paywalled full text and never summarises a paper as if it were your
                diagnosis.
              </p>
            </div>
          </div>

          <div className="mt-8 max-w-3xl">
            <ArticleSearch
              initialQuery={query}
              initialArticles={articles}
              initialHitCount={hitCount}
              initialSource={source}
              initialUnavailable={unavailable ?? false}
              signedIn={Boolean(user)}
            />
          </div>
        </div>
      </section>

      <section className="container py-10 sm:py-12">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Read the primary source",
              body: "Every record links to Europe PMC or the publisher's DOI. Check the paper before acting on it.",
            },
            {
              title: "Save a real citation",
              body: "Saved records keep authors, journal, year and DOI so you can cite them properly.",
            },
            {
              title: "Not medical advice",
              body: "A published study is not a prescription. Talk to a clinician about your own situation.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-border bg-muted/25 p-4">
              <p className="text-[13px] font-semibold text-foreground">{item.title}</p>
              <p className="mt-1 text-[12px] leading-5 text-muted-foreground">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
