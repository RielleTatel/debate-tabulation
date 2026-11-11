import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import type pg from "pg";
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}.${(await derive(password, salt)).toString("hex")}`;
}
export async function verifyPassword(password: string, hash: string) {
  const [salt, stored] = hash.split(".");
  const key = await derive(password, salt);
  const expected = Buffer.from(stored, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}
export async function provisionOrganizer(
  pool: pg.Pool,
  email: string,
  password: string,
) {
  if (!email.includes("@") || password.length < 12)
    throw new Error(
      "Provide an organizer email and password of at least 12 characters.",
    );
  const existing = await pool.query("SELECT id FROM organizers LIMIT 1");
  const hash = await hashPassword(password);
  if (existing.rows[0]) {
    await pool.query(
      "UPDATE organizers SET email=$1,password_hash=$2 WHERE id=$3",
      [email.trim().toLowerCase(), hash, existing.rows[0].id],
    );
    await pool.query("DELETE FROM session");
  } else
    await pool.query(
      "INSERT INTO organizers(id,email,password_hash) VALUES ($1,$2,$3)",
      [randomUUID(), email.trim().toLowerCase(), hash],
    );
}
