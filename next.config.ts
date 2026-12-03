import type { NextConfig } from "next";

/**
 * Content-Security-Policy: the browser only runs scripts and loads files from the places listed.
 * The site has no third-party scripts; the extra hosts are Cloudflare Turnstile (form bot check)
 * and the media server for photos published from Tavaro Management. 'unsafe-inline' for scripts
 * is needed by Next.js's inline bootstrap on statically built pages (nonces would force every
 * page to render per request). Development adds what hot reload needs.
 */
const dev = process.env.NODE_ENV !== "production";
const MEDIA_ORIGIN = process.env.MEDIA_ORIGIN || "https://media.tavaro.in";
const TURNSTILE = "https://challenges.cloudflare.com";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${TURNSTILE}${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${MEDIA_ORIGIN}`,
  `media-src 'self' ${MEDIA_ORIGIN}`,
  "font-src 'self'",
  `connect-src 'self' ${TURNSTILE}${dev ? " ws: wss:" : ""}`,
  `frame-src ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone for the Docker image (see Dockerfile).
  output: "standalone",
  // Dev only: the dev server blocks its scripts for any host but localhost, so
  // opening http://127.0.0.1:3000 rendered the page without React (no modals,
  // no navbar scroll state).
  // *.localhost: the brand subdomains, tried locally (lib/subdomains.ts).
  allowedDevOrigins: ["127.0.0.1", "*.localhost"],
  // Next.js upgrade reminders during dev/build: only security fixes.
  experimental: {
    agentUpgrade: "security",
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Register interest is a window over the page now: the old page's address opens it on Residences.
  async redirects() {
    return [
      { source: "/residences/register", destination: "/residences#register-interest", permanent: true },
      // Sample events replaced by the client's real past experiences (Nov 2026): old links land on the list.
      {
        source: "/experiences/:id(stillness-project|monsoon-table|rain-rhythm|founders-night|live-at-mare|stillness-retreat-recap)/:rest*",
        destination: "/experiences",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // Gallery and hero files have content-hashed names, so they never change in place.
      {
        source: "/:dir(gallery|heroes)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      // Other public files keep their names when replaced, so a day's cache, then served from the cache while
      // the browser refreshes it in the background. Without this every image (and its optimized copies, which
      // inherit the header) is re-checked with the server on every page view, so photos show late or flicker.
      {
        source: "/:dir(images|photos|icons|brand|videos|downloads)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }],
      },
    ];
  },
};

export default nextConfig;
