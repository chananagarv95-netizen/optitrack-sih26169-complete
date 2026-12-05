import type { NextConfig } from "next";

/**
 * OPTITRACK_STANDALONE=1 (packaging/build-portable.mjs only): emit `.next/standalone` (server.js + traced
 * node_modules) for the offline portable package. Unset — as on Vercel — the build is exactly as before.
 */
const standalone = process.env.OPTITRACK_STANDALONE === "1";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: process.cwd() } : {}),
  /**
   * `/fsoc-lab` is the earlier in-Next execution path, superseded by the
   * Fastify backend that `/dashboard` drives. Its source is kept (it still
   * works, and `/api/fsoc/scout` still serves it) but the route is folded into
   * the canonical dashboard so there is exactly one visible product.
   *
   * Redirects are checked before the filesystem, so `src/app/fsoc-lab/page.tsx`
   * stays on disk and simply stops being reachable. 307 rather than 308: a
   * permanent redirect would be cached by the browser indefinitely.
   */
  async redirects() {
    return [{ source: "/fsoc-lab", destination: "/dashboard", permanent: false }];
  },
};

export default nextConfig;
