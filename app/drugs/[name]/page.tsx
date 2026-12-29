import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  FileText,
  FlaskConical,
  Info,
  ShieldAlert,
} from "lucide-react";
import { getT } from "@/lib/locale-server";
import { getDrugDetail } from "@/lib/pubchem";
import { getAdverseReactions, getLabel, getRecalls } from "@/lib/openfda";
import { MoleculeViewer } from "@/components/molecule-viewer";
import { DrugSearch } from "@/components/drug-search";
import { AnalogExplorer } from "@/components/analog-explorer";
import { DrugLikeness } from "@/components/drug-likeness";
import { resolveMedicine } from "@/lib/medicines";
import { getChemT } from "@/lib/chem-copy";
import { formatNumber } from "@/lib/chem-rules";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export const revalidate = 3_600;

type Params = { name: string };

function decodeName(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const name = decodeName(params.name);
  const { t } = getT();
  return {
    title: t("meta.drugTitle", { name }),
    description: t("meta.drugDesc", { name }),
  };
}

function Property({ label, value, mono }: { label: string; value: string | number | null; mono?: boolean }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="grid grid-cols-[auto_1fr] items-baseline gap-4 border-b border-border/60 py-2.5 last:border-0">
      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </dt>
      <dd
        className={
          mono
            ? "break-all text-right font-mono text-[11.5px] leading-5 text-foreground/85"
            : "break-words text-right text-[12.5px] font-medium text-foreground/90"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function LabelSection({
  title,
  body,
  tone = "default",
}: {
  title: string;
  body: string | null;
  tone?: "default" | "danger" | "warning";
}) {
  if (!body) return null;
  const icon =
    tone === "danger" ? (
      <ShieldAlert className="h-4 w-4 text-data-emergency" strokeWidth={1.8} />
    ) : tone === "warning" ? (
      <AlertTriangle className="h-4 w-4 text-data-urgent" strokeWidth={1.8} />
    ) : (
      <FileText className="h-4 w-4 text-primary" strokeWidth={1.7} />
    );

  return (
    <details className="group rounded-2xl border border-border bg-card open:shadow-soft">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted/70">
            {icon}
          </span>
          <span className="text-[14px] font-semibold tracking-tight text-foreground">{title}</span>
        </span>
        <span className="text-[11px] text-muted-foreground transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="border-t border-border/70 px-5 py-4">
        <p className="whitespace-pre-line text-[13px] leading-6 text-foreground/80">{body}</p>
      </div>
    </details>
  );
}

/** PubChem's number, formatted — null stays null, never a placeholder value. */
function num(value: number | null | undefined, decimals: number, unit = ""): string | null {
  return value === null || value === undefined ? null : `${formatNumber(value, decimals)}${unit}`;
}

/** "Class I" is the most serious; matched exactly so II and III are not. */
function recallTone(classification: string | null): "danger" | "urgent" | "warning" {
  const level = classification?.trim().toUpperCase();
  if (level === "CLASS I") return "danger";
  if (level === "CLASS II") return "urgent";
  return "warning";
}

export default async function DrugDetailPage({ params }: { params: Params }) {
  const name = decodeName(params.name);
  const { t } = getT();
  // Chemistry copy falls back to English until the keys land in lib/i18n.ts.
  const { t: ct } = getChemT();

  // Indian brand names and "paracetamol" are unknown to US sources.
  const resolved = resolveMedicine(name);
  const lookup = resolved.ingredients[0]?.lookup ?? name;

  // null/[] means "no record"; "unavailable" means we could not ask.
  const down = "unavailable" as const;
  const [drug, labelResult, recallResult, adverseResult] = await Promise.all([
    getDrugDetail(lookup),
    getLabel(lookup).catch(() => down),
    getRecalls(lookup).catch(() => down),
    getAdverseReactions(lookup).catch(() => down),
  ]);
  const label = labelResult === down ? null : labelResult;
  const recalls = recallResult === down ? [] : recallResult;
  const adverse = adverseResult === down ? [] : adverseResult;

  if (!drug) {
    return (
      <div className="container py-14 sm:py-20">
        <Link
          href="/drugs"
          className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t("drugs.title")}
        </Link>
        <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <FlaskConical className="h-6 w-6" strokeWidth={1.6} />
          </span>
          <h1 className="mt-5 text-[24px] font-semibold tracking-tight">
            {t("drugs.notFound")}
          </h1>
          <p className="mt-2 text-[13.5px] leading-6 text-muted-foreground">
            {t("drugs.notFoundBody")}
          </p>
          <div className="mt-6 text-left">
            <DrugSearch showPopular={false} autoFocus />
          </div>
        </div>
      </div>
    );
  }

  // PubChem titles can read like "Ibuprofen, (+-)-"; prefer the plain salt name.
  const title = resolved.ingredients[0]?.name ?? drug.title;
  const labelName = label?.brandName ?? label?.genericName ?? title;
  const props = drug.properties;
  const maxAdverse = adverse.reduce((max, item) => Math.max(max, item.count), 0);

  return (
    <div>
      {/* Header */}
      <section className="border-b border-border bg-muted/25">
        <div className="container py-8 sm:py-10">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
            <Link href="/drugs" className="inline-flex items-center gap-1.5 hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5" /> {t("drugs.title")}
            </Link>
            <span className="text-border">/</span>
            <span className="truncate">{title}</span>
          </div>

          <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="teal">
                  <FlaskConical className="h-3 w-3" /> PubChem CID {drug.cid}
                </Badge>
                {drug.formula ? <Badge variant="outline">{drug.formula}</Badge> : null}
                {label ? <Badge variant="secondary">{t("drugs.label")}</Badge> : null}
              </div>
              <h1 className="display mt-4 break-words text-[2.4rem] text-foreground sm:text-[3.4rem]">
                {title}
              </h1>
              {drug.iupac ? (
                <p className="mt-2 max-w-2xl font-mono text-[11.5px] leading-5 text-muted-foreground">
                  {drug.iupac}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={drug.pubchemUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/40"
              >
                {t("drugs.openPubchem")} <ExternalLink className="h-3.5 w-3.5" />
              </a>
              {label ? (
                <a
                  href={`https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(lookup)}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/40"
                >
                  {t("drugs.fullLabel")} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="container py-8 sm:py-12">
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left column */}
          <div className="min-w-0 space-y-6 lg:col-span-8">
            {resolved.kind === "brand" ? (
              <div className="rounded-2xl border border-data-doctor/30 bg-data-doctor/[0.07] p-4 text-[13px] leading-6">
                <p>
                  <span className="font-semibold">{name}</span> {t("brand.isA")}{" "}
                  {resolved.ingredients.map((item, i) => (
                    <span key={item.id}>
                      {i > 0 ? " + " : ""}
                      <Link href={`/drugs/${encodeURIComponent(item.lookup)}`} className="font-medium text-primary hover:underline">
                        {item.name}
                      </Link>
                    </span>
                  ))}
                  .
                </p>
                <p className="text-[11.5px] text-muted-foreground">
                  {resolved.variantUnknown ? `${t("medcheck.variant")} ` : ""}
                  {t("medcheck.verifyPack")}
                </p>
              </div>
            ) : null}

            {/* Structure */}
            <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 px-5 py-3.5">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    {t("drugs.structure")}
                  </p>
                  <p className="mt-0.5 text-[13px] font-medium text-foreground">
                    {drug.molecule3d ? t("drugs.view3d") : t("drugs.view2d")}
                  </p>
                </div>
                <span className="font-mono text-[10.5px] text-muted-foreground/80">
                  {drug.molecule3d
                    ? t("drugs.atomsBonds", {
                        atoms: drug.molecule3d.atoms.length,
                        bonds: drug.molecule3d.bonds.length,
                      })
                    : t("drugs.record2d")}
                </span>
              </div>

              <div className="grid gap-0 sm:grid-cols-[1.55fr_1fr]">
                <div className="relative h-[300px] border-b border-border/70 bg-[radial-gradient(70%_70%_at_50%_40%,hsl(var(--accent))_0%,transparent_75%)] sm:h-[380px] sm:border-b-0 sm:border-r">
                  <MoleculeViewer
                    atoms={drug.molecule3d?.atoms}
                    bonds={drug.molecule3d?.bonds}
                    image2d={drug.image2d}
                    label={title}
                    className="h-full w-full"
                  />
                </div>

                <div className="flex flex-col justify-center gap-4 p-5">
                  <div className="rounded-xl border border-border/80 bg-background/60 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={drug.image2d}
                      alt={t("drugs.alt2d", { name: title })}
                      className="mx-auto h-32 w-full rounded-lg bg-white object-contain"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                    <p className="mt-2 text-center text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      {t("drugs.pubchem2d")}

                    </p>
                  </div>
                  <p className="text-[11.5px] leading-5 text-muted-foreground">
                    {drug.molecule3d
                      ? t("drugs.coords3d")
                      : t("drugs.no3d")}
                  </p>
                </div>
              </div>
            </section>

            {/* Label */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">{t("drugs.label")}</p>
                  <h2 className="mt-1.5 text-[20px] font-semibold tracking-tight text-foreground">
                    {labelName}
                  </h2>
                </div>
                {label?.effectiveTime ? (
                  <span className="text-[11px] text-muted-foreground">
                    {t("drugs.labelEffective", {
                      date: label.effectiveTime.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3"),
                    })}
                  </span>
                ) : null}
              </div>

              <p className="flex items-start gap-2 rounded-xl border border-data-doctor/25 bg-data-doctor/[0.06] px-3.5 py-2.5 text-[11.5px] leading-5 text-foreground/80">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-data-doctor" />
                {t("drugs.labelNote")} {t("drugs.followDoctor")}
              </p>

              {label ? (
                <div className="space-y-2.5">
                  <LabelSection
                    title={t("drugs.warnings")}
                    body={label.boxedWarning}
                    tone="danger"
                  />
                  <LabelSection title={t("drugs.indications")} body={label.indications} />
                  <LabelSection
                    title={t("drugs.warnings")}
                    body={label.warnings ?? label.doNotUse}
                    tone="warning"
                  />
                  <LabelSection
                    title={t("drugs.interactions")}
                    body={label.interactions}
                    tone="warning"
                  />
                  <LabelSection title={t("drugs.contraindications")} body={label.contraindications} />
                  <LabelSection title={t("drugs.dosage")} body={label.dosage} />
                  <LabelSection title={t("drugs.adverse")} body={label.adverseReactions} />
                </div>
              ) : (
                <p className="rounded-2xl border border-border bg-card px-5 py-6 text-[13px] leading-6 text-muted-foreground">
                  {labelResult === down ? t("common.unavailable") : t("drugs.noLabel")}
                </p>
              )}
            </section>

            {/* Recalls */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-semibold tracking-tight">{t("drugs.recalls")}</h2>
                <Badge variant="outline">{t("drugs.enforcement")}</Badge>
              </div>
              {recalls.length ? (
                <ul className="mt-4 space-y-3">
                  {recalls.map((recall, i) => (
                    <li
                      key={`${recall.productDescription}-${i}`}
                      className="rounded-xl border border-border/80 bg-background/50 p-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={recallTone(recall.classification)}>
                          {recall.classification ?? `${t("drugs.recallClass")} —`}
                        </Badge>
                        {recall.reportDate ? (
                          <span className="text-[11px] text-muted-foreground">
                            {recall.reportDate}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-[13px] font-medium leading-5 text-foreground">
                        {recall.productDescription ?? title}
                      </p>
                      {recall.reason ? (
                        <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
                          {t("drugs.recallReason")}: {recall.reason}
                        </p>
                      ) : null}
                      {recall.recallingFirm ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {t("drugs.recallFirm")}: {recall.recallingFirm}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[12.5px] text-muted-foreground">
                  {recallResult === down ? t("common.unavailable") : t("drugs.noRecalls")}
                </p>
              )}
            </section>

            {/* Adverse events */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[17px] font-semibold tracking-tight">{t("drugs.adverse")}</h2>
                <Badge variant="outline">{t("drugs.adverseNote")}</Badge>
              </div>
              {adverse.length ? (
                <ul className="mt-4 space-y-2.5">
                  {adverse.map((item) => (
                    <li key={item.term}>
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="text-[12.5px] capitalize text-foreground/85">
                          {item.term.toLowerCase()}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                          {item.count.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/50"
                          style={{ width: `${Math.max(4, (item.count / maxAdverse) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[12.5px] text-muted-foreground">
                  {adverseResult === down ? t("common.unavailable") : t("drugs.noAdverse")}
                </p>
              )}
              <p className="mt-4 border-t border-border/70 pt-3 text-[11px] leading-5 text-muted-foreground">
                {t("drugs.faersNote")}
              </p>
            </section>

            {props ? <DrugLikeness properties={props} /> : null}

            <Suspense
              fallback={
                <Skeleton
                  className="h-64 rounded-2xl border border-border bg-card"
                  aria-label={t("common.loading")}
                />
              }
            >
              <AnalogExplorer
                cid={drug.cid}
                name={title}
                parent={props}
                retryHref={`/drugs/${encodeURIComponent(name)}`}
              />
            </Suspense>
          </div>

          {/* Right column */}
          <aside className="min-w-0 space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:sticky lg:top-24">
              <h2 className="text-[15px] font-semibold tracking-tight">{t("drugs.properties")}</h2>
              <dl className="mt-3">
                <Property label={t("drugs.cid")} value={drug.cid} />
                <Property label={t("drugs.formula")} value={drug.formula} />
                <Property label={t("drugs.weight")} value={drug.weight ? `${drug.weight} g/mol` : null} />
                <Property label={t("drugs.exactMass")} value={drug.exactMass} />
                <Property label={t("drugs.xlogp")} value={drug.xlogp} />
                <Property label={ct("analog.prop.tpsa")} value={num(props?.tpsa, 1, " Å²")} />
                <Property label={ct("analog.prop.hbd")} value={num(props?.hBondDonors, 0)} />
                <Property label={ct("analog.prop.hba")} value={num(props?.hBondAcceptors, 0)} />
                <Property label={ct("analog.prop.rotatable")} value={num(props?.rotatableBonds, 0)} />
                <Property label={ct("analog.prop.complexity")} value={num(props?.complexity, 0)} />
                <Property label={t("drugs.heavyAtoms")} value={drug.heavyAtoms} />
                <Property label={t("drugs.inchikey")} value={drug.inchikey} mono />
                <Property label={t("drugs.smiles")} value={drug.smiles} mono />
                <Property label={t("drugs.iupac")} value={drug.iupac} mono />
              </dl>

              {drug.synonyms.length ? (
                <div className="mt-5 border-t border-border/70 pt-4">
                  <p className="eyebrow">{t("drugs.alsoKnown")}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {drug.synonyms.slice(0, 10).map((synonym) => (
                      <span
                        key={synonym}
                        className="max-w-full truncate rounded-full border border-border bg-background/60 px-2.5 py-1 text-[10.5px] text-muted-foreground"
                      >
                        {synonym}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-5 border-t border-border/70 pt-4">
                <Link
                  href={`/compare?a=${encodeURIComponent(title)}`}
                  className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary hover:underline"
                >
                  {t("compare.title")} <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <p className="text-[11px] leading-5 text-muted-foreground">
                  {t("drugs.source")}. {t("drugs.pageNote")}
                </p>
                <Link
                  href={`/chat?q=${encodeURIComponent(t("drugs.askPrompt", { name: title }))}`}
                  className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary hover:underline"
                >
                  {t("drugs.askAbout")} <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
