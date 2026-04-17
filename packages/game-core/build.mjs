import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const target = "wasm32-unknown-unknown";

// Best-effort: install the wasm target if rustup is available. Silently skip
// if rustup is missing (e.g. a non-rustup cargo install) — cargo will fail
// loudly below with a clear error if the target really isn't there.
try {
  execSync(`rustup target add ${target}`, { stdio: "ignore" });
} catch {}

execSync(`cargo build --release --target ${target}`, { stdio: "inherit" });

mkdirSync("pkg", { recursive: true });
copyFileSync(
  join("target", target, "release", "game_core.wasm"),
  join("pkg", "game_core.wasm"),
);
