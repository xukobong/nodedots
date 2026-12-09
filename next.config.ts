import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
const nextConfig: NextConfig = {
 turbopack: { root: process.cwd() },
 // The analysis engine parses source with the TypeScript compiler API.
 // Next.js keeps `typescript` external by default; bundle it so the
 // Cloudflare Worker build can resolve it.
 transpilePackages: ["@nodedots/engine", "typescript"],
 async headers() {
  return [
   { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
   { source: "/reports/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
   { source: "/workspace/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }, { key: "Cache-Control", value: "private, no-store" }] },
   { source: "/onboarding", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }, { key: "Cache-Control", value: "private, no-store" }] },
   { source: "/waitlist/unsubscribe", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
  ];
 },
};
export default nextConfig;
