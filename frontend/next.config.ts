import type { NextConfig } from "next";

const outputMode = process.env.NEXT_OUTPUT?.trim();
const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() || "";

const nextConfig: NextConfig = {
  ...(outputMode === "standalone" || outputMode === "export"
    ? { output: outputMode }
    : {}),
  ...(outputMode === "export"
    ? {
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
  ...(basePath
    ? {
        basePath,
        assetPrefix: basePath,
      }
    : {}),
};

export default nextConfig;
