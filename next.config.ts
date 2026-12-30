import { NextConfig } from "next";
import {
  getMeasuresShape,
  getMeasuresVersion,
} from "./scripts/measures-version";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  reactCompiler: true,
  env: {
    MEASURES_VERSION: getMeasuresVersion(process.cwd()),
    MEASURES_SHAPE: getMeasuresShape(process.cwd()),
  },
  images: {
    unoptimized: true,
  },
  // The design system's catalogue, built by "npm run vercel-build".
  redirects: async () => [
    {
      source: "/catalogue",
      destination: "/catalogue/index.html",
      permanent: false,
    },
    // The first check had a page of its own until 24 December 2026.
    { source: "/loading", destination: "/home", permanent: false },
  ],
  // The engine's folder name holds its version, so its files never change.
  headers: async () => [
    {
      source: "/engines/:path*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
    },
  ],
};

export default nextConfig;
