"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Download,
  Loader2,
  NotebookPen,
  Pencil,
  Pill,
  Plus,
  Printer,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MedicineSafety } from "@/components/medicine-safety";
import { failureText, readFailure, thrownFailure } from "@/components/request-failure";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type CabinetRow = {
  id: string;
  drug_name: string;
  dose_text: string | null;
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
  created_at: string;
};

type Draft = {
  drugName: string;
  doseText: string;
  startDate: string;
  endDate: string;
  notes: string;
};

const EMPTY: Draft = { drugName: "", doseText: "", startDate: "", endDate: "", notes: "" };

function toDraft(row: CabinetRow): Draft {
  return {
    drugName: row.drug_name,
    doseText: row.dose_text ?? "",
    startDate: row.start_date ?? "",
    endDate: row.end_date ?? "",
    notes: row.notes ?? "",
  };
}

function prettyDate(value: string | null, dateLocale: string): string {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" });
}

function isActive(row: CabinetRow): boolean {
  if (!row.end_date) return true;
  const end = new Date(`${row.end_date}T23:59:59`);
  return Number.isNaN(end.getTime()) || end.getTime() >= Date.now();
}

export function CabinetManager({ initialItems }: { initialItems: CabinetRow[] }) {
  const { t, locale } = useI18n();
  const dateLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const [items, setItems] = useState(initialItems);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<CabinetRow | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const [returnFocus, setReturnFocus] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const formTriggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const activeCount = useMemo(() => items.filter(isActive).length, [items]);

  // The removed card held focus. Once the list has re-rendered — which may mean
  // swapping to the empty state — park focus on the list, not the body.
  useEffect(() => {
    if (!returnFocus) return;
    listRef.current?.focus();
    setReturnFocus(false);
  }, [returnFocus]);

  // autoFocus only fires when the form mounts; switching straight from one
  // medicine's edit to another's must move the keyboard too.
  useEffect(() => {
    if (!open) return;
    nameInputRef.current?.focus();
    nameInputRef.current?.select();
  }, [open, editingId]);

  const startAdd = useCallback((trigger: HTMLButtonElement | null) => {
    formTriggerRef.current = trigger;
    setDraft(EMPTY);
    setEditingId(null);
    setError(null);
    setOpen(true);
  }, []);

  const startEdit = useCallback((row: CabinetRow, trigger: HTMLButtonElement | null) => {
    formTriggerRef.current = trigger;
    setDraft(toDraft(row));
    setEditingId(row.id);
    setError(null);
    setOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const cancel = useCallback(() => {
    setOpen(false);
    setEditingId(null);
    setDraft(EMPTY);
    setError(null);
    formTriggerRef.current?.focus();
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (draft.drugName.trim().length < 1) {
      setError(t("cabinet.name"));
      return;
    }
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      setError(t("cabinet.endBeforeStart"));
      return;
    }

    setBusy(true);
    setError(null);
    setStatus("");

    const payload = {
      drugName: draft.drugName.trim(),
      doseText: draft.doseText.trim() || null,
      startDate: draft.startDate || null,
      endDate: draft.endDate || null,
      notes: draft.notes.trim() || null,
    };

    try {
      const res = await fetch("/api/cabinet", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });
      if (!res.ok) {
        setError(failureText(await readFailure(res), t));
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { item?: { id: string } };

      if (editingId) {
        setItems((rows) =>
          rows.map((row) =>
            row.id === editingId
              ? {
                  ...row,
                  drug_name: payload.drugName,
                  dose_text: payload.doseText,
                  start_date: payload.startDate,
                  end_date: payload.endDate,
                  notes: payload.notes,
                }
              : row
          )
        );
        setStatus(t("cabinet.updated"));
      } else {
        const id = data.item?.id;
        if (id) {
          setItems((rows) => [
            {
              id,
              drug_name: payload.drugName,
              dose_text: payload.doseText,
              start_date: payload.startDate,
              end_date: payload.endDate,
              notes: payload.notes,
              created_at: new Date().toISOString(),
            },
            ...rows,
          ]);
          setStatus(t("cabinet.added"));
        }
      }

      cancel();
    } catch {
      setError(failureText(thrownFailure(), t));
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    const row = confirming;
    if (!row || removing) return;
    setRemoving(true);
    setRemoveError(null);
    setStatus("");
    try {
      const res = await fetch(`/api/cabinet?id=${encodeURIComponent(row.id)}`, { method: "DELETE" });
      if (!res.ok) {
        setRemoveError(failureText(await readFailure(res), t));
        return;
      }
      setItems((rows) => rows.filter((item) => item.id !== row.id));
      // The form must not stay open on a medicine that no longer exists.
      if (editingId === row.id) {
        setOpen(false);
        setEditingId(null);
        setDraft(EMPTY);
      }
      setConfirming(null);
      setStatus(t("cabinet.removed"));
      setReturnFocus(true);
    } catch {
      setRemoveError(failureText(thrownFailure(), t));
    } finally {
      setRemoving(false);
    }
  }

  function exportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      kind: "medicine-cabinet",
      note: t("cabinet.exportNote"),
      items: items.map((row) => ({
        name: row.drug_name,
        dose: row.dose_text,
        startDate: row.start_date,
        endDate: row.end_date,
        notes: row.notes,
        addedAt: row.created_at,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mediai-cabinet-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <p aria-live="polite" role="status" className="sr-only">
        {status}
      </p>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button
          type="button"
          onClick={(event) => startAdd(event.currentTarget)}
          aria-expanded={open && !editingId}
          className="gap-2"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("cabinet.add")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={exportJson}
          disabled={!items.length}
          className="gap-2"
        >
          <Download className="h-4 w-4" strokeWidth={1.8} />
          {t("cabinet.exportJson")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => window.print()}
          disabled={!items.length}
          className="gap-2"
        >
          <Printer className="h-4 w-4" strokeWidth={1.8} />
          {t("cabinet.printList")}
        </Button>
        <span className="ml-auto text-[11.5px] text-muted-foreground">
          {t("cabinet.activeTotal", { active: activeCount, total: items.length })}
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-4 py-3 text-[12.5px] text-foreground/85 print:hidden"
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
              cancel();
            }
          }}
          className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6 print:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">{editingId ? t("common.edit") : t("cabinet.add")}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                {t("cabinet.formHint")}
              </p>
            </div>
            <button
              type="button"
              onClick={cancel}
              aria-label={t("common.close")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cabinet-name">{t("cabinet.name")}</Label>
              <Input
                id="cabinet-name"
                ref={nameInputRef}
                value={draft.drugName}
                onChange={(event) => setDraft({ ...draft, drugName: event.target.value })}
                placeholder={t("common.example", { value: "Metformin" })}
                maxLength={120}
                required
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cabinet-dose">{t("cabinet.dose")}</Label>
              <Input
                id="cabinet-dose"
                value={draft.doseText}
                onChange={(event) => setDraft({ ...draft, doseText: event.target.value })}
                placeholder={t("cabinet.dosePlaceholder")}
                maxLength={160}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cabinet-start">{t("cabinet.start")}</Label>
              <Input
                id="cabinet-start"
                type="date"
                value={draft.startDate}
                onChange={(event) => setDraft({ ...draft, startDate: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cabinet-end">
                {t("cabinet.end")} <span className="text-muted-foreground">({t("common.optional")})</span>
              </Label>
              <Input
                id="cabinet-end"
                type="date"
                value={draft.endDate}
                onChange={(event) => setDraft({ ...draft, endDate: event.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cabinet-notes">
                {t("cabinet.notes")} <span className="text-muted-foreground">({t("common.optional")})</span>
              </Label>
              <Textarea
                id="cabinet-notes"
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                placeholder={t("cabinet.notesPlaceholder")}
                maxLength={600}
                className="min-h-[84px]"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={cancel}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t("common.save")}
            </Button>
          </div>
        </form>
      ) : null}

      <MedicineSafety names={items.filter(isActive).map((row) => row.drug_name)} className="mt-5" />

      <div ref={listRef} tabIndex={-1} className="focus:outline-none">
        {items.length ? (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 print:hidden">
            {items.map((row) => {
              const active = isActive(row);
              return (
                <li
                  key={row.id}
                  className={cn(
                    "flex flex-col rounded-2xl border bg-card p-5 shadow-soft transition-colors",
                    active ? "border-border hover:border-primary/25" : "border-border/70 opacity-80"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-[16px] font-semibold tracking-tight text-foreground">
                        {row.drug_name}
                      </h3>
                      {row.dose_text ? (
                        <p className="mt-1 text-[12.5px] leading-5 text-muted-foreground">
                          {row.dose_text}
                        </p>
                      ) : (
                        <p className="mt-1 text-[12px] text-muted-foreground/80">{t("cabinet.noDose")}</p>
                      )}
                    </div>
                    <Badge variant={active ? "success" : "outline"}>
                      {active ? t("cabinet.active") : t("cabinet.ended")}
                    </Badge>
                  </div>

                  {row.start_date || row.end_date ? (
                    <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.7} />
                      {row.start_date ? prettyDate(row.start_date, dateLocale) : t("cabinet.noStart")}
                      {row.end_date ? ` → ${prettyDate(row.end_date, dateLocale)}` : ""}
                    </p>
                  ) : null}

                  {row.notes ? (
                    <p className="mt-2.5 flex items-start gap-1.5 text-[12px] leading-5 text-foreground/75">
                      <NotebookPen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.7} />
                      <span className="break-words">{row.notes}</span>
                    </p>
                  ) : null}

                  <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-border/60 pt-3.5">
                    <Link
                      href={`/drugs/${encodeURIComponent(row.drug_name)}`}
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] font-medium text-primary transition-colors hover:bg-primary/[0.07]"
                    >
                      <Pill className="h-3 w-3" strokeWidth={1.8} />
                      {t("cabinet.drugRecord")}
                    </Link>
                    <button
                      type="button"
                      onClick={(event) => startEdit(row, event.currentTarget)}
                      aria-label={t("cabinet.editTitled", { name: row.drug_name })}
                      aria-expanded={editingId === row.id}
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
                      aria-label={t("cabinet.removeTitled", { name: row.drug_name })}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-data-emergency/[0.07] hover:text-data-emergency"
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
          <div className="mt-6 rounded-3xl border border-dashed border-border bg-card/60 px-6 py-14 text-center print:hidden">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/[0.08] text-primary">
              <Pill className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <h2 className="mt-5 text-[17px] font-semibold tracking-tight text-foreground">
              {t("cabinet.empty")}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-[13px] leading-6 text-muted-foreground">
              {t("cabinet.emptyBody")}
            </p>
            <Button
              type="button"
              onClick={(event) => startAdd(event.currentTarget)}
              className="mt-6 gap-2"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              {t("cabinet.add")}
            </Button>
          </div>
        )}
      </div>

      {items.length ? (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-border bg-muted/30 p-4 print:hidden">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <p className="text-[11.5px] leading-5 text-muted-foreground">
            {t("cabinet.listNote")}
          </p>
        </div>
      ) : null}

      {/* Clean sheet for printing / handing to a clinician. */}
      {items.length ? (
        <section className="hidden print:block">
          <h1 className="text-2xl font-semibold">{t("cabinet.printTitle")}</h1>
          <p className="mt-1 text-[12px]">
            {t("cabinet.printedNote", { date: new Date().toLocaleDateString(dateLocale) })}
          </p>
          <table className="mt-5 w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-black/30">
                <th className="py-2 pr-3">{t("cabinet.colMedicine")}</th>
                <th className="py-2 pr-3">{t("cabinet.colDose")}</th>
                <th className="py-2 pr-3">{t("cabinet.colStart")}</th>
                <th className="py-2 pr-3">{t("cabinet.colEnd")}</th>
                <th className="py-2">{t("cabinet.colNotes")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-black/10 align-top">
                  <td className="py-2 pr-3 font-medium">{row.drug_name}</td>
                  <td className="py-2 pr-3">{row.dose_text ?? "—"}</td>
                  <td className="py-2 pr-3">{row.start_date ? prettyDate(row.start_date, dateLocale) : "—"}</td>
                  <td className="py-2 pr-3">{row.end_date ? prettyDate(row.end_date, dateLocale) : "—"}</td>
                  <td className="py-2">{row.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-6 text-[11px]">
            {t("cabinet.printEmergency")}
          </p>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirming)}
        onOpenChange={(next) => {
          if (!next) {
            setConfirming(null);
            setRemoveError(null);
          }
        }}
        title={t("cabinet.removeTitle")}
        description={confirming ? t("cabinet.removeBody", { name: confirming.drug_name }) : ""}
        confirmLabel={t("common.remove")}
        busy={removing}
        error={removeError}
        onConfirm={() => void confirmRemove()}
      />
    </div>
  );
}
