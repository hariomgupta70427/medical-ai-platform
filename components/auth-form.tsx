"use client";

import { useCallback, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  UserRound,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeNext } from "@/lib/safe-next";
import { cn } from "@/lib/utils";

export type AuthMode = "signin" | "signup";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function AuthForm({
  mode,
  next,
  googleEnabled,
  initialError,
}: {
  mode: AuthMode;
  next: string;
  googleEnabled: boolean;
  initialError?: string | null;
}) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const uid = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const isSignUp = mode === "signup";
  const destination = safeNext(next);

  const submit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (busy) return;

      setError(null);

      if (isSignUp) {
        if (name.trim().length < 2) {
          setError(t("auth.name"));
          return;
        }
        if (password.length < 8) {
          setError(t("auth.weak"));
          return;
        }
        if (password !== confirm) {
          setError(t("auth.mismatch"));
          return;
        }
      }

      setBusy(true);
      try {
        const res = await fetch(isSignUp ? "/api/auth/signup" : "/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isSignUp
              ? { name: name.trim(), email: email.trim(), password, locale }
              : { email: email.trim(), password }
          ),
        });

        const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };

        if (!res.ok) {
          if (data.code === "EMAIL_EXISTS") setError(t("auth.exists"));
          else if (data.code === "INVALID_CREDENTIALS") setError(t("auth.invalid"));
          else setError(data.error || t("auth.genericError"));
          return;
        }

        router.push(destination);
        router.refresh();
      } catch {
        setError(t("auth.genericError"));
      } finally {
        setBusy(false);
      }
    },
    [busy, confirm, destination, email, isSignUp, locale, name, password, router, t]
  );

  return (
    <div className="w-full">
      <div className="flex flex-col gap-2">
        <h1 className="display text-[2rem] leading-tight text-foreground sm:text-[2.4rem]">
          {isSignUp ? t("auth.signUpTitle") : t("auth.signInTitle")}
        </h1>
        <p className="text-[13.5px] leading-6 text-muted-foreground">
          {isSignUp ? t("auth.signUpSubtitle") : t("auth.signInSubtitle")}
        </p>
      </div>

      {googleEnabled ? (
        <>
          <a
            href={`/api/auth/google?next=${encodeURIComponent(destination)}`}
            className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-border bg-card text-[13.5px] font-medium text-foreground transition-colors hover:border-primary/35 hover:bg-accent/40"
          >
            <GoogleMark />
            {t("auth.google")}
          </a>
          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {t("auth.or")}
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : (
        <p className="mt-5 flex items-start gap-2 rounded-xl border border-border bg-muted/35 px-3.5 py-2.5 text-[11.5px] leading-5 text-muted-foreground">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/70" strokeWidth={1.8} />
          {t("auth.googleUnavailable")}
        </p>
      )}

      <form onSubmit={submit} className={cn("space-y-4", googleEnabled ? "mt-0" : "mt-5")} noValidate>
        {isSignUp ? (
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-name`}>{t("auth.name")}</Label>
            <div className="relative">
              <UserRound
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.7}
              />
              <Input
                id={`${uid}-name`}
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                placeholder="Aarav Sharma"
                className="pl-10"
                required
              />
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-email`}>{t("auth.email")}</Label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.7}
            />
            <Input
              id={`${uid}-email`}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              className="pl-10"
              required
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={`${uid}-password`}>{t("auth.password")}</Label>
            {isSignUp ? (
              <span className="text-[11px] text-muted-foreground">{t("auth.passwordHint")}</span>
            ) : null}
          </div>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.7}
            />
            <Input
              id={`${uid}-password`}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              placeholder="••••••••"
              className="pl-10 pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.7} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.7} />
              )}
            </button>
          </div>
        </div>

        {isSignUp ? (
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-confirm`}>{t("auth.confirmPassword")}</Label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.7}
              />
              <Input
                id={`${uid}-confirm`}
                type={showPassword ? "text" : "password"}
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
                placeholder="••••••••"
                className="pl-10"
                required
              />
            </div>
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-3.5 py-2.5 text-[12.5px] leading-5 text-foreground/85"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-data-emergency" strokeWidth={1.9} />
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={busy} className="w-full gap-2">
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {isSignUp ? t("auth.signUp") : t("auth.signIn")}
            </>
          ) : (
            <>
              {isSignUp ? t("auth.signUp") : t("auth.signIn")}
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </>
          )}
        </Button>
      </form>

      <p className="mt-5 text-center text-[12.5px] text-muted-foreground">
        {isSignUp ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
        <Link
          href={`${isSignUp ? "/login" : "/signup"}?next=${encodeURIComponent(destination)}`}
          className="font-medium text-primary hover:underline"
        >
          {isSignUp ? t("auth.signInLink") : t("auth.createOne")}
        </Link>
      </p>

      <p className="mt-5 border-t border-border/70 pt-4 text-[11px] leading-5 text-muted-foreground">
        {t("auth.terms")}
      </p>
    </div>
  );
}
