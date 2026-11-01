"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/locale-provider";
import { POPULAR_DRUGS } from "@/lib/pubchem";

export function DrugSearch({
  size = "default",
  showPopular = true,
  className,
  autoFocus = false,
}: {
  size?: "default" | "lg";
  showPopular?: boolean;
  className?: string;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const listId = useId();
  const [value, setValue] = useState("");
  const [results, setResults] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/pubchem?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .then((data: { results?: string[] }) => {
          setResults(Array.isArray(data.results) ? data.results.slice(0, 7) : []);
          setOpen(true);
          setActive(-1);
        })
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, 220);

    return () => {
      controller.abort();
      clearTimeout(timer);
      setLoading(false);
    };
  }, [value]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  function go(term: string) {
    const clean = term.trim();
    if (!clean) return;
    setOpen(false);
    router.push(`/drugs/${encodeURIComponent(clean)}`);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(-1, i - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(active >= 0 && results[active] ? results[active] : value);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const large = size === "lg";

  return (
    <div className={cn("w-full", className)}>
      <div ref={boxRef} className="relative">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go(active >= 0 && results[active] ? results[active] : value);
          }}
          role="search"
        >
          <div
            className={cn(
              "group relative flex items-center gap-2 rounded-full border border-border bg-card shadow-soft transition-colors focus-within:border-primary/45 focus-within:shadow-card",
              large ? "h-14 pl-5 pr-1.5 sm:h-16 sm:pl-6 sm:pr-2" : "h-12 pl-4 pr-1"
            )}
          >
            <Search
              className={cn("shrink-0 text-muted-foreground", large ? "h-5 w-5" : "h-4 w-4")}
              strokeWidth={1.7}
            />
            <input
              type="search"
              value={value}
              autoFocus={autoFocus}
              onChange={(e) => setValue(e.target.value)}
              onFocus={() => results.length && setOpen(true)}
              onKeyDown={onKeyDown}
              placeholder={t("drugs.searchPlaceholder")}
              aria-label={t("drugs.searchPlaceholder")}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              className={cn(
                "h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground/75 [&::-webkit-search-cancel-button]:hidden",
                large ? "text-[15px] sm:text-base" : "text-[14px]"
              )}
            />
            <button
              type="submit"
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary font-medium text-primary-foreground transition-colors hover:bg-primary/90",
                large ? "h-11 px-5 text-[13.5px] sm:h-12 sm:px-6" : "h-9 px-4 text-[13px]"
              )}
            >
              <span className={large ? "hidden sm:inline" : "hidden sm:inline"}>
                {t("home.searchCta")}
              </span>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              )}
            </button>
          </div>
        </form>

        {open && results.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-card"
          >
            {results.map((item, i) => (
              <li key={item} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(item)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-[13.5px] transition-colors",
                    i === active ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                  )}
                >
                  <span className="truncate">{item}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.7} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {showPopular ? (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {t("drugs.popular")}
          </span>
          {POPULAR_DRUGS.slice(0, 7).map((drug) => (
            <button
              key={drug.query}
              type="button"
              onClick={() => go(drug.query)}
              className="rounded-full border border-border bg-card px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
            >
              {drug.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
