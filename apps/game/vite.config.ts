import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Reachable two ways in dev:
//   - direct: http://localhost:5173/game/
//   - through the web-app proxy: http://localhost:4321/game/
// HMR always connects straight to :5173 regardless of which origin loaded the
// page, so the proxy only has to forward HTTP.
export default defineConfig({
  base: "/game/",
  build: {
    outDir: "dist/game",
  },
  plugins: [
    react(),
    {
      // Vite's `base` requires a trailing slash but we want `/game` (no slash)
      // to work. Internally rewrite the bare path so Vite serves index.html.
      name: "game-no-trailing-slash",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === "/game") req.url = "/game/";
          next();
        });
      },
    },
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    hmr: {
      host: "localhost",
      port: 5173,
      protocol: "ws",
    },
    proxy: {
      "^/api(/.*)?$": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
});
