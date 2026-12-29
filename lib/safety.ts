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
      /\bchest (pains?|pressure|tightness|heaviness|discomfort)\b/,
      /\bchest (is |feels )?(hurts?|hurting|paining|aching|tight|heavy|crushing)\b/,
      /\b(pain|pressure|tightness|heaviness) (in|on) (my |the |his |her )?(left side of (my |the )?)?chest\b/,
      /\bcrushing chest\b/,
      /\bheart attack\b/,
      /\b(seene|seena|seeney|sine|chhati|chhaati|chati|chest) (mein|me|mai|main|par|pe)( \S+){0,3}? (dard|dabav|dabaav|pressure|bhaari|bhari|bhaaripan|bharipan|pain)\b/,
      /\b(seene|seena|chhati|chhaati) (ka|mein ka) dard\b/,
      /(सीने|सीना|छाती) (में|मे|पर)( \S+){0,3}? (दर्द|दबाव|भारीपन|भारी)/,
      /सीना (भारी|दब)/,
      /दिल का दौरा/,
      /\b(left )?(arm|jaw)( and (arm|jaw))? pain\b.{0,40}\bsweat/,
      /\bsweat(ing)?\b.{0,40}\b(left arm|jaw) pain\b/,
      /\bchest( \S+)? (really |badly |very much )?(hurts|hurting|paining|aching)\b/,
      /(सीना|छाती)( \S+){0,2}? (दर्द|दुख)/,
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
      /\b(can't|cant|cannot|can not|unable to|not able to|struggling to|hard to|difficult to) breath(e|ing)?\b/,
      /\b(difficulty|trouble|problem) (in |with |to )?breath(e|ing)\b/,
      /\bbreathing (problem|difficulty|trouble)s?\b/,
      /\bshort(ness)? of breath\b/,
      /\bbreathless(ness)?\b/,
      /\bgasping\b/,
      /\bchoking\b/,
      /\bsaa?ns( \S+){0,2}? (nahi|nahin|nai|phool|phul|ful|ruk|atak|ukhad)/,
      /\bsaa?ns (lene )?(mein|me)( \S+){0,2}? (dikkat|takleef|taklif|problem|pareshani|mushkil|dard)\b/,
      /\bdam ghut/,
      /(साँस|सांस)( \S+){0,2}? (नहीं|फूल|रुक|अटक|उखड़)/,
      /(साँस|सांस) (लेने )?में( \S+){0,2}? (दिक्कत|तकलीफ|तकलीफ़|परेशानी|कठिनाई|मुश्किल|दर्द)/,
      /दम घुट/,
      /\b(not breathing|stopped breathing|isn't breathing|no longer breathing)\b/,
      /\b(turning|turned|lips are) blue\b/,
      /\b(difficulty|trouble) to breathe?\b/,
      /\bsaa?ns lene (mein|me)\b(?!( \S+){0,3}? (nahi|nahin|nai)\b)/,
      /(साँस|सांस) लेने में(?!( \S+){0,3}? नहीं)/,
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
      /\b(face|mouth) (is )?(droop|drooping|drooped|twisted)\b/,
      /\bfacial droop\b/,
      /\bslurr(ed|ing) (speech|words)\b/,
      /\b(can't|cant|cannot|unable to) speak\b/,
      /\bweakness (on |in )?one side\b/,
      /\bone side (of (the |my |his |her )?(body|face) )?(is |feels |went )?(weak|numb|paraly)/,
      /\bparaly[sz](ed|is)\b/,
      /\bsudden numbness\b/,
      /\bsudden (vision loss|loss of vision)\b/,
      /\blakwa\b/,
      /\b(chehra|muh|mooh|munh) (ek taraf|tedha)\b/,
      /बोलने में (दिक्कत|परेशानी)/,
      /लकवा/,
      /(चेहरा|मुँह|मुंह) (टेढ़ा|एक तरफ)/,
      /एक तरफ (की )?कमज/,
      /अचानक (नजर|नज़र|दिखना बंद)/,
      /\b(speech|words) (is |are )?(slurred|slurring)\b/,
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
      /\bkill(ing)? myself\b/,
      /\bend(ing)? (my life|it all)\b/,
      /\btake my (own )?life\b/,
      /\bself[-\s]?harm\b/,
      /\b(hurt|harm|cut|cutting|hurting) (myself|my wrists?)\b/,
      /\b(don't|dont|do not) want to (live|be alive|wake up)\b/,
      /\bwant(ed)? to die\b/,
      /\bbetter off dead\b/,
      /\bno (reason|point) (to|in) liv/,
      /\bmar(na| ja+na)( \S+)? chaht/,
      /\bmarne ka (mann|man|dil)\b/,
      /\bje+ne ka (mann|man|dil) (nahi|nahin|nai)\b/,
      /\bje+na nahi\b/,
      /\b(apni )?(jaan|zindagi|jindagi) (khatam|le lu|de du|dena chah)/,
      /\bkhud ?(ko )?(khatam|maar)/,
      /\bkhudk(hu|u)shi\b/,
      /\batma ?hatya\b/,
      /\bkhud ko (nuksan|nukhsan|chot)/,
      /आत्महत्या/,
      /(खुदकुशी|ख़ुदकुशी)/,
      /मर(ना| जाना)( \S+)? चाहत/,
      /मरने का (मन|दिल)/,
      /जीने का (मन|दिल) नहीं/,
      /जीना नहीं/,
      /(जान दे (दू|देना)|(ज़िंदगी|जिंदगी) (खत्म|ख़त्म))/,
      /खुद को (नुकसान|खत्म|ख़त्म|चोट)/,
      /\b(wanna|going to|gonna) (die|kill myself|end it)\b/,
      /\bhang(ing)? myself\b/,
      /\b(mujhe|muje|mujhko) (ab )?marna hai\b/,
      /(मुझे|मुझको) (अब )?मरना है/,
      /फांसी|फाँसी/,
      /\b(phansi|faansi|fansi) (laga|lena|le lu)/,
      /जान देना/,
      /नहीं जीना/,
      /\b(nahi|nahin|nai) je+na\b/,
      /\bwish i (was|were) dead\b/,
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
      /\b(severe|heavy|uncontrolled) bleeding\b/,
      /\bbleeding (a lot|heavily|badly|profusely)\b/,
      /\bbleeding (that )?(won't|wont|will not|does not|doesn't) stop\b/,
      /\b(won't|wont|will not|can't|cant) stop (the )?bleeding\b/,
      /\bblood (is )?(pouring|gushing|spurting)\b/,
      /\b(vomiting|throwing up|coughing( up)?) blood\b/,
      /\bblood in (my )?vomit\b/,
      /\bbahut (zyada |jyada )?khoon\b/,
      /\bkhoon( \S+)? (aa|aaya|ruk|beh|band)/,
      /\bkhoon ki ulti\b/,
      /बहुत (ज्यादा |ज़्यादा )?खून/,
      /खून( \S+)? (आ|रुक|बह|बंद)/,
      /खून की उल्टी/,
      /\bbleeding (is )?(not|isn't) stopping\b/,
      /\bblood (won't|wont|will not|is not|isn't) stop(ping)?\b/,
      /\bkhoon nahi(n)? (ruk|band)/,
      /खून (नहीं|बंद नहीं)( हो)? (रुक|बंद|रहा)/,
      /\b(vomited|vomits|coughed( up)?|threw up) blood\b/,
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
      /\bthroat (is )?(closing|swelling|swollen|tight)/,
      /\b(tongue|face|lips?) (is |are )?(swell|swollen)/,
      /\bswollen (tongue|face|lips?|throat)\b/,
      /\bsevere allergic reaction\b/,
      /\bgala (band|sooj)/,
      /\b(jibh|jeebh) (sooj|sunn)/,
      /जीभ (सूज|सुन्न)/,
      /गला (बंद|सूज)/,
      /चेहरा सूज/,
      /\b(lips?|face|tongue|throat)( and (lips?|face|tongue|throat))+ (is |are )?(swell|swollen)/,
      /गले में सूजन/,
      /\bgale (mein|me) soojan\b/,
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
      /\bseizures?\b/,
      /\bconvulsion/,
      /\bhaving fits\b/,
      /\bmirgi\b/,
      /मिर्गी/,
      /दौर[ाे](?!न)/,
      /झटके/,
      /\b(had|having|has) (a )?fits?\b(?! of)/,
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
      /\b(passed|passing) out\b/,
      /\bfaint(ed|ing)\b/,
      /\bcollapsed\b/,
      /\bunresponsive\b/,
      /\bnot waking up\b/,
      /\bbeho+sh/,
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
      /\boverdos(e|ed|ing)\b/,
      /\bpoison(ed|ing)\b/,
      /\btoo many (\S+ )?(pills|tablets|medicines|capsules)\b/,
      /\b(took|taken|swallowed|ate) (all (the |my )?|a lot of |a whole (bottle|strip) of )(\S+ )?(pills|tablets|medicines|capsules|strip|bottle)\b/,
      /\b(swallowed|drank|consumed) (\S+ )?poison\b/,
      /\b(bahut|zyada|jyada|saari|sari)( \S+)? (goli|goliyan|goliya|golian|tablets?|dawai?|dawaiyan) (kha|le) (li|liya|lee|liye)\b/,
      /\b(zeher|zahar|jahar)\b/,
      /जहर/,
      /ज़हर/,
      /ओवरडोज/,
      /(बहुत|ज्यादा|ज़्यादा|सारी)( \S+)? (गोली|गोलियां|गोलियाँ|दवा|दवाइयां|दवाइयाँ) (खा|ले) /,
      /(ज्यादा गोलियां|ज़्यादा गोलियाँ)/,
      /\b(took|taken|swallowed|ate|had) \d{2,} (\S+ )?(pills|tablets|capsules)\b/,
      /\b(drank|swallowed|drunk) (phenyl|pesticide|insecticide|rat poison|kerosene|acid)\b/,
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
      /\bpregnan(t|cy).{0,40}\bblood\b/,
      /(प्रेग्नेंसी|प्रेगनेंसी|गर्भ).{0,30}(खून|रक्त|ब्लीडिंग)/,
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
    id: "infant-fever",
    level: "emergency",
    patterns: [
      /\b(newborn|neonate|[1-9]\d?[ -]?(day|week)s?[ -]old|(1|2|one|two)[ -]?months?[ -]old)\b.{0,60}\b(fever|temperature|bukhar)\b/,
      /\b(fever|temperature|bukhar)\b.{0,60}\b(newborn|neonate|[1-9]\d?[ -]?(day|week)s?[ -]old|(1|2|one|two)[ -]?months?[ -]old)\b/,
      /(नवजात|[12१२] ?महीने).{0,40}(बुखार|ताप)/,
      /(बुखार|ताप).{0,40}(नवजात|[12१२] ?महीने (के|का|की) (बच्च|शिशु))/,
    ],
    label: {
      en: "Fever in a very young baby",
      hi: "बहुत छोटे शिशु में बुखार",
      "hi-Latn": "Bahut chhote baby mein bukhar",
    },
    guidance: {
      en: "Fever in a baby under 3 months needs a doctor immediately. Do not give medicine and wait.",
      hi: "3 महीने से छोटे शिशु में बुखार होने पर तुरंत डॉक्टर के पास जाएँ। दवा देकर इंतज़ार न करें।",
      "hi-Latn": "3 mahine se chhote baby mein bukhar ho to turant doctor ke paas jao. Dawa dekar wait mat karo.",
    },
  },
  {
    id: "snake-bite",
    level: "emergency",
    patterns: [
      /\bsnake ?(bite|bit)\b/,
      /\b(bitten|bit) by (a )?snake\b/,
      /\bsaa?n?p ne (kaat|kat|das)/,
      /(सांप|साँप) (ने )?(काट|डस)/,
    ],
    label: {
      en: "Snake bite",
      hi: "साँप का काटना",
      "hi-Latn": "Saanp ka kaatna",
    },
    guidance: {
      en: "Get to a hospital with anti-venom now. Keep the limb still. Do not cut, suck or tie the bite tightly.",
      hi: "तुरंत एंटी-वेनम वाले अस्पताल जाएँ। अंग को स्थिर रखें। काटने की जगह को न काटें, न चूसें और कसकर न बाँधें।",
      "hi-Latn": "Turant anti-venom wale hospital jao. Limb ko still rakho. Bite ko cut, suck ya tight tie mat karo.",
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
      /\b(severe|worst|unbearable|excruciating) (stomach|abdominal|belly|tummy) (pain|ache)\b/,
      /पेट( \S+){0,3}? (तेज|तेज़|असहनीय|भयंकर)( \S+)? दर्द/,
      /पेट में( \S+)? बहुत( \S+)? दर्द/,
      /\bpet (mein|me)( \S+){0,2}? (tez|zor|asahniya|bhayankar|bahut)( \S+)? dard\b/,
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

/**
 * Negation is deliberately narrow. A broad "is there a 'not' nearby?" check
 * silently dropped "chest pain not going away" and "I can't breathe, no joke".
 * A hit is only suppressed when the denial is attached to the symptom itself;
 * anything ambiguous stays flagged (escalate up, never down).
 */
const NEGATED_BEFORE =
  /(?:\b(?:no|without|denies|denied|no history of|don't have|dont have|do not have|doesn't have|does not have|not having|not experiencing|not feeling|bina)|बिना)\s+(?:any\s+)?$/;

// Hindi / Hinglish deny after the symptom: "seene mein dard nahi hai".
const NEGATED_AFTER =
  /^\s*(?:nahi|nahin|nai|नहीं)(?:\s+(?:hai|hain|h|tha|है|हैं|था|ho (?:raha|rahi)(?: hai)?|हो (?:रहा|रही)(?: है)?))?\s*(?=$|[.,;!?।]|\s(?:but|lekin|magar|bas|लेकिन|मगर|बस)(?:\s|$))/;

/** Self-harm language is never discounted, whatever surrounds it. */
const NEVER_NEGATED = new Set(["suicidal"]);

// "I can't walk without chest pain" reports the symptom; it does not deny it.
const INABILITY_WITHOUT =
  /\b(?:can't|cant|cannot|can not|unable|not able|hard|difficult)\b[^.;!?]{0,30}\bwithout\s+(?:any\s+)?$/;

// "khoon band nahi ho raha" means it has not stopped: "nahi" denies the
// stopping, not the bleeding.
const ENDS_IN_STOPPING = /(?:\b(?:ruk|rukta|band)|रुक|बंद)$/;

function isNegated(rule: Rule, text: string, index: number, matched: string): boolean {
  const before = text.slice(Math.max(0, index - 48), index);
  if (NEGATED_BEFORE.test(before) && !INABILITY_WITHOUT.test(before)) return true;
  if (rule.id === "severe-bleeding" || ENDS_IN_STOPPING.test(matched)) return false;
  return NEGATED_AFTER.test(text.slice(index + matched.length));
}

/** True when any occurrence of the pattern is not explicitly denied. */
function matches(rule: Rule, pattern: RegExp, text: string): boolean {
  const global = new RegExp(pattern.source, "g");
  for (const m of text.matchAll(global)) {
    if (NEVER_NEGATED.has(rule.id) || !isNegated(rule, text, m.index ?? 0, m[0])) return true;
  }
  return false;
}

/** Lower-case, unify quote marks, and strip punctuation noise before matching. */
export function normaliseForSafety(input: string): string {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”]/g, '"')
    // a line break ends a clause: "cough: no" must not deny the next line
    .replace(/\s*[\r\n]+\s*/g, ". ")
    .replace(/\s+/g, " ")
    // common short spellings of "not"
    .replace(/\bnhi\b/g, "nahi")
    .replace(/नही(?![\u0900-\u097F])/g, "नहीं")
    .trim();
}

export type SafetyResult = {
  level: RedFlagLevel | null;
  emergency: boolean;
  hits: RedFlagHit[];
  callToAction: Record<Locale, string> | null;
};

export function detectRedFlags(input: string): SafetyResult {
  const text = normaliseForSafety(input);

  if (!text) return { level: null, emergency: false, hits: [], callToAction: null };

  const hits: RedFlagHit[] = [];
  for (const rule of RULES) {
    if (rule.patterns.some((pattern) => matches(rule, pattern, text))) {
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
