import { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  reactCompiler: true,
  images: {
    unoptimized: true,
  },
  // The design system's catalogue, built by "npm run vercel-build".
  redirects: async () => [
    // Until the new Home is ready.
    { source: "/", destination: "/classic", permanent: false },
    {
      source: "/catalogue",
      destination: "/catalogue/index.html",
      permanent: false,
    },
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
