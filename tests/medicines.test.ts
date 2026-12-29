import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BRANDS, INGREDIENTS, findMedicineMentions, resolveMedicine } from "@/lib/medicines";
import { checkMedicines } from "@/lib/med-check";

const ids = (name: string) => resolveMedicine(name).ingredients.map((i) => i.id);
const rules = (...names: string[]) => checkMedicines(names).findings.map((f) => f.id);

describe("brand resolution", () => {
  it("every brand points at a known ingredient", () => {
    for (const list of Object.values(BRANDS)) {
      for (const id of list) assert.ok(INGREDIENTS[id], id);
    }
  });
  it("handles strength and form words", () => {
    assert.deepEqual(ids("Dolo 650"), ["paracetamol"]);
    assert.deepEqual(ids("Dolo-650 tablet"), ["paracetamol"]);
    assert.deepEqual(ids("acetaminophen"), ["paracetamol"]);
    assert.deepEqual(ids("Combiflam"), ["ibuprofen", "paracetamol"]);
    assert.deepEqual(ids("Montek LC"), ["montelukast", "levocetirizine"]);
    assert.deepEqual(ids("Pan D"), ["pantoprazole", "domperidone"]);
  });
  it("flags an unknown variant", () => {
    assert.equal(resolveMedicine("Dolo Cold").variantUnknown, true);
    assert.equal(resolveMedicine("Dolo 650").variantUnknown, false);
  });
  it("does not guess", () => {
    assert.equal(resolveMedicine("panadeine xyz").kind, "unknown");
    assert.equal(resolveMedicine("").kind, "unknown");
  });
  it("finds whole words only", () => {
    assert.deepEqual(findMedicineMentions("what do doctors say, is it worse"), []);
    assert.deepEqual(findMedicineMentions("can I take Dolo 650 with combiflam?").sort(), ["combiflam", "dolo"]);
    assert.deepEqual(findMedicineMentions("montek lc at night"), ["montek lc"]);
  });
});

describe("medicine check", () => {
  it("catches the same salt under two brands", () => {
    assert.ok(rules("Dolo 650", "Combiflam").includes("duplicate"));
    assert.ok(rules("Crocin", "Sinarest").includes("duplicate"));
  });
  it("catches known high-risk pairs", () => {
    assert.ok(rules("warfarin", "Ecosprin").includes("anticoagulant-nsaid"));
    assert.ok(rules("sildenafil", "nitroglycerin").includes("nitrate-pde5"));
    assert.ok(rules("telmisartan", "spironolactone").includes("raas-potassium"));
    assert.ok(rules("alprazolam", "tramadol").includes("opioid-benzo"));
    assert.ok(rules("Brufen", "Voveran").includes("nsaid-nsaid"));
    assert.ok(rules("atorvastatin", "clarithromycin").includes("statin-macrolide"));
  });
  it("is order independent", () => {
    assert.deepEqual(rules("Ecosprin", "warfarin"), rules("warfarin", "Ecosprin"));
  });
  it("does not flag one combination product against itself", () => {
    assert.deepEqual(rules("Combiflam"), []);
  });
  it("stays quiet for unrelated medicines", () => {
    assert.deepEqual(rules("metformin", "cetirizine"), []);
  });
  it("speaks the chosen language", () => {
    assert.match(checkMedicines(["Dolo", "Crocin"], "hi").findings[0]!.detail, /ओवरडोज़/);
  });
});

describe("review regressions", () => {
  it("treats two medicines typed in one box as two", () => {
    assert.ok(rules("Dolo 650 + Combiflam").includes("duplicate"));
    assert.deepEqual(ids("Ecosprin + Clopilet"), ["aspirin", "clopidogrel"]);
  });
  it("does not hide the paracetamol in Meftal Forte", () => {
    assert.ok(rules("Meftal Forte", "Dolo 650").includes("duplicate"));
    assert.equal(resolveMedicine("Dolo Forte").variantUnknown, true);
  });
  it("does not read ordinary words as brands", () => {
    assert.deepEqual(findMedicineMentions("the frying pan was hot, check my PAN card"), []);
    assert.deepEqual(findMedicineMentions("I take pan 40 daily"), ["pan"]);
  });
  it("covers the pairs that were missing", () => {
    assert.ok(rules("spironolactone", "potassium chloride").includes("double-potassium"));
    assert.ok(rules("clopidogrel", "Combiflam").includes("clopidogrel-nsaid"));
    assert.ok(rules("Ecosprin", "Clopilet").includes("clopidogrel-aspirin"));
    assert.ok(rules("warfarin", "metronidazole").includes("warfarin-antibiotic"));
    assert.ok(rules("sertraline", "warfarin").includes("ssri-blood-thinner"));
    assert.ok(rules("sertraline", "fluoxetine").includes("double-ssri"));
    assert.ok(rules("alprazolam", "diazepam").includes("double-benzo"));
    assert.ok(rules("Manforce 50", "Sorbitrate").includes("nitrate-pde5"));
  });
});
