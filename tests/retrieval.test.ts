import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractDrugCandidates, literatureQuery } from "@/lib/ai/retrieval";
import { safeNext } from "@/lib/safe-next";

describe("drug detection", () => {
  it("does not read ORS out of ordinary words", () => {
    assert.deepEqual(extractDrugCandidates("what do doctors say, is it getting worse"), []);
  });
  it("turns brands into salts the public sources know", () => {
    assert.deepEqual(extractDrugCandidates("is Dolo 650 safe"), ["acetaminophen"]);
    assert.deepEqual(extractDrugCandidates("combiflam at night"), ["ibuprofen", "acetaminophen"]);
  });
});

describe("literature query privacy", () => {
  it("drops numbers, addresses and filler", () => {
    const q = literatureQuery("My name is A, mail a@b.com, call 9876543210, can I take metformin in pregnancy", ["metformin"]);
    assert.ok(!/@|\d{3}/.test(q), q);
    assert.ok(q.startsWith("metformin"));
    assert.ok(q.includes("pregnancy"));
  });
});

describe("redirect sanitiser", () => {
  it("keeps local paths", () => assert.equal(safeNext("/chat?q=a"), "/chat?q=a"));
  for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "https://evil.com", ""]) {
    it(`rejects ${JSON.stringify(bad)}`, () => assert.equal(safeNext(bad), "/dashboard"));
  }
});
