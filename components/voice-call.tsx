"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useId } from "react";
import { createPortal } from "react-dom";
import { Loader2, Mic, MicOff, PhoneOff, Send, Volume2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  cancelDeviceVoice,
  createVoiceMeter,
  getRecognitionCtor,
  hasDeviceVoice,
  readTranscript,
  speakOnDevice,
  speechLang,
  type SpeechRecognitionLike,
  type VoiceMeter,
} from "@/lib/voice/speech";
import { UtterancePlayer } from "@/lib/voice/player";
import { SourceList } from "@/components/source-list";
import type { EmergencyPayload, Source } from "@/lib/types";

type CallState = "idle" | "connecting" | "listening" | "thinking" | "speaking";

export type CallTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  emergency?: EmergencyPayload | null;
  sources?: Source[];
};

type CallResponse = {
  reply: string;
  chunks: string[];
  emergency: EmergencyPayload | null;
  sources: Source[];
  degraded: boolean;
  conversationId: string | null;
  notice: string | null;
};

/** Mic level above which we treat the line as "someone is talking". */
const SPEECH_LEVEL = 0.035;
/** Higher bar to interrupt the assistant, so its own voice cannot do it. */
const BARGE_LEVEL = 0.1;
/** Silence after speech that ends a turn. */
const END_OF_TURN_MS = 900;
/** Sustained loudness needed before we accept a barge-in. */
const BARGE_SUSTAIN_MS = 320;
/**
 * If a "listening" turn produces no signal at all — no transcript, no
 * microphone level above the noise floor — for this long, something is
 * actually broken (a dead SpeechRecognition implementation, a muted input
 * device the OS never reports, a permission quirk), not just a thinking
 * pause. Revealing the typed fallback at that point is what keeps the call
 * usable instead of silently stuck.
 */
const SILENCE_WATCHDOG_MS = 10_000;

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `t-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * A spoken conversation with MediAI.
 *
 * The whole path is free at the volumes this app runs at: the browser's own
 * recogniser transcribes (falling back to a server Whisper leg where the
 * browser has none), the existing model cascade answers, and a cascade of free
 * speech services reads the answer back — ending at the device's own voice,
 * which always works and costs nothing.
 *
 * Turn-taking is the hard part, and it is handled in three places:
 *  - end of turn: the recogniser's final result plus ~0.9 s of quiet;
 *  - barge-in: sustained loudness while the assistant is speaking, with echo
 *    cancellation on so the assistant cannot interrupt itself;
 *  - a visible Interrupt control, because acoustics vary and the automatic
 *    path must never be the only way out.
 */
export function VoiceCall({
  open,
  onClose,
  conversationId = null,
  onConversation,
}: {
  open: boolean;
  onClose: () => void;
  conversationId?: string | null;
  onConversation?: (id: string) => void;
}) {
  const { t, locale } = useI18n();

  const [state, setState] = useState<CallState>("idle");
  const [turns, setTurns] = useState<CallTurn[]>([]);
  const [interim, setInterim] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [typedFallback, setTypedFallback] = useState(false);
  const [typed, setTyped] = useState("");
  const [usingDeviceVoice, setUsingDeviceVoice] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const meterRef = useRef<VoiceMeter | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const playerRef = useRef<UtterancePlayer | null>(null);
  const tickRef = useRef<number | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();

  const stateRef = useRef<CallState>("idle");
  const finalTextRef = useRef("");
  /**
   * The latest interim transcript, mirrored outside React state so the
   * heartbeat's setInterval closure can always read the current value
   * instead of a stale one captured when the effect was created.
   *
   * Several real Android and in-app browsers run SpeechRecognition in
   * `continuous` mode but never mark a single result `isFinal: true` for an
   * entire turn — Chrome desktop usually does, many WebView-based browsers
   * do not. Gating a submission on `finalTextRef` alone means a turn on one
   * of those browsers never submits at all: the words appear on screen as
   * interim text and then silently sit there forever. Falling back to this
   * once the caller has gone quiet is what makes the call work on both.
   */
  const interimTextRef = useRef("");
  const lastVoiceAtRef = useRef(0);
  const listeningSinceRef = useRef(0);
  const watchdogFiredRef = useRef(false);
  /**
   * Set once the browser's own recognition engine has gone a full watchdog
   * window without transcribing a single word. The browser doesn't expose
   * "my cloud speech endpoint is actually dead" as an event, so this is
   * inferred rather than detected directly — but once inferred for this
   * call, every later turn skips straight to the server recorder instead of
   * paying the same silent 10-second wait again.
   */
  const recognitionDeadRef = useRef(false);
  const loudSinceRef = useRef(0);
  const mutedRef = useRef(false);
  const convRef = useRef<string | null>(conversationId);
  const historyRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const busyRef = useRef(false);
  const liveRef = useRef(false);

  const lang = useMemo(() => speechLang(locale), [locale]);

  const setCallState = useCallback((next: CallState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    mutedRef.current = muted;
    const track = streamRef.current?.getAudioTracks()[0];
    if (track) track.enabled = !muted;
  }, [muted]);

  useEffect(() => {
    convRef.current = conversationId;
  }, [conversationId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns.length, interim]);

  /* ---------------------------------------------------------------- *
   * Speaking
   * ---------------------------------------------------------------- */

  const getPlayer = useCallback((): UtterancePlayer => {
    if (playerRef.current) return playerRef.current;
    playerRef.current = new UtterancePlayer({
      fetchAudio: async (text, signal) => {
        try {
          const res = await fetch("/api/voice/speak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, locale, mode: "call" }),
            signal,
          });
          if (!res.ok) return null;
          if (!res.headers.get("content-type")?.startsWith("audio/")) return null;
          return await res.blob();
        } catch {
          return null;
        }
      },
      speakOnDevice: (text) => speakOnDevice(text, lang),
      cancelDeviceVoice,
      onDeviceFallback: () => setUsingDeviceVoice(true),
    });
    return playerRef.current;
  }, [lang, locale]);

  // The player closes over the locale, so it is rebuilt when that changes.
  useEffect(() => {
    playerRef.current?.stop();
    playerRef.current = null;
  }, [locale]);

  /* ---------------------------------------------------------------- *
   * Listening
   * ---------------------------------------------------------------- */

  const startRecognition = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor || recognitionRef.current) return Boolean(Ctor);

    try {
      const recognition = new Ctor();
      recognition.lang = lang;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        if (mutedRef.current) return;
        const { text, final } = readTranscript(event);
        if (!text) return;
        lastVoiceAtRef.current = Date.now();
        if (final) {
          finalTextRef.current = `${finalTextRef.current} ${text}`.trim();
          interimTextRef.current = "";
          setInterim("");
        } else {
          interimTextRef.current = text;
          setInterim(text);
        }
      };

      recognition.onerror = (event) => {
        // "no-speech" and "aborted" are routine during a call.
        if (event.error && !["no-speech", "aborted", "audio-capture"].includes(event.error)) {
          console.warn("[call] recognition", event.error);
        }
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          liveRef.current = false;
          setError(t("call.micDenied"));
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        // The engine stops itself every so often; keep the line open.
        if (liveRef.current && stateRef.current === "listening") {
          window.setTimeout(() => {
            if (liveRef.current && stateRef.current === "listening") startRecognition();
          }, 120);
        }
      };

      recognition.onstart = null;
      recognitionRef.current = recognition;
      recognition.start();
      return true;
    } catch {
      recognitionRef.current = null;
      return false;
    }
  }, [lang, t]);

  const stopRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    try {
      recognition.onend = null;
      recognition.onresult = null;
      recognition.abort();
    } catch {
      /* already stopped */
    }
  }, []);

  /** Whisper path: record until the caller stops talking, then transcribe. */
  const startRecorder = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || recorderRef.current) return;
    try {
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        recorderRef.current = null;
        if (blob.size < 2_000 || !liveRef.current) return;

        try {
          const form = new FormData();
          form.append("audio", blob, "turn.webm");
          form.append("language", lang.slice(0, 2));
          const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
          const data = (await res.json().catch(() => ({}))) as {
            available?: boolean;
            transcript?: string | null;
          };
          if (data.available && data.transcript?.trim()) {
            finalTextRef.current = data.transcript.trim();
            void submitTurn();
          } else {
            setTypedFallback(true);
            setNotice(t("call.sttUnavailable"));
          }
        } catch {
          setTypedFallback(true);
          setNotice(t("call.sttUnavailable"));
        }
      };
      recorderRef.current = recorder;
      recorder.start();
    } catch {
      setTypedFallback(true);
      setNotice(t("call.sttUnavailable"));
    }
    // submitTurn is defined below and is stable via refs; see the eslint note.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, t]);

  const stopRecorder = useCallback((discard: boolean) => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (discard) {
      recorder.onstop = null;
      recorderRef.current = null;
      chunksRef.current = [];
    }
    try {
      if (recorder.state === "recording") recorder.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  /* ---------------------------------------------------------------- *
   * A turn
   * ---------------------------------------------------------------- */

  const submitTurn = useCallback(
    async (override?: string) => {
      const transcript = (override ?? (finalTextRef.current || interimTextRef.current)).trim();
      finalTextRef.current = "";
      interimTextRef.current = "";
      setInterim("");
      if (!transcript || busyRef.current) return;

      busyRef.current = true;
      stopRecognition();
      stopRecorder(true);
      setCallState("thinking");
      setError(null);

      const userTurn: CallTurn = { id: uid(), role: "user", text: transcript };
      setTurns((current) => [...current, userTurn]);

      try {
        const res = await fetch("/api/voice/call", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript,
            locale,
            conversationId: convRef.current ?? undefined,
            history: historyRef.current.slice(-6),
          }),
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error || t("call.turnFailed"));
          busyRef.current = false;
          if (liveRef.current) resumeListening();
          return;
        }

        const payload = (await res.json()) as CallResponse;
        if (payload.conversationId && payload.conversationId !== convRef.current) {
          convRef.current = payload.conversationId;
          onConversation?.(payload.conversationId);
        }

        historyRef.current = [
          ...historyRef.current,
          { role: "user" as const, content: transcript },
          { role: "assistant" as const, content: payload.reply },
        ].slice(-12);

        setTurns((current) => [
          ...current,
          {
            id: uid(),
            role: "assistant",
            text: payload.reply,
            emergency: payload.emergency,
            sources: payload.sources,
          },
        ]);
        if (payload.notice) setNotice(payload.notice);

        busyRef.current = false;
        if (!liveRef.current) return;

        setCallState("speaking");
        loudSinceRef.current = 0;
        await getPlayer().play(payload.chunks.length ? payload.chunks : [payload.reply]);
        if (liveRef.current) resumeListening();
      } catch {
        setError(t("call.turnFailed"));
        busyRef.current = false;
        if (liveRef.current) resumeListening();
      }
    },
    // resumeListening is declared after this; both are referenced through refs
    // at call time, so the dependency list stays honest without a cycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, onConversation, setCallState, stopRecognition, stopRecorder, t, getPlayer]
  );

  const submitRef = useRef(submitTurn);
  useEffect(() => {
    submitRef.current = submitTurn;
  }, [submitTurn]);

  const resumeListening = useCallback(() => {
    if (!liveRef.current) return;
    finalTextRef.current = "";
    interimTextRef.current = "";
    lastVoiceAtRef.current = 0;
    loudSinceRef.current = 0;
    listeningSinceRef.current = Date.now();
    watchdogFiredRef.current = false;
    setInterim("");
    setCallState("listening");
    // Once this call has proven the browser's own recognition dead, every
    // later turn goes straight to the server recorder — paying the silent
    // watchdog wait again each turn would make the call unusable.
    if (recognitionDeadRef.current || !startRecognition()) startRecorder();
  }, [setCallState, startRecognition, startRecorder]);

  const resumeRef = useRef(resumeListening);
  useEffect(() => {
    resumeRef.current = resumeListening;
  }, [resumeListening]);

  const interrupt = useCallback(() => {
    playerRef.current?.stop();
    resumeRef.current();
  }, []);

  /* ---------------------------------------------------------------- *
   * The 60 ms heartbeat: level ring, end of turn, barge-in
   * ---------------------------------------------------------------- */

  useEffect(() => {
    if (state === "idle") return undefined;

    const animate = !reducedMotion();
    const timer = window.setInterval(() => {
      const level = meterRef.current?.level() ?? 0;

      if (animate && ringRef.current) {
        const scale = 1 + Math.min(level * 3.2, 0.42);
        ringRef.current.style.transform = `scale(${scale.toFixed(3)})`;
        ringRef.current.style.opacity = String(0.25 + Math.min(level * 2.4, 0.5));
      }

      const now = Date.now();
      const current = stateRef.current;

      if (current === "listening" && !mutedRef.current) {
        if (level > SPEECH_LEVEL) lastVoiceAtRef.current = now;

        // A final result is preferred, but several real mobile browsers run
        // continuous recognition and never mark one `isFinal` for an entire
        // turn — falling back to the interim transcript is what lets a turn
        // end at all on those browsers, rather than sitting on screen forever.
        const hasWords =
          finalTextRef.current.trim().length > 0 || interimTextRef.current.trim().length > 0;
        const quietFor = lastVoiceAtRef.current ? now - lastVoiceAtRef.current : 0;

        if (hasWords && quietFor > END_OF_TURN_MS) {
          void submitRef.current();
        } else if (!hasWords && recorderRef.current && lastVoiceAtRef.current && quietFor > END_OF_TURN_MS) {
          // Whisper path: the clip is only worth sending once speech was heard.
          stopRecorder(false);
        } else if (
          !watchdogFiredRef.current &&
          !hasWords &&
          listeningSinceRef.current &&
          now - listeningSinceRef.current > SILENCE_WATCHDOG_MS
        ) {
          // No word has been transcribed since this turn started listening —
          // whether or not the microphone picked up sound. The earlier version
          // of this check only fired when the mic heard literal silence, which
          // missed the far more common failure: the caller is audibly talking
          // (the level meter sees it, lastVoiceAtRef keeps moving) but the
          // recognition engine itself never returns a single result — a dead
          // cloud-speech connection, a throttled endpoint, a browser quirk —
          // and the call sits on "Listening" forever with nothing to show for
          // it. Watching for "no words", not "no sound", is what actually
          // bounds how long a caller can be stuck.
          watchdogFiredRef.current = true;
          if (!recognitionDeadRef.current && recognitionRef.current && window.MediaRecorder) {
            // The browser's own recognition claims to be running but has not
            // transcribed a single word in the full watchdog window — treat
            // it as dead for the rest of this call and fall back to
            // recording each turn and transcribing it server-side (Groq
            // Whisper), which never touches the browser's own cloud-speech
            // path at all. This is what lets voice input keep actually
            // working instead of only offering a typed escape hatch.
            recognitionDeadRef.current = true;
            stopRecognition();
            lastVoiceAtRef.current = 0;
            listeningSinceRef.current = now;
            watchdogFiredRef.current = false;
            setNotice(t("call.usingServerStt"));
            startRecorder();
          } else {
            setTypedFallback(true);
            setNotice(t("call.noSpeechHeard"));
          }
        }
      }

      if (current === "speaking" && !mutedRef.current) {
        if (level > BARGE_LEVEL) {
          if (!loudSinceRef.current) loudSinceRef.current = now;
          if (now - loudSinceRef.current > BARGE_SUSTAIN_MS) {
            loudSinceRef.current = 0;
            interrupt();
          }
        } else {
          loudSinceRef.current = 0;
        }
      }
    }, 60);

    tickRef.current = timer;
    return () => {
      window.clearInterval(timer);
      tickRef.current = null;
    };
  }, [state, interrupt, stopRecorder, stopRecognition, startRecorder, t]);

  /* ---------------------------------------------------------------- *
   * Start and end
   * ---------------------------------------------------------------- */

  const hangUp = useCallback(() => {
    liveRef.current = false;
    busyRef.current = false;
    playerRef.current?.stop();
    stopRecognition();
    stopRecorder(true);
    meterRef.current?.stop();
    meterRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    finalTextRef.current = "";
    interimTextRef.current = "";
    setInterim("");
    setCallState("idle");
  }, [setCallState, stopRecognition, stopRecorder]);

  const startCall = useCallback(async () => {
    setError(null);
    setNotice(null);
    setUsingDeviceVoice(false);
    setTypedFallback(false);
    setCallState("connecting");
    // Each call gets a fresh chance at live recognition — the earlier
    // failure may have been a transient network blip, not a permanent one.
    recognitionDeadRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setTypedFallback(true);
      setError(t("call.micUnsupported"));
      setCallState("listening");
      liveRef.current = true;
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          // Echo cancellation is what makes barge-in detection possible at all:
          // without it the assistant's own voice reaches the analyser.
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      meterRef.current = createVoiceMeter(stream);
      liveRef.current = true;

      if (!getRecognitionCtor() && !window.MediaRecorder) {
        setTypedFallback(true);
        setNotice(t("call.sttUnavailable"));
      }

      resumeRef.current();
    } catch (err) {
      liveRef.current = false;
      const denied = err instanceof Error && /NotAllowed|Permission/i.test(err.name + err.message);
      setError(denied ? t("call.micDenied") : t("call.micUnsupported"));
      setTypedFallback(true);
      setCallState("idle");
    }
  }, [setCallState, t]);

  // Hanging up when the panel closes, and on unmount, is what guarantees the
  // microphone light goes out.
  useEffect(() => {
    if (!open && stateRef.current !== "idle") hangUp();
  }, [open, hangUp]);

  useEffect(() => () => hangUp(), [hangUp]);

  // A voice call is a full-screen modal: the page behind it must not scroll,
  // and it must not be reachable by Tab either, which `aria-hidden` alone does
  // not stop — `inert` is what actually removes it from the tab order.
  useEffect(() => {
    if (!open) return undefined;

    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";

    const main = document.getElementById("main");
    const header = document.querySelector("header");
    const toInert = [main, header].filter((el): el is HTMLElement => el !== null);
    for (const el of toInert) el.inert = true;

    return () => {
      body.style.overflow = previousOverflow;
      for (const el of toInert) el.inert = false;
    };
  }, [open]);

  // Focus lands inside the dialog as soon as it opens, and Tab never escapes
  // it — the two halves of a standard modal focus trap.
  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        hangUp();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const root = dialogRef.current;
      if (!root) return;
      const focusable = root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      // Give the trigger its focus back so keyboard users land where they were.
      previouslyFocused?.focus?.();
    };
  }, [open, hangUp, onClose]);

  if (!open) return null;

  const statusLabel =
    state === "connecting"
      ? t("call.connecting")
      : state === "listening"
        ? muted
          ? t("call.muted")
          : t("call.listening")
        : state === "thinking"
          ? t("call.thinking")
          : state === "speaking"
            ? t("call.speaking")
            : t("call.ready");

  const live = state !== "idle";

  // A portal to the body, not a child of the component tree rendered inside
  // <main>: the body-scroll-lock effect marks #main and <header> inert while
  // a call is open, and inert cascades to every descendant. Rendered in
  // place, the dialog would have made itself unreachable the instant it
  // opened — no click, no focus, nothing — which is exactly what happened
  // before this fix.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 backdrop-blur-sm sm:items-center"
      // Closing on a backdrop click is expected modal behaviour; the dialog
      // itself stops the click before it reaches here.
      onClick={() => {
        hangUp();
        onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className="flex h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-soft sm:h-[640px] sm:rounded-3xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p id={titleId} className="text-[14px] font-semibold text-foreground">
              {t("call.title")}
            </p>
            <p className="mt-0.5 truncate text-[12px] text-muted-foreground" aria-live="polite">
              {statusLabel}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => {
              hangUp();
              onClose();
            }}
            aria-label={t("common.close")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex flex-col items-center gap-3 border-b border-border/70 px-5 py-6">
          <div className="relative flex h-24 w-24 items-center justify-center">
            <span
              ref={ringRef}
              aria-hidden
              className={cn(
                "absolute inset-0 rounded-full bg-primary/20",
                // The heartbeat only writes to this element's style while the
                // call is live (state !== "idle"); parking the hint while idle
                // would promote a layer for something that never moves.
                live && "will-change-transform",
                reducedMotion() ? "" : "transition-[transform,opacity] duration-75 ease-out"
              )}
            />
            <span
              className={cn(
                "relative flex h-16 w-16 items-center justify-center rounded-full border border-border bg-background text-primary",
                state === "thinking" && "animate-pulse-soft"
              )}
            >
              {state === "thinking" ? (
                <Loader2 className="h-6 w-6 animate-spin" strokeWidth={1.8} />
              ) : state === "speaking" ? (
                <Volume2 className="h-6 w-6" strokeWidth={1.8} />
              ) : muted ? (
                <MicOff className="h-6 w-6" strokeWidth={1.8} />
              ) : (
                <Mic className="h-6 w-6" strokeWidth={1.8} />
              )}
            </span>
          </div>

          {!live ? (
            <>
              <p className="max-w-xs text-center text-[12.5px] leading-5 text-muted-foreground">
                {t("call.hint")}
              </p>
              <Button type="button" onClick={() => void startCall()} className="mt-1 gap-2">
                <Mic className="h-4 w-4" />
                {t("call.start")}
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMuted((value) => !value)}
                aria-pressed={muted}
                className="gap-1.5"
              >
                {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {muted ? t("call.unmute") : t("call.mute")}
              </Button>
              {state === "speaking" ? (
                <Button type="button" variant="outline" size="sm" onClick={interrupt}>
                  {t("call.interrupt")}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={hangUp}
                className="gap-1.5"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                {t("call.end")}
              </Button>
            </div>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {turns.length === 0 && !interim ? (
            <p className="pt-6 text-center text-[12.5px] leading-6 text-muted-foreground">
              {t("call.empty")}
            </p>
          ) : null}

          {turns.map((turn) =>
            turn.role === "user" ? (
              <p
                key={turn.id}
                className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-[13px] leading-6 text-primary-foreground"
              >
                {turn.text}
              </p>
            ) : (
              <div key={turn.id} className="max-w-[90%] space-y-2">
                {turn.emergency ? (
                  <div role="alert" className="rounded-xl border border-data-emergency/35 bg-data-emergency/[0.07] p-3">
                    <p className="text-[12.5px] font-semibold text-data-emergency">
                      {turn.emergency.title}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <a
                        href="tel:112"
                        className="inline-flex h-8 items-center rounded-full bg-data-emergency px-3 text-[12px] font-medium text-white dark:text-neutral-950"
                      >
                        {t("common.call112")}
                      </a>
                      {turn.emergency.crisis ? (
                        <a
                          href="tel:14416"
                          className="inline-flex h-8 items-center rounded-full border border-data-emergency/40 px-3 text-[12px] font-medium text-data-emergency"
                        >
                          {t("emergency.mentalHealth")}
                        </a>
                      ) : null}
                      {turn.emergency.flags.map((flag) => (
                        <Badge key={flag} variant="danger">
                          {flag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
                <p className="rounded-2xl rounded-bl-md bg-muted/60 px-3.5 py-2 text-[13px] leading-6 text-foreground/90">
                  {turn.text}
                </p>
                {turn.sources?.length ? (
                  <div className="pl-1">
                    <p className="eyebrow">{t("chat.sourcesUsed")}</p>
                    <SourceList sources={turn.sources} compact className="mt-1.5" />
                  </div>
                ) : null}
              </div>
            )
          )}

          {interim ? (
            <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md border border-dashed border-primary/40 px-3.5 py-2 text-[13px] leading-6 text-muted-foreground">
              {interim}
            </p>
          ) : null}
        </div>

        {error ? (
          <p className="mx-5 mb-2 rounded-xl border border-data-emergency/25 bg-data-emergency/[0.06] px-3 py-2 text-[12px] leading-5 text-foreground/85">
            {error}
          </p>
        ) : null}
        {notice && !error ? (
          <p className="mx-5 mb-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-[11.5px] leading-5 text-muted-foreground">
            {notice}
          </p>
        ) : null}
        {usingDeviceVoice ? (
          <p className="mx-5 mb-2 text-[11px] leading-4 text-muted-foreground">
            {t("call.deviceVoice")}
          </p>
        ) : null}

        {typedFallback ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const text = typed.trim();
              if (!text) return;
              setTyped("");
              liveRef.current = true;
              void submitRef.current(text);
            }}
            className="flex items-center gap-2 border-t border-border px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
          >
            <label htmlFor="call-typed" className="sr-only">
              {t("call.typeInstead")}
            </label>
            <input
              id="call-typed"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={t("call.typeInstead")}
              className="h-10 flex-1 rounded-xl border border-input bg-background px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-primary/50"
            />
            <Button type="submit" size="icon" disabled={!typed.trim()} aria-label={t("common.send")}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        ) : null}

        <p
          className={cn(
            "border-t border-border px-5 pt-2.5 text-center text-[10.5px] leading-4 text-muted-foreground",
            typedFallback ? "pb-2.5" : "pb-[max(0.625rem,env(safe-area-inset-bottom))]"
          )}
        >
          {hasDeviceVoice() || live ? t("chat.disclaimer") : t("call.unsupported")}
        </p>
      </div>
    </div>,
    document.body
  );
}
