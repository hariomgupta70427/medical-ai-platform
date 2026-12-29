/**
 * Plays a reply as a sequence of utterances, fetching ahead so the caller
 * hears sentence two while sentence three is still being synthesised.
 *
 * Framework-free on purpose: the ordering and cancellation rules here are the
 * part most likely to go wrong, and they are easier to reason about outside a
 * component's render cycle.
 */

export type PlayerHooks = {
  /** Returns audio for one utterance, or null to use the device voice. */
  fetchAudio: (text: string, signal: AbortSignal) => Promise<Blob | null>;
  /** Device synthesiser. Must resolve even on failure. */
  speakOnDevice: (text: string) => Promise<void>;
  cancelDeviceVoice: () => void;
  /** Called as each utterance starts, with its index. */
  onUtterance?: (index: number, text: string) => void;
  /** Called once if any utterance had to use the device voice. */
  onDeviceFallback?: () => void;
};

export class UtterancePlayer {
  private hooks: PlayerHooks;
  private audio: HTMLAudioElement | null = null;
  private urls = new Set<string>();
  private controller: AbortController | null = null;
  private run = 0;

  constructor(hooks: PlayerHooks) {
    this.hooks = hooks;
  }

  /** True while a reply is being spoken. */
  get speaking(): boolean {
    return this.controller !== null;
  }

  /**
   * Speaks every chunk in order. Resolves when the last one finishes, or
   * immediately if a newer `play` or a `stop` supersedes this one.
   */
  async play(chunks: string[]): Promise<void> {
    this.stop();
    const run = ++this.run;
    const controller = new AbortController();
    this.controller = controller;

    const alive = () => run === this.run && !controller.signal.aborted;

    try {
      // Two in flight: enough to hide synthesis latency, few enough that
      // interrupting does not waste a queue of requests.
      const pending = new Map<number, Promise<Blob | null>>();
      const request = (index: number) => {
        if (index >= chunks.length || pending.has(index)) return;
        const text = chunks[index]!;
        pending.set(
          index,
          this.hooks.fetchAudio(text, controller.signal).catch(() => null)
        );
      };

      request(0);
      request(1);

      let usedDevice = false;

      for (let i = 0; i < chunks.length; i += 1) {
        if (!alive()) return;
        const text = chunks[i]!;
        request(i + 2);

        const blob = await (pending.get(i) ?? Promise.resolve(null));
        if (!alive()) return;

        this.hooks.onUtterance?.(i, text);

        if (blob) {
          await this.playBlob(blob, controller, run);
        } else {
          usedDevice = true;
          await this.hooks.speakOnDevice(text);
        }
      }

      if (usedDevice && alive()) this.hooks.onDeviceFallback?.();
    } finally {
      if (run === this.run) this.controller = null;
      this.revokeAll();
    }
  }

  private playBlob(blob: Blob, controller: AbortController, run: number): Promise<void> {
    return new Promise((resolve) => {
      let url: string;
      try {
        url = URL.createObjectURL(blob);
      } catch {
        return resolve();
      }
      this.urls.add(url);

      const audio = new Audio(url);
      audio.preload = "auto";
      this.audio = audio;

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        if (this.audio === audio) this.audio = null;
        this.revoke(url);
        resolve();
      };

      audio.onended = finish;
      audio.onerror = finish;
      controller.signal.addEventListener(
        "abort",
        () => {
          try {
            audio.pause();
          } catch {
            /* not started */
          }
          finish();
        },
        { once: true }
      );

      void audio.play().catch(() => {
        // Autoplay blocked, or the element was torn down mid-start.
        if (run === this.run) finish();
      });
    });
  }

  /** Stops immediately and abandons anything queued or in flight. */
  stop(): void {
    this.run += 1;
    this.controller?.abort();
    this.controller = null;
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        /* not started */
      }
      this.audio = null;
    }
    this.hooks.cancelDeviceVoice();
    this.revokeAll();
  }

  private revoke(url: string): void {
    if (!this.urls.delete(url)) return;
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* already revoked */
    }
  }

  private revokeAll(): void {
    for (const url of Array.from(this.urls)) this.revoke(url);
  }
}
