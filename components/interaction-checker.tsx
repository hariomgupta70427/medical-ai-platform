"use client";

import { useCallback, useId, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  FileText,
  Info,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { MedicineSafety } from "@/components/medicine-safety";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { POPULAR_DRUGS } from "@/lib/pubchem";
import type { InteractionSections } from "@/lib/openfda";

type Response = { drugs: InteractionSections[]; note: string; error?: string };

function Section({
  title,
  body,
  tone = "default",
  open = false,
}: {
  title: string;
  body: string | null;
  tone?: "default" | "warning" | "danger";
  open?: boolean;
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
    <details open={open} className="group rounded-xl border border-border bg-background/40">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2.5">
          {icon}
          <span className="text-[13px] font-semibold tracking-tight text-foreground">{title}</span>
        </span>
        <span className="text-[10px] text-muted-foreground transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="border-t border-border/70 px-4 py-3">
        <p className="whitespace-pre-line text-[12.5px] leading-6 text-foreground/80">{body}</p>
      </div>
    </details>
  );
}

function DrugResult({ drug }: { drug: InteractionSections }) {
  const { t } = useI18n();
  const label = drug.brandName ?? drug.genericName ?? drug.name;
  const hasAny =
    Boolean(drug.boxedWarning) ||
    Boolean(drug.interactions) ||
    Boolean(drug.warnings) ||
    Boolean(drug.contraindications);

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <header className="border-b border-border/70 bg-muted/30 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">{t("interactions.labelFor")}</p>
            <h3 className="mt-1 break-words text-[17px] font-semibold tracking-tight text-foreground">
              {label}
            </h3>
            <p className="mt-0.5 truncate font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
              {drug.name}
            </p>
          </div>
          <Badge variant={drug.found ? "teal" : "outline"}>
            {drug.found ? t("drugs.label") : t("interactions.noLabelFound")}
          </Badge>
        </div>
      </header>

      <div className="space-y-2.5 p-4 sm:p-5">
        {!drug.found ? (
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="text-[12.5px] leading-6 text-muted-foreground">
              {t("interactions.noLabelBody")}
            </p>
            <Link
              href={`/drugs/${encodeURIComponent(drug.name)}`}
              className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:underline"
            >
              {t("interactions.lookupRecord")} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : hasAny ? (
          <>
            <Section
              title={t("drugs.boxedWarning")}
              body={drug.boxedWarning}
              tone="danger"
              open={Boolean(drug.boxedWarning)}
            />
            <Section
              title={t("interactions.title")}
              body={drug.interactions}
              tone="warning"
              open
            />
            <Section title={t("drugs.warnings")} body={drug.warnings} tone="warning" />
            <Section title={t("drugs.contraindications")} body={drug.contraindications} />
          </>
        ) : (
          <p className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-[12.5px] text-muted-foreground">
            {t("interactions.noWarning")}
          </p>
        )}
      </div>
    </article>
  );
}

export function InteractionChecker({
  initialA = "",
  initialB = "",
}: {
  initialA?: string;
  initialB?: string;
}) {
  const { t } = useI18n();
  const listId = useId();
  const [a, setA] = useState(initialA);
  const [b, setB] = useState(initialB);
  const [extra, setExtra] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Response | null>(null);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (loading) return;

      const first = a.trim();
      const second = b.trim();
      const names = [first, second, ...extra.map((v) => v.trim())].filter(Boolean);
      if (!first || !second) {
        setError(t("interactions.bothRequired"));
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/interactions?drugs=${encodeURIComponent(names.join(","))}`,
          { cache: "no-store" }
        );
        const payload = (await res.json().catch(() => ({}))) as Response;
        if (!res.ok) {
          setError(payload.error || t("auth.genericError"));
          return;
        }
        setData(payload);
      } catch {
        setError(t("auth.genericError"));
      } finally {
        setLoading(false);
      }
    },
    [a, b, extra, loading, t]
  );

  return (
    <div>
      <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
        <datalist id={listId}>
          {POPULAR_DRUGS.map((drug) => (
            <option key={drug.query} value={drug.query}>
              {drug.label}
            </option>
          ))}
        </datalist>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="drug-a">{t("interactions.drugA")}</Label>
            <Input
              id="drug-a"
              list={listId}
              value={a}
              onChange={(event) => setA(event.target.value)}
              placeholder={t("common.example", { value: "warfarin" })}
              className="mt-2"
              autoComplete="off"
              required
            />
          </div>
          <div>
            <Label htmlFor="drug-b">{t("interactions.drugB")}</Label>
            <Input
              id="drug-b"
              list={listId}
              value={b}
              onChange={(event) => setB(event.target.value)}
              placeholder={t("common.example", { value: "aspirin" })}
              className="mt-2"
              autoComplete="off"
              required
            />
          </div>
          {extra.map((value, index) => (
            <div key={index}>
              <Label htmlFor={`drug-extra-${index}`}>{`${t("medcheck.other")} ${index + 3}`}</Label>
              <Input
                id={`drug-extra-${index}`}
                list={listId}
                value={value}
                onChange={(event) =>
                  setExtra((rows) => rows.map((row, i) => (i === index ? event.target.value : row)))
                }
                className="mt-2"
                autoComplete="off"
              />
            </div>
          ))}
        </div>

        {extra.length < 2 ? (
          <button
            type="button"
            onClick={() => setExtra((rows) => [...rows, ""])}
            className="mt-3 text-[12px] font-medium text-primary hover:underline"
          >
            + {t("medcheck.add")}
          </button>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary/70" strokeWidth={1.8} />
            {t("interactions.notPairwise")}
          </p>
          <Button type="submit" size="lg" disabled={loading} className="gap-2">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("interactions.checking")}
              </>
            ) : (
              <>
                {t("interactions.check")}
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </>
            )}
          </Button>
        </div>
      </form>

      <MedicineSafety names={[a, b, ...extra]} className="mt-4" />

      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-data-doctor/25 bg-data-doctor/[0.06] px-4 py-3.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-data-doctor" strokeWidth={1.8} />
        <p className="text-[12px] leading-5 text-foreground/80">
          <span className="font-semibold text-foreground">{t("interactions.notPairwise")}. </span>
          {t("interactions.disclaimer")}
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-4 py-3 text-[12.5px] text-foreground/85"
        >
          {error}
        </p>
      ) : null}

      {data ? (
        <div className="mt-6">
          <div className="grid gap-4 md:grid-cols-2">
            {data.drugs.map((drug) => (
              <DrugResult key={drug.name} drug={drug} />
            ))}
          </div>
          <p
            className={cn(
              "mt-4 rounded-xl border border-border bg-muted/30 px-4 py-3 text-[11.5px] leading-5 text-muted-foreground"
            )}
          >
            {t("interactions.apiNote")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
