import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  // Keep `next dev` from writing AGENTS.md into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
