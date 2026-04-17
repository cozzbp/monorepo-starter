# monorepo-starter

Boilerplate for micro-frontends and micro-backends on Cloudflare Workers, sharing one domain via route matching.

## Layout

```
apps/
  web/         Astro SSR shell           example.com/*           (catch-all)
  game/        Vite + React SPA (flappy) example.com/game/*
  test-micro/  Astro micro-frontend      example.com/test-micro/*
  api/         Hono worker               example.com/api/*
packages/
  ui/          Shared Astro components + CSS
  types/       Shared TypeScript types
  game-core/   Rust → WASM physics/collision for apps/game
```

## What's demonstrated

- **Routing on one domain** via Cloudflare `routes` patterns.
- **Dev proxy** on `localhost:4321` mirroring the prod route layout.
- **Shared Astro components** across the two Astro apps (layout, nav, card, page-header).
- **Shared TypeScript types** across Astro pages and the Hono API.
- **Rust → WASM module** (`packages/game-core`) consumed by the Vite app.
- **SSR vs prerendered static pages** side-by-side, each marked explicitly.
- **Client-side XHR** from a prerendered Astro page (`/client`).
- **Per-app independent deploys** via parallel GitHub Actions jobs.

## How routing works

Each worker declares its own `routes` in `wrangler.jsonc`. Cloudflare matches incoming requests to the **most specific** pattern, so deploy order doesn't matter:

| Pattern                       | Worker                |
| ----------------------------- | --------------------- |
| `example.com/api/*`           | `starter-api`         |
| `example.com/game/*`          | `starter-game`        |
| `example.com/test-micro/*`    | `starter-test-micro`  |
| `example.com/*`               | `starter-web`         |

A request to `/api/hello` goes to the Hono worker. `/game` goes to the Vite SPA worker. `/test-micro/*` goes to the Astro micro. Everything else falls through to the Astro shell.

Adding another micro-app is just another entry in `apps/` with its own `routes` pattern and its own deploy job.

## Local dev

One-time: [install rustup](https://rustup.rs/) (needed to build the wasm module in `packages/game-core`). Then:

```bash
pnpm install
pnpm dev
```

Turbo knows `@starter/game#dev` depends on `@starter/game-core#build`, so the wasm module is compiled automatically before Vite starts — no manual build step. The build script also runs `rustup target add wasm32-unknown-unknown` on your behalf.

Turbo runs every app in parallel. The `web` Astro app acts as a dev-time reverse proxy so `http://localhost:4321` mirrors the production route layout — one origin, everything reachable:

| URL                                    | Served by                   |
| -------------------------------------- | --------------------------- |
| `http://localhost:4321/`               | `web` (Astro, :4321)        |
| `http://localhost:4321/game`           | `game` (Vite, :5173)        |
| `http://localhost:4321/test-micro`     | `test-micro` (Astro, :4322) |
| `http://localhost:4321/api/hello`      | `api` (Wrangler, :8787)     |

Each sub-app is also reachable directly on its own port. HMR connects straight to each sub-app's port (not through the proxy), so edits hot-reload cleanly whichever URL you opened.

SSR pages in `test-micro` fetch `/api/...` against their own origin, so `test-micro` also runs a `/api` proxy to the Hono worker in dev. Anything that SSRs against a sibling needs the matching proxy locally.

## Deploy

Workflows in `.github/workflows/deploy.yml` deploy each app independently in parallel on every push to `main`. Set one secret:

- `CLOUDFLARE_API_TOKEN` — scoped to the account that owns `example.com`.

Before first deploy, replace `YOUR_ACCOUNT_ID` and `example.com` in each `apps/*/wrangler.jsonc` with your real values.

## SSR vs static (Astro apps)

Each Astro app mixes SSR and prerendered pages. The choice per page:

```ts
// src/pages/static.astro
export const prerender = true;  // built once, served from dist/, no worker

// src/pages/ssr.astro
export const prerender = false; // rendered per request on the worker
```

**Cloudflare gotcha:** SSR pages have no HTML file in `dist/`, so Cloudflare's assets binding can't serve them. Every SSR path must be listed in `wrangler.jsonc` under `assets.run_worker_first` or requests will 404 before the worker ever runs:

```jsonc
"assets": {
  "binding": "ASSETS",
  "directory": "./dist",
  "not_found_handling": "404-page",
  "run_worker_first": ["/", "/ssr", "/ssr/*"]  // SSR paths only
}
```

Static pages are deliberately excluded from that list — they're served straight from dist, skipping the worker entirely. Cheaper, faster, cached at the edge.

Both Astro workers keep their own `run_worker_first` list scoped to the paths they own (`/*` for web, `/test-micro/*` for test-micro). They also both need the `global_fetch_strictly_public` compatibility flag — without it the adapter's self-fetches to the ASSETS binding break in subtle ways.

## Client-side fetch (XHR)

`apps/web/src/pages/client.astro` is a prerendered page whose shell ships as plain HTML and whose live data is loaded in the browser via `fetch("/api/...")`. Common pattern for "mostly static, small live bits" pages. The Vite app at `/game` (see `apps/game/src/game.tsx`) is another XHR consumer, just inside a React component.

## Shared components

`packages/ui/` contains Astro components used by both `apps/web` and `apps/test-micro`:

- `layout.astro` — html/body/shell with named `nav` slot.
- `nav.astro` — the top nav, including the highlight-active-link logic.
- `card.astro` · `page-header.astro` · `nav-link.astro`.
- `styles.css` — design tokens and base styles, imported by `layout.astro`.

Usage:

```astro
---
import Layout from "@starter/ui/layout.astro";
import Nav from "@starter/ui/nav.astro";
import PageHeader from "@starter/ui/page-header.astro";
import Card from "@starter/ui/card.astro";
---

<Layout title="…">
  <Nav slot="nav" />
  <PageHeader title="…">description</PageHeader>
  <Card title="…">…</Card>
</Layout>
```

`packages/types/` holds shared TypeScript types (`HelloResponse`, `ApiError`). The API and both Astro apps import from it.

Both packages export raw source — no build step. Astro, Vite, and Wrangler all compile TypeScript themselves, so changes show up instantly.

## Rust → WASM (`packages/game-core`)

The flappy fish in `apps/game` offloads its pipe-collision check to a tiny Rust crate compiled to WASM. Deliberately minimal: no `wasm-bindgen`, no `wasm-pack`, no bundler plugins.

- **Crate**: [`packages/game-core/src/lib.rs`](packages/game-core/src/lib.rs) — a single `#[no_mangle] extern "C" fn pipe_collides(...)`, compiled as a `cdylib`.
- **Build**: `cargo build --release --target wasm32-unknown-unknown`, then the `.wasm` is copied to `pkg/`. Output is git-ignored.
- **Package entry**: `@starter/game-core` exports only `./wasm` — no JS, no types, just the `.wasm` file:
  ```jsonc
  "exports": { "./wasm": "./pkg/game_core.wasm" }
  ```
- **Consumed by**: [`apps/game/src/physics.ts`](apps/game/src/physics.ts), which uses Vite's native `?url` import to get a hashed asset URL and instantiates with `WebAssembly.instantiateStreaming`:
  ```ts
  import wasmUrl from "@starter/game-core/wasm?url";
  const { instance } = await WebAssembly.instantiateStreaming(fetch(wasmUrl));
  ```
- **Turbo wiring**: `apps/game`'s `build` depends on `^build`, so Turbo builds `@starter/game-core` first automatically.
- **CI**: the `deploy-game` job adds the `wasm32-unknown-unknown` target via `dtolnay/rust-toolchain`, then caches `target/` with `Swatinem/rust-cache`.

The output `.wasm` for this one function weighs ~200 bytes. Any shape of function signature involving primitive numbers is this easy; once you need to return structs or share strings, that's when `wasm-bindgen` starts to earn its complexity.

Prerequisite for local dev: a Rust toolchain. See the [Local dev](#local-dev) section.

## Adding a new worker

Pick a template that matches the app type:

- **HTTP API** — copy `apps/api/` (Hono on Wrangler).
- **Astro page app** (SSR + static) — copy `apps/test-micro/`.
- **SPA / rich client app** — copy `apps/game/` (Vite + React + assets worker).
- **Non-JS compiled module** — copy `packages/game-core/` (Rust + wasm-pack).

Then:

1. Rename the package (`name` in `package.json`), and the worker (`name` in `wrangler.jsonc`).
2. Pick a unique route prefix (e.g. `example.com/my-service/*`). Update the Astro `base` or Vite `base` if the app lives on a subpath.
3. Add a matching `deploy-my-service` job to `.github/workflows/deploy.yml`.
4. If in dev you want it reachable via the top-level proxy, add a proxy entry in `apps/web/astro.config.mjs`.
5. `pnpm install` at the root.

## Caveats

- **Subpath SPA deep-link fallback.** The Vite app uses `base: "/game/"` with output at `dist/game/`. A request to `/game` or `/game/assets/*` resolves fine, but Cloudflare's SPA `not_found_handling` falls back to `dist/index.html` at the *root* of the assets directory, not `dist/game/index.html`. If you add client-side routing inside the SPA, deep links like `/game/settings` will miss. Add a worker entry that serves `dist/game/index.html` for unmatched `/game/*` requests, or keep the SPA single-route.

## Scripts

- `pnpm dev` — run everything
- `pnpm build` — build everything (`turbo` handles package ordering)
- `pnpm typecheck` — typecheck everything
- `pnpm deploy` — deploy everything (usually triggered by CI, not manually)
- `pnpm lint` / `pnpm lint:fix` — Biome
