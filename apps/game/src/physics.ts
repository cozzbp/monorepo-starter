import wasmUrl from "@starter/game-core/wasm?url";

interface Exports {
  pipe_collides(
    fishX: number,
    fishY: number,
    fishSize: number,
    pipeX: number,
    pipeWidth: number,
    gapY: number,
    gapSize: number,
  ): number;
}

let exportsRef: Exports | null = null;

export async function loadPhysics(): Promise<void> {
  // Plain instantiate (not instantiateStreaming) because Vite may inline
  // small wasm as a data URL, which can confuse the streaming path.
  const bytes = await fetch(wasmUrl).then((r) => r.arrayBuffer());
  const { instance } = await WebAssembly.instantiate(bytes);
  exportsRef = instance.exports as unknown as Exports;
}

export function pipeCollides(
  fishX: number,
  fishY: number,
  fishSize: number,
  pipeX: number,
  pipeWidth: number,
  gapY: number,
  gapSize: number,
): boolean {
  if (!exportsRef) throw new Error("physics not loaded — call loadPhysics() first");
  return (
    exportsRef.pipe_collides(fishX, fishY, fishSize, pipeX, pipeWidth, gapY, gapSize) === 1
  );
}
