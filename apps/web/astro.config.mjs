import cloudflare from "@astrojs/cloudflare";
import { defineConfig } from "astro/config";

// In dev, this Astro app runs on :4321 and acts as a reverse proxy for the
// sibling dev servers, mirroring the production Cloudflare route layout so
// you hit one origin (localhost:4321) for everything.
//
//   localhost:4321/api/*         -> Hono worker      (wrangler, :8787)
//   localhost:4321/game/*        -> Vite SPA         (vite,     :5173)
//   localhost:4321/test-micro/*  -> Astro micro      (astro,    :4322)
//   localhost:4321/*             -> served locally
//
// HMR for each sub-app connects directly to its own port (see each sub-app's
// config), so the proxy only forwards HTTP — no WS gymnastics.
export default defineConfig({
  adapter: cloudflare(),
  output: "server",
  site: "https://example.com",
  trailingSlash: "never",
  vite: {
    server: {
      proxy: {
        "^/api(/.*)?$": { target: "http://127.0.0.1:8787", changeOrigin: true },
        "^/game(/.*)?$": { target: "http://127.0.0.1:5173", changeOrigin: true },
        "^/test-micro(/.*)?$": { target: "http://127.0.0.1:4322", changeOrigin: true },
      },
    },
  },
});
