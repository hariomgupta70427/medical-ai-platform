"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Download,
  Globe2,
  KeyRound,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { UsageCard } from "@/components/usage-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOCALES, LOCALE_META, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function SettingsPanel({
  initialName,
  email,
  initialLocale,
  provider,
}: {
  initialName: string;
  email: string;
  initialLocale: Locale;
  provider: "password" | "google";
}) {
  const router = useRouter();
  const { t, setLocale } = useI18n();

  const [name, setName] = useState(initialName);
  const [savingName, setSavingName] = useState(false);
  const [nameMessage, setNameMessage] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [deleteEmail, setDeleteEmail] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [localeMessage, setLocaleMessage] = useState<string | null>(null);
  const [activeLocale, setActiveLocale] = useState<Locale>(initialLocale);

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    if (savingName) return;
    if (name.trim().length < 2) {
      setNameMessage(t("auth.name"));
      return;
    }
    setSavingName(true);
    setNameMessage(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setNameMessage(data.error || t("auth.genericError"));
        return;
      }
      setNameMessage(t("settings.saved"));
    } catch {
      setNameMessage(t("auth.genericError"));
    } finally {
      setSavingName(false);
    }
  }

  async function changeLocale(next: Locale) {
    if (next === activeLocale) return;
    setActiveLocale(next);
    setLocale(next);
    setLocaleMessage(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      if (!res.ok) {
        setLocaleMessage(t("auth.genericError"));
        return;
      }
      setLocaleMessage(t("settings.saved"));
      router.refresh();
    } catch {
      setLocaleMessage(t("auth.genericError"));
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (savingPassword) return;
    setPasswordError(null);
    setPasswordMessage(null);

    if (newPassword.length < 8) {
      setPasswordError(t("auth.weak"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t("auth.mismatch"));
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (!res.ok) {
        setPasswordError(
          data.code === "BAD_PASSWORD" ? "Your current password is incorrect." : data.error || t("auth.genericError")
        );
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password changed. Other devices were signed out.");
    } catch {
      setPasswordError(t("auth.genericError"));
    } finally {
      setSavingPassword(false);
    }
  }

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    if (deleting) return;
    setDeleteError(null);
    if (deleteEmail.trim().toLowerCase() !== email.toLowerCase()) {
      setDeleteError("That email does not match the account.");
      return;
    }
    if (
      !window.confirm(
        "Delete your account and every chat, saved article, medicine and reminder? This cannot be undone."
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: deleteEmail.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setDeleteError(data.error || t("auth.genericError"));
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setDeleteError(t("auth.genericError"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
      <div className="min-w-0 space-y-6 lg:col-span-8">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/[0.08] text-primary">
              <UserRound className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                {t("settings.profile")}
              </h2>
              <p className="text-[11.5px] text-muted-foreground">How your account is addressed.</p>
            </div>
          </div>

          <form onSubmit={saveName} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="settings-name">{t("settings.name")}</Label>
              <Input
                id="settings-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                autoComplete="name"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settings-email">{t("settings.email")}</Label>
              <Input id="settings-email" value={email} readOnly disabled className="font-mono text-[12.5px]" />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={savingName} className="gap-2">
                {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" strokeWidth={1.8} />}
                {t("common.save")}
              </Button>
              {nameMessage ? (
                <span className="text-[11.5px] text-muted-foreground">{nameMessage}</span>
              ) : null}
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/[0.08] text-primary">
              <Globe2 className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                {t("settings.language")}
              </h2>
              <p className="text-[11.5px] text-muted-foreground">{t("settings.languageNote")}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {LOCALES.map((option) => {
              const active = option === activeLocale;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void changeLocale(option)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors",
                    active
                      ? "border-primary/45 bg-accent/50"
                      : "border-border bg-background/40 hover:border-primary/25"
                  )}
                >
                  <span>
                    <span className="block text-[13px] font-medium text-foreground">
                      {LOCALE_META[option].native}
                    </span>
                    <span className="block text-[10.5px] text-muted-foreground">
                      {LOCALE_META[option].label}
                    </span>
                  </span>
                  {active ? (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {localeMessage ? (
            <p className="mt-3 text-[11.5px] text-muted-foreground">{localeMessage}</p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/[0.08] text-primary">
                <KeyRound className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight text-foreground">Password</h2>
                <p className="text-[11.5px] text-muted-foreground">
                  {provider === "google"
                    ? "This account signs in with Google. Set a password to also use email sign-in."
                    : "Changing it signs out every other device."}
                </p>
              </div>
            </div>
            <Badge variant="outline">
              <Lock className="h-3 w-3" />
              scrypt
            </Badge>
          </div>

          <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                placeholder={provider === "google" ? "Not set" : "••••••••"}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                placeholder="At least 8 characters"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                placeholder="••••••••"
              />
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center gap-3">
              <Button type="submit" variant="outline" disabled={savingPassword} className="gap-2">
                {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" strokeWidth={1.8} />}
                Change password
              </Button>
              {passwordMessage ? (
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-data-self">
                  <Check className="h-3 w-3" strokeWidth={2.4} />
                  {passwordMessage}
                </span>
              ) : null}
              {passwordError ? (
                <span className="text-[11.5px] text-data-emergency">{passwordError}</span>
              ) : null}
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/[0.08] text-primary">
              <Download className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                {t("settings.data")}
              </h2>
              <p className="text-[11.5px] text-muted-foreground">{t("settings.exportNote")}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button asChild variant="outline" className="gap-2">
              <a href="/api/export" download>
                <Download className="h-4 w-4" strokeWidth={1.8} />
                {t("settings.export")}
              </a>
            </Button>
            <p className="text-[11px] text-muted-foreground">
              A single JSON file. Nothing is emailed or shared.
            </p>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-muted/30 p-4">
            <p className="flex items-center gap-2 text-[12px] font-semibold text-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
              {t("settings.storage")}
            </p>
            <p className="mt-1.5 text-[11.5px] leading-5 text-muted-foreground">
              {t("settings.storageBody")}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-data-emergency/25 bg-data-emergency/[0.04] p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-data-emergency/12 text-data-emergency">
              <AlertTriangle className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                {t("settings.delete")}
              </h2>
              <p className="text-[11.5px] text-muted-foreground">{t("settings.deleteNote")}</p>
            </div>
          </div>

          <form onSubmit={deleteAccount} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="delete-email">{t("settings.deleteConfirm")}</Label>
              <Input
                id="delete-email"
                value={deleteEmail}
                onChange={(event) => setDeleteEmail(event.target.value)}
                placeholder={email}
                autoComplete="off"
                className="font-mono text-[12.5px]"
              />
            </div>
            <Button type="submit" variant="destructive" disabled={deleting} className="gap-2">
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" strokeWidth={1.8} />}
              {t("settings.deleteButton")}
            </Button>
          </form>
          {deleteError ? (
            <p role="alert" className="mt-3 text-[11.5px] text-data-emergency">
              {deleteError}
            </p>
          ) : null}
        </section>
      </div>

      <aside className="min-w-0 space-y-4 lg:col-span-4">
        <UsageCard />
        <div className="rounded-2xl border border-border bg-muted/30 p-5">
          <p className="eyebrow">Account</p>
          <dl className="mt-3 space-y-2.5 text-[12px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Sign-in</dt>
              <dd className="font-medium text-foreground">{provider === "google" ? "Google" : "Email"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Password hashing</dt>
              <dd className="font-mono text-[11px] text-foreground">scrypt</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Session</dt>
              <dd className="font-medium text-foreground">30 days, httpOnly</dd>
            </div>
          </dl>
        </div>
      </aside>
    </div>
  );
}
