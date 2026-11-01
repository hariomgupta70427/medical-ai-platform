/**
 * Shared redirect sanitiser.
 *
 * Lives outside the client component module because both server pages and the
 * client form need it. Only same-origin relative paths are allowed; anything
 * else falls back to the dashboard.
 */
export function safeNext(value: string | undefined | null): string {
  if (!value || typeof value !== "string") return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}
