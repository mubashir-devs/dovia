import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (embedded Postgres used for local dev) ships WASM + data files and
  // must be loaded from node_modules at runtime rather than bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    // Imports are capped at 1 MB and document JSON at 1 MB; leave headroom for encoding.
    serverActions: { bodySizeLimit: "2mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
