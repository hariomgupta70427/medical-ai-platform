/**
 * The public origin of this app.
 *
 * Behind a proxy the internal request URL is not reachable from the
 * browser (and may carry the wrong port), so forwarded headers win.
 * NEXT_PUBLIC_APP_URL is only a fallback for odd deployments — the
 * Google OAuth redirect_uri must match the origin the user actually
 * browses, or Google rejects the exchange.
 */
export function appOrigin(req: Request): string {
  const url = new URL(req.url);
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    url.protocol.replace(":", "");
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    url.host;
  if (host) return `${proto}://${host}`.replace(/\/$/, "");
  return (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/$/, "");
}
