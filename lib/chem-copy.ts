/**
 * English copy for the structural-analog explorer.
 *
 * The translations live in lib/i18n.ts, which another engineer owns. Until the
 * keys below land there, `translate()` would return the raw key and the page
 * would read "analog.prop.tpsa", so this file carries the English text as a
 * fallback only. The moment a key exists in lib/i18n.ts, that value wins and
 * nothing here is consulted.
 *
 * Every key here is also listed in the i18n request note handed to the owner.
 */

import { getT } from "@/lib/locale-server";

export const CHEM_EN: Record<string, string> = {
  // Section chrome
  "analog.title": "Structural analogs",
  "analog.subtitle":
    "Compounds that PubChem's 2D fingerprint search matches to {name}, with the properties PubChem computed for each one.",
  "analog.method":
    "PubChem 2D similarity search (Tanimoto threshold {thresholds}), fetched live. PubChem does not return a per-compound score, so none is shown.",
  "analog.caution":
    "A similar structure is not the same medicine. Analogs can differ completely in effect, dose and safety — never substitute one for another.",
  "analog.notMedical":
    "General chemistry information from a public database. Not medical advice, not a diagnosis, and not a prescription.",
  "analog.source": "Source: PubChem (NLM/NIH) computed properties.",

  // States
  "analog.empty": "PubChem's 2D similarity search returned no other compounds for this record.",
  "analog.emptyHint":
    "Very small, very unusual or newly deposited structures often have no close neighbours in PubChem.",
  "analog.failed":
    "PubChem did not answer the similarity search, so no analogs are shown. This is an outage, not an empty result.",
  "analog.parentMissing":
    "PubChem returned no property row for {name}, so differences against it cannot be shown. Each analog's own values are listed exactly as PubChem returned them.",
  "analog.unavailable": "Not in PubChem's record",
  "analog.missingCount":
    "PubChem has no value for {count} of the properties below in this record.",
  "analog.noCommonName": "No common name in PubChem",
  "analog.multiComponent": "Multi-component record",
  "analog.multiComponentNote":
    "This record's SMILES has more than one component — a salt, hydrate or mixture — so its computed properties describe the whole record, not one part of it.",

  // Card chrome
  "analog.threshold": "≥ {threshold}% 2D match",
  "analog.vsParent": "Difference from {name}",
  "analog.higher": "higher",
  "analog.lower": "lower",
  "analog.identical": "same",
  "analog.allProperties": "All PubChem properties for this analog",
  "analog.compareSideBySide": "Compare side by side",
  "analog.openPubchem": "PubChem CID {cid}",
  "analog.depiction": "PubChem 2D depiction of {name}",
  "analog.noDepiction": "No 2D depiction available",

  // Property labels (PubChem's own property names, in plain words)
  "analog.prop.formula": "Molecular formula",
  "analog.prop.weight": "Molecular weight",
  "analog.prop.xlogp": "XLogP",
  "analog.prop.tpsa": "Polar surface area",
  "analog.prop.hbd": "H-bond donors",
  "analog.prop.hba": "H-bond acceptors",
  "analog.prop.rotatable": "Rotatable bonds",
  "analog.prop.complexity": "Complexity",
  "analog.prop.heavyAtoms": "Heavy atoms",
  "analog.prop.charge": "Formal charge",
  "analog.prop.inchikey": "InChIKey",
  "analog.prop.smiles": "SMILES",

  // Rule-of-thumb filters
  "analog.rule.title": "Rule-of-thumb filters",
  "analog.rule.lipinski": "Lipinski's rule of five",
  "analog.rule.veber": "Veber criteria",
  "analog.rule.limit": "Limit",
  "analog.rule.value": "PubChem value",
  "analog.rule.pass": "Within the limit",
  "analog.rule.fail": "Outside the limit",
  "analog.rule.unknown": "Cannot be checked",
  "analog.rule.summary": "{passed} of {total} within the limits",
  "analog.rule.unknownCount": "{unknown} cannot be checked",
  "analog.rule.note":
    "These are arithmetic checks on the PubChem values above, used in medicinal chemistry as a rough filter for small molecules likely to be absorbed when swallowed. They say nothing about whether a compound is safe, effective or a medicine at all — several widely used medicines fall outside them.",

  // What the properties mean, in general terms about the property
  "analog.primer.title": "What these properties describe",
  "analog.primer.xlogp":
    "XLogP estimates how a compound divides between oil and water; a higher number means more fat-loving. In published medicinal chemistry, very high values tend to go with poor water solubility and very low values with poor passage across membranes.",
  "analog.primer.tpsa":
    "Polar surface area adds up the surface of a molecule's polar atoms. As a general tendency, molecules above roughly 140 Å² are absorbed poorly from the gut, and above roughly 90 Å² they cross into the brain poorly.",
  "analog.primer.hbond":
    "Hydrogen-bond donors and acceptors count the groups that can form hydrogen bonds. More of them generally means more water solubility and a harder time crossing membranes.",
  "analog.primer.rotatable":
    "Rotatable bonds measure how flexible a molecule is. Greater flexibility generally goes with lower oral bioavailability.",
  "analog.primer.complexity":
    "Complexity is PubChem's own structural-complexity score from the Cactvs toolkit. It describes the structure; it is not a quality or potency rating.",
  "analog.primer.caveat":
    "These are general statements about the properties themselves, taken from published medicinal chemistry. They are not predictions about any compound on this page.",

  // Compare page
  "compare.pubchemComputed": "All values below are PubChem's own computed properties.",
  "compare.differenceColumn": "Difference",
  "compare.pickAnalog":
    "Open a medicine and pick one of its structural analogs to fill this in with one click.",
};

function interpolate(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  let value = text;
  for (const [key, replacement] of Object.entries(vars)) {
    value = value.replace(new RegExp(`\\{${key}\\}`, "g"), () => String(replacement));
  }
  return value;
}

/**
 * `t` from the app dictionary, falling back to the English above for keys the
 * dictionary does not carry yet (translate() returns the key itself for those).
 */
export function getChemT() {
  const { t, locale } = getT();
  return {
    locale,
    t: (key: string, vars?: Record<string, string | number>): string => {
      const translated = t(key, vars);
      if (translated !== key) return translated;
      const fallback = CHEM_EN[key];
      return fallback === undefined ? key : interpolate(fallback, vars);
    },
  };
}
