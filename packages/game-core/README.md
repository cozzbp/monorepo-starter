# @starter/game-core

Plain Rust → WASM module with collision detection for the flappy fish in `apps/game`. No `wasm-bindgen`, no `wasm-pack`, no bundler plugins — just `cargo` producing a `cdylib`.

## Prerequisites

- [rustup](https://rustup.rs/). The build script auto-adds the `wasm32-unknown-unknown` target on first run.

## Build

`pnpm dev` / `pnpm build` at the repo root runs this automatically via Turbo. To invoke it directly:

```bash
pnpm --filter @starter/game-core build
```

[build.mjs](build.mjs) runs `cargo build --release --target wasm32-unknown-unknown` and copies the output to `pkg/game_core.wasm`. That directory is git-ignored and regenerated on every build.
