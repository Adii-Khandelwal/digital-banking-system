import type { NextConfig } from "next";
import { securityHeaders } from "./lib/securityHeaders";

// The browser only talks to this app; /api/* is forwarded to the Spring gateway, so there is no CORS to configure.
const GATEWAY = process.env.GATEWAY_URL ?? "http://localhost:8080";

// No backend to forward to on Vercel: the whole app then runs as the in-browser preview (lib/demoMode.ts).
const demo = process.env.NEXT_PUBLIC_DEMO ?? (process.env.VERCEL && !process.env.GATEWAY_URL ? "true" : "false");

const config: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next", // a build beside a running `next dev` needs its own folder
  env: { NEXT_PUBLIC_DEMO: demo },
  devIndicators: false, // the small dev badge covers the sidebar's bottom controls
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${GATEWAY}/api/:path*` }];
  },
  async headers() {
    // Not under `next dev`: its hot reload needs inline eval.
    return process.env.NODE_ENV === "production" ? [{ source: "/:path*", headers: securityHeaders() }] : [];
  },
};

export default config;
