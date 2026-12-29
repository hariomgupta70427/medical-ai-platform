"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    // The message can contain user input; log the digest and stack only.
    console.error("page error", error.digest ?? error.name);
  }, [error]);

  return (
    <div className="container flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-card">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-data-doctor/12 text-data-doctor">
          <AlertTriangle className="h-5 w-5" strokeWidth={1.8} />
        </span>
        <h1 className="display mt-5 text-[1.8rem] leading-tight text-foreground">
          {t("error.title")}
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{t("error.body")}</p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={reset} className="gap-2">
            <RefreshCw className="h-4 w-4" strokeWidth={1.8} />
            {t("common.retry")}
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
              {t("notFound.home")}
            </Link>
          </Button>
        </div>

        {error.digest ? (
          <p className="mt-5 font-mono text-[10.5px] text-muted-foreground/70">
            {t("error.reference", { id: error.digest })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
