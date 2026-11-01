import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FlaskConical, ShieldCheck } from "lucide-react";
import { getT } from "@/lib/locale-server";
import { DrugSearch } from "@/components/drug-search";
import { POPULAR_DRUGS } from "@/lib/pubchem";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Drug lookup",
  description:
    "Search real PubChem data for a medicine: formula, properties, 2D structure, a rotatable 3D molecule, and US FDA label sections.",
};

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
              {t("drugs.source")} · no invented records
            </p>
          </div>
        </div>
      </section>

      <section className="container py-14 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Curated starting points</p>
            <h2 className="mt-2 text-[22px] font-semibold tracking-tight text-foreground">
              {t("drugs.popular")}
            </h2>
          </div>
          <p className="max-w-sm text-[12.5px] leading-5 text-muted-foreground">
            Every card opens a live record. Brand names resolve through PubChem
            synonyms where possible.
          </p>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_DRUGS.map((drug) => (
            <Link
              key={drug.query}
              href={`/drugs/${encodeURIComponent(drug.query)}`}
              className="group flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-soft"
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
                className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-all group-hover:translate-x-0.5 group-hover:text-primary"
                strokeWidth={1.7}
              />
            </Link>
          ))}
        </div>

        <div className="mt-12 grid gap-4 rounded-2xl border border-border bg-muted/30 p-6 sm:grid-cols-3 sm:p-8">
          {[
            {
              title: "Structures, not stock art",
              body: "The 3D view is parsed from PubChem's SDF record. If no 3D record exists, you see the 2D image instead.",
            },
            {
              title: "US labels, clearly marked",
              body: "openFDA label sections are the official US label, not Indian prescribing information.",
            },
            {
              title: "No personal dosing",
              body: "MediAI describes what a medicine is. It never tells you how much of a prescription medicine to take.",
            },
          ].map((item) => (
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
