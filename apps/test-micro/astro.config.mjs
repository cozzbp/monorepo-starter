import cloudflare from "@astrojs/cloudflare";
import { defineConfig } from "astro/config";

// Reachable two ways in dev:
//   - direct: http://localhost:4322/test-micro/
//   - through the web-app proxy: http://localhost:4321/test-micro/
// HMR connects directly to :4322.
export default defineConfig({
  adapter: cloudflare(),
  output: "server",
  site: "https://example.com",
  base: "/test-micro",
  trailingSlash: "never",
  vite: {
    server: {
      strictPort: true,
      hmr: {
        host: "localhost",
        port: 4322,
        protocol: "ws",
      },
      // SSR fetches here resolve against this dev server (Astro.url.origin is
      // :4322 even when reached via the top-level proxy), so each sibling app
      // this micro SSRs against needs its own /api proxy in dev.
      proxy: {
        "^/api(/.*)?$": { target: "http://127.0.0.1:8787", changeOrigin: true },
      },
    },
  },
});
