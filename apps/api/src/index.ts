import type { HelloResponse } from "@starter/types";
import { Hono } from "hono";
import { cors } from "hono/cors";

export interface Env {
  ALLOWED_ORIGINS?: string;
}

const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.use("*", async (c, next) => {
  const allowed = (c.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const middleware = cors({
    origin: (origin) => (allowed.length === 0 || allowed.includes(origin) ? origin : null),
    credentials: true,
  });
  return middleware(c, next);
});

app.get("/health", (c) => c.json({ status: "ok" }));

app.get("/hello", (c) => {
  const payload: HelloResponse = {
    message: "Hello from the Hono worker.",
    timestamp: Date.now(),
  };
  return c.json(payload);
});

app.get("/hello/:name", (c) => {
  const payload: HelloResponse = {
    message: `Hello, ${c.req.param("name")}.`,
    timestamp: Date.now(),
  };
  return c.json(payload);
});

app.post("/echo", async (c) => {
  const body = await c.req.json<{ name?: string }>().catch(() => ({}));
  const name = typeof body.name === "string" && body.name.length > 0 ? body.name : "anon";
  const payload: HelloResponse = {
    message: `Hello, ${name}. (POST)`,
    timestamp: Date.now(),
  };
  return c.json(payload);
});

export default app;
