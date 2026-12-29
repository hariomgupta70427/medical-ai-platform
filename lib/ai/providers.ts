/**
 * Provider adapters for the LLM cascade.
 *
 * Nothing in this file is ever serialised to the browser. Route handlers
 * receive a plain answer or a generic "busy" signal and nothing else
 * (PRD §7.7). One attempt per provider per request — the cascade itself is
 * the retry, so a single user question cannot burn six retry loops.
 */

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type ProviderId = "groq" | "nvidia" | "gemini" | "openrouter";

export type Leg = {
  /** Stable id used for breaker + ledger rows. */
  id: string;
  provider: ProviderId;
  model: string;
  /** Per-attempt timeout. The cascade also enforces a global deadline. */
  timeoutMs: number;
  /** Conservative free-tier daily request ceiling. */
  dailyCap: number;
  /**
   * Some free third-party models spend part of `max_tokens` on a hidden
   * reasoning channel before writing any visible content, and simply return
   * an empty message once they run out — confirmed live against several
   * NVIDIA Build and OpenRouter free models, which answered correctly at a
   * few hundred tokens and came back empty at the ~300-token budget the
   * voice call uses. This raises the floor for a leg known to do that,
   * trading a slightly larger (and still brief, per the prompt) answer for
   * one that is not silently swallowed.
   */
  minTokens?: number;
};

export type LegSuccess = {
  ok: true;
  text: string;
  provider: ProviderId;
  model: string;
  leg: string;
  latencyMs: number;
  tokens: number;
};

export type LegFailure = {
  ok: false;
  provider: ProviderId;
  model: string;
  leg: string;
  latencyMs: number;
  status?: number;
  reason: "timeout" | "http" | "empty" | "network" | "skipped";
  /** Server-side only. Never forwarded. */
  detail?: string;
};

export type LegResult = LegSuccess | LegFailure;

const env = (name: string): string => (process.env[name] ?? "").trim();

function modelFrom(name: string, fallback: string): string {
  return env(name) || fallback;
}

/**
 * Live-verified models, overridable per deployment without a code change.
 *
 * Groq tightened its free tier hard on 2026-12-14: every chat model dropped
 * to its own 100-request/day budget (confirmed from this project's own
 * `x-ratelimit-limit-requests: 100` response header on both legs below, each
 * counted independently per model) and 8,000 tokens/minute — down from the
 * much larger pre-December allowance this cap used to assume. That is still
 * a small budget overall, so the cascade falling through to Gemini, NVIDIA
 * and OpenRouter is what actually keeps the app answering once both Groq
 * legs are spent, not the Groq legs on their own.
 *
 * Gemini's free-tier numbers are not exposed via response headers the way
 * Groq's are, and published figures for an unpaid API key range from roughly
 * 250 to 1,500 requests/day depending on source and date; 250 is kept here
 * as the conservative reading, so the breaker opens before a real 429 rather
 * than after.
 */
export function buildLegs(): Leg[] {
  const legs: Leg[] = [];

  if (env("GROQ_API_KEY")) {
    legs.push({
      id: "groq-primary",
      provider: "groq",
      model: modelFrom("GROQ_MODEL_PRIMARY", "openai/gpt-oss-20b"),
      timeoutMs: 9_000,
      dailyCap: 90,
    });
    legs.push({
      id: "groq-secondary",
      provider: "groq",
      model: modelFrom("GROQ_MODEL_SECONDARY", "openai/gpt-oss-120b"),
      timeoutMs: 9_000,
      dailyCap: 90,
    });
  }

  if (env("GEMINI_API_KEY")) {
    legs.push({
      id: "gemini-flash-lite",
      provider: "gemini",
      model: modelFrom("GEMINI_MODEL", "gemini-flash-lite-latest"),
      timeoutMs: 10_000,
      dailyCap: 250,
    });
  }

  if (env("NVIDIA_API_KEY")) {
    // `minimaxai/minimax-m3.1-flash` (the previous primary leg) hung for a
    // full 20s with no response in live testing on 2026-12-29 and was
    // dropped rather than guessed at again; nemotron-3.5-lightning answered
    // correctly in ~5s with enough token budget, so it is the one NVIDIA leg
    // kept. NVIDIA Build is a no-SLA dev tier and the least predictable leg
    // in this cascade — several other models on the account's own list
    // timed out or hung during the same testing pass.
    legs.push({
      id: "nvidia-nemotron",
      provider: "nvidia",
      model: modelFrom("NVIDIA_MODEL_PRIMARY", "nvidia/nemotron-3.5-lightning-30b-a3b"),
      timeoutMs: 12_000,
      dailyCap: 800,
      minTokens: 500,
    });
  }

  if (env("OPENROUTER_API_KEY")) {
    // The previous model (dots-studio/dots-3-note-preview:free) was removed
    // from OpenRouter entirely (confirmed live: 404, "no provider serves
    // this model anymore"). OpenRouter's free catalog turns over often —
    // several other free models returned a 429 from upstream congestion
    // during the same testing pass, which is why this is the cascade's last
    // resort rather than an earlier leg.
    legs.push({
      id: "openrouter-free",
      provider: "openrouter",
      model: modelFrom("OPENROUTER_MODEL", "liquid/lfm-3-1.7b:free"),
      timeoutMs: 12_000,
      dailyCap: 45,
      minTokens: 400,
    });
  }

  return legs;
}

export function keyFor(provider: ProviderId): string {
  switch (provider) {
    case "groq":
      return env("GROQ_API_KEY");
    case "nvidia":
      return env("NVIDIA_API_KEY");
    case "gemini":
      return env("GEMINI_API_KEY");
    case "openrouter":
      return env("OPENROUTER_API_KEY");
  }
}

type CallOptions = {
  temperature?: number;
  maxTokens?: number;
  /** Absolute epoch ms after which the request must be abandoned. */
  deadline: number;
  /** Ask the provider for a JSON object where supported. */
  json?: boolean;
};

function effectiveTimeout(leg: Leg, deadline: number): number {
  const remaining = deadline - Date.now();
  if (remaining <= 250) return 0;
  return Math.min(leg.timeoutMs, remaining);
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number
): Promise<{ status: number; json: unknown; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

function failure(
  leg: Leg,
  started: number,
  reason: LegFailure["reason"],
  extra: { status?: number; detail?: string } = {}
): LegFailure {
  return {
    ok: false,
    provider: leg.provider,
    model: leg.model,
    leg: leg.id,
    latencyMs: Date.now() - started,
    reason,
    ...extra,
  };
}

/** OpenAI-compatible legs: Groq, NVIDIA Build, OpenRouter. */
type OpenAiLeg = Leg & { provider: "groq" | "nvidia" | "openrouter" };

async function callOpenAiCompatible(
  leg: OpenAiLeg,
  messages: ChatMessage[],
  options: CallOptions
): Promise<LegResult> {
  const key = keyFor(leg.provider);
  if (!key) return failure(leg, Date.now(), "skipped", { detail: "missing key" });

  const timeoutMs = effectiveTimeout(leg, options.deadline);
  if (timeoutMs <= 0) return failure(leg, Date.now(), "skipped", { detail: "deadline" });

  const endpoints: Record<"groq" | "nvidia" | "openrouter", string> = {
    groq: "https://api.groq.com/openai/v1/chat/completions",
    nvidia: "https://integrate.api.nvidia.com/v1/chat/completions",
    openrouter: "https://openrouter.ai/api/v1/chat/completions",
  };

  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (leg.provider === "openrouter") {
    headers["HTTP-Referer"] = env("NEXT_PUBLIC_APP_URL") || "http://localhost:3000";
    headers["X-Title"] = "MediAI";
  }

  const started = Date.now();
  try {
    const body: Record<string, unknown> = {
      model: leg.model,
      messages,
      temperature: options.temperature ?? 0.35,
      // NVIDIA and OpenRouter reasoning variants spend part of this on a
      // hidden reasoning channel before any visible content — see minTokens.
      max_tokens: Math.max(options.maxTokens ?? 1_400, leg.minTokens ?? 0),
      stream: false,
    };
    if (options.json) body.response_format = { type: "json_object" };

    const { status, json } = await postJson(endpoints[leg.provider], headers, body, timeoutMs);

    if (status < 200 || status >= 300) {
      const detail =
        (json as { error?: { message?: string; code?: string | number } } | null)?.error?.message ??
        `http ${status}`;
      return failure(leg, started, "http", { status, detail });
    }

    const data = json as {
      choices?: { message?: { content?: string | null }; finish_reason?: string }[];
      usage?: { total_tokens?: number };
    } | null;

    const text = (data?.choices?.[0]?.message?.content ?? "").trim();
    if (!text) return failure(leg, started, "empty", { detail: data?.choices?.[0]?.finish_reason });

    return {
      ok: true,
      text,
      provider: leg.provider,
      model: leg.model,
      leg: leg.id,
      latencyMs: Date.now() - started,
      tokens: Number(data?.usage?.total_tokens ?? 0) || 0,
    };
  } catch (err) {
    const aborted = err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
    return failure(leg, started, aborted ? "timeout" : "network", {
      detail: err instanceof Error ? err.message.slice(0, 200) : "unknown",
    });
  }
}

/** Gemini uses its own request/response shape; normalise it here. */
async function callGemini(
  leg: Leg,
  messages: ChatMessage[],
  options: CallOptions
): Promise<LegResult> {
  const key = keyFor("gemini");
  if (!key) return failure(leg, Date.now(), "skipped", { detail: "missing key" });

  const timeoutMs = effectiveTimeout(leg, options.deadline);
  if (timeoutMs <= 0) return failure(leg, Date.now(), "skipped", { detail: "deadline" });

  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const started = Date.now();
  try {
    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(leg.model)}` +
      `:generateContent`;

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: options.temperature ?? 0.35,
        maxOutputTokens: options.maxTokens ?? 1_400,
        ...(options.json ? { responseMimeType: "application/json" } : {}),
      },
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };

    const { status, json } = await postJson(url, { "x-goog-api-key": key }, body, timeoutMs);

    if (status < 200 || status >= 300) {
      const detail =
        (json as { error?: { message?: string; status?: string } } | null)?.error?.message ??
        `http ${status}`;
      return failure(leg, started, "http", { status, detail });
    }

    const data = json as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
        finishReason?: string;
      }[];
      usageMetadata?: { totalTokenCount?: number };
    } | null;

    const text =
      (data?.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("")
        .trim() || "";

    if (!text) {
      return failure(leg, started, "empty", { detail: data?.candidates?.[0]?.finishReason });
    }

    return {
      ok: true,
      text,
      provider: "gemini",
      model: leg.model,
      leg: leg.id,
      latencyMs: Date.now() - started,
      tokens: Number(data?.usageMetadata?.totalTokenCount ?? 0) || 0,
    };
  } catch (err) {
    const aborted = err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
    return failure(leg, started, aborted ? "timeout" : "network", {
      detail: err instanceof Error ? err.message.slice(0, 200) : "unknown",
    });
  }
}

export function callLeg(leg: Leg, messages: ChatMessage[], options: CallOptions): Promise<LegResult> {
  if (leg.provider === "gemini") return callGemini(leg, messages, options);
  return callOpenAiCompatible(leg as OpenAiLeg, messages, options);
}

export const PROVIDER_LABEL: Record<ProviderId, string> = {
  groq: "Groq",
  nvidia: "NVIDIA Build",
  gemini: "Google Gemini",
  openrouter: "OpenRouter",
};
