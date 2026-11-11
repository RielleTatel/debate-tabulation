import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Tournament } from "../shared/types.js";

export function database(connectionString = process.env.DATABASE_URL) {
  if (!connectionString)
    throw new Error("Set DATABASE_URL before starting the application.");
  return new pg.Pool({ connectionString, max: 10 });
}
export async function migrate(pool: pg.Pool) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(724161)");
    await client.query(
      "CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    for (const name of (await readdir(resolve("migrations")))
      .filter((x) => x.endsWith(".sql"))
      .sort()) {
      if (
        (await client.query("SELECT 1 FROM migrations WHERE name=$1", [name]))
          .rowCount
      )
        continue;
      await client.query(await readFile(resolve("migrations", name), "utf8"));
      await client.query("INSERT INTO migrations(name) VALUES ($1)", [name]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function changeTournament(
  pool: pg.Pool,
  id: string,
  version: number,
  action: (state: Tournament) => void,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query<{ state: Tournament }>(
      "SELECT state FROM tournaments WHERE id=$1 FOR UPDATE",
      [id],
    );
    if (!found.rows[0])
      throw Object.assign(new Error("Tournament not found."), { status: 404 });
    const state = found.rows[0].state;
    if (state.version !== version)
      throw Object.assign(
        new Error(
          "This tournament changed in another window. Refresh and try again.",
        ),
        { status: 409 },
      );
    action(state);
    state.version++;
    await client.query(
      "UPDATE tournaments SET state=$1, updated_at=now() WHERE id=$2",
      [JSON.stringify(state), id],
    );
    await client.query("COMMIT");
    return state;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
