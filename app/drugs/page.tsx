import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FlaskConical, ShieldCheck } from "lucide-react";
import { getT } from "@/lib/locale-server";
import { DrugSearch } from "@/components/drug-search";
import { POPULAR_DRUGS } from "@/lib/pubchem";
import { Badge } from "@/components/ui/badge";

export function generateMetadata() {
  const { t } = getT();
  return {
    title: t("drugs.title"),
    description: t("meta.drugsDesc"),
  };
}

export default function DrugsPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const q = searchParams.q?.trim();
  if (q) redirect(`/drugs/${encodeURIComponent(q)}`);

  const { t } = getT();

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-14 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="teal" className="px-3 py-1">
              <FlaskConical className="h-3 w-3" />
              PubChem · openFDA
            </Badge>
            <h1 className="display mt-5 text-[2.6rem] text-foreground sm:text-[3.6rem]">
              {t("drugs.title")}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-[14.5px] leading-7 text-muted-foreground">
              {t("drugs.subtitle")}
            </p>

            <div className="mx-auto mt-8 max-w-xl text-left">
              <DrugSearch showPopular={false} autoFocus />
            </div>

            <p className="mt-4 flex items-center justify-center gap-2 text-[11.5px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary/70" />
              {t("drugs.source")} · {t("drugs.noInvented")}
            </p>
          </div>
        </div>
      </section>

      <section className="container py-14 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">{t("drugs.curated")}</p>
            <h2 className="mt-2 text-[22px] font-semibold tracking-tight text-foreground">
              {t("drugs.popular")}
            </h2>
          </div>
          <p className="max-w-sm text-[12.5px] leading-5 text-muted-foreground">
            {t("drugs.curatedBody")}
          </p>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_DRUGS.map((drug) => (
            <Link
              key={drug.query}
              href={`/drugs/${encodeURIComponent(drug.query)}`}
              className="lift press group flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-soft transition-[transform,border-color] duration-base ease-soft hover:border-primary/30"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary">
                  <FlaskConical className="h-4 w-4" strokeWidth={1.7} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium text-foreground">
                    {drug.label}
                  </span>
                  <span className="block truncate font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
                    {drug.query}
                  </span>
                </span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-[transform,color] duration-base ease-soft group-hover:translate-x-0.5 group-hover:text-primary"
                strokeWidth={1.7}
              />
            </Link>
          ))}
        </div>

        <div className="mt-12 grid gap-4 rounded-2xl border border-border bg-muted/30 p-6 sm:grid-cols-3 sm:p-8">
          {[1, 2, 3]
            .map((n) => ({
              title: t(`drugs.card${n}Title`),
              body: t(`drugs.card${n}Body`),
            }))
            .map((item) => (
            <div key={item.title}>
              <p className="text-[13px] font-semibold text-foreground">{item.title}</p>
              <p className="mt-1.5 text-[12.5px] leading-5 text-muted-foreground">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
