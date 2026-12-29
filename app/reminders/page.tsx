import type { Metadata } from "next";
import { BellRing } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getT } from "@/lib/locale-server";
import {
  RemindersManager,
  type CabinetOption,
  type ReminderRow,
} from "@/components/reminders-manager";
import { Badge } from "@/components/ui/badge";
import { LoadError } from "@/components/load-error";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("reminders.title"),
    description: t("meta.remindersDesc"),
    robots: { index: false, follow: false },
  };
}

export default async function RemindersPage() {
  const user = await requireUser("/reminders");
  const { t } = getT();

  let reminders: ReminderRow[] = [];
  let cabinetItems: CabinetOption[] = [];

  let loadFailed = false;
  try {
    const [rows, cabinet] = await Promise.all([
      query<ReminderRow>(
        `SELECT id, cabinet_item_id, title, time_of_day, days_json, taken_log_json, created_at
           FROM reminders
          WHERE user_id = ?
          ORDER BY time_of_day ASC`,
        [user.id]
      ),
      query<CabinetOption>(
        "SELECT id, drug_name FROM cabinet_items WHERE user_id = ? ORDER BY drug_name ASC",
        [user.id]
      ),
    ]);
    reminders = rows;
    cabinetItems = cabinet;
  } catch (err) {
    console.error("reminders load failed", err instanceof Error ? err.message : err);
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
              <BellRing className="h-3 w-3" />
              {t("reminders.scheduled", { count: reminders.length })}
            </Badge>
            <h1 className="display mt-4 text-[2.4rem] text-foreground sm:text-[3.2rem]">
              {t("reminders.title")}
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-7 text-muted-foreground">
              {t("reminders.subtitle")}
            </p>
          </div>
        </div>
      </section>

      <section className="container py-8 sm:py-12">
        {loadFailed ? <LoadError href="/reminders" /> : null}
        <RemindersManager initialReminders={reminders} cabinetItems={cabinetItems} />
      </section>
    </div>
  );
}
