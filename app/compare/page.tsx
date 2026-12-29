import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { getT } from "@/lib/locale-server";
import { getChemT } from "@/lib/chem-copy";
import { getDrugByCid, getDrugDetail, type DrugDetail } from "@/lib/pubchem";
import { resolveMedicine } from "@/lib/medicines";
import { MoleculeViewer } from "@/components/molecule-viewer";
import { DrugLikeness } from "@/components/drug-likeness";
import { PropertyComparison } from "@/components/property-comparison";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("meta.compareTitle"),
    description: t("meta.compareDesc"),
  };
}

type Side = { name: string; cid: number | null };

/** A name goes through the brand → salt resolver; a CID is used as given. */
async function load(side: Side): Promise<DrugDetail | null> {
  try {
    if (side.cid !== null) return await getDrugByCid(side.cid);
    if (!side.name) return null;
    const lookup = resolveMedicine(side.name).ingredients[0]?.lookup ?? side.name;
    return await getDrugDetail(lookup);
  } catch {
    return null;
  }
}

function param(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

/** CIDs arrive from analog cards, so they are validated, not trusted. */
function cidParam(value: string | string[] | undefined): number | null {
  if (typeof value !== "string") return null;
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 1e12 ? parsed : null;
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: {
    a?: string | string[];
    b?: string | string[];
    acid?: string | string[];
    bcid?: string | string[];
  };
}) {
  const { t } = getT();
  const { t: ct } = getChemT();

  const sides: readonly [Side, Side] = [
    { name: param(searchParams.a), cid: cidParam(searchParams.acid) },
    { name: param(searchParams.b), cid: cidParam(searchParams.bcid) },
  ];
  const asked = sides.some((side) => side.name || side.cid !== null);
  const drugs = await Promise.all(sides.map(load));
  const [first, second] = drugs;

  // PubChem titles can read like "Ibuprofen, (+-)-"; prefer the plain salt name
  // when the user typed one, and PubChem's own title when they followed a CID.
  const titleOf = (side: Side, drug: DrugDetail) =>
    (side.name ? resolveMedicine(side.name).ingredients[0]?.name : null) ?? drug.title;

  const describe = (side: Side, drug: DrugDetail | null) =>
    side.name || (drug ? drug.title : side.cid !== null ? `CID ${side.cid}` : "");

  return (
    <div className="container py-10 sm:py-14">
      <h1 className="display text-[2.2rem] text-foreground sm:text-[3rem]">{t("compare.title")}</h1>
      <p className="mt-3 max-w-2xl text-[14px] leading-7 text-muted-foreground">
        {t("compare.subtitle")}
      </p>

      <form method="get" className="mt-7 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        {(["a", "b"] as const).map((key, i) => (
          <div key={key}>
            <Label htmlFor={`compare-${key}`}>
              {t(i === 0 ? "compare.first" : "compare.second")}
            </Label>
            <Input
              id={`compare-${key}`}
              name={key}
              defaultValue={describe(sides[i]!, drugs[i] ?? null)}
              placeholder={i === 0 ? "ibuprofen" : "naproxen"}
              required
              className="mt-2"
            />
          </div>
        ))}
        <Button type="submit">{t("compare.go")}</Button>
      </form>

      {asked ? (
        <>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {drugs.map((drug, i) =>
              drug ? (
                <article
                  key={i}
                  className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft"
                >
                  <header className="border-b border-border/70 px-5 py-3.5">
                    <h2 className="break-words text-[18px] font-semibold tracking-tight">
                      <Link
                        href={`/drugs/${encodeURIComponent(sides[i]!.name || drug.title)}`}
                        className="hover:underline"
                      >
                        {titleOf(sides[i]!, drug)}
                      </Link>
                    </h2>
                    <a
                      href={drug.pubchemUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 font-mono text-[10.5px] text-muted-foreground transition-colors hover:text-primary"
                    >
                      PubChem CID {drug.cid}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {drug.iupac ? (
                      <p className="mt-1 break-words font-mono text-[10.5px] leading-4 text-muted-foreground/80">
                        {drug.iupac}
                      </p>
                    ) : null}
                  </header>
                  <div className="h-[280px]">
                    <MoleculeViewer
                      atoms={drug.molecule3d?.atoms}
                      bonds={drug.molecule3d?.bonds}
                      image2d={drug.image2d}
                      label={titleOf(sides[i]!, drug)}
                      className="h-full w-full"
                    />
                  </div>
                </article>
              ) : (
                <p
                  key={i}
                  className="rounded-2xl border border-border bg-card p-5 text-[13px] text-muted-foreground"
                >
                  {describe(sides[i]!, null)
                    ? `${describe(sides[i]!, null)}: ${t("compare.missing")}`
                    : ct("compare.pickAnalog")}
                </p>
              )
            )}
          </div>

          {first?.properties && second?.properties ? (
            <section className="mt-6">
              <p className="mb-2 text-[11.5px] leading-5 text-muted-foreground">
                {ct("compare.pubchemComputed")}
              </p>
              <PropertyComparison
                left={first.properties}
                right={second.properties}
                leftLabel={titleOf(sides[0]!, first)}
                rightLabel={titleOf(sides[1]!, second)}
              />
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {[
                  [titleOf(sides[0]!, first), first.properties] as const,
                  [titleOf(sides[1]!, second), second.properties] as const,
                ].map(([label, properties]) => (
                  <div key={label}>
                    <p className="mb-2 text-[12.5px] font-medium text-foreground">{label}</p>
                    <DrugLikeness properties={properties} />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <p className="mt-6 text-[11px] leading-5 text-muted-foreground">
            {ct("analog.source")} {ct("analog.notMedical")}
          </p>
        </>
      ) : null}
    </div>
  );
}
