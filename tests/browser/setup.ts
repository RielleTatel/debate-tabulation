import { database, migrate } from "../../server/db.js";
import { provisionOrganizer } from "../../server/auth.js";
export default async function setup() {
  const pool = database(
    process.env.BROWSER_DATABASE_URL ??
      "postgresql://floor@127.0.0.1:55432/floor_browser_test",
  );
  try {
    const name = (await pool.query("SELECT current_database() AS name")).rows[0]
      .name as string;
    if (!name.endsWith("_test"))
      throw new Error(
        "Browser acceptance requires a database ending in _test.",
      );
    await migrate(pool);
    await pool.query("TRUNCATE tournaments,organizers,session");
    await provisionOrganizer(
      pool,
      "browser@example.test",
      "browser-acceptance-only",
    );
  } finally {
    await pool.end();
  }
}
