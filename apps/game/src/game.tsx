import { useCallback, useEffect, useRef, useState } from "react";
import { loadPhysics, pipeCollides } from "./physics.js";

const FISH_SIZE = 48;
const FISH_X = 140;
const GRAVITY = 1800; // px / s²
const FLAP_VELOCITY = -520; // px / s
const PIPE_WIDTH = 72;
const PIPE_GAP = 190;
const PIPE_SPEED = 200; // px / s
const PIPE_SPAWN_MS = 1500;
const PIPE_MARGIN = 60; // min distance of gap center from top/bottom edge

type Phase = "idle" | "playing" | "over";

interface Pipe {
  id: number;
  x: number;
  gapY: number; // center of gap
  scored: boolean;
}

function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export function Game() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [wasmReady, setWasmReady] = useState(false);
  const [score, setScore] = useState(0);
  const [fishY, setFishY] = useState(200);
  const [fishVy, setFishVy] = useState(0);
  const [pipes, setPipes] = useState<Pipe[]>([]);
  const [tilt, setTilt] = useState(0);

  const phaseRef = useRef(phase);
  const fishYRef = useRef(fishY);
  const fishVyRef = useRef(fishVy);
  const pipesRef = useRef(pipes);
  const nextPipeIdRef = useRef(1);
  const scoreRef = useRef(0);
  const lastSpawnRef = useRef(0);

  phaseRef.current = phase;
  fishYRef.current = fishY;
  fishVyRef.current = fishVy;
  pipesRef.current = pipes;

  const reset = useCallback(() => {
    setScore(0);
    scoreRef.current = 0;
    setFishY(window.innerHeight / 2);
    setFishVy(0);
    setPipes([]);
    lastSpawnRef.current = 0;
    setTilt(0);
  }, []);

  const start = useCallback(() => {
    reset();
    setPhase("playing");
  }, [reset]);

  const flap = useCallback(() => {
    if (phaseRef.current === "idle") {
      if (!wasmReady) return;
      start();
      setFishVy(FLAP_VELOCITY);
      return;
    }
    if (phaseRef.current === "playing") {
      setFishVy(FLAP_VELOCITY);
    }
  }, [start, wasmReady]);

  // Instantiate the wasm module once on mount.
  useEffect(() => {
    loadPhysics().then(() => setWasmReady(true));
  }, []);

  // Input: click, tap, spacebar all flap.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        if (phaseRef.current === "over") start();
        else flap();
      }
    };
    const onPointer = () => {
      if (phaseRef.current === "over") start();
      else flap();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [flap, start]);

  // Main loop.
  useEffect(() => {
    if (phase !== "playing") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;

      // Physics (plain JS — a handful of arithmetic ops).
      const nextVy = fishVyRef.current + GRAVITY * dt;
      const nextY = fishYRef.current + nextVy * dt;
      fishVyRef.current = nextVy;
      fishYRef.current = nextY;
      setFishY(nextY);
      setFishVy(nextVy);
      setTilt(Math.max(-25, Math.min(70, nextVy * 0.08)));

      // Ground / ceiling.
      const h = window.innerHeight;
      if (nextY + FISH_SIZE >= h || nextY <= 0) {
        setPhase("over");
        return;
      }

      // Spawn pipes.
      lastSpawnRef.current += dt * 1000;
      if (lastSpawnRef.current >= PIPE_SPAWN_MS) {
        lastSpawnRef.current = 0;
        const gapY = rand(PIPE_MARGIN + PIPE_GAP / 2, h - PIPE_MARGIN - PIPE_GAP / 2);
        pipesRef.current = [
          ...pipesRef.current,
          { id: nextPipeIdRef.current++, x: window.innerWidth, gapY, scored: false },
        ];
      }

      // Move pipes and cull off-screen.
      const moved: Pipe[] = [];
      for (const p of pipesRef.current) {
        const nx = p.x - PIPE_SPEED * dt;
        if (nx + PIPE_WIDTH < 0) continue;
        let scored = p.scored;
        if (!scored && nx + PIPE_WIDTH < FISH_X) {
          scored = true;
          scoreRef.current += 1;
          setScore(scoreRef.current);
        }
        moved.push({ ...p, x: nx, scored });
      }
      pipesRef.current = moved;
      setPipes(moved);

      // Collision — handed off to the Rust/WASM core.
      for (const p of moved) {
        if (pipeCollides(FISH_X, nextY, FISH_SIZE, p.x, PIPE_WIDTH, p.gapY, PIPE_GAP)) {
          setPhase("over");
          return;
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  return (
    <div className="game-root">
      <div className="game-water" />

      {pipes.map((p) => (
        <div key={p.id} className="game-pipe-pair" style={{ left: p.x }}>
          <div
            className="game-pipe game-pipe-top"
            style={{ height: p.gapY - PIPE_GAP / 2 }}
          />
          <div
            className="game-pipe game-pipe-bottom"
            style={{ top: p.gapY + PIPE_GAP / 2 }}
          />
        </div>
      ))}

      <div
        className="game-fish"
        style={{
          left: FISH_X,
          top: fishY,
          transform: `scaleX(-1) rotate(${tilt}deg)`,
        }}
      >
        🐟
      </div>

      <div className="game-score">{score}</div>

      {phase === "idle" && (
        <Overlay>
          <h1>flappy fish</h1>
          {wasmReady ? (
            <>
              <p>click, tap, or press space to flap.</p>
              <p className="game-hint">(first flap starts the game)</p>
            </>
          ) : (
            <p className="game-hint">loading physics…</p>
          )}
        </Overlay>
      )}

      {phase === "over" && (
        <Overlay>
          <h1>oh no</h1>
          <p className="game-final-score">{score}</p>
          <p>click or press space to try again.</p>
        </Overlay>
      )}
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="game-overlay">
      <div className="game-overlay-inner">{children}</div>
    </div>
  );
}
