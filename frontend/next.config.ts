import type { NextConfig } from "next";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // Lets phones on the same private network open the dev server by IP. Development only.
  allowedDevOrigins: ["10.*.*.*", "192.168.*.*", "172.*.*.*"],
  experimental: {
    serverActions: { bodySizeLimit: "32mb" },
  },
  async rewrites() {
    return [
      { source: "/uploads/:path*", destination: `${apiUrl}/uploads/:path*` },
      { source: "/reports/activities/:id", destination: `${apiUrl}/dashboard/activities/:id/report` },
    ];
  },
};

export default nextConfig;
