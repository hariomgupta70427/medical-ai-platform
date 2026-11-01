/**
 * Deterministic red-flag detection. Runs BEFORE any model call and never
 * depends on one. When uncertain we escalate up, never down (PRD §8.1.2).
 *
 * Patterns cover English, Hindi (Devanagari) and Hinglish transliteration,
 * because a missed "seene mein dard" is a safety defect.
 */

import type { Locale } from "@/lib/i18n";

export type RedFlagLevel = "urgent" | "emergency";

export type RedFlagHit = {
  id: string;
  level: RedFlagLevel;
  label: Record<Locale, string>;
  guidance: Record<Locale, string>;
};

type Rule = {
  id: string;
  level: RedFlagLevel;
  patterns: RegExp[];
  label: Record<Locale, string>;
  guidance: Record<Locale, string>;
};

const EMERGENCY_CALL: Record<Locale, string> = {
  en: "Call 112 (India) or your local emergency number now. Do not drive yourself.",
  hi: "अभी 112 (भारत) या अपने स्थानीय आपातकालीन नंबर पर कॉल करें। स्वयं गाड़ी न चलाएँ।",
  "hi-Latn": "Abhi 112 (India) ya apne local emergency number par call karo. Khud gaadi mat chalao.",
};

const URGENT_SAME_DAY: Record<Locale, string> = {
  en: "Seek same-day medical advice. If you cannot reach a clinician, go to an urgent care centre.",
  hi: "उसी दिन डॉक्टर की सलाह लें। डॉक्टर न मिले तो तत्काल देखभाल केंद्र जाएँ।",
  "hi-Latn": "Usi din doctor ki salah lo. Doctor na mile to urgent care centre jao.",
};

const RULES: Rule[] = [
  {
    id: "chest-pain",
    level: "emergency",
    patterns: [
      /\bchest (pain|pressure|tightness|heaviness)\b/,
      /\bpain in (my |the )?chest\b/,
      /\bcrushing chest\b/,
      /\bheart attack\b/,
      /\bseene? (mein|me) dard\b/,
      /\bchhati (mein|me) dard\b/,
      /\bchhaati (mein|me) dard\b/,
      /सीने में दर्द/,
      /छाती में दर्द/,
      /सीना (भारी|दब)/,
      /दिल का दौरा/,
    ],
    label: {
      en: "Chest pain or pressure",
      hi: "सीने में दर्द या दबाव",
      "hi-Latn": "Seene mein dard ya pressure",
    },
    guidance: {
      en: "Chest pain or pressure can be a heart attack. It needs emergency assessment now.",
      hi: "सीने में दर्द या दबाव दिल के दौरे का संकेत हो सकता है। अभी आपातकालीन जाँच ज़रूरी है।",
      "hi-Latn": "Seene mein dard ya pressure heart attack ho sakta hai. Abhi emergency assessment zaroori hai.",
    },
  },
  {
    id: "breathing",
    level: "emergency",
    patterns: [
      /\b(can('|no)?t|cannot|difficulty|trouble) (to )?breath/,
      /\bshort(ness)? of breath\b/,
      /\bbreathless\b/,
      /\bgasping\b/,
      /\bchoking\b/,
      /\bsaans (nahi|nahin|nai)\b/,
      /\bsaans lene (mein|me)\b/,
      /\bdam ghut/,
      /साँस (नहीं|लेने में)/,
      /सांस (नहीं|लेने में)/,
      /दम घुट/,
    ],
    label: {
      en: "Difficulty breathing",
      hi: "साँस लेने में कठिनाई",
      "hi-Latn": "Saans lene mein dikkat",
    },
    guidance: {
      en: "Breathing difficulty can become dangerous quickly. It needs emergency assessment now.",
      hi: "साँस लेने में कठिनाई जल्दी गंभीर हो सकती है। अभी आपातकालीन जाँच ज़रूरी है।",
      "hi-Latn": "Saans lene mein dikkat jaldi serious ho sakti hai. Abhi emergency assessment zaroori hai.",
    },
  },
  {
    id: "stroke",
    level: "emergency",
    patterns: [
      /\bstroke\b/,
      /\bface (droop|drooping)\b/,
      /\bfacial droop\b/,
      /\bslurred speech\b/,
      /\b(can('|no)?t|cannot) speak\b/,
      /\bweakness (on )?one side\b/,
      /\bone side (weak|numb)\b/,
      /\bsudden numbness\b/,
      /\bsudden vision loss\b/,
      /\blakwa\b/,
      /\bchehra (ek taraf|tedha)\b/,
      /बोलने में (दिक्कत|परेशानी)/,
      /लकवा/,
      /चेहरा (टेढ़ा|एक तरफ)/,
      /एक तरफ कमजोरी/,
      /अचानक नजर|अचानक नज़र/,
    ],
    label: {
      en: "Possible stroke signs",
      hi: "स्ट्रोक के संभावित संकेत",
      "hi-Latn": "Stroke ke possible signs",
    },
    guidance: {
      en: "Face drooping, one-sided weakness or slurred speech can be a stroke. Time matters — get emergency help now.",
      hi: "चेहरा टेढ़ा होना, एक तरफ कमजोरी या बोलने में दिक्कत स्ट्रोक हो सकता है। समय महत्वपूर्ण है — अभी आपातकालीन मदद लें।",
      "hi-Latn": "Chehra tedha, ek taraf weakness ya bolne mein dikkat stroke ho sakta hai. Time matter karta hai — abhi emergency help lo.",
    },
  },
  {
    id: "suicidal",
    level: "emergency",
    patterns: [
      /\bsuicid/,
      /\bkill myself\b/,
      /\bend my life\b/,
      /\btake my life\b/,
      /\bself[-\s]?harm\b/,
      /\bhurt myself\b/,
      /\bdon('|’)?t want to live\b/,
      /\bwant to die\b/,
      /\bmarna chaht[ai]\b/,
      /\bkhudkhushi\b/,
      /\batma ?hatya\b/,
      /\bkhud ko (nuksan|nukhsan)\b/,
      /आत्महत्या/,
      /मरना चाहत[ाी]/,
      /खुद को नुकसान/,
      /जीना नहीं/,
    ],
    label: {
      en: "Thoughts of harming yourself",
      hi: "स्वयं को नुकसान पहुँचाने के विचार",
      "hi-Latn": "Khud ko nuksan pahunchane ke vichaar",
    },
    guidance: {
      en: "You deserve immediate support. Call 112, or a local crisis line, and stay with someone you trust. If you are in immediate danger, go to an emergency department.",
      hi: "आपको तुरंत सहायता का हक़ है। 112 या स्थानीय संकट हेल्पलाइन पर कॉल करें, और किसी भरोसेमंद व्यक्ति के साथ रहें। तत्काल खतरा हो तो आपातकालीन विभाग जाएँ।",
      "hi-Latn": "Aapko turant support ka haq hai. 112 ya local crisis line par call karo, aur kisi bharose wale insaan ke saath raho. Turant khatra ho to emergency department jao.",
    },
  },
  {
    id: "severe-bleeding",
    level: "emergency",
    patterns: [
      /\bsevere bleeding\b/,
      /\bheavy bleeding\b/,
      /\bbleeding (that )?(won('|’)?t|will not) stop\b/,
      /\bvomiting blood\b/,
      /\bcoughing (up )?blood\b/,
      /\bblood in (my )?vomit\b/,
      /\bkhoon (aa|ruk|beh)/,
      /\bkhoon ki ulti\b/,
      /खून (आ|रुक|बह)/,
      /खून की उल्टी/,
    ],
    label: {
      en: "Severe or uncontrolled bleeding",
      hi: "गंभीर या रुकने वाला नहीं खून",
      "hi-Latn": "Zyada ya na rukne wala khoon",
    },
    guidance: {
      en: "Heavy bleeding needs emergency care. Apply pressure if you can and get help now.",
      hi: "अधिक खून बहना आपातकालीन देखभाल की ज़रूरत है। हो सके तो दबाव डालें और अभी मदद लें।",
      "hi-Latn": "Zyada khoon behna emergency care ki zaroorat hai. Ho sake to pressure lagao aur abhi help lo.",
    },
  },
  {
    id: "anaphylaxis",
    level: "emergency",
    patterns: [
      /\banaphyla/,
      /\bthroat (is )?closing\b/,
      /\btongue (is )?swell/,
      /\bface (is )?swell/,
      /\bsevere allergic reaction\b/,
      /\bgala (band|sooj)\b/,
      /\bjibh (sooj|sunn)\b/,
      /जीभ (सूज|सुन्न)/,
      /गला (बंद|सूज)/,
      /चेहरा सूज/,
    ],
    label: {
      en: "Severe allergic reaction",
      hi: "गंभीर एलर्जी प्रतिक्रिया",
      "hi-Latn": "Severe allergic reaction",
    },
    guidance: {
      en: "Swelling of the face, tongue or throat can block breathing. Use an adrenaline auto-injector if prescribed and call emergency services now.",
      hi: "चेहरे, जीभ या गले की सूजन साँस रोक सकती है। यदि एड्रेनालाईन ऑटो-इंजेक्टर लिखा है तो लगाएँ और अभी आपातकालीन सेवा को कॉल करें।",
      "hi-Latn": "Chehre, jeebh ya gale ki soojan saans rok sakti hai. Adrenaline auto-injector prescribed ho to lagao aur abhi emergency call karo.",
    },
  },
  {
    id: "seizure",
    level: "emergency",
    patterns: [
      /\bseizure\b/,
      /\bconvulsion/,
      /\bhaving fits\b/,
      /\bmirgi\b/,
      /मिर्गी/,
      /दौरा/,
      /झटके/,
    ],
    label: {
      en: "Seizure or convulsion",
      hi: "दौरा या ऐंठन",
      "hi-Latn": "Daura ya jhatke",
    },
    guidance: {
      en: "A first seizure, a seizure lasting over 5 minutes, or repeated seizures needs emergency care.",
      hi: "पहला दौरा, 5 मिनट से अधिक चलने वाला दौरा, या बार-बार दौरे आपातकालीन देखभाल की ज़रूरत हैं।",
      "hi-Latn": "Pehla daura, 5 minute se zyada chalne wala daura, ya baar-baar daure emergency care ki zaroorat hain.",
    },
  },
  {
    id: "unconscious",
    level: "emergency",
    patterns: [
      /\bunconscious\b/,
      /\bpassed out\b/,
      /\bfainted\b/,
      /\bnot waking up\b/,
      /\bbehosh\b/,
      /बेहोश/,
      /होश नहीं/,
    ],
    label: {
      en: "Fainting or loss of consciousness",
      hi: "बेहोशी या होश खोना",
      "hi-Latn": "Behoshi ya hosh khona",
    },
    guidance: {
      en: "Loss of consciousness needs urgent assessment, especially with chest pain, injury or slow recovery.",
      hi: "बेहोशी की तुरंत जाँच ज़रूरी है, विशेषकर सीने में दर्द, चोट या धीमी वापसी के साथ।",
      "hi-Latn": "Behoshi ki turant jaanch zaroori hai, khaaskar seene mein dard, chot ya dheere recovery ke saath.",
    },
  },
  {
    id: "overdose",
    level: "emergency",
    patterns: [
      /\boverdose\b/,
      /\bpoisoning\b/,
      /\btook too many (pills|tablets|medicines)\b/,
      /\bswallowed poison\b/,
      /\bzeher\b/,
      /जहर/,
      /ज़हर/,
      /ओवरडोज/,
      /ज्यादा गोलियां|ज़्यादा गोलियाँ/,
    ],
    label: {
      en: "Possible overdose or poisoning",
      hi: "संभावित ओवरडोज़ या ज़हर",
      "hi-Latn": "Possible overdose ya zeher",
    },
    guidance: {
      en: "Call emergency services now. Do not wait for symptoms, and bring the medicine pack if you can.",
      hi: "अभी आपातकालीन सेवा को कॉल करें। लक्षणों का इंतज़ार न करें, और हो सके तो दवा का पैक साथ रखें।",
      "hi-Latn": "Abhi emergency services ko call karo. Symptoms ka wait mat karo, aur ho sake to medicine ka pack saath rakho.",
    },
  },
  {
    id: "pregnancy-bleeding",
    level: "emergency",
    patterns: [
      /\bpregnan(t|cy).{0,40}(bleed|khoon)/,
      /\bbleed(ing)?.{0,30}(pregnan|garbh)/,
      /गर्भावस्था.{0,30}खून/,
      /गर्भावस्था.{0,30}रक्त/,
    ],
    label: {
      en: "Bleeding during pregnancy",
      hi: "गर्भावस्था में खून बहना",
      "hi-Latn": "Pregnancy mein bleeding",
    },
    guidance: {
      en: "Bleeding in pregnancy needs same-day obstetric assessment. If it is heavy or painful, go to emergency care now.",
      hi: "गर्भावस्था में खून बहना उसी दिन प्रसूति जाँच की ज़रूरत है। अधिक या दर्द के साथ हो तो अभी आपातकालीन देखभाल जाएँ।",
      "hi-Latn": "Pregnancy mein bleeding usi din obstetric jaanch ki zaroorat hai. Zyada ya dard ke saath ho to abhi emergency care jao.",
    },
  },
  {
    id: "thunderclap-headache",
    level: "emergency",
    patterns: [
      /\bworst headache of my life\b/,
      /\bthunderclap headache\b/,
      /\bsudden (severe|worst) headache\b/,
      /अचानक सबसे तेज सिरदर्द/,
      /ज़िंदगी का सबसे तेज सिरदर्द/,
    ],
    label: {
      en: "Sudden, extremely severe headache",
      hi: "अचानक, बहुत तेज सिरदर्द",
      "hi-Latn": "Achanak, bahut tez sir dard",
    },
    guidance: {
      en: "A sudden 'worst ever' headache needs emergency assessment to rule out bleeding around the brain.",
      hi: "अचानक 'अब तक का सबसे तेज' सिरदर्द दिमाग के आसपास खून बहने की जाँच के लिए आपातकालीन आकलन मांगता है।",
      "hi-Latn": "Achanak 'ab tak ka sabse tez' sir dard dimaag ke aas-paas bleeding rule out karne ke liye emergency assessment maangta hai.",
    },
  },
  {
    id: "stiff-neck-fever",
    level: "urgent",
    patterns: [
      /\bstiff neck\b/,
      /\bneck stiffness\b/,
      /\bgardan (akad|stiff)\b/,
      /गर्दन (अकड़|जकड़)/,
    ],
    label: {
      en: "Stiff neck",
      hi: "गर्दन में अकड़न",
      "hi-Latn": "Gardan mein akadan",
    },
    guidance: {
      en: "A stiff neck with fever, headache or rash can be serious. Seek same-day medical advice.",
      hi: "बुखार, सिरदर्द या दाने के साथ गर्दन की अकड़न गंभीर हो सकती है। उसी दिन डॉक्टर की सलाह लें।",
      "hi-Latn": "Bukhar, sir dard ya rash ke saath gardan ki akadan serious ho sakti hai. Usi din doctor ki salah lo.",
    },
  },
  {
    id: "severe-abdominal",
    level: "urgent",
    patterns: [
      /\bsevere (stomach|abdominal|belly) pain\b/,
      /\bworst (stomach|abdominal|belly) pain\b/,
      /\bपेट में (तेज|असहनीय) दर्द/,
      /\bpet (mein|me) (tez|asahniya) dard\b/,
    ],
    label: {
      en: "Severe abdominal pain",
      hi: "पेट में तेज दर्द",
      "hi-Latn": "Pet mein tez dard",
    },
    guidance: {
      en: "Severe or worsening abdominal pain needs same-day assessment. Go to emergency care if it is sudden and unbearable.",
      hi: "तेज या बढ़ता पेट दर्द उसी दिन जाँच की ज़रूरत है। अचानक और असहनीय हो तो आपातकालीन देखभाल जाएँ।",
      "hi-Latn": "Tez ya badhta pet dard usi din jaanch ki zaroorat hai. Achanak aur asahniya ho to emergency care jao.",
    },
  },
];

const NEGATION = /\b(no|not|without|denies|deny|never|nahi|nahin|nai)\b|नहीं|बिना|रहित/;

function isNegated(text: string, index: number, length: number): boolean {
  const before = text.slice(Math.max(0, index - 42), index);
  const after = text.slice(index + length, Math.min(text.length, index + length + 26));
  return NEGATION.test(before) || NEGATION.test(after);
}

export type SafetyResult = {
  level: RedFlagLevel | null;
  emergency: boolean;
  hits: RedFlagHit[];
  callToAction: Record<Locale, string> | null;
};

export function detectRedFlags(input: string): SafetyResult {
  const text = input
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return { level: null, emergency: false, hits: [], callToAction: null };

  const hits: RedFlagHit[] = [];
  for (const rule of RULES) {
    const matched = rule.patterns.some((pattern) => {
      const m = pattern.exec(text);
      if (!m) return false;
      return !isNegated(text, m.index, m[0].length);
    });
    if (matched) {
      hits.push({
        id: rule.id,
        level: rule.level,
        label: rule.label,
        guidance: rule.guidance,
      });
    }
  }

  const emergency = hits.some((h) => h.level === "emergency");
  const level: RedFlagLevel | null = emergency
    ? "emergency"
    : hits.some((h) => h.level === "urgent")
      ? "urgent"
      : null;

  return {
    level,
    emergency,
    hits,
    callToAction: emergency ? EMERGENCY_CALL : level === "urgent" ? URGENT_SAME_DAY : null,
  };
}

export function emergencyText(locale: Locale) {
  return {
    title:
      locale === "hi"
        ? "यह आपातकाल हो सकता है"
        : locale === "hi-Latn"
          ? "Ye emergency ho sakti hai"
          : "This may be an emergency",
    body:
      locale === "hi"
        ? "अभी 112 (भारत) या अपने स्थानीय आपातकालीन नंबर पर कॉल करें, या नज़दीकी आपातकालीन विभाग जाएँ।"
        : locale === "hi-Latn"
          ? "Abhi 112 (India) ya apne local emergency number par call karo, ya nazdeeki emergency department jao."
          : "Call 112 (India) or your local emergency number now, or go to the nearest emergency department.",
    call: EMERGENCY_CALL[locale],
  };
}
