/**
 * Browser-side speech helpers.
 *
 * Deliberately framework-free so the turn-taking logic can be reasoned about
 * (and tested) without a React tree. Nothing here throws: every capability is
 * optional, and a missing one degrades to the next path rather than breaking
 * the call.
 */

import type { Locale } from "@/lib/i18n";

/* ------------------------------------------------------------------ *
 * Speech recognition (free, on-device or vendor-hosted by the browser)
 * ------------------------------------------------------------------ */

export type SpeechResultLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: { isFinal: boolean; 0: { transcript: string } };
  };
};

export type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechResultLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** BCP-47 tag for recognition and for the device's own synthesiser. */
export function speechLang(locale: Locale): string {
  // Hinglish is spoken Hindi written in Latin script; hi-IN recognises it far
  // better than en-IN does, and en-IN reads Latin-script Hindi acceptably.
  return locale === "en" ? "en-IN" : "hi-IN";
}

/** Reads the transcript out of a recognition event without assuming its shape. */
export function readTranscript(event: SpeechResultLike): { text: string; final: boolean } {
  let text = "";
  let final = false;
  const results = event.results;
  for (let i = event.resultIndex; i < results.length; i += 1) {
    const result = results[i];
    if (!result) continue;
    text += result[0]?.transcript ?? "";
    if (result.isFinal) final = true;
  }
  return { text: text.trim(), final };
}

/* ------------------------------------------------------------------ *
 * Voice activity, for end-of-turn and barge-in
 * ------------------------------------------------------------------ */

/** Root-mean-square level of a time-domain buffer, 0..1. */
export function rms(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const centred = (samples[i]! - 128) / 128;
    sum += centred * centred;
  }
  return Math.sqrt(sum / samples.length);
}

export type VoiceMeter = {
  /** Current level, 0..1, smoothed. */
  level: () => number;
  stop: () => void;
};

/**
 * Watches microphone loudness on a cheap interval rather than a rAF loop, so
 * it keeps running when the tab is in the background and costs nothing
 * measurable when it is not.
 */
export function createVoiceMeter(stream: MediaStream, intervalMs = 60): VoiceMeter {
  const AudioCtor =
    typeof window === "undefined"
      ? undefined
      : window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtor) return { level: () => 0, stop: () => undefined };

  const context = new AudioCtor();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.6;
  source.connect(analyser);

  const buffer = new Uint8Array(analyser.fftSize);
  let smoothed = 0;

  const timer = window.setInterval(() => {
    analyser.getByteTimeDomainData(buffer);
    const next = rms(buffer);
    // Rise fast so speech registers immediately, fall slowly so a gap between
    // words is not mistaken for the end of a sentence.
    smoothed = next > smoothed ? next : smoothed * 0.82 + next * 0.18;
  }, intervalMs);

  return {
    level: () => smoothed,
    stop: () => {
      window.clearInterval(timer);
      try {
        source.disconnect();
        analyser.disconnect();
      } catch {
        /* already torn down */
      }
      void context.close().catch(() => undefined);
    },
  };
}

/* ------------------------------------------------------------------ *
 * Device speech synthesis — the always-available last resort
 * ------------------------------------------------------------------ */

export function hasDeviceVoice(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Picks the most natural installed voice for a language, if there is one. */
export function pickDeviceVoice(lang: string): SpeechSynthesisVoice | null {
  if (!hasDeviceVoice()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const base = lang.split("-")[0]!.toLowerCase();
  const exact = voices.filter((v) => v.lang.toLowerCase() === lang.toLowerCase());
  const sameLanguage = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const pool = exact.length ? exact : sameLanguage;
  if (!pool.length) return null;

  // Vendor "natural"/"neural" voices are markedly better than the default
  // formant ones where they exist (Edge and recent Android ship them).
  const nicer = pool.find((v) => /natural|neural|online|enhanced|premium/i.test(v.name));
  return nicer ?? pool[0]!;
}

/** Speaks through the device, resolving when it finishes or fails. */
export function speakOnDevice(text: string, lang: string): Promise<void> {
  return new Promise((resolve) => {
    if (!hasDeviceVoice() || !text.trim()) return resolve();
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      const voice = pickDeviceVoice(lang);
      if (voice) utterance.voice = voice;
      utterance.rate = 1;
      utterance.pitch = 1;
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      utterance.onend = done;
      utterance.onerror = done;
      // Some engines never fire onend for short clips; do not hang the queue.
      window.setTimeout(done, Math.min(30_000, 1_800 + text.length * 90));
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

export function cancelDeviceVoice(): void {
  if (hasDeviceVoice()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* nothing playing */
    }
  }
}
