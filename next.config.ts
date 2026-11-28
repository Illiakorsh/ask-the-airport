import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Airport knowledge JSON files are read at runtime by API routes.
  outputFileTracingIncludes: {
    "/api/**": ["./data/**/*.json"],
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
