import type { NextConfig } from "next";

const config: NextConfig = { turbopack: { root: __dirname }, agentRules: false, devIndicators: false, experimental: { agentUpgrade: false } };
export default config;
