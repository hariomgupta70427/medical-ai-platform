"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, Globe2 } from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { LOCALES, LOCALE_META } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LocaleSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  const meta = LOCALE_META[locale];

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={t("common.language")}
          title={t("common.language")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            compact ? "h-9 w-9 justify-center" : "h-9 px-2.5 text-[12px] font-medium"
          )}
        >
          <Globe2 className="h-[16px] w-[16px]" strokeWidth={1.75} />
          {!compact && <span className="tabular-nums">{meta.short}</span>}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[70] min-w-[170px] rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-card data-[state=open]:animate-scale-in"
        >
          {LOCALES.map((l) => (
            <DropdownMenu.Item
              key={l}
              onSelect={() => setLocale(l)}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] outline-none data-[highlighted]:bg-muted"
            >
              <span className="flex-1">
                {LOCALE_META[l].native}
                <span className="ml-2 text-[11px] text-muted-foreground">{LOCALE_META[l].label}</span>
              </span>
              {locale === l && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
