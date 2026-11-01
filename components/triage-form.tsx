"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { TriageCard, type TriageEnrichment } from "@/components/triage-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DurationBand, TriageResult } from "@/lib/triage";

const DURATIONS: { value: DurationBand; key: string }[] = [
  { value: "less-than-day", key: "triage.duration1" },
  { value: "1-3-days", key: "triage.duration2" },
  { value: "4-7-days", key: "triage.duration3" },
  { value: "more-than-week", key: "triage.duration4" },
];

type TriageResponse = {
  result: TriageResult;
  enrichment: TriageEnrichment | null;
  saved: boolean;
};

const EXAMPLES = [
  "Sore throat, mild fever and a cough",
  "Headache for three days, worse in the evening",
  "Stomach pain after eating, feeling sick",
];

export function TriageForm({ signedIn }: { signedIn: boolean }) {
  const { t, locale } = useI18n();

  const [symptoms, setSymptoms] = useState("");
  const [duration, setDuration] = useState<DurationBand>("1-3-days");
  const [severity, setSeverity] = useState(4);
  const [save, setSave] = useState(signedIn);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TriageResponse | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (loading) return;
      if (symptoms.trim().length < 2) {
        setError(t("triage.symptomsLabel"));
        textareaRef.current?.focus();
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symptoms: symptoms.trim(), duration, severity, locale, save }),
        });

        const payload = (await res.json().catch(() => ({}))) as TriageResponse & { error?: string };

        if (!res.ok || !payload.result) {
          setError(payload.error || t("auth.genericError"));
          return;
        }

        setData(payload);
        window.setTimeout(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
      } catch {
        setError(t("auth.genericError"));
      } finally {
        setLoading(false);
      }
    },
    [duration, loading, locale, save, severity, symptoms, t]
  );

  const reset = () => {
    setData(null);
    setError(null);
    setSymptoms("");
    setSeverity(4);
    setDuration("1-3-days");
    window.setTimeout(() => textareaRef.current?.focus(), 50);
  };

  if (data) {
    return (
      <div ref={resultRef} className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 lg:col-span-8">
          <TriageCard result={data.result} enrichment={data.enrichment} locale={locale} />

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="outline" onClick={reset} className="gap-2">
              <RotateCcw className="h-4 w-4" strokeWidth={1.8} />
              {t("triage.startOver")}
            </Button>
            <Button asChild className="gap-2">
              <Link href="/chat">
                {t("nav.chat")}
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </Link>
            </Button>
          </div>

          {signedIn ? (
            <p className="mt-3 text-[11.5px] text-muted-foreground">
              {data.saved
                ? t("common.saved")
                : "This check was not saved to your history."}{" "}
              <Link href="/dashboard" className="font-medium text-primary hover:underline">
                {t("common.dashboard")}
              </Link>
            </p>
          ) : (
            <p className="mt-3 text-[11.5px] text-muted-foreground">
              {t("common.signInToSave")} ·{" "}
              <Link
                href="/login?next=%2Ftriage"
                className="font-medium text-primary hover:underline"
              >
                {t("common.signIn")}
              </Link>
            </p>
          )}
        </div>

        <aside className="min-w-0 lg:col-span-4">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <p className="eyebrow">{t("triage.symptoms")}</p>
            <ul className="mt-3 space-y-2">
              {data.result.symptoms.map((symptom) => (
                <li
                  key={symptom}
                  className="flex gap-2 text-[13px] leading-6 text-foreground/85"
                >
                  <span aria-hidden className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                  <span className="break-words">{symptom}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-border/70 pt-4 text-[12.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{t("triage.duration")}</dt>
                <dd className="font-medium text-foreground">{data.result.durationLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{t("triage.severity")}</dt>
                <dd className="font-medium text-foreground">{data.result.severity}/10</dd>
              </div>
            </dl>

            <p className="mt-4 border-t border-border/70 pt-4 text-[11.5px] leading-5 text-muted-foreground">
              {data.result.disclaimer}
            </p>
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-data-emergency/20 bg-data-emergency/[0.05] p-4">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-data-emergency/12 text-data-emergency">
              <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <div>
              <p className="text-[12.5px] font-semibold text-foreground">
                {t("triage.emergencyTitle")}
              </p>
              <p className="mt-1 text-[11.5px] leading-5 text-muted-foreground">
                {t("triage.emergencyBody")}
              </p>
              <a
                href="tel:112"
                className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-data-emergency hover:underline"
              >
                {t("common.call112")}
              </a>
            </div>
          </div>
        </aside>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-12 lg:gap-8">
      <div className="min-w-0 space-y-6 lg:col-span-7">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="symptoms" className="text-[13.5px]">
              {t("triage.symptomsLabel")}
            </Label>
            <span className="text-[11px] text-muted-foreground">{symptoms.length}/2000</span>
          </div>
          <Textarea
            id="symptoms"
            ref={textareaRef}
            value={symptoms}
            onChange={(event) => setSymptoms(event.target.value.slice(0, 2000))}
            placeholder={t("triage.symptomsPlaceholder")}
            className="mt-2 min-h-[132px] text-[14px] leading-6"
            maxLength={2000}
            required
          />

          <div className="mt-3 flex flex-wrap gap-1.5">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setSymptoms(example)}
                className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <Label className="text-[13.5px]">{t("triage.durationLabel")}</Label>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {DURATIONS.map((option) => {
              const active = duration === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDuration(option.value)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-[13px] transition-colors",
                    active
                      ? "border-primary/45 bg-accent/50 text-foreground"
                      : "border-border bg-background/40 text-muted-foreground hover:border-primary/25 hover:text-foreground"
                  )}
                >
                  {t(option.key)}
                  <span
                    aria-hidden
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      active ? "border-primary bg-primary text-primary-foreground" : "border-border"
                    )}
                  >
                    {active ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="severity" className="text-[13.5px]">
              {t("triage.severityLabel")}
            </Label>
            <span className="font-mono text-[13px] font-semibold tabular-nums text-foreground">
              {severity}/10
            </span>
          </div>

          <input
            id="severity"
            type="range"
            min={1}
            max={10}
            step={1}
            value={severity}
            onChange={(event) => setSeverity(Number(event.target.value))}
            className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary"
            aria-valuemin={1}
            aria-valuemax={10}
            aria-valuenow={severity}
            aria-valuetext={`${severity} of 10`}
          />
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>1 · {t("triage.severityMild")}</span>
            <span>10 · {t("triage.severitySevere")}</span>
          </div>

          <div className="mt-4 flex gap-1" aria-hidden>
            {Array.from({ length: 10 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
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
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-4 py-3 text-[12.5px] leading-5 text-foreground/85"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {signedIn ? (
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-muted-foreground">
              <input
                type="checkbox"
                checked={save}
                onChange={(event) => setSave(event.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              {t("common.save")} · {t("dashboard.triageHistory")}
            </label>
          ) : (
            <p className="text-[11.5px] text-muted-foreground">
              {t("common.signInToSave")}
            </p>
          )}

          <Button type="submit" size="lg" disabled={loading} className="gap-2">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("triage.assessing")}
              </>
            ) : (
              <>
                <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
                {t("triage.submit")}
              </>
            )}
          </Button>
        </div>
      </div>

      <aside className="min-w-0 space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-border bg-muted/30 p-5">
          <p className="eyebrow">How this works</p>
          <ol className="mt-3 space-y-3">
            {[
              {
                title: "Rules run first",
                body: "A fixed red-flag detector reads your words before any model is called. Chest pain, breathing difficulty, stroke signs and self-harm language escalate immediately.",
              },
              {
                title: "The model never decides urgency",
                body: "Urgency comes from the rules, your severity and how long it has lasted. A model may add general context, but it cannot lower the level.",
              },
              {
                title: "You get next steps, not a label",
                body: "The output tells you when and where to get checked. It never names a condition or gives you a personal dose.",
              },
            ].map((item, i) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                  {i + 1}
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-2xl border border-data-emergency/20 bg-data-emergency/[0.05] p-5">
          <div className="flex items-center gap-2">
            <Badge variant="danger">
              <AlertTriangle className="h-3 w-3" />
              {t("common.emergency")}
            </Badge>
          </div>
          <p className="mt-3 text-[12.5px] font-semibold text-foreground">
            {t("triage.emergencyTitle")}
          </p>
          <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
            {t("triage.emergencyBody")}
          </p>
          <a
            href="tel:112"
            className="mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-data-emergency px-4 text-[12.5px] font-medium text-white transition-opacity hover:opacity-90"
          >
            {t("common.call112")}
          </a>
        </div>

        <p className="flex items-start gap-2 px-1 text-[11px] leading-5 text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/70" strokeWidth={1.8} />
          {t("triage.disclaimer")}
        </p>
      </aside>
    </form>
  );
}
