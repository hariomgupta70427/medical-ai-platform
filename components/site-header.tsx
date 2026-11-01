"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowUpRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/locale-provider";

type SessionUser = { id: string; name: string | null; email: string; locale?: string };

const NAV = [
  { href: "/drugs", key: "nav.drugs" },
  { href: "/chat", key: "nav.chat" },
  { href: "/triage", key: "nav.triage" },
  { href: "/articles", key: "nav.library" },
  { href: "/interactions", key: "nav.interactions" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => alive && setUser(d.user ?? null))
      .catch(() => alive && setUser(null));
    return () => {
      alive = false;
    };
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    router.push("/");
    router.refresh();
  }

  const initials = user?.name?.trim()
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
    : user?.email?.[0]?.toUpperCase() ?? "?";

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[80] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <div className="container flex h-16 items-center justify-between gap-3">
        <Link href="/" aria-label="MediAI home" className="shrink-0">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                {t(item.key)}
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-x-3.5 -bottom-[1px] h-[2px] rounded-full bg-primary"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-0.5">
          <div className="hidden items-center gap-0.5 sm:flex">
            <LocaleSwitcher />
            <ThemeToggle />
          </div>

          {user === undefined ? (
            <div className="ml-1 h-9 w-[92px] animate-pulse rounded-full bg-muted" aria-hidden />
          ) : user ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="ml-1 inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card pl-1 pr-2.5 text-[13px] font-medium transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/12 text-[11px] font-semibold text-primary">
                    {initials}
                  </span>
                  <span className="hidden max-w-[90px] truncate md:inline">
                    {user.name?.split(" ")[0] ?? "Account"}
                  </span>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-[70] min-w-[210px] rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-card data-[state=open]:animate-scale-in"
                >
                  <div className="px-2.5 pb-2 pt-1.5">
                    <p className="truncate text-[13px] font-medium">{user.name ?? "Account"}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                  </div>
                  <div className="my-1 h-px bg-border" />
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/dashboard"
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] outline-none data-[highlighted]:bg-muted"
                    >
                      <LayoutDashboard className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      {t("common.dashboard")}
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/settings"
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] outline-none data-[highlighted]:bg-muted"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      {t("common.settings")}
                    </Link>
                  </DropdownMenu.Item>
                  <div className="my-1 h-px bg-border" />
                  <DropdownMenu.Item
                    onSelect={signOut}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-destructive outline-none data-[highlighted]:bg-destructive/8"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.75} />
                    {t("common.signOut")}
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : (
            <div className="ml-1 hidden items-center gap-1.5 sm:flex">
              <Button asChild variant="ghost" size="sm" className="px-3">
                <Link href="/login">{t("common.signIn")}</Link>
              </Button>
              <Button asChild size="sm" className="gap-1.5 px-4">
                <Link href="/signup">
                  {t("common.signUp")}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="ml-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            {open ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-50 overflow-y-auto border-t border-border bg-background lg:hidden">
          <div className="container flex min-h-full flex-col py-5">
            <nav className="flex flex-col" aria-label="Mobile">
              {NAV.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center justify-between border-b border-border/70 py-3.5 text-[17px] tracking-tight",
                      active ? "text-primary" : "text-foreground"
                    )}
                  >
                    {t(item.key)}
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                  </Link>
                );
              })}
              <Link
                href="/safety"
                className="flex items-center justify-between border-b border-border/70 py-3.5 text-[17px] tracking-tight text-foreground"
              >
                {t("nav.safety")}
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              </Link>
            </nav>

            <div className="mt-5 flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
              <span className="text-[13px] text-muted-foreground">{t("common.language")}</span>
              <LocaleSwitcher />
            </div>

            <div className="mt-auto pt-6">
              {user ? (
                <div className="flex flex-col gap-2">
                  <div className="mb-1 flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{user.name ?? "Account"}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <Button asChild variant="outline" className="justify-start">
                    <Link href="/dashboard">
                      <LayoutDashboard className="h-4 w-4" /> {t("common.dashboard")}
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="justify-start">
                    <Link href="/settings">
                      <Settings className="h-4 w-4" /> {t("common.settings")}
                    </Link>
                  </Button>
                  <Button variant="ghost" className="justify-start text-destructive" onClick={signOut}>
                    <LogOut className="h-4 w-4" /> {t("common.signOut")}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Button asChild size="lg">
                    <Link href="/signup">
                      <UserRound className="h-4 w-4" /> {t("common.signUp")}
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/login">{t("common.signIn")}</Link>
                  </Button>
                </div>
              )}
              <p className="mt-4 pb-2 text-center text-[11px] leading-relaxed text-muted-foreground">
                {t("common.generalInfo")} · {t("common.notDiagnosis")}
              </p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
