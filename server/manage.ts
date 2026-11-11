import "dotenv/config";
import { database, migrate } from "./db.js";
import { provisionOrganizer } from "./auth.js";
const pool = database();
try {
  await migrate(pool);
  if (process.argv[2] === "organizer") {
    await provisionOrganizer(
      pool,
      process.env.ORGANIZER_EMAIL ?? "",
      process.env.ORGANIZER_PASSWORD ?? "",
    );
    console.log("Organizer provisioned. Previous sessions were revoked.");
  } else console.log("Database migrations applied.");
} finally {
  await pool.end();
}
