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
  MessageSquare,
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
  { href: "/news", key: "nav.news" },
  { href: "/interactions", key: "nav.interactions" },
  { href: "/compare", key: "nav.compare" },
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
    /* The blur was `backdrop-blur-xl` — a 24px backdrop-filter on a sticky
       bar, which the compositor re-blurs on every scroll frame for the full
       width of the viewport. It is the most expensive thing a header can do
       and it is felt on exactly the cheap Android hardware this has to be
       smooth on. 8px over a more opaque ground reads the same at a glance
       and costs a fraction: blur cost scales with the radius. */
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/92 backdrop-blur-[8px] supports-[backdrop-filter]:bg-background/80">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[80] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        {t("header.skip")}
      </a>
      <div className="container flex h-16 items-center justify-between gap-3">
        <Link href="/" aria-label={t("header.home")} className="shrink-0">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-0.5 xl:flex" aria-label={t("header.primaryNav")}>
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative whitespace-nowrap rounded-full px-3 py-2 text-[13.5px] font-medium leading-6 transition-colors duration-base ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t(item.key)}
                {/* One rule, two jobs. On the current page it is simply
                    there — a nav indicator that animates in on every route
                    change is a nav indicator that is in the way. On the
                    others it wipes in from the left under the pointer:
                    `scaleX` on a pre-painted 2px bar, so the compositor
                    moves it and nothing repaints. */}
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-x-3 -bottom-px h-[2px] origin-left rounded-full transition-transform duration-base ease-soft",
                    active
                      ? "scale-x-100 bg-primary"
                      : "scale-x-0 bg-primary/45 group-hover:scale-x-100"
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-0.5">
          <div className="flex items-center gap-0.5">
            <span className="hidden sm:inline-flex">
              <LocaleSwitcher />
            </span>
            <ThemeToggle />
          </div>

          {user === undefined ? (
            /* Same box as the control it stands in for, so nothing jumps
               when the session resolves. Opacity-only pulse. */
            <div className="ml-1 h-11 w-[104px] animate-pulse rounded-full bg-muted" aria-hidden />
          ) : user ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={t("header.accountMenu")}
                  className="ml-1 inline-flex h-11 touch-manipulation items-center gap-2 rounded-full border border-border bg-card pl-1.5 pr-3 text-[13px] font-medium transition-colors duration-base ease-out hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/12 text-[11px] font-semibold leading-none text-primary">
                    {initials}
                  </span>
                  {/* leading-5 inside the truncation box: `truncate` sets
                      overflow:hidden, and a Devanagari first name clipped to
                      the line box loses its matras before it loses a glyph. */}
                  <span className="hidden max-w-[7.5rem] truncate leading-5 md:inline">
                    {user.name?.split(" ")[0] ?? t("header.account")}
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
                    <p className="truncate text-[13px] font-medium leading-5">
                      {user.name ?? t("header.account")}
                    </p>
                    <p className="truncate text-[11px] leading-5 text-muted-foreground">{user.email}</p>
                  </div>
                  <div className="my-1 h-px bg-border" />
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/dashboard"
                      className="flex min-h-[40px] cursor-pointer touch-manipulation items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] leading-5 outline-none transition-colors duration-fast ease-out data-[highlighted]:bg-muted"
                    >
                      <LayoutDashboard className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      {t("common.dashboard")}
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/chats"
                      className="flex min-h-[40px] cursor-pointer touch-manipulation items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] leading-5 outline-none transition-colors duration-fast ease-out data-[highlighted]:bg-muted"
                    >
                      <MessageSquare className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      {t("chats.manageAll")}
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/settings"
                      className="flex min-h-[40px] cursor-pointer touch-manipulation items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] leading-5 outline-none transition-colors duration-fast ease-out data-[highlighted]:bg-muted"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      {t("common.settings")}
                    </Link>
                  </DropdownMenu.Item>
                  <div className="my-1 h-px bg-border" />
                  <DropdownMenu.Item
                    onSelect={signOut}
                    className="flex min-h-[40px] cursor-pointer touch-manipulation items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] leading-5 text-destructive outline-none transition-colors duration-fast ease-out data-[highlighted]:bg-destructive/8"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.75} />
                    {t("common.signOut")}
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : (
            <div className="ml-1 hidden items-center gap-1 sm:flex">
              {/* h-11 overrides: `size="sm"` is 32px, and these are the two
                  controls a thumb reaches for most. 44px, both of them. */}
              <Button asChild variant="ghost" size="sm" className="h-11 px-3.5">
                <Link href="/login">{t("common.signIn")}</Link>
              </Button>
              <Button asChild size="sm" className="group/cta h-11 gap-1.5 px-4">
                <Link href="/signup">
                  {t("common.signUp")}
                  <ArrowUpRight
                    className="h-3.5 w-3.5 transition-transform duration-base ease-soft group-hover/cta:translate-x-nudge"
                    strokeWidth={1.8}
                  />
                </Link>
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? t("header.closeMenu") : t("header.openMenu")}
            className="ml-0.5 inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-full text-muted-foreground transition-colors duration-base ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:hidden"
          >
            {open ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {open && (
        /* `animate-fade-up`: opacity + an 8px translate, 320ms, token
           easing. No exit animation — the panel unmounts, and a menu that
           takes 300ms to get out of the way feels slower than one that
           simply goes. Reduced motion collapses the duration and zeroes
           the travel, so it just appears. */
        <div className="absolute inset-x-0 top-16 z-50 h-[calc(100dvh-4rem)] animate-fade-up overflow-y-auto border-t border-border bg-background xl:hidden">
          <div className="container flex min-h-full flex-col py-5">
            <nav className="flex flex-col" aria-label={t("header.mobileNav")}>
              {NAV.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      // min-h, not h: a Devanagari label sets taller and
                      // must push the row open, never be cropped by it.
                      "group flex min-h-[52px] touch-manipulation items-center justify-between gap-4 border-b border-border/70 py-3.5 text-[17px] leading-7 tracking-tight transition-colors duration-base ease-out",
                      active ? "text-primary" : "text-foreground"
                    )}
                  >
                    <span className="min-w-0">{t(item.key)}</span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-base ease-soft group-active:translate-x-nudge"
                      strokeWidth={1.5}
                    />
                  </Link>
                );
              })}
              <Link
                href="/safety"
                className="flex min-h-[52px] touch-manipulation items-center justify-between gap-4 border-b border-border/70 py-3.5 text-[17px] leading-7 tracking-tight text-foreground"
              >
                <span className="min-w-0">{t("nav.safety")}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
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
                      <p className="truncate text-sm font-medium leading-6">{user.name ?? t("header.account")}</p>
                      <p className="truncate text-xs leading-5 text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <Button asChild variant="outline" className="justify-start">
                    <Link href="/dashboard">
                      <LayoutDashboard className="h-4 w-4" /> {t("common.dashboard")}
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="justify-start">
                    <Link href="/chats">
                      <MessageSquare className="h-4 w-4" /> {t("chats.manageAll")}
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
