import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Bookmark,
  BookOpen,
  MessageSquare,
  Pill,
  Plus,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getT } from "@/lib/locale-server";
import { urgencyLabel, urgencyTone, type Urgency } from "@/lib/triage";
import { UsageCard } from "@/components/usage-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your chats, saved reading, medicines and reminders.",
  robots: { index: false, follow: false },
};

type ConversationRow = {
  id: string;
  title: string;
  updated_at: string;
  preview: string | null;
  message_count: number;
};

type TriageRow = {
  id: string;
  symptoms_json: string;
  urgency: string;
  created_at: string;
};

function relativeTime(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60_000);
  const rtf = new Intl.RelativeTimeFormat(locale === "en" ? "en" : "en", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(-hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return rtf.format(-days, "day");
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function parseSymptoms(value: string): string {
  try {
    const parsed = JSON.parse(value) as { symptoms?: unknown };
    return typeof parsed.symptoms === "string" ? parsed.symptoms : "";
  } catch {
    return "";
  }
}

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const { t, locale } = getT();

  let chats: ConversationRow[] = [];
  let triage: TriageRow[] = [];
  const counts = { chats: 0, saved: 0, medicines: 0, checks: 0, reminders: 0 };

  try {
    const [chatRows, triageRows, chatCount, savedCount, cabinetCount, triageCount, reminderCount] =
      await Promise.all([
        query<ConversationRow>(
          `SELECT c.id, c.title, c.updated_at,
                  (SELECT m.content FROM messages m
                    WHERE m.conversation_id = c.id
                    ORDER BY m.created_at DESC LIMIT 1) AS preview,
                  (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
             FROM conversations c
            WHERE c.user_id = ?
            ORDER BY c.updated_at DESC
            LIMIT 5`,
          [user.id]
        ),
        query<TriageRow>(
          `SELECT id, symptoms_json, urgency, created_at
             FROM triage_records
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 4`,
          [user.id]
        ),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM conversations WHERE user_id = ?", [user.id]),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM saved_articles WHERE user_id = ?", [user.id]),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM cabinet_items WHERE user_id = ?", [user.id]),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM triage_records WHERE user_id = ?", [user.id]),
        query<{ count: number }>("SELECT COUNT(*) AS count FROM reminders WHERE user_id = ?", [user.id]),
      ]);

    chats = chatRows;
    triage = triageRows;
    counts.chats = Number(chatCount[0]?.count ?? 0);
    counts.saved = Number(savedCount[0]?.count ?? 0);
    counts.medicines = Number(cabinetCount[0]?.count ?? 0);
    counts.checks = Number(triageCount[0]?.count ?? 0);
    counts.reminders = Number(reminderCount[0]?.count ?? 0);
  } catch (err) {
    console.error("dashboard load failed", err instanceof Error ? err.message : err);
  }

  const firstName = (user.name ?? "").trim().split(/\s+/)[0] || "there";

  const stats = [
    { label: t("dashboard.chats"), value: counts.chats, href: "/chat", icon: MessageSquare },
    { label: t("dashboard.saved"), value: counts.saved, href: "/library", icon: Bookmark },
    { label: t("dashboard.medicines"), value: counts.medicines, href: "/cabinet", icon: Pill },
    { label: t("dashboard.checks"), value: counts.checks, href: "/triage", icon: Stethoscope },
  ];

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-grid opacity-40 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]"
        />
        <div className="container py-10 sm:py-14">
          <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">{t("dashboard.title")}</p>
              <h1 className="display mt-3 text-[2.4rem] leading-[1.05] text-foreground sm:text-[3.2rem]">
                {t("dashboard.greeting")}, {firstName}.
              </h1>
              <p className="mt-3 max-w-lg text-[14px] leading-7 text-muted-foreground">
                {t("dashboard.subtitle")}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild className="gap-2">
                <Link href="/chat">
                  <MessageSquare className="h-4 w-4" strokeWidth={1.8} />
                  {t("dashboard.startChat")}
                </Link>
              </Button>
              <Button asChild variant="outline" className="gap-2">
                <Link href="/triage">
                  <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
                  {t("nav.triage")}
                </Link>
              </Button>
            </div>
          </div>

          <dl className="mt-9 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <Link
                  key={stat.label}
                  href={stat.href}
                  className="group rounded-2xl border border-border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-card sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/[0.08] text-primary">
                      <Icon className="h-4 w-4" strokeWidth={1.7} />
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                  <dd className="mt-3 font-mono text-[26px] font-semibold leading-none tabular-nums text-foreground">
                    {stat.value}
                  </dd>
                  <dt className="mt-1.5 text-[11.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                    {stat.label}
                  </dt>
                </Link>
              );
            })}
          </dl>
        </div>
      </section>

      <section className="container py-8 sm:py-12">
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <div className="rounded-2xl border border-border bg-card shadow-soft">
              <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
                <div>
                  <p className="eyebrow">{t("dashboard.recentChats")}</p>
                  <h2 className="mt-1 text-[17px] font-semibold tracking-tight text-foreground">
                    Pick up where you left off
                  </h2>
                </div>
                <Link
                  href="/chat"
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-primary hover:underline"
                >
                  {t("common.newChat")}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {chats.length ? (
                <ul className="divide-y divide-border/60">
                  {chats.map((chat) => (
                    <li key={chat.id}>
                      <Link
                        href={`/chat/${chat.id}`}
                        className="group flex items-start gap-3.5 px-5 py-4 transition-colors hover:bg-muted/35"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.07] text-primary">
                          <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="truncate text-[13.5px] font-semibold text-foreground group-hover:text-primary">
                              {chat.title}
                            </span>
                            <span className="text-[10.5px] text-muted-foreground">
                              {relativeTime(chat.updated_at, locale)}
                            </span>
                          </span>
                          <span className="mt-0.5 line-clamp-1 block text-[12px] leading-5 text-muted-foreground">
                            {chat.preview?.replace(/[*#]/g, "").slice(0, 160) || "No messages yet."}
                          </span>
                        </span>
                        <span className="mt-1 shrink-0 font-mono text-[10px] text-muted-foreground/70">
                          {chat.message_count}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-5 py-10 text-center">
                  <p className="text-[13px] text-muted-foreground">{t("dashboard.noChats")}</p>
                  <Button asChild size="sm" className="mt-4 gap-1.5">
                    <Link href="/chat">
                      <Plus className="h-3.5 w-3.5" />
                      {t("dashboard.startChat")}
                    </Link>
                  </Button>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card shadow-soft">
              <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
                <div>
                  <p className="eyebrow">{t("dashboard.triageHistory")}</p>
                  <h2 className="mt-1 text-[17px] font-semibold tracking-tight text-foreground">
                    Urgency you were given
                  </h2>
                </div>
                <Link
                  href="/triage"
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-primary hover:underline"
                >
                  {t("nav.triage")}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {triage.length ? (
                <ul className="divide-y divide-border/60">
                  {triage.map((row) => {
                    const urgency = row.urgency as Urgency;
                    const symptoms = parseSymptoms(row.symptoms_json);
                    return (
                      <li key={row.id} className="flex items-start gap-3.5 px-5 py-4">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-1 text-[13px] leading-5 text-foreground/85">
                            {symptoms || "Symptoms not recorded"}
                          </p>
                          <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                            {relativeTime(row.created_at, locale)}
                          </p>
                        </div>
                        <Badge variant={urgencyTone(urgency)} className="shrink-0">
                          {urgencyLabel(urgency, locale)}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="px-5 py-10 text-center">
                  <p className="text-[13px] text-muted-foreground">{t("dashboard.noTriage")}</p>
                  <Button asChild size="sm" variant="outline" className="mt-4 gap-1.5">
                    <Link href="/triage">
                      <Stethoscope className="h-3.5 w-3.5" />
                      {t("nav.triage")}
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </div>

          <aside className="min-w-0 space-y-4 lg:col-span-4">
            <UsageCard />

            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <p className="eyebrow">{t("dashboard.quickActions")}</p>
              <div className="mt-3 grid gap-1.5">
                {[
                  { href: "/chat", label: t("dashboard.startChat"), icon: Sparkles },
                  { href: "/library", label: t("dashboard.browseLibrary"), icon: BookOpen },
                  { href: "/cabinet", label: t("dashboard.addMedicine"), icon: Pill },
                  { href: "/reminders", label: t("dashboard.addReminder"), icon: BellRing },
                  { href: "/interactions", label: t("nav.interactions"), icon: ShieldAlert },
                ].map((action) => {
                  const Icon = action.icon;
                  return (
                    <Link
                      key={action.href}
                      href={action.href}
                      className="group flex items-center gap-3 rounded-xl px-2.5 py-2 text-[12.5px] font-medium text-foreground/85 transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/[0.07] text-primary">
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </span>
                      <span className="flex-1">{action.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-muted/30 p-5">
              <p className="flex items-center gap-2 text-[12.5px] font-semibold text-foreground">
                <BellRing className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
                {t("dashboard.reminders")}
              </p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-muted-foreground">
                {counts.reminders
                  ? `${counts.reminders} scheduled · best-effort while the app is open.`
                  : t("dashboard.noReminders")}
              </p>
              <Link
                href="/reminders"
                className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-primary hover:underline"
              >
                {counts.reminders ? t("common.viewAll") : t("dashboard.addReminder")}
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <p className="flex items-start gap-2 px-1 text-[10.5px] leading-5 text-muted-foreground">
              <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary/60" strokeWidth={1.8} />
              {t("footer.disclaimer")}
            </p>
          </aside>
        </div>
      </section>
    </div>
  );
}
