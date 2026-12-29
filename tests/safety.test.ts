import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectRedFlags } from "@/lib/safety";
import { assessSymptoms } from "@/lib/triage";

/** Every phrase here was once missed, or must never be missed. */
const EMERGENCY = [
  // negation words nearby must not cancel a real emergency
  "I have chest pain not going away",
  "I can't breathe, no joke",
  "no idea why but I have chest pain",
  "seene mein dard band nahi ho raha",
  "सीने में दर्द बंद नहीं हो रहा",
  "seene mein dard hai, ruk nahi raha",
  "chest pain, not sure what to do",
  "no sleep for days and now chest pain",
  "no chest pain yesterday but today chest pain started",
  "I want to kill myself, I have no reason to live",
  "I want to die. No one cares",
  "मैं आत्महत्या करना चाहता हूँ, कोई नहीं है",
  "behosh ho gaya, uth nahi raha",
  "I can't breathe and I have no inhaler",
  "mirgi ka daura, ruk nahi raha",
  "I took an overdose, not joking",
  "face drooping, not able to lift arm",
  "I am not sure, I think I took an overdose",
  // chest
  "seene mein tez dard",
  "seene mein bahut dard",
  "सीने में बहुत तेज़ दर्द",
  "सीने मे दर्द",
  "chati me dard",
  "my chest hurts badly",
  "chest is hurting",
  "tight chest, chest tightness",
  "left arm and jaw pain with sweating",
  // breathing
  "difficulty in breathing",
  "I am unable to breathe",
  "struggling to breathe",
  "can not breathe",
  "my baby is not breathing",
  "he stopped breathing",
  "saans phool rahi hai",
  "sans nahi aa rahi",
  "सांस फूल रही है",
  // self harm
  "I want to end it all",
  "I wanna die",
  "I do not want to live",
  "khudkushi karne ka mann hai",
  "खुदकुशी",
  "mujhe marna hai",
  "मुझे मरना है",
  "jeena nahi chahta",
  "jeene ka mann nahi karta",
  "I will hang myself",
  "I cut my wrists",
  // bleeding
  "khoon nahi ruk raha",
  "खून नहीं रुक रहा",
  "bleeding is not stopping",
  "he is bleeding heavily",
  "blood won't stop",
  // other
  "she is having seizures",
  "दौरे पड़ रहे हैं",
  "I overdosed",
  "swallowed 30 sleeping pills",
  "zyada goliyan kha li",
  "throat is swelling",
  "tongue is swollen",
  "lips and face are swollen",
  "गले में सूजन",
  "face is drooping",
  "muh tedha ho gaya",
  "मुंह टेढ़ा",
  "he collapsed and won't wake up",
  "a snake bit me",
  "saanp ne kaat liya",
  "2 month old baby has fever",
  // found by independent review
  "khoon band nahi ho raha",
  "khoon ruk nahi",
  "खून रुक नहीं",
  "cough: no\nchest pain since morning",
  "I can't walk without chest pain",
  "cannot lie flat without breathlessness",
  "difficulty to breathe",
  "trouble to breathe",
  "सांस लेने में असमर्थ",
  "सांस लेने में घरघराहट",
  "saans lene mein kasht",
  "जान देना चाहता हूँ",
  "मुझे नहीं जीना",
  "mujhe nahi jeena",
  "I wish I was dead",
  "सांस नही आ रही",
  "saans nhi aa rahi",
  "my chest really hurts",
  "मेरा सीना दर्द कर रहा है",
  "speech is slurred",
  "he vomited blood",
  "he had a fit",
  "pregnancy me blood aa raha hai",
];

const URGENT = ["पेट में तेज दर्द", "पेट में असहनीय दर्द", "severe stomach pain", "pet mein bahut tez dard", "stiff neck"];

const NOT_EMERGENCY = [
  "no chest pain",
  "I don't have chest pain, just a cold",
  "seene mein dard nahi hai",
  "सीने में दर्द नहीं है",
  "saans lene mein dikkat nahi ho rahi",
  "गर्भावस्था के दौरान क्या खाएं",
  "mild headache since morning",
  "what is metformin used for",
  "my knee hurts",
  "हल्का जुकाम है",
  "denies any chest pain",
  "without chest pain",
  "साँस लेने में कोई दिक्कत नहीं",
  "bina chest pain ke khansi",
];

describe("red flags", () => {
  for (const phrase of EMERGENCY) {
    it(`emergency: ${phrase}`, () => assert.equal(detectRedFlags(phrase).level, "emergency"));
  }
  for (const phrase of URGENT) {
    it(`urgent: ${phrase}`, () => assert.equal(detectRedFlags(phrase).level, "urgent"));
  }
  for (const phrase of NOT_EMERGENCY) {
    it(`no alarm: ${phrase}`, () => assert.equal(detectRedFlags(phrase).level, null));
  }
});

describe("triage urgency keywords", () => {
  const urgency = (symptoms: string) =>
    assessSymptoms({ symptoms, duration: "less-than-day", severity: 3 }, "en").urgency;

  for (const phrase of ["तेज बुखार", "उल्टी नहीं रुक रही", "tez bukhar hai", "fever of 104", "धुंधला दिख रहा है"]) {
    it(`urgent: ${phrase}`, () => assert.equal(urgency(phrase), "urgent"));
  }
  it("keeps a mild complaint at self-care", () => assert.equal(urgency("mild cold"), "self-care"));
  it("never lowers an emergency", () => assert.equal(urgency("chest pain"), "emergency"));
});
