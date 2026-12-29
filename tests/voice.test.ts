import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cleanForSpeech, splitForSpeech } from "@/lib/voice/text";
import { rms, readTranscript, speechLang, type SpeechResultLike } from "@/lib/voice/speech";

describe("cleanForSpeech", () => {
  it("removes anything a listener should not hear", () => {
    const out = cleanForSpeech(
      "**Paracetamol** is safe [1]. See https://example.com/x for more.\n\n- Keep it under 4 g"
    );
    assert.ok(!out.includes("*"), out);
    assert.ok(!out.includes("["), out);
    assert.ok(!out.includes("http"), out);
    assert.ok(!out.includes("- "), out);
    assert.match(out, /Paracetamol is safe/);
    assert.match(out, /Keep it under 4 g/);
  });

  it("keeps a hyphen inside a word", () => {
    assert.match(cleanForSpeech("Co-trimoxazole and an anti-fungal"), /Co-trimoxazole and an anti-fungal/);
  });

  it("drops code fences whole rather than reading them out", () => {
    const out = cleanForSpeech("Here it is:\n```\nconst x = 1;\n```\nThat is all.");
    assert.ok(!out.includes("const"), out);
    assert.match(out, /Here it is/);
    assert.match(out, /That is all/);
  });

  it("caps the length so one request cannot become a monologue", () => {
    assert.ok(cleanForSpeech("ha ".repeat(2_000)).length <= 600);
  });
});

describe("splitForSpeech", () => {
  it("keeps the first utterance short so speech starts sooner", () => {
    const chunks = splitForSpeech(
      "Dolo 650 is paracetamol. Adults usually take it with a gap of at least four hours. " +
        "Do not go over four grams in a day. Ask a pharmacist if you take other medicines."
    );
    assert.ok(chunks.length >= 2, JSON.stringify(chunks));
    assert.ok(chunks[0]!.length <= 95, chunks[0]);
    assert.equal(chunks[0], "Dolo 650 is paracetamol.");
  });

  it("splits on the Devanagari danda", () => {
    const chunks = splitForSpeech(
      "डोलो 650 पैरासिटामोल है। दो खुराक के बीच कम से कम चार घंटे का अंतर रखें। दिन में चार ग्राम से ज़्यादा न लें।"
    );
    assert.ok(chunks.length >= 2, JSON.stringify(chunks));
    assert.ok(chunks[0]!.endsWith("।"), chunks[0]);
  });

  it("loses no words", () => {
    const text = "One. Two. Three. Four. Five. Six.";
    assert.equal(splitForSpeech(text).join(" ").replace(/\s+/g, " "), text);
  });

  it("breaks a single runaway sentence instead of sending it whole", () => {
    const long = `${"word ".repeat(120)}end.`;
    const chunks = splitForSpeech(long);
    assert.ok(chunks.length > 1, "expected a long sentence to be broken");
    for (const chunk of chunks) assert.ok(chunk.length <= 330, String(chunk.length));
  });

  it("returns nothing for nothing", () => {
    assert.deepEqual(splitForSpeech("   "), []);
    assert.deepEqual(splitForSpeech("[1] *"), []);
  });
});

describe("speechLang", () => {
  it("sends Hinglish to the Hindi recogniser, which reads it far better", () => {
    assert.equal(speechLang("hi-Latn"), "hi-IN");
    assert.equal(speechLang("hi"), "hi-IN");
    assert.equal(speechLang("en"), "en-IN");
  });
});

describe("rms", () => {
  it("is zero for silence", () => {
    assert.equal(rms(new Uint8Array(64).fill(128)), 0);
  });
  it("rises with amplitude", () => {
    const quiet = new Uint8Array(64).fill(132);
    const loud = new Uint8Array(64).fill(200);
    assert.ok(rms(loud) > rms(quiet));
    assert.ok(rms(loud) <= 1);
  });
  it("does not divide by zero on an empty buffer", () => {
    assert.equal(rms(new Uint8Array(0)), 0);
  });
});

function speechEvent(parts: { text: string; final: boolean }[], resultIndex = 0): SpeechResultLike {
  const results: Record<number, { isFinal: boolean; 0: { transcript: string } }> & {
    length: number;
  } = { length: parts.length };
  parts.forEach((part, index) => {
    results[index] = { isFinal: part.final, 0: { transcript: part.text } };
  });
  return { resultIndex, results } as unknown as SpeechResultLike;
}

describe("readTranscript", () => {
  it("joins the results from the current index onward", () => {
    const { text, final } = readTranscript(
      speechEvent([
        { text: "chest ", final: true },
        { text: "pain", final: true },
      ])
    );
    assert.equal(text, "chest pain");
    assert.equal(final, true);
  });

  it("reports an interim result as not final", () => {
    const { text, final } = readTranscript(speechEvent([{ text: "mujhe sir", final: false }]));
    assert.equal(text, "mujhe sir");
    assert.equal(final, false);
  });

  it("ignores results before resultIndex", () => {
    const { text } = readTranscript(
      speechEvent(
        [
          { text: "old ", final: true },
          { text: "new", final: true },
        ],
        1
      )
    );
    assert.equal(text, "new");
  });
});
