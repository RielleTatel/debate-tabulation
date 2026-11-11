import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { parse } from "dotenv";
if (!existsSync(".env"))
  writeFileSync(
    ".env",
    `DATABASE_URL=postgresql://floor@127.0.0.1:55432/floor\nSESSION_SECRET=${randomBytes(32).toString("hex")}\nORGANIZER_EMAIL=organizer@floor.local\nORGANIZER_PASSWORD=${randomBytes(18).toString("base64url")}\nAPP_ORIGIN=http://127.0.0.1:5173\nPORT=3001\n`,
    { flag: "wx", mode: 0o600 },
  );
const env = parse(readFileSync(".env"));
const url = new URL(env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1"].includes(url.hostname))
  throw new Error(
    "setup:local only provisions a local database. For a managed database, configure the environment and run db:migrate and organizer:create deliberately.",
  );
for (const task of ["db:migrate", "organizer:create"])
  execFileSync(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["run", task],
    { stdio: "inherit" },
  );
console.log(
  "Local setup is complete. Your organizer email and generated password are in the ignored .env file.",
);
