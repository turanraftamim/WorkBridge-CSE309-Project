/* Database connection + schema.
   - Local / default: SQLite file (zero setup) at data/workbridge.db
   - Production: PostgreSQL when DATABASE_URL is set
   Both go through Knex, so every query is parameterised (no SQL injection). */
const path = require("path");
const fs = require("fs");
const knexLib = require("knex");

function createDb(opts = {}) {
  const url = opts.databaseUrl ?? process.env.DATABASE_URL;
  if (url) {
    // Hosted Postgres (Neon, Supabase, Render) uses sslmode=require in the URL;
    // Neon also asks for channel binding, which pg supports via enableChannelBinding.
    const connection = { connectionString: url };
    if (/channel_binding=require/.test(url)) connection.enableChannelBinding = true;
    if (process.env.PGSSL === "true" && !/sslmode=/.test(url)) connection.ssl = { rejectUnauthorized: false };
    return knexLib({
      client: "pg",
      connection,
      pool: { min: 0, max: 10 },
    });
  }
  try { require.resolve("better-sqlite3"); } catch (e) {
    throw new Error("SQLite isn't installed on this machine. Set DATABASE_URL to a PostgreSQL database, or run `npm install better-sqlite3`.");
  }
  const file = opts.file ?? process.env.DB_FILE ?? path.join(__dirname, "..", "data", "workbridge.db");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  return knexLib({
    client: "better-sqlite3",
    connection: { filename: file },
    useNullAsDefault: true,
    pool: { afterCreate: (conn, done) => { conn.pragma("foreign_keys = ON"); conn.pragma("journal_mode = WAL"); done(); } },
  });
}

async function ensureSchema(db) {
  const has = (t) => db.schema.hasTable(t);

  if (!(await has("users"))) {
    await db.schema.createTable("users", (t) => {
      t.string("id", 40).primary();
      t.string("name", 120).notNullable();
      t.string("email", 190).notNullable().unique();
      t.string("password_hash", 100).notNullable();
      t.string("role", 20).notNullable().defaultTo("worker");
      t.boolean("is_admin").notNullable().defaultTo(false);
      t.string("status", 20).notNullable().defaultTo("active");
      t.string("phone", 30).defaultTo("");
      t.string("location", 60).defaultTo("");
      t.string("headline", 120).defaultTo("");
      t.text("bio").defaultTo("");
      t.text("skills").defaultTo("[]");
      t.string("experience", 20).defaultTo("");
      t.string("portfolio", 300).defaultTo("");
      t.boolean("verified").notNullable().defaultTo(false);
      t.float("rating");
      t.integer("reviews").defaultTo(0);
      t.text("prefs").defaultTo("{}");
      t.string("created_at", 30).notNullable();
    });
  }
  if (!(await has("jobs"))) {
    await db.schema.createTable("jobs", (t) => {
      t.string("id", 40).primary();
      t.string("owner_id", 40).notNullable().references("users.id").onDelete("CASCADE");
      t.string("kind", 10).notNullable().defaultTo("job");
      t.string("title", 120).notNullable();
      t.string("category", 30).notNullable();
      t.string("job_type", 20).notNullable();
      t.string("location", 60).notNullable();
      t.string("area", 60).defaultTo("");
      t.text("description").notNullable();
      t.text("skills").defaultTo("[]");
      t.string("budget_type", 20).defaultTo("fixed");
      t.integer("budget_min").defaultTo(0);
      t.integer("budget_max").defaultTo(0);
      t.string("duration", 40).defaultTo("");
      t.string("experience", 30).defaultTo("Any");
      t.boolean("remote").notNullable().defaultTo(false);
      t.boolean("urgent").notNullable().defaultTo(false);
      t.string("status", 20).notNullable().defaultTo("active");
      t.integer("views").notNullable().defaultTo(0);
      t.string("created_at", 30).notNullable();
      t.string("updated_at", 30);
      t.index(["status", "created_at"]);
      t.index(["owner_id"]);
    });
  }
  if (!(await has("applications"))) {
    await db.schema.createTable("applications", (t) => {
      t.string("id", 40).primary();
      t.string("job_id", 40).notNullable().references("jobs.id").onDelete("CASCADE");
      t.string("user_id", 40).notNullable().references("users.id").onDelete("CASCADE");
      t.text("cover").notNullable();
      t.integer("rate").defaultTo(0);
      t.string("status", 20).notNullable().defaultTo("pending");
      t.string("created_at", 30).notNullable();
      t.string("updated_at", 30);
      t.unique(["job_id", "user_id"]);
    });
  }
  if (!(await has("saved_jobs"))) {
    await db.schema.createTable("saved_jobs", (t) => {
      t.string("user_id", 40).notNullable().references("users.id").onDelete("CASCADE");
      t.string("job_id", 40).notNullable().references("jobs.id").onDelete("CASCADE");
      t.string("created_at", 30).notNullable();
      t.primary(["user_id", "job_id"]);
    });
  }
  if (!(await has("conversations"))) {
    await db.schema.createTable("conversations", (t) => {
      t.string("id", 40).primary();
      t.string("job_id", 40).references("jobs.id").onDelete("SET NULL");
      t.string("created_at", 30).notNullable();
      t.string("updated_at", 30).notNullable();
    });
    await db.schema.createTable("conversation_members", (t) => {
      t.string("conversation_id", 40).notNullable().references("conversations.id").onDelete("CASCADE");
      t.string("user_id", 40).notNullable().references("users.id").onDelete("CASCADE");
      t.string("last_read_at", 30);
      t.primary(["conversation_id", "user_id"]);
    });
    await db.schema.createTable("messages", (t) => {
      t.string("id", 40).primary();
      t.string("conversation_id", 40).notNullable().references("conversations.id").onDelete("CASCADE");
      t.string("sender_id", 40).notNullable().references("users.id").onDelete("CASCADE");
      t.text("body").notNullable();
      t.string("created_at", 30).notNullable();
      t.index(["conversation_id", "created_at"]);
    });
  }
  if (!(await has("notifications"))) {
    await db.schema.createTable("notifications", (t) => {
      t.string("id", 40).primary();
      t.string("user_id", 40).notNullable().references("users.id").onDelete("CASCADE");
      t.string("type", 20).notNullable();
      t.text("text").notNullable();
      t.string("link", 300).defaultTo("");
      t.boolean("read").notNullable().defaultTo(false);
      t.string("created_at", 30).notNullable();
      t.index(["user_id", "created_at"]);
    });
  }
  if (!(await has("contact_messages"))) {
    await db.schema.createTable("contact_messages", (t) => {
      t.string("id", 40).primary();
      t.string("user_id", 40).references("users.id").onDelete("SET NULL");
      t.string("name", 120).notNullable();
      t.string("email", 190).notNullable();
      t.string("subject", 80).notNullable();
      t.text("message").notNullable();
      t.string("status", 20).notNullable().defaultTo("open");
      t.string("created_at", 30).notNullable();
    });
  }
  if (!(await has("reports"))) {
    await db.schema.createTable("reports", (t) => {
      t.string("id", 40).primary();
      t.string("job_id", 40).notNullable().references("jobs.id").onDelete("CASCADE");
      t.string("reporter_id", 40).references("users.id").onDelete("SET NULL");
      t.string("reason", 60).notNullable();
      t.text("details").defaultTo("");
      t.string("status", 20).notNullable().defaultTo("open");
      t.string("created_at", 30).notNullable();
    });
  }
}

module.exports = { createDb, ensureSchema };
