/**
 * Shared redirect sanitiser.
 *
 * Lives outside the client component module because both server pages and the
 * client form need it. Only same-origin relative paths are allowed; anything
 * else falls back to the dashboard. Backslashes and control characters are
 * rejected because URL parsers treat "/\\host" and "/<tab>/host" as
 * protocol-relative and leave the site.
 */
export function safeNext(value: string | undefined | null): string {
  if (!value || typeof value !== "string") return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/dashboard";
  return value;
}
