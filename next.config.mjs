const isDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy.
 *
 * `script-src` keeps `'unsafe-inline'` because the App Router emits inline
 * bootstrap and hydration scripts, and the alternative — a per-request nonce
 * from middleware — would force every page to render dynamically, including the
 * news pages that are deliberately revalidated and cached. The protection that
 * matters most here is still in place: no third-party script origin is allowed,
 * so an injected `<script src>` cannot load anything, and React escapes every
 * value the app renders. Feed text is additionally stripped of markup in
 * `lib/news.ts` rather than being trusted.
 *
 * Everything else is locked to this origin. The exceptions are deliberate:
 *  - img:   PubChem serves the 2D structure depictions directly to the browser
 *  - media: the voice call plays synthesised audio from object URLs (blob:)
 *  - worker/blob: three.js and its loaders use blob workers
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  // Inline style attributes are set directly for the call's level meter.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://pubchem.ncbi.nlm.nih.gov",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  // Every fetch the browser makes is same-origin; providers are called server-side.
  `connect-src 'self'${isDev ? " ws: http://localhost:*" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Keep free-tier function sizes small; explicit maxDuration set per route.
  experimental: {
    typedRoutes: false,
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The voice call needs the microphone; nothing else is granted, and
          // no third-party frame inherits any of it.
          {
            key: "Permissions-Policy",
            value:
              "camera=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=(), microphone=(self)",
          },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
        ],
      },
      {
        // Nothing under /api should ever be cached by a proxy or a browser:
        // these responses are per-session by definition.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
