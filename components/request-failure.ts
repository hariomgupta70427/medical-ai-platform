/**
 * One honest reading of a failed write, shared by the account-data screens.
 *
 * A failed save must never read as a success and never as a generic shrug when
 * we know better: offline, an expired session, a rate limit and an outage each
 * get their own sentence. A 400 keeps the server's own wording, because the
 * routes already phrase validation problems for people ("Add a title, a time
 * and at least one day.").
 */

export type FailureKind = "offline" | "auth" | "rate" | "unavailable" | "generic";

export type RequestFailure = { kind: FailureKind; serverMessage: string | null };

const FAILURE_KEY: Record<FailureKind, string> = {
  offline: "status.offline",
  auth: "status.sessionExpired",
  rate: "common.slowDown",
  unavailable: "status.unavailable",
  generic: "auth.genericError",
};

function kindFromStatus(status: number, code?: string): FailureKind {
  if (status === 401 || code === "AUTH_REQUIRED") return "auth";
  if (status === 429) return "rate";
  if (status === 502 || status === 503 || status === 504) return "unavailable";
  return "generic";
}

/** Reads the body once, so callers never parse a used response twice. */
export async function readFailure(res: Response): Promise<RequestFailure> {
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  return { kind: kindFromStatus(res.status, data.code), serverMessage: data.error ?? null };
}

/** fetch() threw: no response at all, so this is the network or a dead server. */
export function thrownFailure(): RequestFailure {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  return { kind: offline ? "offline" : "unavailable", serverMessage: null };
}

export function failureText(
  failure: RequestFailure,
  t: (key: string, vars?: Record<string, string | number>) => string
): string {
  if (failure.kind === "generic" && failure.serverMessage) return failure.serverMessage;
  return t(FAILURE_KEY[failure.kind]);
}
