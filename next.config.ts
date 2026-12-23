import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pure client-side prototype: all state lives in the browser session.
  reactStrictMode: true,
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
