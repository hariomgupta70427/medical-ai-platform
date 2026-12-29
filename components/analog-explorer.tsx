import Link from "next/link";
import { AlertTriangle, ArrowLeftRight, ExternalLink, Info } from "lucide-react";
import { getChemT } from "@/lib/chem-copy";
import { headlineDeltas, type PropertyDelta } from "@/lib/chem-rules";
import { getStructuralAnalogs, type CompoundProperties, type StructuralAnalog } from "@/lib/pubchem";
import { DrugLikeness, DrugLikenessChips } from "@/components/drug-likeness";
import { PropertyComparison } from "@/components/property-comparison";
import { Badge } from "@/components/ui/badge";

/**
 * Structural analog explorer.
 *
 * Everything on screen comes from one PubChem 2D-similarity request (which
 * returns each neighbour's computed properties in the same response). Nothing
 * is predicted, modelled or estimated: no activity, no affinity, no synthesis.
 * Where PubChem has no value, the UI says so instead of filling the gap.
 */

type Translate = (key: string, vars?: Record<string, string | number>) => string;

function displayName(analog: StructuralAnalog, t: Translate): string {
  return analog.title ?? analog.iupacName ?? t("analog.openPubchem", { cid: analog.cid });
}

function DeltaValue({ delta, t }: { delta: PropertyDelta; t: Translate }) {
  const unit = delta.spec.kind === "number" && delta.spec.unit ? delta.spec.unit : "";
  return (
    <dd className="flex shrink-0 items-baseline gap-1.5 font-mono text-[11px] tabular-nums">
      {delta.analogText === null ? (
        <span className="text-muted-foreground/60" title={t("analog.unavailable")}>
          —
        </span>
      ) : (
        <span className="text-foreground/85">
          {delta.analogText}
          {unit ? <span className="text-muted-foreground"> {unit}</span> : null}
        </span>
      )}
      {delta.deltaText ? (
        <span className={delta.direction === "higher" ? "text-data-doctor" : "text-primary"}>
          {delta.deltaText}
        </span>
      ) : delta.direction === "same" ? (
        <span className="font-sans text-[10px] text-muted-foreground/80">
          {t("analog.identical")}
        </span>
      ) : null}
    </dd>
  );
}

function AnalogCard({
  analog,
  parent,
  parentName,
  parentCid,
}: {
  analog: StructuralAnalog;
  parent: CompoundProperties | null;
  parentName: string;
  parentCid: number;
}) {
  const { t } = getChemT();
  const name = displayName(analog, t);
  const deltas = headlineDeltas(parent, analog);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex items-start gap-3.5 border-b border-border/70 p-4">
        <span className="shrink-0 overflow-hidden rounded-lg border border-border/70 bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={analog.image2d}
            alt={t("analog.depiction", { name })}
            width={88}
            height={88}
            className="h-[88px] w-[88px] object-contain"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-[13.5px] font-semibold leading-5 tracking-tight">
            {name}
          </h3>
          <a
            href={analog.pubchemUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10.5px] text-muted-foreground transition-colors hover:text-primary"
          >
            {t("analog.openPubchem", { cid: analog.cid })}
            <ExternalLink className="h-3 w-3" />
          </a>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge variant="outline">{t("analog.threshold", { threshold: analog.minSimilarity })}</Badge>
            {analog.formula ? <Badge variant="teal">{analog.formula}</Badge> : null}
            {analog.multiComponent ? (
              <Badge variant="warning" title={t("analog.multiComponentNote")}>
                {t("analog.multiComponent")}
              </Badge>
            ) : null}
            {analog.title === null ? <Badge variant="outline">{t("analog.noCommonName")}</Badge> : null}
          </div>
        </div>
      </header>

      <div className="flex-1 p-4">
        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {t("analog.vsParent", { name: parentName })}
        </p>
        <dl className="mt-2">
          {deltas.map((delta) => (
            <div
              key={delta.spec.id}
              className="flex items-baseline justify-between gap-3 border-b border-border/40 py-1.5 last:border-0"
            >
              <dt className="truncate text-[11.5px] text-muted-foreground">
                {t(delta.spec.labelKey)}
              </dt>
              <DeltaValue delta={delta} t={t} />
            </div>
          ))}
        </dl>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <DrugLikenessChips properties={analog} />
        </div>

        <details className="group mt-3">
          <summary className="cursor-pointer list-none text-[11.5px] font-medium text-primary [&::-webkit-details-marker]:hidden">
            {t("analog.allProperties")}
            <span className="ml-1 inline-block text-[10px] transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="mt-3 space-y-3">
            <PropertyComparison
              left={parent}
              right={analog}
              leftLabel={parentName}
              rightLabel={name}
            />
            <DrugLikeness properties={analog} />
          </div>
        </details>
      </div>

      <footer className="border-t border-border/70 px-4 py-3">
        <Link
          href={`/compare?acid=${parentCid}&bcid=${analog.cid}`}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:underline"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          {t("analog.compareSideBySide")}
        </Link>
      </footer>
    </article>
  );
}

function Primer() {
  const { t } = getChemT();
  const notes = [
    "analog.primer.xlogp",
    "analog.primer.tpsa",
    "analog.primer.hbond",
    "analog.primer.rotatable",
    "analog.primer.complexity",
  ];
  return (
    <details className="group mt-5 rounded-xl border border-border/80 bg-background/50">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[12.5px] font-medium [&::-webkit-details-marker]:hidden">
        <Info className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
        {t("analog.primer.title")}
        <span className="ml-auto text-[10px] text-muted-foreground transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="space-y-2.5 border-t border-border/60 px-4 py-3.5">
        {notes.map((key) => (
          <p key={key} className="text-[12px] leading-5 text-foreground/80">
            {t(key)}
          </p>
        ))}
        <p className="border-t border-border/50 pt-2.5 text-[11px] leading-5 text-muted-foreground">
          {t("analog.primer.caveat")}
        </p>
      </div>
    </details>
  );
}

function Shell({
  children,
  thresholds,
  name,
}: {
  children: React.ReactNode;
  thresholds: number[] | null;
  name: string;
}) {
  const { t } = getChemT();
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
      <h2 className="text-[17px] font-semibold tracking-tight">{t("analog.title")}</h2>
      <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-muted-foreground">
        {t("analog.subtitle", { name })}
      </p>
      {thresholds?.length ? (
        <p className="mt-1 max-w-2xl text-[11px] leading-5 text-muted-foreground/85">
          {t("analog.method", {
            thresholds: thresholds.map((value) => `≥ ${value}%`).join(", "),
          })}
        </p>
      ) : null}
      {children}
      <p className="mt-5 border-t border-border/60 pt-3 text-[11px] leading-5 text-muted-foreground">
        {t("analog.source")} {t("analog.notMedical")}
      </p>
    </section>
  );
}

export async function AnalogExplorer({
  cid,
  name,
  parent,
  retryHref,
}: {
  cid: number;
  name: string;
  /** The parent's PubChem property row, when the page already fetched it. */
  parent?: CompoundProperties | null;
  /** Where "try again" points after a PubChem outage. */
  retryHref?: string;
}) {
  const { t } = getChemT();

  let result: Awaited<ReturnType<typeof getStructuralAnalogs>>;
  try {
    result = await getStructuralAnalogs(cid);
  } catch {
    result = { status: "error" };
  }

  if (result.status === "error") {
    return (
      <Shell thresholds={null} name={name}>
        <p
          role="alert"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-data-urgent/35 bg-data-urgent/[0.07] px-4 py-3 text-[12.5px] leading-6"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-data-urgent" strokeWidth={1.8} />
          {t("analog.failed")}
          {retryHref ? (
            <Link href={retryHref} className="font-medium text-primary hover:underline">
              {t("common.retry")}
            </Link>
          ) : null}
        </p>
      </Shell>
    );
  }

  if (result.status === "empty") {
    return (
      <Shell thresholds={result.thresholds} name={name}>
        <div className="mt-4 rounded-xl border border-border/80 bg-background/50 px-4 py-5 text-[12.5px] leading-6 text-muted-foreground">
          <p>{t("analog.empty")}</p>
          <p className="mt-1 text-[11.5px]">{t("analog.emptyHint")}</p>
        </div>
      </Shell>
    );
  }

  // PubChem returns the query compound inside its own result set; prefer that
  // row so both sides of every difference come from the same response.
  const baseline = result.parent ?? parent ?? null;

  return (
    <Shell thresholds={result.thresholds} name={name}>
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-data-doctor/25 bg-data-doctor/[0.06] px-3.5 py-2.5 text-[11.5px] leading-5 text-foreground/80">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-data-doctor" strokeWidth={1.8} />
        {t("analog.caution")}
      </p>

      {baseline === null ? (
        <p className="mt-3 rounded-xl border border-border/80 bg-background/50 px-3.5 py-2.5 text-[11.5px] leading-5 text-muted-foreground">
          {t("analog.parentMissing", { name })}
        </p>
      ) : null}

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {result.analogs.map((analog) => (
          <AnalogCard
            key={analog.cid}
            analog={analog}
            parent={baseline}
            parentName={name}
            parentCid={cid}
          />
        ))}
      </div>

      <Primer />
    </Shell>
  );
}
