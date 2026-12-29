import type { TriageResult } from "@/lib/triage";

export type SourceKind = "pubchem" | "openfda" | "europepmc" | "static";

export type Source = {
  id: number;
  kind: SourceKind;
  title: string;
  url: string;
  detail?: string;
};

export type EmergencyPayload = {
  title: string;
  body: string;
  call: string;
  flags: string[];
  /** Self-harm language: also offer the mental-health helpline. */
  crisis?: boolean;
};

export type ChatPayload = {
  answer: string;
  degraded: boolean;
  sources: Source[];
  conversationId: string | null;
  messageId: string | null;
  /** Short, human, localized sentence. Never a provider error. */
  notice: string | null;
  triage: TriageResult | null;
  emergency: EmergencyPayload | null;
};
