/**
 * Deterministic "are these medicines risky together?" check.
 *
 * Deliberately short: duplicate ingredients, plus a handful of textbook,
 * label-documented high-risk combinations. It is NOT a complete interaction
 * database, and the UI must say that an empty result does not mean safe.
 * No model is involved, so it works with every AI provider down.
 */

import type { Locale } from "@/lib/i18n";
import { resolveMedicine, splitEntry, type DrugClass, type Ingredient, type ResolvedMedicine } from "@/lib/medicines";

export type FindingLevel = "high" | "caution";

export type Finding = {
  id: string;
  level: FindingLevel;
  /** The user's own wording for the two entries involved. */
  between: [string, string];
  ingredients: [string, string];
  title: string;
  detail: string;
};

type Selector = { cls: DrugClass } | { id: string };
type Text = Record<Locale, { title: string; detail: string }>;
type Rule = { id: string; level: FindingLevel; a: Selector[]; b: Selector[]; text: Text };

const cls = (name: DrugClass): Selector => ({ cls: name });
const id = (name: string): Selector => ({ id: name });

const RULES: Rule[] = [
  {
    id: "nitrate-pde5",
    level: "high",
    a: [cls("pde5")],
    b: [cls("nitrate")],
    text: {
      en: { title: "Dangerous fall in blood pressure", detail: "These must not be taken together. The combination can drop blood pressure severely." },
      hi: { title: "रक्तचाप खतरनाक रूप से गिर सकता है", detail: "इन्हें साथ बिल्कुल न लें। साथ लेने पर रक्तचाप बहुत नीचे गिर सकता है।" },
      "hi-Latn": { title: "Blood pressure khatarnak gir sakta hai", detail: "Inhe saath bilkul mat lo. Saath lene par BP bahut neeche gir sakta hai." },
    },
  },
  {
    id: "anticoagulant-nsaid",
    level: "high",
    a: [cls("anticoagulant")],
    b: [cls("nsaid")],
    text: {
      en: { title: "Higher risk of serious bleeding", detail: "A blood thinner with a painkiller of this type can cause stomach or internal bleeding. Ask your doctor before combining them." },
      hi: { title: "गंभीर रक्तस्राव का खतरा", detail: "खून पतला करने वाली दवा के साथ इस तरह की दर्दनिवारक पेट या अंदरूनी रक्तस्राव कर सकती है। साथ लेने से पहले डॉक्टर से पूछें।" },
      "hi-Latn": { title: "Serious bleeding ka risk", detail: "Blood thinner ke saath is type ki painkiller pet ya andar bleeding kar sakti hai. Saath lene se pehle doctor se poochho." },
    },
  },
  {
    id: "anticoagulant-antiplatelet",
    level: "high",
    a: [cls("anticoagulant")],
    b: [id("clopidogrel")],
    text: {
      en: { title: "Higher risk of serious bleeding", detail: "Both reduce clotting. Only take them together if your doctor has specifically planned it." },
      hi: { title: "गंभीर रक्तस्राव का खतरा", detail: "दोनों खून को जमने से रोकती हैं। डॉक्टर ने सोच-समझकर लिखा हो तभी साथ लें।" },
      "hi-Latn": { title: "Serious bleeding ka risk", detail: "Dono khoon jamne se rokti hain. Doctor ne soch kar likha ho tabhi saath lo." },
    },
  },
  {
    id: "opioid-benzo",
    level: "high",
    a: [cls("opioid")],
    b: [cls("benzodiazepine")],
    text: {
      en: { title: "Breathing can slow dangerously", detail: "Together they can cause deep sleepiness, slowed breathing and coma. Do not combine without close medical supervision." },
      hi: { title: "साँस खतरनाक रूप से धीमी हो सकती है", detail: "साथ लेने पर गहरी नींद, धीमी साँस और कोमा हो सकता है। डॉक्टर की निगरानी के बिना साथ न लें।" },
      "hi-Latn": { title: "Saans khatarnak slow ho sakti hai", detail: "Saath lene par gehri neend, slow saans aur coma ho sakta hai. Doctor ki nigrani ke bina saath mat lo." },
    },
  },
  {
    id: "methotrexate-nsaid",
    level: "high",
    a: [id("methotrexate")],
    b: [cls("nsaid")],
    text: {
      en: { title: "Methotrexate can build up to toxic levels", detail: "Painkillers of this type can stop the body clearing methotrexate. Check with your specialist first." },
      hi: { title: "मेथोट्रेक्सेट ज़हरीले स्तर तक जमा हो सकती है", detail: "इस तरह की दर्दनिवारक मेथोट्रेक्सेट को शरीर से निकलने से रोक सकती है। पहले विशेषज्ञ से पूछें।" },
      "hi-Latn": { title: "Methotrexate toxic level tak jama ho sakti hai", detail: "Is type ki painkiller methotrexate ko body se nikalne se rok sakti hai. Pehle specialist se poochho." },
    },
  },
  {
    id: "raas-potassium",
    level: "high",
    a: [cls("acei"), cls("arb")],
    b: [cls("potassium-raising")],
    text: {
      en: { title: "Potassium can rise too high", detail: "This can disturb heart rhythm. It needs blood tests and a doctor's supervision." },
      hi: { title: "पोटैशियम बहुत बढ़ सकता है", detail: "इससे दिल की धड़कन बिगड़ सकती है। खून की जाँच और डॉक्टर की निगरानी ज़रूरी है।" },
      "hi-Latn": { title: "Potassium bahut badh sakta hai", detail: "Isse heart rhythm bigad sakti hai. Blood test aur doctor ki nigrani zaroori hai." },
    },
  },
  {
    id: "acei-arb",
    level: "high",
    a: [cls("acei")],
    b: [cls("arb")],
    text: {
      en: { title: "Two blood pressure medicines that should not be stacked", detail: "Together they raise the risk of kidney injury and high potassium. Ask your doctor to review this." },
      hi: { title: "रक्तचाप की ये दो दवाएँ साथ नहीं दी जातीं", detail: "साथ लेने पर गुर्दे को नुकसान और पोटैशियम बढ़ने का खतरा होता है। डॉक्टर से जाँच करवाएँ।" },
      "hi-Latn": { title: "BP ki ye do dawayein saath nahi di jaati", detail: "Saath lene par kidney nuksan aur high potassium ka risk hota hai. Doctor se review karwao." },
    },
  },
  {
    id: "serotonin",
    level: "high",
    a: [cls("ssri"), id("amitriptyline")],
    b: [id("tramadol")],
    text: {
      en: { title: "Serotonin syndrome and seizure risk", detail: "Watch for agitation, fever, stiffness or fits, and ask your doctor before combining them." },
      hi: { title: "सेरोटोनिन सिंड्रोम और दौरे का खतरा", detail: "बेचैनी, बुखार, अकड़न या दौरे पर ध्यान दें, और साथ लेने से पहले डॉक्टर से पूछें।" },
      "hi-Latn": { title: "Serotonin syndrome aur daure ka risk", detail: "Bechaini, bukhar, akadan ya fits par dhyan do, aur saath lene se pehle doctor se poochho." },
    },
  },
  {
    id: "statin-macrolide",
    level: "high",
    a: [cls("statin-cyp3a4")],
    b: [cls("macrolide-inhibitor")],
    text: {
      en: { title: "Risk of muscle damage", detail: "This antibiotic raises statin levels. Your doctor may pause the statin or choose another antibiotic." },
      hi: { title: "मांसपेशियों को नुकसान का खतरा", detail: "यह एंटीबायोटिक स्टैटिन का स्तर बढ़ाती है। डॉक्टर स्टैटिन रोक सकते हैं या दूसरी एंटीबायोटिक दे सकते हैं।" },
      "hi-Latn": { title: "Muscle damage ka risk", detail: "Ye antibiotic statin ka level badhati hai. Doctor statin rok sakte hain ya dusri antibiotic de sakte hain." },
    },
  },
  {
    id: "warfarin-antibiotic",
    level: "high",
    a: [id("warfarin")],
    b: [id("metronidazole"), id("ciprofloxacin"), id("erythromycin"), id("clarithromycin")],
    text: {
      en: { title: "Warfarin's effect can rise sharply", detail: "This antibiotic can raise the risk of bleeding. Your doctor needs to know, and your INR may need checking." },
      hi: { title: "वारफेरिन का असर बहुत बढ़ सकता है", detail: "यह एंटीबायोटिक रक्तस्राव का खतरा बढ़ा सकती है। डॉक्टर को बताएँ; INR जाँच की ज़रूरत हो सकती है।" },
      "hi-Latn": { title: "Warfarin ka asar bahut badh sakta hai", detail: "Ye antibiotic bleeding ka risk badha sakti hai. Doctor ko batao; INR check karwana pad sakta hai." },
    },
  },
  {
    id: "double-ssri",
    level: "high",
    a: [cls("ssri")],
    b: [cls("ssri")],
    text: {
      en: { title: "Two antidepressants of the same type", detail: "Together they can cause serotonin syndrome. Confirm with your doctor that both are meant to be taken." },
      hi: { title: "एक ही तरह की दो अवसादरोधी दवाएँ", detail: "साथ लेने पर सेरोटोनिन सिंड्रोम हो सकता है। डॉक्टर से पुष्टि करें कि दोनों लेनी हैं।" },
      "hi-Latn": { title: "Ek hi type ki do antidepressant", detail: "Saath lene par serotonin syndrome ho sakta hai. Doctor se confirm karo ki dono leni hain." },
    },
  },
  {
    id: "double-benzo",
    level: "high",
    a: [cls("benzodiazepine")],
    b: [cls("benzodiazepine")],
    text: {
      en: { title: "Two sedatives of the same type", detail: "Together they cause stronger drowsiness, falls and slowed breathing. Ask your doctor to review this." },
      hi: { title: "एक ही तरह की दो नींद/घबराहट की दवाएँ", detail: "साथ लेने पर ज़्यादा सुस्ती, गिरना और धीमी साँस हो सकती है। डॉक्टर से जाँच करवाएँ।" },
      "hi-Latn": { title: "Ek hi type ki do sedative", detail: "Saath lene par zyada susti, girna aur slow saans ho sakti hai. Doctor se review karwao." },
    },
  },
  {
    id: "double-potassium",
    level: "high",
    a: [cls("potassium-raising")],
    b: [cls("potassium-raising")],
    text: {
      en: { title: "Potassium can rise too high", detail: "This can disturb heart rhythm. It needs blood tests and a doctor's supervision." },
      hi: { title: "पोटैशियम बहुत बढ़ सकता है", detail: "इससे दिल की धड़कन बिगड़ सकती है। खून की जाँच और डॉक्टर की निगरानी ज़रूरी है।" },
      "hi-Latn": { title: "Potassium bahut badh sakta hai", detail: "Isse heart rhythm bigad sakti hai. Blood test aur doctor ki nigrani zaroori hai." },
    },
  },
  {
    id: "clopidogrel-aspirin",
    level: "caution",
    a: [id("clopidogrel")],
    b: [id("aspirin")],
    text: {
      en: { title: "Often prescribed together, but bleeding risk is higher", detail: "Do not stop either one on your own. Tell your doctor about black stools, unusual bruising or bleeding." },
      hi: { title: "अक्सर साथ लिखी जाती हैं, पर रक्तस्राव का खतरा बढ़ता है", detail: "अपने आप कोई भी बंद न करें। काला मल, असामान्य नील या खून दिखे तो डॉक्टर को बताएँ।" },
      "hi-Latn": { title: "Aksar saath likhi jaati hain, par bleeding risk badhta hai", detail: "Khud se koi bhi band mat karo. Kaala stool, neel ya bleeding dikhe to doctor ko batao." },
    },
  },
  {
    id: "clopidogrel-nsaid",
    level: "high",
    a: [id("clopidogrel")],
    b: [cls("nsaid")],
    text: {
      en: { title: "Higher risk of stomach bleeding", detail: "This painkiller with a clot-preventing medicine can cause bleeding. Ask your doctor before taking it." },
      hi: { title: "पेट में रक्तस्राव का खतरा", detail: "खून का थक्का रोकने वाली दवा के साथ यह दर्दनिवारक रक्तस्राव कर सकती है। लेने से पहले डॉक्टर से पूछें।" },
      "hi-Latn": { title: "Pet mein bleeding ka risk", detail: "Clot rokne wali dawa ke saath ye painkiller bleeding kar sakti hai. Lene se pehle doctor se poochho." },
    },
  },
  {
    id: "ssri-blood-thinner",
    level: "caution",
    a: [cls("ssri")],
    b: [cls("anticoagulant"), id("clopidogrel")],
    text: {
      en: { title: "Bleeding risk is higher", detail: "Your doctor should know you take both. Report unusual bruising or bleeding." },
      hi: { title: "रक्तस्राव का खतरा बढ़ता है", detail: "डॉक्टर को पता होना चाहिए कि आप दोनों लेते हैं। असामान्य नील या खून दिखे तो बताएँ।" },
      "hi-Latn": { title: "Bleeding ka risk badhta hai", detail: "Doctor ko pata hona chahiye ki aap dono lete ho. Neel ya bleeding dikhe to batao." },
    },
  },
  {
    id: "clopidogrel-ppi",
    level: "caution",
    a: [id("clopidogrel")],
    b: [id("omeprazole"), id("esomeprazole")],
    text: {
      en: { title: "Clopidogrel may work less well", detail: "This acidity medicine can weaken clopidogrel. Ask your doctor about an alternative." },
      hi: { title: "क्लोपिडोग्रेल का असर कम हो सकता है", detail: "यह एसिडिटी की दवा क्लोपिडोग्रेल को कमज़ोर कर सकती है। डॉक्टर से विकल्प पूछें।" },
      "hi-Latn": { title: "Clopidogrel ka asar kam ho sakta hai", detail: "Ye acidity ki dawa clopidogrel ko kamzor kar sakti hai. Doctor se alternative poochho." },
    },
  },
  {
    id: "nsaid-nsaid",
    level: "caution",
    a: [cls("nsaid")],
    b: [cls("nsaid")],
    text: {
      en: { title: "Two painkillers of the same family", detail: "Stacking them raises the risk of stomach bleeding and kidney injury without much extra relief." },
      hi: { title: "एक ही वर्ग की दो दर्दनिवारक", detail: "साथ लेने से पेट में रक्तस्राव और गुर्दे के नुकसान का खतरा बढ़ता है, फायदा ज़्यादा नहीं।" },
      "hi-Latn": { title: "Ek hi family ki do painkiller", detail: "Saath lene se pet mein bleeding aur kidney nuksan ka risk badhta hai, fayda zyada nahi." },
    },
  },
  {
    id: "ssri-nsaid",
    level: "caution",
    a: [cls("ssri")],
    b: [cls("nsaid")],
    text: {
      en: { title: "Bleeding risk is higher", detail: "Ask a doctor or pharmacist, especially if you have had stomach ulcers." },
      hi: { title: "रक्तस्राव का खतरा बढ़ता है", detail: "डॉक्टर या फार्मासिस्ट से पूछें, खासकर अगर पेट में अल्सर रहा हो।" },
      "hi-Latn": { title: "Bleeding ka risk badhta hai", detail: "Doctor ya pharmacist se poochho, khaaskar agar pet mein ulcer raha ho." },
    },
  },
];

const DUPLICATE: Record<Locale, (name: string) => { title: string; detail: string }> = {
  en: (name) => ({
    title: `${name} twice`,
    detail: `Both of these contain ${name}. Taking them together can add up to an overdose without you noticing. Use only one unless a doctor told you otherwise.`,
  }),
  hi: (name) => ({
    title: `${name} दो बार`,
    detail: `इन दोनों में ${name} है। साथ लेने पर अनजाने में ओवरडोज़ हो सकता है। डॉक्टर ने न कहा हो तो सिर्फ़ एक लें।`,
  }),
  "hi-Latn": (name) => ({
    title: `${name} do baar`,
    detail: `In dono mein ${name} hai. Saath lene par anjaane mein overdose ho sakta hai. Doctor ne na kaha ho to sirf ek lo.`,
  }),
};

function fits(ingredient: Ingredient, selectors: Selector[]): boolean {
  return selectors.some((s) => ("id" in s ? ingredient.id === s.id : ingredient.classes.includes(s.cls)));
}

export type CheckResult = {
  medicines: ResolvedMedicine[];
  findings: Finding[];
};

export function checkMedicines(names: string[], locale: Locale = "en"): CheckResult {
  const medicines = names.filter((n) => n.trim()).flatMap(splitEntry).slice(0, 30).map(resolveMedicine);
  const findings: Finding[] = [];
  const seen = new Set<string>();

  const push = (finding: Finding) => {
    const key = `${finding.id}|${finding.between.join("|")}|${[...finding.ingredients].sort().join("|")}`;
    if (!seen.has(key)) {
      seen.add(key);
      findings.push(finding);
    }
  };

  for (let i = 0; i < medicines.length; i++) {
    for (let j = i + 1; j < medicines.length; j++) {
      const first = medicines[i]!;
      const second = medicines[j]!;
      for (const a of first.ingredients) {
        for (const b of second.ingredients) {
          const between: [string, string] = [first.input, second.input];
          if (a.id === b.id) {
            push({
              id: "duplicate",
              level: "high",
              between,
              ingredients: [a.name, b.name],
              ...DUPLICATE[locale](a.name),
            });
            continue;
          }
          const rule = RULES.find(
            (r) => (fits(a, r.a) && fits(b, r.b)) || (fits(b, r.a) && fits(a, r.b))
          );
          if (rule) {
            push({ id: rule.id, level: rule.level, between, ingredients: [a.name, b.name], ...rule.text[locale] });
          }
        }
      }
    }
  }

  findings.sort((x, y) => Number(y.level === "high") - Number(x.level === "high"));
  return { medicines, findings };
}
