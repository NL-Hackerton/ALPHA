import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // The chain layer loads the Anchor client and web3.js on the server only;
  // keeping them external avoids bundling their Node-specific entry points.
  serverExternalPackages: ["@anchor-lang/core", "@solana/web3.js", "@solana/spl-token"],
  turbopack: { root: import.meta.dirname },
};

export default config;
