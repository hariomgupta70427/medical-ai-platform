"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Check, Loader2 } from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SaveableArticle = {
  source: string;
  externalId: string;
  title: string;
  authors: string | null;
  journal: string | null;
  year: number | null;
  url: string;
  abstract: string | null;
};

export function ArticleSaveButton({
  article,
  signedIn,
  initiallySaved = false,
  variant = "outline",
  size = "sm",
  className,
  label,
}: {
  article: SaveableArticle;
  signedIn: boolean;
  initiallySaved?: boolean;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  label?: string;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [saved, setSaved] = useState(initiallySaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  if (!signedIn) {
    return (
      <Button asChild variant={variant} size={size} className={className}>
        <Link href={`/login?next=${encodeURIComponent(pathname || "/articles")}`}>
          <Bookmark className="h-3.5 w-3.5" strokeWidth={1.8} />
          {t("articles.signInSave")}
        </Link>
      </Button>
    );
  }

  async function save() {
    if (busy || saved) return;
    setBusy(true);
    setError(false);
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(article),
      });
      if (!res.ok) {
        setError(true);
        return;
      }
      setSaved(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant={saved ? "soft" : variant}
      size={size}
      onClick={() => void save()}
      disabled={busy || saved}
      className={cn("gap-1.5", className)}
      aria-live="polite"
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : saved ? (
        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
      ) : (
        <Bookmark className="h-3.5 w-3.5" strokeWidth={1.8} />
      )}
      {saved ? t("common.saved") : error ? t("common.retry") : (label ?? t("articles.save"))}
    </Button>
  );
}
