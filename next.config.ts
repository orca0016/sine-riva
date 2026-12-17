import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.CAPACITOR_BUILD === "true" ? "export" : undefined,
  images: { unoptimized: true },
  trailingSlash: process.env.CAPACITOR_BUILD === "true",
  poweredByHeader: false,
};

export default nextConfig;
