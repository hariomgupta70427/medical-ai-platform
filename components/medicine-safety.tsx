"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Info, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import { checkMedicines } from "@/lib/med-check";
import { cn } from "@/lib/utils";

/**
 * Runs entirely in the browser with no model and no network, so it still works
 * when every AI provider is down. Names never leave the device from here.
 */
export function MedicineSafety({ names, className }: { names: string[]; className?: string }) {
  const { t, locale } = useI18n();
  const key = names.join("\u0000");
  const { medicines, findings } = useMemo(
    () => checkMedicines(key ? key.split("\u0000") : [], locale),
    [key, locale]
  );

  const brands = medicines.filter((m) => m.kind === "brand");
  const unknown = medicines.filter((m) => m.kind === "unknown");
  const checkable = medicines.length - unknown.length;
  if (!brands.length && checkable < 2) return null;

  return (
    <section
      aria-live="polite"
      className={cn("rounded-2xl border border-border bg-card p-5 shadow-soft print:hidden", className)}
    >
      <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
        <ShieldCheck className="h-4 w-4 text-primary" strokeWidth={1.9} />
        {t("medcheck.title")}
      </h2>
      <p className="mt-1 text-[12px] leading-5 text-muted-foreground">{t("medcheck.subtitle")}</p>

      {brands.length ? (
        <ul className="mt-3 space-y-1.5">
          {brands.map((m) => (
            <li key={m.input} className="text-[12.5px] leading-5">
              <span className="font-semibold">{m.input}</span>{" "}
              <span className="text-muted-foreground">{t("brand.isA")}</span>{" "}
              {m.ingredients.map((i, n) => (
                <span key={i.id}>
                  {n > 0 ? " + " : ""}
                  <Link href={`/drugs/${encodeURIComponent(i.lookup)}`} className="text-primary underline-offset-2 hover:underline">
                    {i.name}
                  </Link>
                </span>
              ))}
              {m.variantUnknown ? (
                <span className="mt-0.5 block text-[11.5px] text-data-urgent">{t("medcheck.variant")}</span>
              ) : null}
            </li>
          ))}
          <li className="text-[11px] text-muted-foreground">{t("medcheck.verifyPack")}</li>
        </ul>
      ) : null}

      {findings.length ? (
        <ul className="mt-4 space-y-2.5">
          {findings.map((f) => {
            const high = f.level === "high";
            const Icon = high ? ShieldAlert : TriangleAlert;
            return (
              <li
                key={`${f.id}-${f.between.join("-")}-${f.ingredients.join("-")}`}
                role={high ? "alert" : undefined}
                className={cn(
                  "rounded-xl border p-3.5",
                  high ? "border-data-emergency/35 bg-data-emergency/[0.07]" : "border-data-urgent/35 bg-data-urgent/[0.07]"
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Icon className={cn("h-4 w-4", high ? "text-data-emergency" : "text-data-urgent")} strokeWidth={2} />
                  <p className="text-[13px] font-semibold text-foreground">{f.title}</p>
                  <Badge variant={high ? "danger" : "warning"}>{t(high ? "medcheck.high" : "medcheck.caution")}</Badge>
                </div>
                <p className="mt-1.5 text-[11.5px] font-medium text-foreground/80">
                  {f.between[0]} + {f.between[1]}
                </p>
                <p className="mt-1 text-[12.5px] leading-5 text-foreground/85">{f.detail}</p>
              </li>
            );
          })}
        </ul>
      ) : checkable >= 2 ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-muted/30 p-3 text-[12px] leading-5">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          {t("medcheck.none")}
        </p>
      ) : null}

      {unknown.length ? (
        <p className="mt-3 text-[11.5px] leading-5 text-muted-foreground">
          {t("medcheck.unknown")}: {unknown.map((m) => m.input).join(", ")}
        </p>
      ) : null}

      <p className="mt-3 border-t border-border/70 pt-3 text-[11px] leading-5 text-muted-foreground">
        {t("medcheck.notComplete")}
      </p>
    </section>
  );
}
