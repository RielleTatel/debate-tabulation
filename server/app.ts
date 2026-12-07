import express from "express";
import session from "express-session";
import connectPg from "connect-pg-simple";
import type pg from "pg";
import { verifyPassword } from "./auth.js";
import { changeTournament } from "./db.js";
import { newTournament } from "./rules.js";
import { applyCommand } from "./tournament.js";
import { workspace } from "./standings.js";
import { ZodError } from "zod";
import type { Tournament } from "../shared/types.js";
import { publicPage, exportCsv } from "./public.js";
import { resolve } from "node:path";
import { existsSync } from "node:fs";

declare module "express-session" {
  interface SessionData {
    organizer?: { id: string; email: string };
  }
}

export function createApp(
  pool: pg.Pool,
  options: { secret: string; production?: boolean; origin?: string },
) {
  if (options.secret.length < 32)
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  const app = express();
  app.disable("x-powered-by");
  if (options.production) app.set("trust proxy", 1);
  app.use(express.json({ limit: "2mb" }));
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    if (req.path.startsWith("/api")) res.setHeader("Cache-Control", "no-store");
    if (
      req.path.startsWith("/api") &&
      !["GET", "HEAD", "OPTIONS"].includes(req.method)
    ) {
      const origin = req.get("origin");
      if (
        origin &&
        (() => {
          try {
            return (
              new URL(origin).origin !==
              new URL(options.origin ?? `${req.protocol}://${req.get("host")}`)
                .origin
            );
          } catch {
            return true;
          }
        })()
      )
        return res
          .status(403)
          .json({ error: "Requests must come from this application." });
      if (!req.is("application/json"))
        return res.status(415).json({ error: "Send this request as JSON." });
    }
    next();
  });
  const Store = connectPg(session);
  app.use(
    session({
      secret: options.secret,
      store: new Store({
        pool,
        tableName: "session",
        pruneSessionInterval: false,
      }),
      resave: false,
      saveUninitialized: false,
      name: "floor.sid",
      cookie: {
        httpOnly: true,
        sameSite: "strict",
        secure: options.production ?? false,
        maxAge: 12 * 60 * 60 * 1000,
      },
    }),
  );
  const attempts = new Map<string, { count: number; expires: number }>();
  app.get("/api/health", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  });
  app.get("/api/auth/session", (req, res) =>
    req.session.organizer
      ? res.json({ organizer: req.session.organizer })
      : res
          .status(401)
          .json({ error: "Sign in to open the organizer workspace." }),
  );
  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const key = req.ip ?? "local";
      const entry = attempts.get(key);
      if (entry && entry.expires > Date.now() && entry.count >= 8)
        return res
          .status(429)
          .json({ error: "Too many attempts. Try again in 15 minutes." });
      const { email, password } = req.body ?? {};
      if (typeof email !== "string" || typeof password !== "string")
        return res
          .status(400)
          .json({ error: "Enter your email and password." });
      const found = await pool.query(
        "SELECT id,email,password_hash FROM organizers WHERE email=$1",
        [email.trim().toLowerCase()],
      );
      const organizer = found.rows[0];
      if (
        !organizer ||
        !(await verifyPassword(password, organizer.password_hash))
      ) {
        attempts.set(key, {
          count: entry && entry.expires > Date.now() ? entry.count + 1 : 1,
          expires: Date.now() + 15 * 60 * 1000,
        });
        return res
          .status(401)
          .json({ error: "Email or password is incorrect." });
      }
      attempts.delete(key);
      await new Promise<void>((resolve, reject) =>
        req.session.regenerate((error) => (error ? reject(error) : resolve())),
      );
      req.session.organizer = { id: organizer.id, email: organizer.email };
      res.json({ organizer: req.session.organizer });
    } catch (error) {
      next(error);
    }
  });
  app.post("/api/auth/logout", (req, res, next) =>
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("floor.sid");
      res.json({ ok: true });
    }),
  );
  app.use("/api/tournaments", (req, res, next) =>
    req.session.organizer
      ? next()
      : res
          .status(401)
          .json({ error: "Sign in to change or view organizer data." }),
  );
  app.get("/api/tournaments", async (_req, res) => {
    const result = await pool.query<{ state: Tournament }>(
      "SELECT state FROM tournaments ORDER BY updated_at DESC",
    );
    res.json({
      tournaments: result.rows.map(({ state: t }) => ({
        id: t.id,
        slug: t.slug,
        name: t.name,
        format: t.format,
        status: t.status,
        teamCount: t.teams.length,
        prelimCount: t.prelimCount,
        completedRounds: t.rounds.filter(
          (round) => round.status === "completed",
        ).length,
        createdAt: t.createdAt,
      })),
    });
  });
  app.post("/api/tournaments", async (req, res) => {
    const t = newTournament(req.body);
    await pool.query(
      "INSERT INTO tournaments(id,slug,state) VALUES ($1,$2,$3)",
      [t.id, t.slug, JSON.stringify(t)],
    );
    res.status(201).json(workspace(t));
  });
  app.get("/api/tournaments/:id", async (req, res) => {
    const result = await pool.query<{ state: Tournament }>(
      "SELECT state FROM tournaments WHERE id=$1",
      [req.params.id],
    );
    if (!result.rows[0])
      return res.status(404).json({ error: "Tournament not found." });
    res.json(workspace(result.rows[0].state));
  });
  app.delete("/api/tournaments/:id", async (req, res) => {
    const result = await pool.query("DELETE FROM tournaments WHERE id=$1", [
      req.params.id,
    ]);
    if (!result.rowCount)
      return res.status(404).json({ error: "Tournament not found." });
    res.json({ ok: true });
  });
  app.post("/api/tournaments/:id/commands", async (req, res) => {
    if (!Number.isSafeInteger(req.body?.version))
      return res
        .status(400)
        .json({ error: "Refresh the tournament before saving." });
    const t = await changeTournament(
      pool,
      req.params.id,
      req.body.version,
      (t) => applyCommand(t, req.body),
    );
    res.json(workspace(t));
  });
  app.get("/api/tournaments/:id/export/:kind", async (req, res) => {
    const found = await pool.query<{ state: Tournament }>(
      "SELECT state FROM tournaments WHERE id=$1",
      [req.params.id],
    );
    if (!found.rows[0])
      return res.status(404).json({ error: "Tournament not found." });
    const t = found.rows[0].state;
    if (req.params.kind === "complete") {
      return res
        .attachment(`${t.slug}-complete.json`)
        .send(
          JSON.stringify({ formatVersion: 1, tournament: t }, null, 2) + "\n",
        );
    }
    res
      .attachment(`${t.slug}-${req.params.kind}.csv`)
      .type("text/csv")
      .send(exportCsv(t, req.params.kind));
  });
  app.get("/api/public/:slug", async (req, res) => {
    const found = await pool.query<{ state: Tournament }>(
      "SELECT state FROM tournaments WHERE slug=$1",
      [req.params.slug],
    );
    if (!found.rows[0])
      return res.status(404).json({ error: "Tournament not found." });
    res.json(publicPage(found.rows[0].state));
  });
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "This operation was not found." }),
  );
  if (existsSync(resolve("dist/index.html"))) {
    app.use(express.static(resolve("dist")));
    app.use((req, res, next) =>
      req.method === "GET" && req.accepts("html")
        ? res.sendFile(resolve("dist/index.html"))
        : next(),
    );
  }
  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const err = error as Error & { status?: number; code?: string };
      if (error instanceof ZodError)
        return res.status(400).json({
          error: error.issues
            .map(
              (issue) => `${issue.path.join(".") || "Input"}: ${issue.message}`,
            )
            .join("; "),
        });
      const status = err.status ?? (err.code === "22P02" ? 400 : 500);
      if (status === 500)
        console.error("Application operation failed:", err.message);
      res.status(status).json({
        error:
          status === 500
            ? "The operation could not be saved. Please try again."
            : err.message,
      });
    },
  );
  return app;
}
