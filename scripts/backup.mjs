import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
if (!process.env.DATABASE_URL)
  throw new Error("Set DATABASE_URL before creating a backup.");
const url = new URL(process.env.DATABASE_URL),
  target = resolve(
    process.argv[2] ??
      `.local/backups/floor-${new Date().toISOString().replaceAll(":", "-")}.dump`,
  );
mkdirSync(dirname(target), { recursive: true });
execFileSync("pg_dump", ["--format=custom", "--file", target], {
  stdio: "inherit",
  env: {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    ...(url.searchParams.get("sslmode")
      ? { PGSSLMODE: url.searchParams.get("sslmode") }
      : {}),
  },
});
console.log(`Backup written to ${target}`);
