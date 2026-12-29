import {
  Activity,
  AlertTriangle,
  Clock,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  urgencyLabel,
  urgencyTone,
  type TriageResult,
  type Urgency,
} from "@/lib/triage";
import { translate, type Locale } from "@/lib/i18n";

export type TriageEnrichment = {
  context: string;
  watchFor: string[];
  degraded: boolean;
};

const URGENCY_ICON: Record<Urgency, typeof ShieldCheck> = {
  "self-care": ShieldCheck,
  "see-doctor-soon": Stethoscope,
  urgent: AlertTriangle,
  emergency: ShieldAlert,
};

const URGENCY_BORDER: Record<Urgency, string> = {
  "self-care": "border-data-self/30",
  "see-doctor-soon": "border-data-doctor/30",
  urgent: "border-data-urgent/35",
  emergency: "border-data-emergency/40",
};

const URGENCY_WASH: Record<Urgency, string> = {
  "self-care": "bg-data-self/[0.055]",
  "see-doctor-soon": "bg-data-doctor/[0.06]",
  urgent: "bg-data-urgent/[0.06]",
  emergency: "bg-data-emergency/[0.06]",
};

function SeverityMeter({ severity, label }: { severity: number; label: string }) {
  return (
    <div className="flex items-center gap-1" aria-label={label}>
      {Array.from({ length: 10 }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "h-3 w-1 rounded-full",
            i < severity
              ? severity >= 8
                ? "bg-data-urgent"
                : severity >= 5
                  ? "bg-data-doctor"
                  : "bg-data-self"
              : "bg-border"
          )}
        />
      ))}
    </div>
  );
}

export function TriageCard({
  result,
  enrichment,
  locale,
  className,
  compact = false,
}: {
  result: TriageResult;
  enrichment?: TriageEnrichment | null;
  locale: Locale;
  className?: string;
  compact?: boolean;
}) {
  const t = (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const tone = urgencyTone(result.urgency);
  const Icon = URGENCY_ICON[result.urgency];
  const label = urgencyLabel(result.urgency, locale);
  const context = enrichment?.context || result.generalInfo;
  const watchFor = enrichment?.watchFor?.length ? enrichment.watchFor : [];

  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border bg-card shadow-soft",
        URGENCY_BORDER[result.urgency],
        className
      )}
      aria-live="polite"
    >
      <header className={cn("border-b border-border/70 px-5 py-5 sm:px-6", URGENCY_WASH[result.urgency])}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl",
                result.urgency === "emergency"
                  ? "bg-data-emergency/12 text-data-emergency"
                  : result.urgency === "urgent"
                    ? "bg-data-urgent/12 text-data-urgent"
                    : result.urgency === "see-doctor-soon"
                      ? "bg-data-doctor/14 text-data-doctor"
                      : "bg-data-self/12 text-data-self"
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                {t("chat.triageCard")}
              </p>
              <h2 className="text-lg font-semibold tracking-tight">{label}</h2>
            </div>
          </div>
          <Badge variant={tone} className="px-3 py-1 text-[11px]">
            <Activity className="h-3 w-3" />
            {t("common.notDiagnosis")}
          </Badge>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <Clock className="h-3.5 w-3.5" strokeWidth={1.7} />
            {result.durationLabel}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="font-medium text-foreground/80">{result.severity}/10</span>
            <SeverityMeter
              severity={result.severity}
              label={t("triage.severityOf", { value: result.severity })}
            />
          </span>
        </div>
      </header>

      <div className="space-y-5 px-5 py-5 sm:px-6">
        {result.emergency ? (
          <div className="rounded-xl border border-data-emergency/30 bg-data-emergency/[0.07] p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-data-emergency">
              <ShieldAlert className="h-4 w-4" strokeWidth={1.9} />
              {t("triage.emergencyTitle")}
            </p>
            <p className="mt-1.5 text-[13px] leading-6 text-foreground/80">
              {t("triage.emergencyBody")}
            </p>
            <a
              href="tel:112"
              className="mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-data-emergency px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 dark:text-neutral-950"
            >
              <Phone className="h-3.5 w-3.5" strokeWidth={1.9} />
              112
            </a>
            {result.redFlags.some((flag) => flag.id === "suicidal") ? (
              <a
                href="tel:14416"
                className="ml-2 mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-data-emergency/40 px-4 text-[13px] font-medium text-data-emergency"
              >
                <Phone className="h-3.5 w-3.5" strokeWidth={1.9} />
                {t("emergency.mentalHealth")}
              </a>
            ) : null}
          </div>
        ) : null}

        <p className="text-[14.5px] leading-7 text-foreground/90">{result.summary}</p>

        {result.redFlags.length ? (
          <div>
            <p className="eyebrow">
              {t("triage.redFlags")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {result.redFlags.map((flag) => (
                <Badge key={flag.id} variant={flag.level === "emergency" ? "danger" : "urgent"}>
                  {flag.label[locale]}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="eyebrow">
              {t("triage.inGeneral")}
            </p>
            <p className="mt-2 text-[13.5px] leading-6 text-foreground/80">{context}</p>
          </div>

          <div>
            <p className="eyebrow">
              {t("triage.watchFor")}
            </p>
            <ul className="mt-2 space-y-1.5">
              {(watchFor.length ? watchFor : result.nextSteps).slice(0, 5).map((item, i) => (
                <li key={i} className="flex gap-2 text-[13px] leading-6 text-foreground/80">
                  <span aria-hidden className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-primary/55" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {!compact ? (
          <div className="rounded-xl border border-border/80 bg-muted/35 p-4">
            <p className="eyebrow">
              {t("triage.nextSteps")}
            </p>
            <ol className="mt-2 space-y-2">
              {result.nextSteps.map((step, i) => (
                <li key={i} className="flex gap-2.5 text-[13px] leading-6 text-foreground/85">
                  <span className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <p className="border-t border-border/70 pt-3 text-[11.5px] leading-5 text-muted-foreground">
          {result.disclaimer}
        </p>
      </div>
    </article>
  );
}
