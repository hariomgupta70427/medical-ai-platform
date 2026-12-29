import { getChemT } from "@/lib/chem-copy";
import { compareProperties, PROPERTY_SPECS, type PropertyDelta } from "@/lib/chem-rules";
import type { CompoundProperties } from "@/lib/pubchem";
import { cn } from "@/lib/utils";

/**
 * Two PubChem property rows side by side, with the direction and size of each
 * numeric difference. Values are printed exactly as PubChem returned them; a
 * dash means PubChem's record carries no value for that field.
 */

function unitOf(delta: PropertyDelta): string {
  return delta.spec.kind === "number" && delta.spec.unit ? ` ${delta.spec.unit}` : "";
}

function Cell({ text, mono, unit }: { text: string | null; mono: boolean; unit: string }) {
  if (text === null) {
    return <span className="text-muted-foreground/60">—</span>;
  }
  return (
    <span className={mono ? "break-all font-mono text-[11px]" : undefined}>
      {text}
      {unit ? <span className="text-muted-foreground">{unit}</span> : null}
    </span>
  );
}

export function PropertyComparison({
  left,
  right,
  leftLabel,
  rightLabel,
  className,
}: {
  left: CompoundProperties | null;
  right: CompoundProperties;
  leftLabel: string;
  rightLabel: string;
  className?: string;
}) {
  const { t } = getChemT();
  const rows = compareProperties(left, right, PROPERTY_SPECS);
  const missing = rows.filter((row) => row.analogText === null).length;

  return (
    <div className={cn("min-w-0", className)}>
      <div className="overflow-x-auto rounded-xl border border-border/80">
        <table className="w-full min-w-[520px] border-collapse text-left text-[12px]">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th scope="col" className="px-3 py-2 font-medium text-muted-foreground">
                {t("compare.property")}
              </th>
              <th scope="col" className="break-words px-3 py-2 font-medium">
                {leftLabel}
              </th>
              <th scope="col" className="break-words px-3 py-2 font-medium">
                {rightLabel}
              </th>
              <th scope="col" className="px-3 py-2 font-medium text-muted-foreground">
                {t("compare.differenceColumn")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const mono = row.spec.kind === "text" && row.spec.mono;
              const unit = unitOf(row);
              return (
                <tr
                  key={row.spec.id}
                  className="border-b border-border/50 align-top last:border-0"
                >
                  <th scope="row" className="px-3 py-2 font-medium text-muted-foreground">
                    {t(row.spec.labelKey)}
                  </th>
                  <td className="px-3 py-2">
                    <Cell text={row.parentText} mono={mono} unit={unit} />
                  </td>
                  <td className="px-3 py-2">
                    <Cell text={row.analogText} mono={mono} unit={unit} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] tabular-nums">
                    {row.deltaText ? (
                      <span
                        className={
                          row.direction === "higher" ? "text-data-doctor" : "text-primary"
                        }
                      >
                        {row.deltaText}
                        <span className="ml-1 font-sans text-[10.5px] text-muted-foreground">
                          {t(row.direction === "higher" ? "analog.higher" : "analog.lower")}
                        </span>
                      </span>
                    ) : row.direction === "same" ? (
                      <span className="font-sans text-[10.5px] text-muted-foreground">
                        {t("analog.identical")}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/50">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {missing > 0 ? (
        <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
          {t("analog.missingCount", { count: missing })}
        </p>
      ) : null}
    </div>
  );
}
