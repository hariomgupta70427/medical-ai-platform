import type { Metadata } from "next";
import { Pill } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getT } from "@/lib/locale-server";
import { CabinetManager, type CabinetRow } from "@/components/cabinet-manager";
import { Badge } from "@/components/ui/badge";
import { LoadError } from "@/components/load-error";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("cabinet.title"),
    description: t("meta.cabinetDesc"),
    robots: { index: false, follow: false },
  };
}

export default async function CabinetPage() {
  const user = await requireUser("/cabinet");
  const { t } = getT();

  let items: CabinetRow[] = [];
  let loadFailed = false;
  try {
    items = await query<CabinetRow>(
      `SELECT id, drug_name, dose_text, start_date, end_date, notes, created_at
         FROM cabinet_items
        WHERE user_id = ?
        ORDER BY created_at DESC`,
      [user.id]
    );
  } catch (err) {
    console.error("cabinet load failed", err instanceof Error ? err.message : err);
    loadFailed = true;
  }

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-10 sm:py-14">
          <div className="max-w-2xl">
            <Badge variant="teal" className="px-3 py-1">
              <Pill className="h-3 w-3" />
              {t("cabinet.recorded", { count: items.length })}
            </Badge>
            <h1 className="display mt-4 text-[2.4rem] text-foreground sm:text-[3.2rem]">
              {t("cabinet.title")}
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-7 text-muted-foreground">
              {t("cabinet.subtitle")}
            </p>
          </div>
        </div>
      </section>

      <section className="container py-8 sm:py-12">
        {loadFailed ? <LoadError href="/cabinet" /> : null}
        <CabinetManager initialItems={items} />
      </section>
    </div>
  );
}
