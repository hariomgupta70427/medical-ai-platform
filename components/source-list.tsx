"use client";

import Link from "next/link";
import { BookOpen, ExternalLink, FileText, FlaskConical, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/locale-provider";
import type { Source } from "@/lib/types";

const KIND = {
  pubchem: { labelKey: "PubChem", icon: FlaskConical },
  openfda: { labelKey: "openFDA", icon: FileText },
  europepmc: { labelKey: "Europe PMC", icon: BookOpen },
  static: { labelKey: "source.safety", icon: ShieldAlert },
} as const;

export function SourceList({
  sources,
  className,
  compact = false,
}: {
  sources: Source[];
  className?: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  if (!sources.length) return null;

  if (compact) {
    return (
      <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
        {sources.map((source) => {
          const meta = KIND[source.kind] ?? KIND.static;
          const Icon = meta.icon;
          return (
            <a
              key={`${source.kind}-${source.id}-${source.url}`}
              href={source.url}
              target={source.url.startsWith("/") ? undefined : "_blank"}
              rel={source.url.startsWith("/") ? undefined : "noreferrer noopener"}
              className="group inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
              title={source.title}
            >
              <Icon className="h-3 w-3 shrink-0 text-primary/70" strokeWidth={1.8} />
              <span className="truncate">{t(meta.labelKey)}</span>
              <span className="text-border">·</span>
              <span className="max-w-[160px] truncate">{source.title}</span>
            </a>
          );
        })}
      </div>
    );
  }

  return (
    <div className={cn("grid gap-2.5", className)}>
      {sources.map((source) => {
        const meta = KIND[source.kind] ?? KIND.static;
        const Icon = meta.icon;
        const internal = source.url.startsWith("/");
        const Comp = internal ? Link : "a";
        return (
          <Comp
            key={`${source.kind}-${source.id}-${source.url}`}
            href={source.url}
            {...(internal ? {} : { target: "_blank", rel: "noreferrer noopener" })}
            className="group flex items-start gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3 transition-colors hover:border-primary/30 hover:bg-accent/30"
          >
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/8 text-primary">
              <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {t(meta.labelKey)}
                <span className="text-border">·</span>
                <span className="normal-case tracking-normal">[{source.id}]</span>
              </span>
              <span className="mt-0.5 block text-[13px] font-medium leading-5 text-foreground">
                {source.title}
              </span>
              {source.detail ? (
                <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">
                  {source.detail}
                </span>
              ) : null}
            </span>
            <ExternalLink
              className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-primary"
              strokeWidth={1.6}
            />
          </Comp>
        );
      })}
    </div>
  );
}
