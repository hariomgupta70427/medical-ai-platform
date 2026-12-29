/**
 * Deterministic triage. The urgency level is computed from rules and the
 * red-flag detector, never from a model. A model may add general context,
 * but it is not allowed to lower the urgency.
 */

import type { Locale } from "@/lib/i18n";
import { detectRedFlags, normaliseForSafety, type RedFlagHit } from "@/lib/safety";

export type Urgency = "self-care" | "see-doctor-soon" | "urgent" | "emergency";

export type DurationBand = "less-than-day" | "1-3-days" | "4-7-days" | "more-than-week";

export type TriageInput = {
  symptoms: string;
  duration: DurationBand;
  severity: number;
};

export type TriageResult = {
  urgency: Urgency;
  emergency: boolean;
  redFlags: RedFlagHit[];
  symptoms: string[];
  duration: DurationBand;
  durationLabel: string;
  severity: number;
  summary: string;
  generalInfo: string;
  nextSteps: string[];
  disclaimer: string;
};

const DURATION_LABEL: Record<Locale, Record<DurationBand, string>> = {
  en: {
    "less-than-day": "Less than a day",
    "1-3-days": "1–3 days",
    "4-7-days": "4–7 days",
    "more-than-week": "More than a week",
  },
  hi: {
    "less-than-day": "एक दिन से कम",
    "1-3-days": "1–3 दिन",
    "4-7-days": "4–7 दिन",
    "more-than-week": "एक सप्ताह से अधिक",
  },
  "hi-Latn": {
    "less-than-day": "Ek din se kam",
    "1-3-days": "1–3 din",
    "4-7-days": "4–7 din",
    "more-than-week": "Ek hafte se zyada",
  },
};

const DISCLAIMER: Record<Locale, string> = {
  en: "This is general health information, not a diagnosis. If you feel unsafe or your symptoms get worse, seek care promptly.",
  hi: "यह सामान्य स्वास्थ्य जानकारी है, निदान नहीं। असुरक्षित लगे या लक्षण बढ़ें तो तुरंत डॉक्टर से मिलें।",
  "hi-Latn":
    "Ye general health information hai, diagnosis nahi. Unsafe lage ya symptoms badhein to turant doctor se milo.",
};

const NEXT_STEPS: Record<Locale, Record<Urgency, string[]>> = {
  en: {
    emergency: [
      "Call 112 (India) or your local emergency number now.",
      "Do not drive yourself — ask someone to take you, or wait for an ambulance.",
      "Bring a list of medicines you take and any recent test results if someone can fetch them.",
      "Do not wait to see if it passes before getting help.",
    ],
    urgent: [
      "Seek same-day medical advice — a clinic, urgent care centre, or your doctor.",
      "If you cannot reach a clinician today, go to an urgent care centre.",
      "Go to emergency care immediately if breathing, chest pain, fainting, or confusion starts.",
      "Keep a note of when symptoms started and what makes them better or worse.",
    ],
    "see-doctor-soon": [
      "Book an appointment with a clinician within the next 1–3 days.",
      "Note your symptoms, how long they have lasted, and anything that triggers them.",
      "Ask a pharmacist before taking a new over-the-counter medicine, especially if you take other medicines.",
      "Seek same-day care if the symptoms become severe or new red flags appear.",
    ],
    "self-care": [
      "Rest and drink fluids regularly.",
      "Monitor your symptoms and note any change.",
      "Avoid strenuous activity until you feel better.",
      "Seek medical advice if things do not improve in a few days or get worse.",
    ],
  },
  hi: {
    emergency: [
      "अभी 112 (भारत) या अपने स्थानीय आपातकालीन नंबर पर कॉल करें।",
      "स्वयं गाड़ी न चलाएँ — किसी से ले जाने को कहें, या एम्बुलेंस का इंतज़ार करें।",
      "अपनी दवाओं की सूची और हाल की जाँच रिपोर्ट साथ रखें, अगर कोई ला सके।",
      "यह ठीक होने का इंतज़ार न करें — तुरंत मदद लें।",
    ],
    urgent: [
      "उसी दिन डॉक्टर की सलाह लें — क्लिनिक, तत्काल देखभाल केंद्र या अपने डॉक्टर से।",
      "आज डॉक्टर न मिले तो तत्काल देखभाल केंद्र जाएँ।",
      "साँस लेने में दिक्कत, सीने में दर्द, बेहोशी या भ्रम हो तो तुरंत आपातकालीन देखभाल जाएँ।",
      "लक्षण कब शुरू हुए और किस चीज़ से बढ़ते-घटते हैं, यह लिखकर रखें।",
    ],
    "see-doctor-soon": [
      "अगले 1–3 दिनों में डॉक्टर से अपॉइंटमेंट लें।",
      "अपने लक्षण, कितने समय से हैं, और किस चीज़ से बढ़ते हैं — यह नोट करें।",
      "कोई नई ओवर-द-काउंटर दवा लेने से पहले फार्मासिस्ट से पूछें, विशेषकर यदि आप अन्य दवाएँ लेते हैं।",
      "लक्षण गंभीर हों या नए खतरे के संकेत दिखें तो उसी दिन डॉक्टर से मिलें।",
    ],
    "self-care": [
      "आराम करें और नियमित रूप से पानी पिएँ।",
      "लक्षणों पर नज़र रखें और बदलाव नोट करें।",
      "बेहतर महसूस होने तक भारी काम से बचें।",
      "कुछ दिनों में सुधार न हो या स्थिति बिगड़े तो डॉक्टर की सलाह लें।",
    ],
  },
  "hi-Latn": {
    emergency: [
      "Abhi 112 (India) ya apne local emergency number par call karo.",
      "Khud gaadi mat chalao — kisi se le jaane ko kaho, ya ambulance ka wait karo.",
      "Apni dawaiyon ki list aur haal ki test reports saath rakho, agar koi laa sake.",
      "Theek hone ka wait mat karo — turant help lo.",
    ],
    urgent: [
      "Usi din doctor ki salah lo — clinic, urgent care centre ya apne doctor se.",
      "Aaj doctor na mile to urgent care centre jao.",
      "Saans lene mein dikkat, seene mein dard, behoshi ya confusion ho to turant emergency care jao.",
      "Symptoms kab shuru hue aur kis cheez se badhte-ghatte hain, likh kar rakho.",
    ],
    "see-doctor-soon": [
      "Agle 1–3 dinon mein doctor se appointment lo.",
      "Apne symptoms, kitne time se hain, aur kis cheez se badhte hain — note karo.",
      "Koi nayi over-the-counter dawa lene se pehle pharmacist se poochho, khaaskar agar aap doosri dawiyan lete ho.",
      "Symptoms serious hon ya naye red flags dikhein to usi din doctor se milo.",
    ],
    "self-care": [
      "Aaram karo aur regularly paani piyo.",
      "Symptoms par nazar rakho aur badlav note karo.",
      "Better feel hone tak heavy kaam se bacho.",
      "Kuch dinon mein sudhaar na ho ya situation bigde to doctor ki salah lo.",
    ],
  },
};

const SUMMARY: Record<Locale, Record<Urgency, string>> = {
  en: {
    emergency:
      "Your description includes at least one emergency red flag. This is not a diagnosis, but it needs emergency care now.",
    urgent:
      "Based on what you described, this should be assessed the same day. It is not a diagnosis.",
    "see-doctor-soon":
      "From the information given, this does not look like an emergency, but it should be checked by a clinician soon.",
    "self-care":
      "From the information given, this does not look like an emergency. Rest, fluids and monitoring are reasonable first steps.",
  },
  hi: {
    emergency:
      "आपके विवरण में कम से कम एक आपातकालीन खतरे का संकेत है। यह निदान नहीं है, लेकिन अभी आपातकालीन देखभाल ज़रूरी है।",
    urgent: "आपने जो बताया, उसके आधार पर उसी दिन जाँच होनी चाहिए। यह निदान नहीं है।",
    "see-doctor-soon":
      "दी गई जानकारी से यह आपातकाल नहीं लगता, लेकिन जल्द ही डॉक्टर से जाँच करानी चाहिए।",
    "self-care":
      "दी गई जानकारी से यह आपातकाल नहीं लगता। आराम, पानी और लक्षणों पर नज़र रखना पहला उचित कदम है।",
  },
  "hi-Latn": {
    emergency:
      "Aapke description mein kam se kam ek emergency red flag hai. Ye diagnosis nahi hai, lekin abhi emergency care zaroori hai.",
    urgent:
      "Aapne jo bataya uske basis par usi din jaanch honi chahiye. Ye diagnosis nahi hai.",
    "see-doctor-soon":
      "Di gayi information se ye emergency nahi lagta, lekin jald doctor se jaanch karani chahiye.",
    "self-care":
      "Di gayi information se ye emergency nahi lagta. Aaram, paani aur symptoms par nazar rakhna pehla theek kadam hai.",
  },
};

const GENERAL_INFO: Record<Locale, string> = {
  en: "Many symptoms have common, non-serious causes, and many serious conditions start with ordinary symptoms. That is why the next steps below focus on when and where to get checked rather than on naming a condition.",
  hi: "कई लक्षणों के सामान्य, गंभीर न होने वाले कारण होते हैं, और कई गंभीर स्थितियाँ साधारण लक्षणों से शुरू होती हैं। इसलिए नीचे अगले कदम यह बताते हैं कि कब और कहाँ जाँच करानी है, न कि किसी बीमारी का नाम।",
  "hi-Latn":
    "Kai symptoms ke common, non-serious causes hote hain, aur kai serious conditions ordinary symptoms se shuru hoti hain. Isliye neeche next steps ye batate hain ki kab aur kahan jaanch karani hai, na ki kisi bimari ka naam.",
};

// No \b around Devanagari: JavaScript word boundaries are ASCII-only, so a
// boundary-anchored Hindi pattern can never match.
const URGENT_PATTERNS: RegExp[] = [
  /\bhigh(-grade)? fever\b/,
  /\bfever (of |above |over )?10[3-7](\.\d)?\b/,
  /\b10[3-7](\.\d)? ?(°|degree|deg|f\b)/,
  /\b(can't|cant|cannot) keep (fluids|water|anything|food) down\b/,
  /\bdehydrat/,
  /\bconfus(ed|ion)\b/,
  /\bvision changes?\b/,
  /\bblurr(ed|y) vision\b/,
  /\bwheez/,
  /\brash (is )?spreading\b/,
  /\bblood in (my )?(stool|urine|potty)\b/,
  /\b(black|tarry) stools?\b/,
  /\bunexplained weight loss\b/,
  /\blump\b/,
  /(तेज|तेज़) (बुखार|ज्वर)/,
  /बुखार( \S+)? (तेज|तेज़)/,
  /उल्टी( \S+)? (नहीं रुक|रुक नहीं|बंद नहीं)/,
  /पानी( \S+)? (नहीं रुक|नहीं टिक)/,
  /भ्रम/,
  /(नज़र|नजर) (में बदलाव|धुंधल)/,
  /धुंधला (दिख|दिखाई)/,
  /(पेशाब|मल) में खून/,
  /\b(tez|bahut) bukhar\b/,
  /\bbukhar( \S+)? (tez|zyada|jyada)\b/,
  /\bulti( \S+)? (nahi ruk|ruk nahi|band nahi)/,
  /\bpaani( \S+)? (nahi ruk|nahi tik)/,
  /\bdhundhla\b/,
];

function splitSymptoms(text: string): string[] {
  const parts = text
    .split(/[,;\n•·]+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    const single = text.replace(/\s+/g, " ").trim();
    return single ? [single.slice(0, 220)] : [];
  }
  return parts.slice(0, 12).map((s) => s.slice(0, 160));
}

export function assessSymptoms(input: TriageInput, locale: Locale): TriageResult {
  const symptomsText = (input.symptoms || "").slice(0, 2000);
  const safety = detectRedFlags(symptomsText);
  const severity = Math.min(10, Math.max(1, Math.round(Number(input.severity) || 1)));
  const duration = input.duration;

  const normalised = normaliseForSafety(symptomsText);
  const urgentKeyword = URGENT_PATTERNS.some((p) => p.test(normalised));

  let urgency: Urgency = "self-care";
  if (safety.emergency) urgency = "emergency";
  else if (safety.level === "urgent") urgency = "urgent";
  else if (severity >= 8) urgency = "urgent";
  else if (severity >= 6 && (duration === "4-7-days" || duration === "more-than-week")) urgency = "urgent";
  else if (urgentKeyword) urgency = "urgent";
  else if (severity >= 5) urgency = "see-doctor-soon";
  else if (duration === "more-than-week") urgency = "see-doctor-soon";
  else if (duration === "4-7-days" && severity >= 3) urgency = "see-doctor-soon";

  return {
    urgency,
    emergency: urgency === "emergency",
    redFlags: safety.hits,
    symptoms: splitSymptoms(symptomsText),
    duration,
    durationLabel: DURATION_LABEL[locale][duration] ?? DURATION_LABEL.en[duration],
    severity,
    summary: SUMMARY[locale][urgency],
    generalInfo: GENERAL_INFO[locale],
    nextSteps: NEXT_STEPS[locale][urgency],
    disclaimer: DISCLAIMER[locale],
  };
}

export function urgencyLabel(urgency: Urgency, locale: Locale): string {
  const labels: Record<Locale, Record<Urgency, string>> = {
    en: {
      "self-care": "Self-care",
      "see-doctor-soon": "See a doctor soon",
      urgent: "Urgent care",
      emergency: "Emergency",
    },
    hi: {
      "self-care": "स्वयं देखभाल",
      "see-doctor-soon": "जल्द डॉक्टर से मिलें",
      urgent: "तत्काल देखभाल",
      emergency: "आपातकाल",
    },
    "hi-Latn": {
      "self-care": "Self-care",
      "see-doctor-soon": "Jald doctor se milo",
      urgent: "Urgent care",
      emergency: "Emergency",
    },
  };
  return labels[locale][urgency];
}

export function urgencyTone(urgency: Urgency): "success" | "warning" | "urgent" | "danger" {
  switch (urgency) {
    case "emergency":
      return "danger";
    case "urgent":
      return "urgent";
    case "see-doctor-soon":
      return "warning";
    default:
      return "success";
  }
}
