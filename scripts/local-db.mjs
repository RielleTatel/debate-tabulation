import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const data = resolve(".local/postgres");
mkdirSync(resolve(".local"), { recursive: true });
const run = (name, args, quiet = false) =>
  execFileSync(name, args, {
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
  });
if (process.argv[2] === "stop") {
  run("pg_ctl", ["-D", data, "stop", "-m", "fast"]);
  process.exit(0);
}
if (!existsSync(resolve(data, "PG_VERSION")))
  run("initdb", [
    "-D",
    data,
    "-A",
    "trust",
    "-U",
    "floor",
    "--encoding=UTF8",
    "--locale=C",
  ]);
let running = false;
try {
  run("pg_ctl", ["-D", data, "status"], true);
  running = true;
} catch {}
if (!running)
  run("pg_ctl", [
    "-D",
    data,
    "-l",
    resolve(".local/postgres.log"),
    "-o",
    `-h 127.0.0.1 -p 55432 -k ${resolve(".local")}`,
    "start",
  ]);
for (const name of ["floor", "floor_test", "floor_browser_test"]) {
  const exists = run(
    "psql",
    [
      "-h",
      "127.0.0.1",
      "-p",
      "55432",
      "-U",
      "floor",
      "-d",
      "postgres",
      "-tAc",
      `SELECT 1 FROM pg_database WHERE datname='${name}'`,
    ],
    true,
  )
    .toString()
    .trim();
  if (exists !== "1")
    run("createdb", ["-h", "127.0.0.1", "-p", "55432", "-U", "floor", name]);
}
console.log(
  "Project PostgreSQL is ready on localhost:55432. Data stays in the ignored .local directory.",
);
