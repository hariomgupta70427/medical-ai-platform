"use client";

import { useCallback, useMemo, useState } from "react";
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

function prettyDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function isActive(row: CabinetRow): boolean {
  if (!row.end_date) return true;
  const end = new Date(`${row.end_date}T23:59:59`);
  return Number.isNaN(end.getTime()) || end.getTime() >= Date.now();
}

export function CabinetManager({ initialItems }: { initialItems: CabinetRow[] }) {
  const { t } = useI18n();
  const [items, setItems] = useState(initialItems);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCount = useMemo(() => items.filter(isActive).length, [items]);

  const startAdd = useCallback(() => {
    setDraft(EMPTY);
    setEditingId(null);
    setError(null);
    setOpen(true);
  }, []);

  const startEdit = useCallback((row: CabinetRow) => {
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
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (draft.drugName.trim().length < 1) {
      setError(t("cabinet.name"));
      return;
    }
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      setError("The end date cannot be before the start date.");
      return;
    }

    setBusy(true);
    setError(null);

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
      const data = (await res.json().catch(() => ({}))) as { error?: string; item?: { id: string } };

      if (!res.ok) {
        setError(data.error || t("auth.genericError"));
        return;
      }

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
        }
      }

      cancel();
    } catch {
      setError(t("auth.genericError"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: CabinetRow) {
    if (removing) return;
    if (!window.confirm(t("cabinet.deleteConfirm"))) return;
    setRemoving(row.id);
    setError(null);
    try {
      const res = await fetch(`/api/cabinet?id=${encodeURIComponent(row.id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || t("auth.genericError"));
        return;
      }
      setItems((rows) => rows.filter((item) => item.id !== row.id));
    } catch {
      setError(t("auth.genericError"));
    } finally {
      setRemoving(null);
    }
  }

  function exportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      kind: "medicine-cabinet",
      note: "Doses are recorded exactly as the user wrote them. MediAI does not prescribe.",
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
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button type="button" onClick={startAdd} className="gap-2">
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
          {activeCount} active · {items.length} total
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
          className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6 print:hidden"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">{editingId ? t("common.edit") : t("cabinet.add")}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Record exactly what is written on your pack. The app never suggests a dose.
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
                value={draft.drugName}
                onChange={(event) => setDraft({ ...draft, drugName: event.target.value })}
                placeholder="e.g. Metformin"
                maxLength={120}
                autoFocus
                required
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cabinet-dose">{t("cabinet.dose")}</Label>
              <Input
                id="cabinet-dose"
                value={draft.doseText}
                onChange={(event) => setDraft({ ...draft, doseText: event.target.value })}
                placeholder="e.g. 500 mg, one tablet after breakfast"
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
                placeholder="e.g. Prescribed by Dr. Rao for 3 months"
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
                      <p className="mt-1 text-[12px] text-muted-foreground/80">No dose recorded</p>
                    )}
                  </div>
                  <Badge variant={active ? "success" : "outline"}>
                    {active ? "Active" : "Ended"}
                  </Badge>
                </div>

                {row.start_date || row.end_date ? (
                  <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                    <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.7} />
                    {row.start_date ? prettyDate(row.start_date) : "No start date"}
                    {row.end_date ? ` → ${prettyDate(row.end_date)}` : ""}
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
                    Drug record
                  </Link>
                  <button
                    type="button"
                    onClick={() => startEdit(row)}
                    className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="h-3 w-3" strokeWidth={1.8} />
                    {t("common.edit")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(row)}
                    disabled={removing === row.id}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-data-emergency/[0.07] hover:text-data-emergency disabled:opacity-50"
                  >
                    {removing === row.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" strokeWidth={1.8} />
                    )}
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
          <Button type="button" onClick={startAdd} className="mt-6 gap-2">
            <Plus className="h-4 w-4" strokeWidth={2} />
            {t("cabinet.add")}
          </Button>
        </div>
      )}

      {items.length ? (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-border bg-muted/30 p-4 print:hidden">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Stethoscope className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <p className="text-[11.5px] leading-5 text-muted-foreground">
            This list is yours, not medical advice. Doses are shown exactly as you typed them. Show
            it to a pharmacist before starting, stopping or combining anything.
          </p>
        </div>
      ) : null}

      {/* Clean sheet for printing / handing to a clinician. */}
      {items.length ? (
        <section className="hidden print:block">
          <h1 className="text-2xl font-semibold">Medicine list</h1>
          <p className="mt-1 text-[12px]">
            Printed {new Date().toLocaleDateString("en-IN")} · MediAI. Doses are as recorded by the
            patient, not prescribed by MediAI.
          </p>
          <table className="mt-5 w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-black/30">
                <th className="py-2 pr-3">Medicine</th>
                <th className="py-2 pr-3">Dose as written</th>
                <th className="py-2 pr-3">Start</th>
                <th className="py-2 pr-3">End</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-black/10 align-top">
                  <td className="py-2 pr-3 font-medium">{row.drug_name}</td>
                  <td className="py-2 pr-3">{row.dose_text ?? "—"}</td>
                  <td className="py-2 pr-3">{row.start_date ? prettyDate(row.start_date) : "—"}</td>
                  <td className="py-2 pr-3">{row.end_date ? prettyDate(row.end_date) : "—"}</td>
                  <td className="py-2">{row.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-6 text-[11px]">
            In an emergency call 112 (India) or your local emergency number. MediAI is not a doctor.
          </p>
        </section>
      ) : null}
    </div>
  );
}
