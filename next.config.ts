import type { NextConfig } from "next";
import { execSync } from "node:child_process";

function resolveBuildHash(): string {
  if (process.env.BUILD_HASH) return process.env.BUILD_HASH;
  try {
    return execSync("git rev-parse --short HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["better-sqlite3"],
  env: {
    CANVAS_BUILD_HASH: resolveBuildHash(),
  },
};

export default nextConfig;
