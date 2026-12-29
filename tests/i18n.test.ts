import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** A missing key silently shows English to a Hindi reader. */
describe("translations", () => {
  const source = readFileSync(new URL("../lib/i18n.ts", import.meta.url), "utf8");
  const dictionaries = source
    .split(/^const \w+: Record<string, string> = \{/m)
    .slice(1)
    .map((block) => block.slice(0, block.indexOf("\n};")))
    .map((block) => [...block.matchAll(/^\s*"([\w.-]+)":/gm)].map((m) => m[1]!));

  it("has three dictionaries", () => assert.equal(dictionaries.length, 3));
  it("has the same keys in every language, with no duplicates", () => {
    const [en, hi, hinglish] = dictionaries.map((keys) => keys.slice().sort());
    assert.equal(new Set(en).size, en!.length, "duplicate key");
    assert.deepEqual(hi, en);
    assert.deepEqual(hinglish, en);
  });
});
