import { Hono } from "hono";

type Env = { Bindings: { APP_ENV: string } };
const app = new Hono<Env>();

app.get("/api/health", (c) =>
  c.json({
    ok: true,
    service: "meetm-api",
    environment: c.env.APP_ENV ?? "unknown",
  }),
);

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default app;
