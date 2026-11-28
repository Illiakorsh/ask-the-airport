import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Airport knowledge JSON files are read at runtime by API routes.
  outputFileTracingIncludes: {
    "/api/**": ["./data/**/*.json"],
  },
  turbopack: {
    rules: {
      // Only the global stylesheet goes through Tailwind; *.module.css files stay CSS modules.
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
