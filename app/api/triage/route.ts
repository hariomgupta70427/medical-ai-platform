import { randomUUID } from "node:crypto";
import { z } from "zod";
import { apiError, getClientIp, isSameOrigin, json, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { execute, nowIso } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { assessSymptoms, type DurationBand, type TriageResult } from "@/lib/triage";
import { isLocale, translate, type Locale } from "@/lib/i18n";
import { buildTriageMessages } from "@/lib/ai/prompts";
import { runCascade } from "@/lib/ai/cascade";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

const Duration = z.enum(["less-than-day", "1-3-days", "4-7-days", "more-than-week"]);

const RequestSchema = z.object({
  symptoms: z.string().trim().min(2).max(2_000),
  duration: Duration,
  severity: z.coerce.number().int().min(1).max(10),
  locale: z.string().optional(),
  save: z.boolean().optional(),
});

const EnrichmentSchema = z.object({
  context: z.string().trim().min(20).max(1_400),
  watchFor: z.array(z.string().trim().min(3).max(180)).min(2).max(6),
});

type Enrichment = z.infer<typeof EnrichmentSchema>;

function pickLocale(value: string | undefined, userLocale?: string): Locale {
  if (isLocale(value)) return value;
  if (isLocale(userLocale)) return userLocale;
  return "en";
}

function parseEnrichment(text: string): Enrichment | null {
  const cleaned = text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  try {
    const parsed = EnrichmentSchema.safeParse(JSON.parse(cleaned));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return apiError("Invalid origin", 403);

  const raw = await readJson<unknown>(req);
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError("Add your symptoms, how long they have lasted, and how severe they feel.");
  }

  const body = parsed.data;
  const user = await getSessionUser();
  const locale = pickLocale(body.locale, user?.locale);
  const who = user ? `user:${user.id}` : `ip:${getClientIp(req)}`;

  const result: TriageResult = assessSymptoms(
    {
      symptoms: body.symptoms,
      duration: body.duration as DurationBand,
      severity: body.severity,
    },
    locale
  );

  // Emergency results are rule-only and are never rate limited.
  if (!result.emergency) {
    const limit = await checkRateLimit(`triage:${who}`, user ? 30 : 8, 60 * 60);
    if (!limit.ok) return apiError(translate(locale, "common.slowDown"), 429, "SLOW_DOWN");
  }

  let enrichment: (Enrichment & { degraded: boolean }) | null = null;

  // Emergency escalation is already decided by rules; never ask a model to
  // restate or soften it.
  if (!result.emergency) {
    const messages = buildTriageMessages({
      locale,
      symptoms: body.symptoms,
      durationLabel: result.durationLabel,
      severity: result.severity,
      urgency: result.urgency,
      redFlags: result.redFlags.map((f) => f.label[locale]),
    });

    const outcome = await runCascade({
      messages,
      fallback: "",
      budgetMs: 18_000,
      temperature: 0.25,
      maxTokens: 800,
      json: true,
    });

    const parsedEnrichment = outcome.degraded ? null : parseEnrichment(outcome.text);
    if (parsedEnrichment) {
      enrichment = { ...parsedEnrichment, degraded: false };
    }
  }

  let saved = false;
  if (user && body.save) {
    try {
      await execute(
        `INSERT INTO triage_records (id, user_id, symptoms_json, urgency, red_flags_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          user.id,
          JSON.stringify({
            symptoms: body.symptoms.slice(0, 2_000),
            duration: body.duration,
            severity: body.severity,
          }),
          result.urgency,
          JSON.stringify(result.redFlags.map((f) => f.id)),
          nowIso(),
        ]
      );
      saved = true;
    } catch (err) {
      console.error("triage save failed", err instanceof Error ? err.message : err);
    }
  }

  return json({
    result,
    enrichment,
    saved,
  });
}
