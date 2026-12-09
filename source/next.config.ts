import type { NextConfig } from "next";

// Static files for GitHub Pages at https://kinsppl.github.io/music
const nextConfig: NextConfig = {
  output: "export",
  basePath: "/music",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
