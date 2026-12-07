import type { NextConfig } from "next";

// Everything the app loads comes from its own origin: scripts, styles, the
// self-hosted fonts and the API. Next.js boots pages with inline scripts and
// Carbon positions menus with inline styles, so both need 'unsafe-inline';
// explorer links open in a new tab and need no allowance.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  reactStrictMode: true,
  // The chain layer loads the Anchor client and web3.js on the server only;
  // keeping them external avoids bundling their Node-specific entry points.
  serverExternalPackages: ["@anchor-lang/core", "@solana/web3.js", "@solana/spl-token"],
  turbopack: { root: import.meta.dirname },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
        ],
      },
    ];
  },
};

export default config;
