import "dotenv/config";
import { database, migrate } from "./db.js";
import { createApp } from "./app.js";
const pool = database();
await migrate(pool);
const production = process.env.NODE_ENV === "production";
const app = createApp(pool, {
  secret: process.env.SESSION_SECRET ?? "",
  production,
  origin:
    process.env.APP_ORIGIN ??
    (production ? undefined : "http://127.0.0.1:5173"),
});
const port = Number(process.env.PORT ?? 3001);
const host =
  process.env.HOST ??
  (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const server = app.listen(port, host, () =>
  console.log(`Floor API listening at http://${host}:${port}`),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(() => {
      void pool.end().then(() => process.exit(0));
    }),
  );
