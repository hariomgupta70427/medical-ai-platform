/**
 * Pure text shaping for speech. Kept apart from the provider cascade so it can
 * be imported — and tested — without pulling in a database client.
 */

const MAX_CHARS = 600;

/** Strips anything that should not be read out loud. */
export function cleanForSpeech(text: string): string {
  return (
    text
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/\[(\d+)\]/g, "")
      .replace(/https?:\/\/\S+/g, "")
      // List markers, while the line breaks that identify them still exist. A
      // hyphen inside a word is left alone: "co-trimoxazole" is one word.
      .replace(/^[ \t]*[-–—*•·]+[ \t]+/gm, "")
      .replace(/[*_#`>|]/g, "")
      .replace(/[•·]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_CHARS)
  );
}

export type SplitOptions = {
  /** An opener shorter than this is joined to the next sentence. */
  openerMinChars?: number;
  /** Upper bound for every utterance after the first. */
  maxChars?: number;
};

/**
 * Splits an answer into utterances a voice can start speaking immediately.
 *
 * The first utterance is the first sentence and nothing more, because
 * synthesis time scales with length: a one-sentence opener comes back in about
 * a second where a paragraph takes three or four, and the caller hears a reply
 * while the rest is still being made. The one exception is an opener too short
 * to be worth a request of its own ("Haan." / "Yes."), which is joined to what
 * follows.
 */
export function splitForSpeech(text: string, options: SplitOptions = {}): string[] {
  const { openerMinChars = 20, maxChars = 240 } = options;

  const clean = cleanForSpeech(text);
  if (!clean) return [];

  // The Devanagari danda, Latin sentence enders and newlines all end an utterance.
  const sentences = clean
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = "";

  for (const sentence of sentences) {
    if (!buffer) {
      buffer = sentence;
    } else if (`${buffer} ${sentence}`.length <= maxChars) {
      buffer = `${buffer} ${sentence}`;
    } else {
      chunks.push(buffer);
      buffer = sentence;
    }

    // Close the first utterance as soon as it is long enough to be worth
    // sending on its own; close later ones only when they are full.
    const done = chunks.length === 0 ? buffer.length >= openerMinChars : buffer.length >= maxChars;
    if (done) {
      chunks.push(buffer);
      buffer = "";
    }
  }
  if (buffer) chunks.push(buffer);

  // A single runaway sentence with no terminator still has to break somewhere.
  const out: string[] = [];
  for (const chunk of chunks) {
    if (chunk.length <= maxChars + 80) {
      out.push(chunk);
      continue;
    }
    for (const piece of chunk.match(new RegExp(`[\\s\\S]{1,${maxChars}}(\\s|$)`, "g")) ?? [chunk]) {
      const trimmed = piece.trim();
      if (trimmed) out.push(trimmed);
    }
  }

  // A very long answer is capped: the model is told to be brief, and a caller
  // who gets twelve utterances has already stopped listening.
  return out.slice(0, 12);
}
