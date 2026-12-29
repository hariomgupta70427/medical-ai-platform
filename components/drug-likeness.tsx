import { Check, Minus, X } from "lucide-react";
import { getChemT } from "@/lib/chem-copy";
import { drugLikeness, type RuleCheck, type RuleSet } from "@/lib/chem-rules";
import type { CompoundProperties } from "@/lib/pubchem";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Lipinski's rule of five and the Veber criteria, computed from PubChem's own
 * numbers. Presented as "this is what the arithmetic says", with the rule and
 * its publication named — never as a verdict on a medicine.
 */

function summaryOf(set: RuleSet, t: (key: string, vars?: Record<string, string | number>) => string) {
  const parts = [
    t("analog.rule.summary", { passed: set.passed, total: set.checks.length }),
  ];
  if (set.unknown > 0) parts.push(t("analog.rule.unknownCount", { unknown: set.unknown }));
  return parts.join(" · ");
}

function CheckRow({
  item,
  t,
}: {
  item: RuleCheck;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const icon =
    item.pass === true ? (
      <Check className="h-3.5 w-3.5 text-data-self" strokeWidth={2.2} />
    ) : item.pass === false ? (
      <X className="h-3.5 w-3.5 text-data-urgent" strokeWidth={2.2} />
    ) : (
      <Minus className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2.2} />
    );
  const state =
    item.pass === true
      ? t("analog.rule.pass")
      : item.pass === false
        ? t("analog.rule.fail")
        : t("analog.rule.unknown");

  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-border/50 py-1.5 last:border-0">
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="translate-y-0.5">{icon}</span>
        <span className="truncate text-[12px] text-foreground/85">{t(item.labelKey)}</span>
      </span>
      <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
        <span
          className={cn(
            item.pass === false && "text-data-urgent",
            item.pass === true && "text-foreground/80"
          )}
          title={state}
        >
          {item.valueText ?? "—"}
        </span>
        <span className="mx-1.5 text-border">/</span>
        <span>{item.limitText}</span>
      </span>
    </li>
  );
}

export function DrugLikeness({
  properties,
  className,
}: {
  properties: CompoundProperties;
  className?: string;
}) {
  const { t } = getChemT();
  const sets = drugLikeness(properties);

  return (
    <section className={cn("rounded-xl border border-border/80 bg-background/50 p-4", className)}>
      <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {t("analog.rule.title")}
      </h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {sets.map((set) => (
          <div key={set.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[12.5px] font-medium text-foreground">{t(set.nameKey)}</p>
              <span className="text-[10.5px] tabular-nums text-muted-foreground">
                {summaryOf(set, t)}
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground/80">{set.citation}</p>
            <ul className="mt-2">
              {set.checks.map((item) => (
                <CheckRow key={item.id} item={item} t={t} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 border-t border-border/60 pt-3 text-[11px] leading-5 text-muted-foreground">
        {t("analog.rule.note")}
      </p>
    </section>
  );
}

/** One-line version for a card header: the counts only, rule named. */
export function DrugLikenessChips({ properties }: { properties: CompoundProperties }) {
  const { t } = getChemT();
  return (
    <>
      {drugLikeness(properties).map((set) => (
        <Badge
          key={set.id}
          variant={set.failed > 0 ? "urgent" : set.unknown > 0 ? "outline" : "success"}
          title={summaryOf(set, t)}
        >
          {t(set.nameKey)} {set.passed}/{set.checks.length}
        </Badge>
      ))}
    </>
  );
}
