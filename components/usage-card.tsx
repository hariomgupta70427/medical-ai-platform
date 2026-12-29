"use client";

import { useEffect, useState } from "react";
import { Activity, Gauge, Loader2, RefreshCw } from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { cn } from "@/lib/utils";

type Quota = {
  requests: number;
  tokens: number;
  budget: number;
  percent: number;
  status: "healthy" | "busy" | "limited";
  yourRequestsToday: number;
};

const TONE: Record<Quota["status"], { bar: string; labelKey: string; chip: string }> = {
  healthy: { bar: "bg-data-self", labelKey: "usage.healthy", chip: "text-data-self bg-data-self/12" },
  busy: { bar: "bg-data-doctor", labelKey: "usage.busy", chip: "text-data-doctor bg-data-doctor/14" },
  limited: { bar: "bg-data-urgent", labelKey: "usage.limited", chip: "text-data-urgent bg-data-urgent/14" },
};

export function UsageCard({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const [quota, setQuota] = useState<Quota | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  async function load() {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/quota", { cache: "no-store" });
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const data = (await res.json()) as Quota;
      setQuota(data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t("common.loading")}
        </div>
        <div className="mt-4 h-2 w-full animate-shimmer rounded-full" />
      </div>
    );
  }

  if (failed || !quota) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-foreground">
          <Gauge className="h-4 w-4 text-primary" strokeWidth={1.8} />
          {t("dashboard.usage")}
        </p>
        <p className="mt-2 text-[11.5px] leading-5 text-muted-foreground">
          {t("usage.unavailable")}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-primary hover:underline"
        >
          <RefreshCw className="h-3 w-3" />
          {t("common.retry")}
        </button>
      </div>
    );
  }

  const tone = TONE[quota.status] ?? TONE.healthy;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[12.5px] font-medium text-foreground">
            <Gauge className="h-4 w-4 text-primary" strokeWidth={1.8} />
            {t("dashboard.usage")}
          </p>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{t("dashboard.usageNote")}</p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide",
            tone.chip
          )}
        >
          <Activity className="h-3 w-3" />
          {t(tone.labelKey)}
        </span>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-mono text-[22px] font-semibold tabular-nums text-foreground">
            {quota.percent}%
          </span>
          <span className="text-[11px] text-muted-foreground">
            {quota.requests.toLocaleString("en-IN")} / {quota.budget.toLocaleString("en-IN")}{" "}
            {t("settings.requests")}
          </span>
        </div>
        <div
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={quota.percent}
          aria-label={t("dashboard.usage")}
        >
          <div
            className={cn(
              "h-full w-full origin-left rounded-full transition-transform duration-slow ease-soft",
              tone.bar
            )}
            style={{ transform: `scaleX(${Math.max(2, quota.percent) / 100})` }}
          />
        </div>
      </div>

      {!compact ? (
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-[11.5px]">
          <div>
            <dt className="text-muted-foreground">{t("usage.yourAnswers")}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
              {quota.yourRequestsToday}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("usage.tokens")}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
              {quota.tokens.toLocaleString("en-IN")}
            </dd>
          </div>
        </dl>
      ) : null}

      <p className="mt-3 text-[10.5px] leading-5 text-muted-foreground/85">
        {t("usage.freeTier")}
      </p>
    </div>
  );
}
