/* Entry point: `npm start` */
require("dotenv").config();
const crypto = require("crypto");
const { createDb, ensureSchema } = require("./db");
const { seedIfEmpty } = require("./seed");
const { createApp } = require("./app");

const PORT = Number(process.env.PORT) || 3000;
const prod = process.env.NODE_ENV === "production";

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (prod) { console.error("JWT_SECRET must be set in production."); process.exit(1); }
  jwtSecret = "dev-only-secret-" + crypto.createHash("sha256").update(__dirname).digest("hex").slice(0, 16);
  console.warn("⚠  JWT_SECRET not set — using a development secret.");
}

(async () => {
  const db = createDb();
  await ensureSchema(db);
  if (process.env.SEED !== "false" && (await seedIfEmpty(db))) console.log("✓ Empty database seeded with sample data.");
  const app = createApp(db, {
    jwtSecret,
    corsOrigins: process.env.CORS_ORIGINS || "https://turanraftamim.github.io,http://localhost:3000,http://localhost:8000,http://127.0.0.1:5500",
  });
  app.listen(PORT, () => {
    console.log(`✓ WorkBridge running at http://localhost:${PORT}  (database: ${db.client.config.client})`);
  });
})().catch((e) => { console.error(e); process.exit(1); });
