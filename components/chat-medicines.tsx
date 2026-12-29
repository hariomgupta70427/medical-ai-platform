"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { MedicineSafety } from "@/components/medicine-safety";
import { findMedicineMentions, resolveMedicine, type Ingredient } from "@/lib/medicines";

/**
 * Medicines named in the user's question: a structure card for each salt and
 * the deterministic safety check. Derived in the browser from the text, so it
 * also works for reloaded history and when the model is unavailable.
 */
export function ChatMedicines({ question }: { question: string }) {
  const { t } = useI18n();
  const mentions = findMedicineMentions(question);
  if (!mentions.length) return null;

  const salts = new Map<string, Ingredient>();
  for (const mention of mentions) {
    for (const item of resolveMedicine(mention).ingredients) salts.set(item.id, item);
  }
  const names = mentions.map((m) => m.replace(/\b\p{L}/gu, (c) => c.toUpperCase()));

  return (
    <div className="mt-4 space-y-3">
      <div>
        <p className="eyebrow">{t("chat.molecules")}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {Array.from(salts.values())
            .slice(0, 4)
            .map((item) => (
              <li key={item.id}>
                <Link
                  href={`/drugs/${encodeURIComponent(item.lookup)}`}
                  className="group flex w-36 flex-col rounded-xl border border-border bg-card p-2 transition-colors hover:border-primary/40"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(item.lookup)}/PNG?image_size=small`}
                    alt={t("molecule.alt2dLabel", { label: item.name })}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-20 w-full rounded-lg bg-white object-contain"
                  />
                  <span className="mt-1.5 truncate text-[12px] font-medium">{item.name}</span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-primary">
                    {t("chat.openRecord")} <ArrowUpRight className="h-3 w-3" />
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      </div>
      <MedicineSafety names={names} />
    </div>
  );
}
