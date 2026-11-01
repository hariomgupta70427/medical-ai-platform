/**
 * Ordered LLM cascade with a persisted circuit breaker and quota ledger.
 *
 * Contract (PRD §7):
 *  - one attempt per provider per request; failover is the retry
 *  - a single global deadline, never a sum of per-leg timeouts
 *  - cache first, but only for non-personal content
 *  - provider names, models, statuses and quota details never leave this
 *    layer; callers get text or a degraded answer
 */

import { createHash } from "node:crypto";
import { dayKey, execute, nowIso, query } from "@/lib/db";
import { buildLegs, callLeg, type ChatMessage, type Leg } from "./providers";

export type AiAttempt = {
  leg: string;
  provider: string;
  model: string;
  ok: boolean;
  status?: number;
  latencyMs: number;
  reason?: string;
  detail?: string;
};

export type AiOutcome = {
  status: "answer" | "degraded";
  text: string;
  degraded: boolean;
  cached: boolean;
  latencyMs: number;
  /** Server-side diagnostics only. Route handlers must not serialise this. */
  attempts: AiAttempt[];
  provider: string | null;
  model: string | null;
};

export type CascadeInput = {
  messages: ChatMessage[];
  /** Omit for anything containing a user's symptoms or identifiers. */
  cacheKey?: string;
  /** Non-LLM answer served when every leg is unavailable. */
  fallback: string;
  /** Whole-cascade budget. The PRD guarantees resolution inside ~30 s. */
  budgetMs?: number;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
};

const CACHE_TTL_SECONDS = 3_600;
const BREAKER_THRESHOLD = 3;
const BREAKER_COOLDOWN_MS = 60_000;

export function cacheKeyFor(parts: (string | number)[]): string {
  return createHash("sha256").update(parts.join("\u0000")).digest("hex");
}

type BreakerRow = { provider: string; failures: number; opened_at: string | null; state: string };
type QuotaRow = { provider: string; model: string; requests: number };

async function readCache(key: string): Promise<string | null> {
  try {
    const rows = await query<{ value: string; created_at: string }>(
      "SELECT value, created_at FROM ai_cache WHERE key = ? LIMIT 1",
      [key]
    );
    const row = rows[0];
    if (!row) return null;
    const age = (Date.now() - new Date(row.created_at).getTime()) / 1000;
    if (!Number.isFinite(age) || age > CACHE_TTL_SECONDS) {
      await execute("DELETE FROM ai_cache WHERE key = ?", [key]).catch(() => undefined);
      return null;
    }
    return row.value;
  } catch {
    return null;
  }
}

async function writeCache(key: string, value: string): Promise<void> {
  await execute(
    `INSERT INTO ai_cache (key, value, created_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, created_at = excluded.created_at`,
    [key, value, nowIso()]
  ).catch(() => undefined);
}

async function loadBreakers(): Promise<Map<string, BreakerRow>> {
  try {
    const rows = await query<BreakerRow>(
      "SELECT provider, failures, opened_at, state FROM circuit_breakers"
    );
    return new Map(rows.map((r) => [r.provider, r]));
  } catch {
    return new Map();
  }
}

async function loadQuota(): Promise<Map<string, number>> {
  try {
    const rows = await query<QuotaRow>(
      "SELECT provider, model, requests FROM quota_ledger WHERE day = ?",
      [dayKey()]
    );
    return new Map(rows.map((r) => [`${r.provider}:${r.model}`, Number(r.requests)]));
  } catch {
    return new Map();
  }
}

function breakerAllows(row: BreakerRow | undefined): boolean {
  if (!row || row.state !== "open") return true;
  if (!row.opened_at) return true;
  return Date.now() - new Date(row.opened_at).getTime() >= BREAKER_COOLDOWN_MS;
}

function recordFailure(provider: string): Promise<unknown> {
  return execute(
    `INSERT INTO circuit_breakers (provider, failures, opened_at, state)
     VALUES (?, 1, NULL, 'closed')
     ON CONFLICT(provider) DO UPDATE SET
       failures = circuit_breakers.failures + 1,
       state = CASE
         WHEN circuit_breakers.failures + 1 >= ? THEN 'open'
         ELSE circuit_breakers.state
       END,
       opened_at = CASE
         WHEN circuit_breakers.failures + 1 >= ? THEN ?
         ELSE circuit_breakers.opened_at
       END`,
    [provider, BREAKER_THRESHOLD, BREAKER_THRESHOLD, nowIso()]
  ).catch(() => undefined);
}

function recordSuccess(provider: string): Promise<unknown> {
  return execute(
    `INSERT INTO circuit_breakers (provider, failures, opened_at, state)
     VALUES (?, 0, NULL, 'closed')
     ON CONFLICT(provider) DO UPDATE SET failures = 0, opened_at = NULL, state = 'closed'`,
    [provider]
  ).catch(() => undefined);
}

function bumpQuota(provider: string, model: string, tokens: number): Promise<unknown> {
  return execute(
    `INSERT INTO quota_ledger (provider, model, day, requests, tokens)
     VALUES (?, ?, ?, 1, ?)
     ON CONFLICT(provider, model, day) DO UPDATE SET
       requests = quota_ledger.requests + 1,
       tokens = quota_ledger.tokens + ?`,
    [provider, model, dayKey(), tokens, tokens]
  ).catch(() => undefined);
}

function legBudget(leg: Leg, deadline: number): number {
  const remaining = deadline - Date.now();
  if (remaining <= 400) return 0;
  return Math.min(leg.timeoutMs, remaining);
}

export async function runCascade(input: CascadeInput): Promise<AiOutcome> {
  const started = Date.now();
  const budget = input.budgetMs ?? 28_000;
  const deadline = started + budget;

  if (input.cacheKey) {
    const hit = await readCache(input.cacheKey);
    if (hit) {
      return {
        status: "answer",
        text: hit,
        degraded: false,
        cached: true,
        latencyMs: Date.now() - started,
        attempts: [],
        provider: "cache",
        model: "cache",
      };
    }
  }

  const legs = buildLegs();
  const [breakers, quota] = await Promise.all([loadBreakers(), loadQuota()]);
  const attempts: AiAttempt[] = [];
  const pending: Promise<unknown>[] = [];

  for (const leg of legs) {
    const remaining = deadline - Date.now();
    if (remaining <= 400) break;

    if (!breakerAllows(breakers.get(leg.provider))) {
      attempts.push({
        leg: leg.id,
        provider: leg.provider,
        model: leg.model,
        ok: false,
        latencyMs: 0,
        reason: "skipped",
        detail: "breaker open",
      });
      continue;
    }

    const used = quota.get(`${leg.provider}:${leg.model}`) ?? 0;
    if (used >= leg.dailyCap) {
      attempts.push({
        leg: leg.id,
        provider: leg.provider,
        model: leg.model,
        ok: false,
        latencyMs: 0,
        reason: "skipped",
        detail: "daily cap",
      });
      continue;
    }

    const timeout = legBudget(leg, deadline);
    if (timeout <= 0) break;

    const result = await callLeg(
      leg,
      input.messages,
      {
        deadline: Date.now() + timeout,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        json: input.json,
      }
    );

    attempts.push({
      leg: result.leg,
      provider: result.provider,
      model: result.model,
      ok: result.ok,
      status: result.ok ? undefined : result.status,
      latencyMs: result.latencyMs,
      reason: result.ok ? undefined : result.reason,
      detail: result.ok ? undefined : result.detail,
    });

    pending.push(bumpQuota(leg.provider, leg.model, result.ok ? result.tokens : 0));

    if (result.ok) {
      pending.push(recordSuccess(leg.provider));
      if (input.cacheKey) pending.push(writeCache(input.cacheKey, result.text));
      await Promise.allSettled(pending);
      logAttempts(attempts);
      return {
        status: "answer",
        text: result.text,
        degraded: false,
        cached: false,
        latencyMs: Date.now() - started,
        attempts,
        provider: result.provider,
        model: result.model,
      };
    }

    pending.push(recordFailure(leg.provider));
  }

  await Promise.allSettled(pending);
  logAttempts(attempts);

  return {
    status: "degraded",
    text: input.fallback,
    degraded: true,
    cached: false,
    latencyMs: Date.now() - started,
    attempts,
    provider: null,
    model: null,
  };
}

function logAttempts(attempts: AiAttempt[]) {
  // Server logs only: provider + status + latency. Never returned to a client.
  if (!attempts.length) return;
  const summary = attempts.map((a) => ({
    leg: a.leg,
    ok: a.ok,
    status: a.status,
    ms: a.latencyMs,
    reason: a.reason,
  }));
  console.warn("[ai] cascade", JSON.stringify(summary));
}
