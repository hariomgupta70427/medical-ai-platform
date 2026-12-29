"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlarmClock,
  Bell,
  BellOff,
  BellRing,
  CalendarCheck2,
  Check,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { failureText, readFailure, thrownFailure } from "@/components/request-failure";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ReminderRow = {
  id: string;
  cabinet_item_id: string | null;
  title: string;
  time_of_day: string;
  days_json: string;
  taken_log_json: string;
  created_at: string;
};

export type CabinetOption = { id: string; drug_name: string };

function parseDays(value: string): number[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is number => typeof v === "number" && v >= 0 && v <= 6)
      : [];
  } catch {
    return [];
  }
}

function parseLog(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function prettyTime(value: string, timeLocale: string): string {
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return value;
  const date = new Date();
  date.setHours(h, m, 0, 0);
  return date.toLocaleTimeString(timeLocale, { hour: "numeric", minute: "2-digit" });
}

function isDueToday(row: ReminderRow, now: Date): boolean {
  const days = parseDays(row.days_json);
  if (!days.includes(now.getDay())) return false;
  const [h, m] = row.time_of_day.split(":").map(Number);
  const due = new Date(now);
  due.setHours(h || 0, m || 0, 0, 0);
  return due.getTime() <= now.getTime();
}

export function RemindersManager({
  initialReminders,
  cabinetItems,
}: {
  initialReminders: ReminderRow[];
  cabinetItems: CabinetOption[];
}) {
  const { t, locale } = useI18n();
  const timeLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const dayInitials = t("reminders.daysShort").split(" ");
  const [reminders, setReminders] = useState(initialReminders);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("08:00");
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [cabinetItemId, setCabinetItemId] = useState<string>("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ReminderRow | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [now, setNow] = useState(() => new Date());
  const notifiedRef = useRef<Set<string>>(new Set());
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const formTriggerRef = useRef<HTMLButtonElement | null>(null);

  const today = localDateKey(now);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);
  }, []);

  // Keep "missed today" honest without re-rendering constantly.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const dueNow = useMemo(() => {
    return reminders.filter((row) => {
      if (!isDueToday(row, now)) return false;
      if (parseLog(row.taken_log_json).includes(today)) return false;
      const [h, m] = row.time_of_day.split(":").map(Number);
      const due = new Date(now);
      due.setHours(h || 0, m || 0, 0, 0);
      // Within the last two hours = a useful nudge, not a 3 a.m. backlog.
      return now.getTime() - due.getTime() < 2 * 60 * 60 * 1000;
    });
  }, [now, reminders, today]);

  // Best-effort notification while the tab is open. Never claims background delivery.
  useEffect(() => {
    if (permission !== "granted") return;
    for (const row of dueNow) {
      const key = `${row.id}:${today}`;
      if (notifiedRef.current.has(key)) continue;
      notifiedRef.current.add(key);
      try {
        new Notification(t("reminders.notificationTitle"), {
          body: `${row.title} · ${prettyTime(row.time_of_day, timeLocale)}`,
          tag: key,
        });
      } catch {
        // Some browsers refuse constructor notifications outside a service worker.
      }
    }
  }, [dueNow, permission, t, timeLocale, today]);

  async function enableNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      setPermission("denied");
    }
  }

  // The form is one form: add when nothing is being edited, edit otherwise.
  // Whenever it opens — or switches from one reminder to another — the first
  // field takes focus, so the keyboard lands where the typing starts.
  useEffect(() => {
    if (!open) return;
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, [open, editingId]);

  const resetForm = useCallback(() => {
    setTitle("");
    setTime("08:00");
    setDays([0, 1, 2, 3, 4, 5, 6]);
    setCabinetItemId("");
    setEditingId(null);
    setOpen(false);
    setError(null);
    // Closing a form must not drop focus to the top of the document.
    formTriggerRef.current?.focus();
  }, []);

  const startAdd = useCallback((trigger: HTMLButtonElement | null) => {
    formTriggerRef.current = trigger;
    setTitle("");
    setTime("08:00");
    setDays([0, 1, 2, 3, 4, 5, 6]);
    setCabinetItemId("");
    setEditingId(null);
    setError(null);
    setOpen(true);
  }, []);

  const startEdit = useCallback((row: ReminderRow, trigger: HTMLButtonElement | null) => {
    formTriggerRef.current = trigger;
    setTitle(row.title);
    setTime(row.time_of_day);
    const rowDays = parseDays(row.days_json);
    setDays(rowDays.length ? rowDays : [0, 1, 2, 3, 4, 5, 6]);
    setCabinetItemId(row.cabinet_item_id ?? "");
    setEditingId(row.id);
    setError(null);
    setOpen(true);
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (title.trim().length < 1) {
      setError(t("reminders.titleField"));
      titleInputRef.current?.focus();
      return;
    }
    if (!days.length) {
      setError(t("reminders.days"));
      return;
    }

    const trimmed = title.trim();
    const daysJson = JSON.stringify([...new Set(days)].sort());
    setBusy(true);
    setError(null);
    setStatus("");

    if (editingId) {
      const id = editingId;
      const previous = reminders.find((row) => row.id === id);
      // Optimistic: the row shows the new time straight away and goes back to
      // exactly what it was if the server refuses the change.
      setReminders((rows) =>
        rows
          .map((row) =>
            row.id === id
              ? { ...row, title: trimmed, time_of_day: time, days_json: daysJson }
              : row
          )
          .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day))
      );

      try {
        const res = await fetch("/api/reminders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action: "update", title: trimmed, timeOfDay: time, days }),
        });
        if (!res.ok) {
          if (previous) {
            setReminders((rows) =>
              rows
                .map((row) => (row.id === id ? previous : row))
                .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day))
            );
          }
          setError(failureText(await readFailure(res), t));
          return;
        }
        setStatus(t("reminders.updated"));
        resetForm();
      } catch {
        if (previous) {
          setReminders((rows) =>
            rows
              .map((row) => (row.id === id ? previous : row))
              .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day))
          );
        }
        setError(failureText(thrownFailure(), t));
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmed,
          timeOfDay: time,
          days,
          cabinetItemId: cabinetItemId || null,
        }),
      });
      if (!res.ok) {
        setError(failureText(await readFailure(res), t));
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { reminder?: { id: string } };
      const id = data.reminder?.id;
      if (!id) {
        setError(t("auth.genericError"));
        return;
      }
      setReminders((rows) =>
        [
          ...rows,
          {
            id,
            cabinet_item_id: cabinetItemId || null,
            title: trimmed,
            time_of_day: time,
            days_json: daysJson,
            taken_log_json: "[]",
            created_at: new Date().toISOString(),
          },
        ].sort((a, b) => a.time_of_day.localeCompare(b.time_of_day))
      );
      setStatus(t("reminders.added"));
      resetForm();
    } catch {
      setError(failureText(thrownFailure(), t));
    } finally {
      setBusy(false);
    }
  }

  async function setTaken(row: ReminderRow, taken: boolean) {
    if (pending) return;
    setPending(row.id);
    setError(null);
    setStatus("");
    try {
      const res = await fetch("/api/reminders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          action: taken ? "taken" : "untaken",
          date: today,
        }),
      });
      if (!res.ok) {
        setError(failureText(await readFailure(res), t));
        return;
      }
      setReminders((rows) =>
        rows.map((item) => {
          if (item.id !== row.id) return item;
          const log = parseLog(item.taken_log_json);
          const next = taken
            ? Array.from(new Set([...log, today])).slice(-90)
            : log.filter((d) => d !== today);
          return { ...item, taken_log_json: JSON.stringify(next) };
        })
      );
      setStatus(t(taken ? "reminders.markedTaken" : "reminders.markedUntaken"));
    } catch {
      setError(failureText(thrownFailure(), t));
    } finally {
      setPending(null);
    }
  }

  async function confirmRemove() {
    const row = confirming;
    if (!row || removing) return;
    setRemoving(true);
    setRemoveError(null);
    setStatus("");
    try {
      const res = await fetch(`/api/reminders?id=${encodeURIComponent(row.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setRemoveError(failureText(await readFailure(res), t));
        return;
      }
      setReminders((rows) => rows.filter((item) => item.id !== row.id));
      // A reminder being edited must not leave a form pointing at nothing.
      if (editingId === row.id) {
        setEditingId(null);
        setOpen(false);
      }
      setConfirming(null);
      setStatus(t("reminders.removed"));
    } catch {
      setRemoveError(failureText(thrownFailure(), t));
    } finally {
      setRemoving(false);
    }
  }

  const cabinetName = (id: string | null) =>
    id ? cabinetItems.find((item) => item.id === id)?.drug_name ?? null : null;

  return (
    <div>
      <p aria-live="polite" role="status" className="sr-only">
        {status}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          onClick={(event) => {
            if (open && !editingId) {
              resetForm();
              return;
            }
            startAdd(event.currentTarget);
          }}
          aria-expanded={open && !editingId}
          className="gap-2"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("reminders.add")}
        </Button>

        {permission === "granted" ? (
          <Badge variant="success" className="h-8 px-3">
            <BellRing className="h-3 w-3" />
            {t("reminders.notificationsOn")}
          </Badge>
        ) : permission === "unsupported" ? (
          <Badge variant="outline" className="h-8 px-3">
            <BellOff className="h-3 w-3" />
            {t("reminders.unsupported")}
          </Badge>
        ) : permission === "denied" ? (
          <Badge variant="warning" className="h-8 px-3">
            <BellOff className="h-3 w-3" />
            {t("reminders.notificationsDenied")}
          </Badge>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => void enableNotifications()}
            className="gap-2"
          >
            <Bell className="h-4 w-4" strokeWidth={1.8} />
            {t("reminders.enableNotifications")}
          </Button>
        )}

        <span className="ml-auto text-[11.5px] text-muted-foreground">
          {t(reminders.length === 1 ? "reminders.countOne" : "reminders.countOther", {
            count: reminders.length,
          })}
        </span>
      </div>

      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-data-doctor/25 bg-data-doctor/[0.06] px-4 py-3.5">
        <AlarmClock className="mt-0.5 h-4 w-4 shrink-0 text-data-doctor" strokeWidth={1.8} />
        <p className="text-[11.5px] leading-5 text-foreground/80">{t("reminders.warning")}</p>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-4 py-3 text-[12.5px] text-foreground/85"
        >
          {error}
        </p>
      ) : null}

      {open ? (
        <form
          onSubmit={save}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              resetForm();
            }
          }}
          className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">{editingId ? t("reminders.edit") : t("reminders.add")}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">{t("reminders.formHint")}</p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              aria-label={t("common.close")}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="reminder-title">{t("reminders.titleField")}</Label>
              <Input
                id="reminder-title"
                ref={titleInputRef}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t("reminders.titlePlaceholder")}
                maxLength={120}
                required
              />
            </div>

            {editingId ? (
              // The update action changes the title, time and days. It does not
              // move a reminder to another medicine, so the link is shown as
              // what it is rather than as a control that would do nothing.
              <div className="space-y-1.5 sm:col-span-2">
                <p className="text-[13px] font-medium leading-none text-foreground/90">
                  {t("reminders.linkCabinet")}
                </p>
                <p className="text-[12.5px] text-muted-foreground">
                  {cabinetName(cabinetItemId || null) ?? t("reminders.noLink")}
                </p>
              </div>
            ) : cabinetItems.length ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="reminder-cabinet">
                  {t("reminders.linkCabinet")} <span className="text-muted-foreground">({t("common.optional")})</span>
                </Label>
                <select
                  id="reminder-cabinet"
                  value={cabinetItemId}
                  onChange={(event) => {
                    const id = event.target.value;
                    setCabinetItemId(id);
                    if (id && !title.trim()) {
                      const match = cabinetItems.find((item) => item.id === id);
                      if (match) setTitle(match.drug_name);
                    }
                  }}
                  className="flex h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground transition-colors focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                >
                  <option value="">{t("reminders.noLink")}</option>
                  {cabinetItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.drug_name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="reminder-time">{t("reminders.time")}</Label>
              <Input
                id="reminder-time"
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t("reminders.days")}</Label>
              <div className="flex gap-1.5">
                {dayInitials.map((label, index) => {
                  const active = days.includes(index);
                  return (
                    <button
                      key={`${label}-${index}`}
                      type="button"
                      aria-pressed={active}
                      aria-label={t(`reminders.day${index}`)}
                      onClick={() =>
                        setDays((current) =>
                          current.includes(index)
                            ? current.filter((d) => d !== index)
                            : [...current, index].sort()
                        )
                      }
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-full border text-[11.5px] font-medium transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background/60 text-muted-foreground hover:border-primary/35 hover:text-foreground"
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}
                className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
              >
                {t("reminders.everyDay")}
              </button>
              <button
                type="button"
                onClick={() => setDays([1, 2, 3, 4, 5])}
                className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
              >
                {t("reminders.weekdays")}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={resetForm}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={busy} className="gap-2">
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editingId ? (
                  <Check className="h-4 w-4" strokeWidth={2.4} />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {editingId ? t("common.save") : t("common.add")}
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {reminders.length ? (
        <ul className="mt-6 space-y-3">
          {reminders.map((row) => {
            const rowDays = parseDays(row.days_json);
            const taken = parseLog(row.taken_log_json).includes(today);
            const scheduledToday = rowDays.includes(now.getDay());
            const missed = scheduledToday && !taken && isDueToday(row, now);
            const linked = cabinetName(row.cabinet_item_id);

            return (
              <li
                key={row.id}
                className={cn(
                  "rounded-2xl border bg-card p-5 shadow-soft transition-colors",
                  missed ? "border-data-doctor/35" : "border-border",
                  taken && "border-data-self/30"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-4">
                    <div className="flex w-16 shrink-0 flex-col items-center rounded-xl border border-border bg-muted/30 px-2 py-2">
                      <span className="font-mono text-[15px] font-semibold tabular-nums text-foreground">
                        {prettyTime(row.time_of_day, timeLocale)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="break-words text-[15.5px] font-semibold tracking-tight text-foreground">
                        {row.title}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {rowDays.map((day) => (
                          <span
                            key={day}
                            className={cn(
                              "flex h-5 w-5 items-center justify-center rounded-full text-[9.5px] font-semibold",
                              day === now.getDay()
                                ? "bg-primary/15 text-primary"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {dayInitials[day]}
                          </span>
                        ))}
                        {linked ? (
                          <Link
                            href="/cabinet"
                            className="ml-1 text-[11px] font-medium text-primary hover:underline"
                          >
                            {linked}
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {taken ? (
                      <Badge variant="success">
                        <Check className="h-3 w-3" strokeWidth={2.6} />
                        {t("reminders.taken")}
                      </Badge>
                    ) : missed ? (
                      <Badge variant="warning">
                        <AlarmClock className="h-3 w-3" />
                        {t("reminders.missed")}
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3.5">
                  {taken ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void setTaken(row, false)}
                      disabled={pending === row.id}
                      className="gap-1.5"
                    >
                      {pending === row.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} />
                      )}
                      {t("reminders.undoToday")}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void setTaken(row, true)}
                      disabled={pending === row.id}
                      className="gap-1.5"
                    >
                      {pending === row.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                      )}
                      {t("reminders.markTaken")}
                    </Button>
                  )}

                  <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <CalendarCheck2 className="h-3 w-3" strokeWidth={1.8} />
                    {t(
                      parseLog(row.taken_log_json).length === 1
                        ? "reminders.daysLoggedOne"
                        : "reminders.daysLoggedOther",
                      { count: parseLog(row.taken_log_json).length }
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={(event) => startEdit(row, event.currentTarget)}
                    aria-label={t("reminders.editTitled", { title: row.title })}
                    aria-expanded={editingId === row.id}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="h-3 w-3" strokeWidth={1.8} />
                    {t("common.edit")}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRemoveError(null);
                      setConfirming(row);
                    }}
                    aria-label={t("reminders.removeTitled", { title: row.title })}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-data-emergency/[0.07] hover:text-data-emergency"
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.8} />
                    {t("common.remove")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6 rounded-3xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/[0.08] text-primary">
            <BellRing className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <h2 className="mt-5 text-[17px] font-semibold tracking-tight text-foreground">
            {t("reminders.empty")}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-6 text-muted-foreground">
            {t("reminders.emptyBody")}
          </p>
          <Button
            type="button"
            onClick={(event) => startAdd(event.currentTarget)}
            className="mt-6 gap-2"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            {t("reminders.add")}
          </Button>
        </div>
      )}

      {dueNow.length ? (
        <div className="mt-6 rounded-2xl border border-data-doctor/30 bg-data-doctor/[0.06] p-4">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-foreground">
            <BellRing className="h-4 w-4 text-data-doctor" strokeWidth={1.8} />
            {t("reminders.dueNow")}
          </p>
          <ul className="mt-2 space-y-1">
            {dueNow.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 text-[12px] text-foreground/80">
                <span className="font-medium">{row.title}</span>
                <span className="text-muted-foreground">· {prettyTime(row.time_of_day, timeLocale)}</span>
                <button
                  type="button"
                  onClick={() => void setTaken(row, true)}
                  className="text-[11.5px] font-medium text-primary hover:underline"
                >
                  {t("reminders.markTaken")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirming)}
        onOpenChange={(next) => {
          if (!next) {
            setConfirming(null);
            setRemoveError(null);
          }
        }}
        title={t("reminders.removeTitle")}
        description={confirming ? t("reminders.removeBody", { title: confirming.title }) : ""}
        confirmLabel={t("common.remove")}
        busy={removing}
        error={removeError}
        onConfirm={() => void confirmRemove()}
      />
    </div>
  );
}
