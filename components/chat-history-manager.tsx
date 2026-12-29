"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "@/components/locale-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { failureText, readFailure, thrownFailure } from "@/components/request-failure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ChatSummaryRow = {
  id: string;
  title: string;
  updated_at: string;
  preview: string | null;
  message_count: number;
};

function relativeTime(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(-hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return rtf.format(-days, "day");
  return date.toLocaleDateString(locale === "en" ? "en-IN" : `${locale}-IN`, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * List, open, rename and delete the chats on the account. The API has had
 * GET and DELETE all along with nothing calling them; renaming is new.
 *
 * A rename is applied optimistically and rolled back if the server refuses.
 * A delete is not: the row stays until the server confirms it is gone, because
 * a row that vanishes and reappears is a lie told twice.
 */
export function ChatHistoryManager({
  initialChats,
  showFilter = false,
  manageHref,
}: {
  initialChats: ChatSummaryRow[];
  showFilter?: boolean;
  manageHref?: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();

  const [chats, setChats] = useState(initialChats);
  const [filter, setFilter] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ChatSummaryRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [returnFocus, setReturnFocus] = useState(false);

  const [focusRowId, setFocusRowId] = useState<string | null>(null);

  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  // The rename form replaces the row's own buttons, so the element that opened
  // it is gone by the time the form closes. Keep a live handle per row and
  // focus the freshly mounted button instead of a detached one.
  const renameTriggers = useRef<Map<string, HTMLButtonElement>>(new Map());

  // Server-rendered lists are the source of truth after a navigation.
  useEffect(() => {
    setChats(initialChats);
  }, [initialChats]);

  // The deleted row held focus. Once the list has re-rendered, park focus on
  // the list itself rather than letting it fall to the document body.
  useEffect(() => {
    if (!returnFocus) return;
    listRef.current?.focus();
    setReturnFocus(false);
  }, [returnFocus]);

  // An edit form that opens must receive focus, including when the person
  // switches straight from one row's form to another's.
  useEffect(() => {
    if (!renamingId) return;
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
  }, [renamingId]);

  // …and when it closes, focus goes back to the Rename button of that row.
  useEffect(() => {
    if (!focusRowId) return;
    renameTriggers.current.get(focusRowId)?.focus();
    setFocusRowId(null);
  }, [focusRowId]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((row) =>
      [row.title, row.preview ?? ""].join(" ").toLowerCase().includes(q)
    );
  }, [chats, filter]);

  const startRename = useCallback((row: ChatSummaryRow) => {
    setError(null);
    setDraftTitle(row.title);
    setRenamingId(row.id);
  }, []);

  const closeRename = useCallback((id: string) => {
    setRenamingId(null);
    setDraftTitle("");
    setError(null);
    setFocusRowId(id);
  }, []);

  async function saveRename(event: React.FormEvent, row: ChatSummaryRow) {
    event.preventDefault();
    if (savingId) return;

    const next = draftTitle.trim().slice(0, 80);
    if (!next) {
      setError(t("chats.nameRequired"));
      renameInputRef.current?.focus();
      return;
    }
    if (next === row.title) {
      closeRename(row.id);
      return;
    }

    const previous = row.title;
    setSavingId(row.id);
    setError(null);
    setStatus("");
    // Optimistic: the new name shows at once and goes back if the save fails.
    setChats((rows) => rows.map((item) => (item.id === row.id ? { ...item, title: next } : item)));

    try {
      const res = await fetch("/api/conversations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, title: next }),
      });
      if (!res.ok) {
        setChats((rows) =>
          rows.map((item) => (item.id === row.id ? { ...item, title: previous } : item))
        );
        setError(failureText(await readFailure(res), t));
        renameInputRef.current?.focus();
        return;
      }
      setStatus(t("chats.renamed"));
      closeRename(row.id);
      router.refresh();
    } catch {
      setChats((rows) =>
        rows.map((item) => (item.id === row.id ? { ...item, title: previous } : item))
      );
      setError(failureText(thrownFailure(), t));
      renameInputRef.current?.focus();
    } finally {
      setSavingId(null);
    }
  }

  async function confirmDelete() {
    const row = confirming;
    if (!row || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    setStatus("");
    try {
      const res = await fetch(`/api/conversations?id=${encodeURIComponent(row.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setDeleteError(failureText(await readFailure(res), t));
        return;
      }
      setChats((rows) => rows.filter((item) => item.id !== row.id));
      setConfirming(null);
      setStatus(t("chats.deleted"));
      setReturnFocus(true);
      router.refresh();
    } catch {
      setDeleteError(failureText(thrownFailure(), t));
    } finally {
      setDeleting(false);
    }
  }

  function deleteBody(row: ChatSummaryRow): string {
    if (row.message_count === 0) return t("chats.deleteBodyEmpty", { title: row.title });
    return t(row.message_count === 1 ? "chats.deleteBodyOne" : "chats.deleteBodyOther", {
      title: row.title,
      count: row.message_count,
    });
  }

  return (
    <div>
      <p aria-live="polite" role="status" className="sr-only">
        {status}
      </p>

      {showFilter && chats.length ? (
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.8}
            />
            <Input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={t("chats.filterPlaceholder")}
              aria-label={t("chats.filterLabel")}
              className="h-10 rounded-full pl-10 text-[13px]"
            />
          </div>
          <p className="text-[11.5px] text-muted-foreground">
            {t(chats.length === 1 ? "chats.countOne" : "chats.countOther", { count: chats.length })}
          </p>
        </div>
      ) : null}

      <div ref={listRef} tabIndex={-1} className="focus:outline-none">
        {filtered.length ? (
          <ul className={cn("divide-y divide-border/60", showFilter && "border-t border-border/60")}>
            {filtered.map((row) => {
              const renaming = renamingId === row.id;
              return (
                <li key={row.id} className="px-5 py-4">
                  {renaming ? (
                    <form
                      onSubmit={(event) => void saveRename(event, row)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault();
                          closeRename(row.id);
                        }
                      }}
                      className="flex flex-wrap items-end gap-2"
                    >
                      <div className="min-w-[12rem] flex-1 space-y-1.5">
                        <Label htmlFor={`chat-title-${row.id}`}>
                          {t("chats.renameLabel")}
                        </Label>
                        <Input
                          id={`chat-title-${row.id}`}
                          ref={renameInputRef}
                          value={draftTitle}
                          onChange={(event) => setDraftTitle(event.target.value)}
                          maxLength={80}
                          className="h-10 text-[13px]"
                          required
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={savingId === row.id}
                          className="gap-1.5"
                        >
                          {savingId === row.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                          )}
                          {t("common.save")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => closeRename(row.id)}
                          disabled={savingId === row.id}
                          className="gap-1.5"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                          {t("common.cancel")}
                        </Button>
                      </div>

                      {/* Kept beside the field it belongs to, not at the top of a long list. */}
                      {error ? (
                        <p
                          role="alert"
                          className="w-full rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-4 py-3 text-[12.5px] text-foreground/85"
                        >
                          {error}
                        </p>
                      ) : null}
                    </form>
                  ) : (
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.07] text-primary">
                        <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <Link
                            href={`/chat/${row.id}`}
                            aria-label={t("chats.openTitled", { title: row.title })}
                            className="truncate text-[13.5px] font-semibold text-foreground transition-colors hover:text-primary"
                          >
                            {row.title}
                          </Link>
                          <span className="text-[10.5px] text-muted-foreground">
                            {relativeTime(row.updated_at, locale)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[12px] leading-5 text-muted-foreground">
                          {row.preview?.replace(/[*#]/g, "").slice(0, 160) ||
                            t("dashboard.noMessages")}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <Link
                            href={`/chat/${row.id}`}
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] font-medium text-primary transition-colors hover:bg-primary/[0.07]"
                          >
                            {t("chats.open")}
                            <ArrowRight className="h-3 w-3" strokeWidth={1.8} />
                          </Link>
                          <button
                            type="button"
                            ref={(element) => {
                              if (element) renameTriggers.current.set(row.id, element);
                              else renameTriggers.current.delete(row.id);
                            }}
                            onClick={() => startRename(row)}
                            aria-label={t("chats.renameTitled", { title: row.title })}
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="h-3 w-3" strokeWidth={1.8} />
                            {t("chats.rename")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setConfirming(row);
                            }}
                            aria-label={t("chats.deleteTitled", { title: row.title })}
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-data-emergency/[0.07] hover:text-data-emergency"
                          >
                            <Trash2 className="h-3 w-3" strokeWidth={1.8} />
                            {t("common.delete")}
                          </button>
                        </div>
                      </div>

                      <span className="mt-1 shrink-0 font-mono text-[10px] text-muted-foreground/70">
                        <span aria-hidden="true">{row.message_count}</span>
                        <span className="sr-only">
                          {t(
                            row.message_count === 1 ? "chats.messagesOne" : "chats.messagesOther",
                            { count: row.message_count }
                          )}
                        </span>
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : chats.length ? (
          <div className={cn("px-5 py-10 text-center", showFilter && "border-t border-border/60")}>
            <p className="text-[13px] text-muted-foreground">{t("chats.noMatch")}</p>
            <button
              type="button"
              onClick={() => setFilter("")}
              className="mt-2 text-[12px] font-medium text-primary hover:underline"
            >
              {t("common.clear")}
            </button>
          </div>
        ) : (
          <div className={cn("px-5 py-10 text-center", showFilter && "border-t border-border/60")}>
            <p className="text-[13px] font-medium text-foreground">{t("chats.empty")}</p>
            <p className="mx-auto mt-1.5 max-w-sm text-[12px] leading-5 text-muted-foreground">
              {t("chats.emptyBody")}
            </p>
            <Button asChild size="sm" className="mt-4 gap-1.5">
              <Link href="/chat">
                <Plus className="h-3.5 w-3.5" />
                {t("dashboard.startChat")}
              </Link>
            </Button>
          </div>
        )}
      </div>

      {manageHref && chats.length ? (
        <div className="border-t border-border/60 px-5 py-3.5 text-right">
          <Link
            href={manageHref}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline"
          >
            {t("chats.manageAll")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirming)}
        onOpenChange={(next) => {
          if (!next) {
            setConfirming(null);
            setDeleteError(null);
          }
        }}
        title={t("chats.deleteTitle")}
        description={confirming ? deleteBody(confirming) : ""}
        confirmLabel={t("common.delete")}
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
