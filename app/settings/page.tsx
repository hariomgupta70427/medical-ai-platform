import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getT } from "@/lib/locale-server";
import { isLocale } from "@/lib/i18n";
import { SettingsPanel } from "@/components/settings-panel";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { t } = getT();
  return {
    title: t("settings.title"),
    description: t("settings.subtitle"),
    robots: { index: false, follow: false },
  };
}

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const { t, locale } = getT();

  let hasPassword = false;
  try {
    const rows = await query<{ password_hash: string | null }>(
      "SELECT password_hash FROM users WHERE id = ? LIMIT 1",
      [user.id]
    );
    hasPassword = Boolean(rows[0]?.password_hash);
  } catch {
    hasPassword = true;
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
              <Settings className="h-3 w-3" />
              {user.email}
            </Badge>
            <h1 className="display mt-4 text-[2.4rem] text-foreground sm:text-[3.2rem]">
              {t("settings.title")}
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-7 text-muted-foreground">
              {t("settings.subtitle")}
            </p>
          </div>
        </div>
      </section>

      <section className="container py-8 sm:py-12">
        <SettingsPanel
          initialName={user.name ?? ""}
          email={user.email}
          initialLocale={isLocale(locale) ? locale : "en"}
          provider={hasPassword ? "password" : "google"}
        />
      </section>
    </div>
  );
}
