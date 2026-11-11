import "dotenv/config";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";

if (!process.env.ORGANIZER_EMAIL || !process.env.ORGANIZER_PASSWORD)
  throw new Error(
    "Configure the provisioned organizer before this local production check.",
  );
const port = Number(process.env.VERIFY_PORT ?? 3101);
const base = `http://127.0.0.1:${port}`;
const origin = "https://floor-verification.example.test";
const child = spawn(process.execPath, ["build/server/index.js"], {
  env: {
    ...process.env,
    NODE_ENV: "production",
    HOST: "127.0.0.1",
    PORT: String(port),
    APP_ORIGIN: origin,
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
child.stdout.on("data", (chunk) => {
  output += chunk;
});
child.stderr.on("data", (chunk) => {
  output += chunk;
});
try {
  let healthy = false;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null)
      throw new Error(
        `Production process exited (${child.exitCode}). ${output}`,
      );
    try {
      healthy = (await fetch(`${base}/api/health`)).ok;
    } catch {}
    if (healthy) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert(healthy, "Production API did not become healthy.");
  const html = await fetch(base).then((r) => r.text());
  assert(
    html.includes('<div id="root"></div>'),
    "Built React entry is missing.",
  );
  const asset = html.match(/src="([^"]+\.js)"/)?.[1];
  assert(
    asset && (await fetch(`${base}${asset}`)).ok,
    "Built JavaScript is unavailable.",
  );
  const headers = {
    "Content-Type": "application/json",
    Origin: origin,
    "X-Forwarded-Proto": "https",
  };
  const login = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      email: process.env.ORGANIZER_EMAIL,
      password: process.env.ORGANIZER_PASSWORD,
    }),
  });
  assert.equal(login.status, 200, "Provisioned organizer cannot sign in.");
  const cookie = login.headers.get("set-cookie");
  assert(
    cookie &&
      /HttpOnly/i.test(cookie) &&
      /Secure/i.test(cookie) &&
      /SameSite=Strict/i.test(cookie),
    "Production session cookie attributes are missing.",
  );
  const sessionCookie = cookie.split(";")[0];
  assert.equal(
    (
      await fetch(`${base}/api/tournaments`, {
        headers: { Cookie: sessionCookie },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await fetch(`${base}/api/auth/logout`, {
        method: "POST",
        headers: { ...headers, Cookie: sessionCookie },
        body: "{}",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await fetch(`${base}/api/tournaments`, {
        headers: { Cookie: sessionCookie },
      })
    ).status,
    401,
  );
  console.log(
    "Production check passed: PostgreSQL health, built React/assets, provisioned login, secure session and logout.",
  );
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const stopped = once(child, "exit");
    child.kill("SIGTERM");
    await stopped;
  }
}
