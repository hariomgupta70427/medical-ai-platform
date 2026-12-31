"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  AudioLines,
  Bot,
  Check,
  History,
  Loader2,
  Mic,
  MicOff,
  Pencil,
  Phone,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/locale-provider";
import { AnswerText } from "@/components/answer-text";
import { SourceList } from "@/components/source-list";
import { ChatMedicines } from "@/components/chat-medicines";
import { VoiceCall } from "@/components/voice-call";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { failureText, readFailure, thrownFailure } from "@/components/request-failure";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { ChatPayload, EmergencyPayload, Source } from "@/lib/types";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  degraded?: boolean;
  emergency?: EmergencyPayload | null;
};

type SpeechResultLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechResultLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function localeLang(locale: string): string {
  if (locale === "hi" || locale === "hi-Latn") return "hi-IN";
  return "en-IN";
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `m-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function ChatShell({
  user,
  initialMessages = [],
  initialConversationId = null,
  initialTitle = null,
  initialQuestion = "",
}: {
  user: { id: string; name: string | null } | null;
  initialMessages?: ChatMessage[];
  initialConversationId?: string | null;
  /** The saved chat's own name, shown and editable once it has one. */
  initialTitle?: string | null;
  initialQuestion?: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId);
  const [chatTitle, setChatTitle] = useState<string | null>(initialTitle);
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [input, setInput] = useState(initialQuestion);
  const [sending, setSending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [typingId, setTypingId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [callOpen, setCallOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");
  /**
   * Some browsers' speech-recognition engines (Chrome's cloud recogniser
   * included) can simply stop responding — a throttled or unreachable
   * endpoint, a flaky connection — without ever firing `onresult`, `onend`
   * or `onerror`. Without a hard ceiling the mic button is then stuck on
   * "listening" forever, with no event left to recover on.
   */
  const micTimeoutRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const autoSentRef = useRef(false);

  const suggestions = useMemo(
    () => [t("chat.prompt1"), t("chat.prompt2"), t("chat.prompt3"), t("chat.prompt4")],
    [t]
  );

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "end",
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, scrollToBottom]);

  useEffect(() => {
    if (!typingId) return;
    const target = messages.find((m) => m.id === typingId);
    if (!target) {
      setTypingId(null);
      return;
    }
    if (revealed >= target.content.length) {
      setTypingId(null);
      return;
    }
    const step = Math.max(3, Math.round(target.content.length / 260));
    const timer = window.setTimeout(() => {
      setRevealed((value) => Math.min(target.content.length, value + step));
    }, 16);
    return () => window.clearTimeout(timer);
  }, [typingId, revealed, messages]);

  useEffect(() => {
    if (sending) {
      setSlow(false);
      const timer = window.setTimeout(() => setSlow(true), 6_500);
      return () => window.clearTimeout(timer);
    }
    setSlow(false);
    return undefined;
  }, [sending]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  useEffect(() => () => stopAudio(), [stopAudio]);

  const speak = useCallback(
    async (message: ChatMessage) => {
      if (speakingId === message.id) {
        stopAudio();
        return;
      }
      stopAudio();
      setSpeakingId(message.id);

      try {
        const res = await fetch("/api/voice/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: message.content, locale }),
        });

        if (res.ok && res.headers.get("content-type")?.includes("audio")) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onended = () => {
            setSpeakingId(null);
            if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
            audioUrlRef.current = null;
            audioRef.current = null;
          };
          await audio.play();
          return;
        }
      } catch {
        // fall through to the browser voice
      }

      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setVoiceNotice(t("chat.voiceHint"));
        setSpeakingId(null);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(
        message.content.replace(/\[\d+\]/g, "").replace(/[*_#`>]/g, "")
      );
      utterance.lang = localeLang(locale);
      utterance.rate = 0.98;
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      window.speechSynthesis.speak(utterance);
    },
    [locale, speakingId, stopAudio, t]
  );

  const send = useCallback(
    async (raw: string) => {
      const question = raw.trim();
      if (!question || sending) return;

      setError(null);
      setNotice(null);
      setVoiceNotice(null);
      setInput("");
      setSending(true);

      const tempId = uid();
      const optimistic: ChatMessage = { id: tempId, role: "user", content: question };
      setMessages((current) => [...current, optimistic]);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: question, conversationId, locale }),
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setMessages((current) => current.filter((m) => m.id !== tempId));
          setInput(question);
          setError(data.error || t("chat.errorGeneric"));
          return;
        }

        const payload = (await res.json()) as ChatPayload;
        if (payload.conversationId && payload.conversationId !== conversationId) {
          setConversationId(payload.conversationId);
          // Mirrors what the server just set the title to on creation
          // (ensureConversation: the raw first message, capped at 80 chars),
          // so this never has to be fetched back just to be shown.
          if (!chatTitle) setChatTitle(question.slice(0, 80));
          if (user) {
            window.history.replaceState(null, "", `/chat/${payload.conversationId}`);
          }
        }

        const assistant: ChatMessage = {
          id: payload.messageId ?? uid(),
          role: "assistant",
          content: payload.answer,
          sources: payload.sources,
          degraded: payload.degraded,
          emergency: payload.emergency,
        };

        setMessages((current) => [...current, assistant]);
        if (!prefersReducedMotion()) setTypingId(assistant.id);
        setRevealed(0);
        if (payload.notice) setNotice(payload.notice);
      } catch {
        setMessages((current) => current.filter((m) => m.id !== tempId));
        setInput(question);
        setError(t("chat.errorGeneric"));
      } finally {
        setSending(false);
      }
    },
    [chatTitle, conversationId, locale, sending, t, user]
  );

  // A question arriving via ?q= starts the conversation once.
  useEffect(() => {
    if (autoSentRef.current) return;
    if (!initialQuestion || initialMessages.length > 0) return;
    autoSentRef.current = true;
    void send(initialQuestion);
  }, [initialQuestion, initialMessages.length, send]);

  const stopListening = useCallback(() => {
    if (micTimeoutRef.current !== null) {
      window.clearTimeout(micTimeoutRef.current);
      micTimeoutRef.current = null;
    }
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    // Stopping the recorder is what triggers transcription on the fallback path.
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    recorderRef.current = null;
    setListening(false);
  }, []);

  // Never leave the microphone open after leaving the page.
  useEffect(
    () => () => {
      if (micTimeoutRef.current !== null) window.clearTimeout(micTimeoutRef.current);
      recognitionRef.current?.abort();
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stream.getTracks().forEach((track) => track.stop());
      }
    },
    []
  );

  const reset = useCallback(() => {
    stopAudio();
    setMessages([]);
    setConversationId(null);
    setChatTitle(null);
    setRenaming(false);
    setTypingId(null);
    setError(null);
    setNotice(null);
    setInput("");
    window.history.replaceState(null, "", "/chat");
    inputRef.current?.focus();
  }, [stopAudio]);

  const startRename = useCallback(() => {
    setRenameError(null);
    setDraftTitle(chatTitle ?? "");
    setRenaming(true);
  }, [chatTitle]);

  const cancelRename = useCallback(() => {
    setRenaming(false);
    setRenameError(null);
  }, []);

  const saveRename = useCallback(async () => {
    if (!conversationId) return;
    const next = draftTitle.trim();
    if (!next) {
      setRenameError(t("chats.nameRequired"));
      return;
    }
    const previous = chatTitle;
    setSavingTitle(true);
    setRenameError(null);
    setChatTitle(next.slice(0, 80));

    try {
      const res = await fetch("/api/conversations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: conversationId, title: next.slice(0, 80) }),
      });
      if (!res.ok) {
        setChatTitle(previous);
        setRenameError(failureText(await readFailure(res), t));
        return;
      }
      setRenaming(false);
    } catch {
      setChatTitle(previous);
      setRenameError(failureText(thrownFailure(), t));
    } finally {
      setSavingTitle(false);
    }
  }, [chatTitle, conversationId, draftTitle, t]);

  const deleteChat = useCallback(async () => {
    if (!conversationId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/conversations?id=${encodeURIComponent(conversationId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setDeleteError(failureText(await readFailure(res), t));
        return;
      }
      setConfirmingDelete(false);
      router.push("/chat");
      router.refresh();
    } catch {
      setDeleteError(failureText(thrownFailure(), t));
    } finally {
      setDeleting(false);
    }
  }, [conversationId, router, t]);

  // Server fallback: record a clip and transcribe it with Groq Whisper.
  // Used both when the browser has no live recognition at all, and as the
  // automatic rescue once a *supported* recognition engine proves dead (see
  // the watchdog in toggleMic below) — so a broken cloud-speech endpoint
  // loses voice input entirely instead of only losing the live preview.
  const startServerRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setListening(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 1_000) return;

        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "clip.webm");
          form.append("language", localeLang(locale).slice(0, 2));
          const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
          const data = (await res.json().catch(() => ({}))) as {
            available?: boolean;
            transcript?: string | null;
          };
          if (data.available && data.transcript) {
            setInput((current) => (current ? `${current} ${data.transcript}` : data.transcript!));
            inputRef.current?.focus();
          } else {
            setVoiceNotice(t("chat.voiceHint"));
          }
        } catch {
          setVoiceNotice(t("chat.voiceHint"));
        } finally {
          setTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setListening(true);
    } catch {
      setVoiceNotice(t("chat.voiceHint"));
    }
  }, [locale, t]);

  const toggleMic = useCallback(async () => {
    setVoiceNotice(null);

    if (listening) {
      stopListening();
      return;
    }
    if (transcribing) return;

    const Recognition = getRecognition();
    if (Recognition) {
      try {
        const recognition = new Recognition();
        recognition.lang = localeLang(locale);
        recognition.continuous = false;
        recognition.interimResults = true;
        transcriptRef.current = "";

        recognition.onresult = (event) => {
          let text = "";
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            if (result) text += result[0].transcript;
          }
          if (text.trim()) transcriptRef.current = text.trim();
        };
        recognition.onerror = () => {
          if (micTimeoutRef.current !== null) {
            window.clearTimeout(micTimeoutRef.current);
            micTimeoutRef.current = null;
          }
          setListening(false);
          recognitionRef.current = null;
        };
        recognition.onend = () => {
          if (micTimeoutRef.current !== null) {
            window.clearTimeout(micTimeoutRef.current);
            micTimeoutRef.current = null;
          }
          setListening(false);
          recognitionRef.current = null;
          const transcript = transcriptRef.current.trim();
          if (transcript) {
            setInput((current) => (current ? `${current} ${transcript}` : transcript));
            inputRef.current?.focus();
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        setListening(true);
        // A dead recognition engine fires none of onresult/onend/onerror.
        // Rather than just giving up on voice input, fall back to recording
        // the clip and transcribing it server-side instead — the browser's
        // own cloud-speech endpoint is not the only way to get text out of
        // this clip.
        micTimeoutRef.current = window.setTimeout(() => {
          micTimeoutRef.current = null;
          if (recognitionRef.current !== recognition) return;
          try {
            recognition.abort();
          } catch {
            /* already stopped */
          }
          recognitionRef.current = null;
          setListening(false);
          const transcript = transcriptRef.current.trim();
          if (transcript) {
            // Recognition never called onend, but it did capture words before
            // going quiet — use them rather than discard them.
            setInput((current) => (current ? `${current} ${transcript}` : transcript));
            inputRef.current?.focus();
          } else {
            void startServerRecording();
          }
        }, 12_000);
        return;
      } catch {
        // fall through to the server path
      }
    }

    await startServerRecording();
  }, [listening, locale, startServerRecording, stopListening, transcribing]);

  const retry = useCallback(() => {
    if (input.trim()) void send(input);
  }, [input, send]);

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Bot className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <h1 className="text-[24px] font-semibold tracking-tight text-foreground sm:text-[28px]">
              {t("chat.title")}
            </h1>
          </div>

          {user && conversationId && chatTitle && !renaming ? (
            <div className="mt-1.5 flex min-w-0 items-center gap-1">
              <p className="truncate text-[13px] font-medium text-foreground/80" title={chatTitle}>
                {chatTitle}
              </p>
              <button
                type="button"
                onClick={startRename}
                aria-label={t("chats.renameTitled", { title: chatTitle })}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Pencil className="h-3 w-3" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label={t("chats.deleteTitled", { title: chatTitle })}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-data-emergency/[0.08] hover:text-data-emergency"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.8} />
              </button>
            </div>
          ) : user && conversationId && renaming ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void saveRename();
              }}
              className="mt-1.5 flex max-w-xs items-center gap-1.5"
            >
              <label htmlFor="chat-rename" className="sr-only">
                {t("chats.renameLabel")}
              </label>
              <Input
                id="chat-rename"
                value={draftTitle}
                onChange={(event) => setDraftTitle(event.target.value)}
                maxLength={80}
                autoFocus
                disabled={savingTitle}
                className="h-8 text-[13px]"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    cancelRename();
                  }
                }}
              />
              <button
                type="submit"
                disabled={savingTitle || !draftTitle.trim()}
                aria-label={t("common.save")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
              >
                {savingTitle ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={cancelRename}
                disabled={savingTitle}
                aria-label={t("common.cancel")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-muted-foreground">
              {t("chat.subtitle")}
            </p>
          )}
          {renaming && renameError ? (
            <p role="alert" className="mt-1 text-[11.5px] text-data-emergency">
              {renameError}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <Button asChild type="button" variant="outline" size="sm" className="gap-1.5">
              <Link href="/chats">
                <History className="h-3.5 w-3.5" />
                {t("chats.manageAll")}
              </Link>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              stopAudio();
              setCallOpen(true);
            }}
            className="gap-1.5"
          >
            <Phone className="h-3.5 w-3.5" />
            {t("call.open")}
          </Button>
          {messages.length ? (
            <Button type="button" variant="outline" size="sm" onClick={reset} disabled={sending}>
              <RotateCcw className="h-3.5 w-3.5" />
              {t("common.newChat")}
            </Button>
          ) : null}
        </div>
      </header>

      {conversationId ? (
        <ConfirmDialog
          open={confirmingDelete}
          onOpenChange={setConfirmingDelete}
          title={t("chats.deleteTitle")}
          description={
            messages.length === 0
              ? t("chats.deleteBodyEmpty", { title: chatTitle ?? "" })
              : t(messages.length === 1 ? "chats.deleteBodyOne" : "chats.deleteBodyOther", {
                  title: chatTitle ?? "",
                  count: messages.length,
                })
          }
          confirmLabel={t("common.delete")}
          busy={deleting}
          error={deleteError}
          onConfirm={() => void deleteChat()}
        />
      ) : null}

      {!user ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-2.5">
          <p className="text-[12px] text-muted-foreground">{t("chat.guestBanner")}</p>
          <Link
            href="/login?next=%2Fchat"
            className="text-[12px] font-medium text-primary hover:underline"
          >
            {t("common.signIn")} →
          </Link>
        </div>
      ) : null}

      <div className="flex-1">
        {messages.length === 0 ? (
          <div className="py-10 sm:py-14">
            <p className="eyebrow">{t("chat.eyebrow")}</p>
            <h2 className="display mt-3 max-w-xl text-[2rem] text-foreground sm:text-[2.7rem]">
              {t("chat.emptyTitle")}
            </h2>
            <p className="mt-3 max-w-lg text-[13.5px] leading-6 text-muted-foreground">
              {t("chat.emptyBody")}
            </p>

            <div className="mt-7 grid gap-2 sm:grid-cols-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="group flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left text-[13px] leading-6 text-foreground/85 transition-colors hover:border-primary/30 hover:bg-accent/25"
                >
                  <ArrowUp className="mt-1 h-3.5 w-3.5 shrink-0 rotate-45 text-muted-foreground/60 transition-colors group-hover:text-primary" />
                  {suggestion}
                </button>
              ))}
            </div>

            <div className="mt-8 flex items-start gap-2 rounded-xl border border-border/80 bg-muted/30 px-4 py-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <AudioLines className="h-3 w-3" />
              </span>
              <p className="text-[11.5px] leading-5 text-muted-foreground">
                {t("chat.voiceHint")} · {t("chat.disclaimer")}
              </p>
            </div>
          </div>
        ) : (
          <ol className="space-y-6 py-6 sm:py-8">
            {messages.map((message, index) => {
              const isTyping = message.id === typingId;
              const visible = isTyping ? message.content.slice(0, revealed) : message.content;
              const doneTyping = !isTyping;

              if (message.role === "user") {
                return (
                  <li key={message.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[14px] leading-6 text-primary-foreground shadow-soft sm:max-w-[75%]">
                      {message.content}
                    </div>
                  </li>
                );
              }

              return (
                <li key={message.id} className="space-y-3">
                  {message.emergency ? (
                    <div role="alert" className="rounded-2xl border border-data-emergency/35 bg-data-emergency/[0.07] p-4 sm:p-5">
                      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-data-emergency">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-data-emergency/12">
                          !
                        </span>
                        {message.emergency.title}
                      </p>
                      <p className="mt-2 text-[13px] leading-6 text-foreground/85">
                        {message.emergency.body}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href="tel:112"
                          className="inline-flex h-9 items-center gap-2 rounded-full bg-data-emergency px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 dark:text-neutral-950"
                        >
                          {t("common.call112")}
                        </a>
                        {message.emergency.crisis ? (
                          <a
                            href="tel:14416"
                            className="inline-flex h-9 items-center rounded-full border border-data-emergency/40 px-4 text-[13px] font-medium text-data-emergency"
                          >
                            {t("emergency.mentalHealth")}
                          </a>
                        ) : null}
                        {message.emergency.flags.map((flag) => (
                          <Badge key={flag} variant="danger">
                            {flag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary">
                      <Bot className="h-4 w-4" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-foreground">
                          {t("chat.assistant")}
                        </span>
                        {message.degraded ? (
                          <Badge variant="warning">{t("common.degraded")}</Badge>
                        ) : null}
                      </div>

                      <div className="mt-1.5">
                        <AnswerText
                          text={visible}
                          sources={doneTyping ? message.sources : undefined}
                        />
                        {isTyping ? (
                          <span
                            aria-hidden
                            className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.15em] animate-pulse-soft bg-primary/70"
                          />
                        ) : null}
                      </div>

                      {doneTyping && !message.emergency && messages[index - 1]?.role === "user" ? (
                        <ChatMedicines question={messages[index - 1]!.content} />
                      ) : null}

                      {doneTyping && message.sources?.length ? (
                        <div className="mt-4">
                          <p className="eyebrow">{t("chat.sourcesUsed")}</p>
                          <SourceList sources={message.sources} compact className="mt-2" />
                        </div>
                      ) : null}

                      {doneTyping ? (
                        <div className="mt-3 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void speak(message)}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            {speakingId === message.id ? (
                              <>
                                <VolumeX className="h-3.5 w-3.5" />
                                {t("chat.stop")}
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                {t("chat.speak")}
                              </>
                            )}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {/* Announces the finished answer once, not every typed character. */}
        <p className="sr-only" aria-live="polite">
          {!typingId && !sending ? (lastAssistant?.content ?? "") : ""}
        </p>

        {sending ? (
          <div role="status" className="flex items-center gap-3 pb-2 pl-11">
            <span className="flex gap-1">
              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary/60" />
              <span
                className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary/60"
                style={{ animationDelay: "150ms" }}
              />
              <span
                className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary/60"
                style={{ animationDelay: "300ms" }}
              />
            </span>
            <p className="text-[12px] text-muted-foreground">
              {slow ? t("chat.stillWorking") : t("chat.thinking")}
            </p>
          </div>
        ) : null}

        {notice ? (
          <p className="mb-2 rounded-xl border border-data-doctor/25 bg-data-doctor/[0.06] px-3.5 py-2.5 text-[12px] leading-5 text-foreground/80">
            {notice}
          </p>
        ) : null}

        {error ? (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-3.5 py-2.5">
            <p className="text-[12px] leading-5 text-foreground/85">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline"
            >
              <RotateCcw className="h-3 w-3" /> {t("common.retry")}
            </button>
          </div>
        ) : null}

        {voiceNotice ? (
          <p className="mb-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-[11.5px] leading-5 text-muted-foreground">
            {voiceNotice}
          </p>
        ) : null}

        <div ref={bottomRef} />
      </div>

      {/* backdrop-blur-xl (24px) on a sticky bar re-blurs the full viewport
          width on every scroll frame — the same cost the header's blur had.
          8px over a more opaque ground reads the same and costs a fraction. */}
      <div className="sticky bottom-0 -mx-4 mt-2 border-t border-border/70 bg-background/92 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-[8px] supports-[backdrop-filter]:bg-background/80 sm:-mx-6 sm:px-6">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
          className="rounded-2xl border border-border bg-card p-2 shadow-soft transition-colors focus-within:border-primary/40"
        >
          <label htmlFor="chat-input" className="sr-only">
            {t("chat.placeholder")}
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              // Hindi and other IMEs use Enter to commit a word mid-composition.
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            placeholder={t("chat.typePlaceholder")}
            className="max-h-40 min-h-[44px] w-full resize-none bg-transparent px-2 py-2 text-[14px] leading-6 text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <div className="flex items-center justify-between gap-2 px-1 pb-0.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void toggleMic()}
                disabled={sending || transcribing}
                aria-pressed={listening}
                aria-label={listening ? t("chat.stop") : t("chat.voiceHint")}
                title={t("chat.voiceHint")}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] transition-colors disabled:opacity-50",
                  listening
                    ? "bg-data-emergency/10 text-data-emergency"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {transcribing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : listening ? (
                  <Square className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Mic className="h-4 w-4" strokeWidth={1.8} />
                )}
                <span className="hidden sm:inline">
                  {listening ? t("chat.stop") : transcribing ? t("common.loading") : t("chat.voice")}
                </span>
              </button>
              {lastAssistant && !sending ? (
                <button
                  type="button"
                  onClick={() => void speak(lastAssistant)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={speakingId ? t("chat.stop") : t("chat.speak")}
                  title={speakingId ? t("chat.stop") : t("chat.speak")}
                >
                  {speakingId ? (
                    <VolumeX className="h-4 w-4" strokeWidth={1.8} />
                  ) : (
                    <Volume2 className="h-4 w-4" strokeWidth={1.8} />
                  )}
                </button>
              ) : null}
              {listening ? (
                <span className="inline-flex items-center gap-1 text-[10.5px] text-data-emergency">
                  <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-data-emergency" />
                  {t("chat.listening")}
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden text-[10px] text-muted-foreground/70 sm:inline">
                {t("chat.enterHint")}
              </span>
              <Button
                type="submit"
                size="icon"
                disabled={!input.trim() || sending}
                className="h-9 w-9 shrink-0"
                aria-label={t("common.send")}
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" strokeWidth={2} />
                )}
              </Button>
            </div>
          </div>
        </form>
        <p className="mt-2 text-center text-[10.5px] leading-4 text-muted-foreground">
          {t("chat.disclaimer")}
        </p>
      </div>

      <VoiceCall
        open={callOpen}
        onClose={() => setCallOpen(false)}
        conversationId={conversationId}
        onConversation={(id) => {
          setConversationId(id);
          if (user) window.history.replaceState(null, "", `/chat/${id}`);
        }}
      />
    </div>
  );
}
