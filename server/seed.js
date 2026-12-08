/* Loads the shared sample data (assets/js/seed.js) into the database.
   Runs automatically on first start when the database is empty.
   `npm run seed` wipes and re-seeds. */
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const makeSeed = require("../assets/js/seed.js");

const J = JSON.stringify;
const TABLES = ["reports", "contact_messages", "notifications", "messages", "conversation_members", "conversations", "saved_jobs", "applications", "jobs", "users"];

async function wipe(db) {
  for (const t of TABLES) await db(t).del();
}

async function seed(db) {
  const d = makeSeed();
  await db.transaction(async (trx) => {
    for (const u of d.users) {
      await trx("users").insert({
        id: u.id, name: u.name, email: u.email.toLowerCase(),
        password_hash: bcrypt.hashSync(u.password || crypto.randomBytes(24).toString("hex"), 10),
        role: u.role, is_admin: !!u.isAdmin, status: u.status || "active", phone: u.phone || "", location: u.location || "",
        headline: u.headline || "", bio: u.bio || "", skills: J(u.skills || []), experience: u.experience || "",
        portfolio: u.portfolio || "", verified: !!u.verified, rating: u.rating || null, reviews: u.reviews || 0,
        prefs: J(u.prefs || {}), created_at: u.createdAt,
      });
    }
    for (const j of d.jobs) {
      await trx("jobs").insert({
        id: j.id, owner_id: j.ownerId, kind: j.kind, title: j.title, category: j.category, job_type: j.jobType,
        location: j.location, area: j.area || "", description: j.description, skills: J(j.skills || []),
        budget_type: j.budgetType || "fixed", budget_min: j.budgetMin || 0, budget_max: j.budgetMax || j.budgetMin || 0,
        duration: j.duration || "", experience: j.experience || "Any", remote: !!j.remote, urgent: !!j.urgent,
        status: j.status || "active", views: j.views || 0, created_at: j.createdAt, updated_at: j.createdAt,
      });
    }
    for (const a of d.applications) {
      await trx("applications").insert({ id: a.id, job_id: a.jobId, user_id: a.userId, cover: a.cover, rate: a.rate || 0, status: a.status, created_at: a.createdAt, updated_at: a.createdAt });
    }
    for (const [userId, ids] of Object.entries(d.saved)) {
      for (const jobId of ids) await trx("saved_jobs").insert({ user_id: userId, job_id: jobId, created_at: new Date().toISOString() });
    }
    for (const c of d.conversations) {
      const last = c.messages[c.messages.length - 1];
      await trx("conversations").insert({ id: c.id, job_id: c.jobId || null, created_at: c.messages[0]?.at || new Date().toISOString(), updated_at: last?.at || new Date().toISOString() });
      for (const m of c.members) await trx("conversation_members").insert({ conversation_id: c.id, user_id: m, last_read_at: (c.readBy || {})[m] || null });
      let i = 0;
      for (const m of c.messages) await trx("messages").insert({ id: `${c.id}_m${i++}`, conversation_id: c.id, sender_id: m.from, body: m.text, created_at: m.at });
    }
    for (const n of d.notifications) {
      await trx("notifications").insert({ id: n.id, user_id: n.userId, type: n.type, text: n.text, link: n.link || "", read: !!n.read, created_at: n.createdAt });
    }
    for (const m of d.contacts) {
      await trx("contact_messages").insert({ id: m.id, user_id: m.userId, name: m.name, email: m.email, subject: m.subject, message: m.message, status: m.status, created_at: m.createdAt });
    }
    for (const r of d.reports) {
      await trx("reports").insert({ id: r.id, job_id: r.jobId, reporter_id: r.reporterId, reason: r.reason, details: r.details || "", status: r.status, created_at: r.createdAt });
    }
  });
}

async function seedIfEmpty(db) {
  const row = await db("users").count({ n: "*" }).first();
  if (Number(row.n) === 0) { await seed(db); return true; }
  return false;
}

module.exports = { seed, seedIfEmpty, wipe };

// CLI: node server/seed.js --reset
if (require.main === module) {
  require("dotenv").config();
  const { createDb, ensureSchema } = require("./db");
  (async () => {
    const db = createDb();
    await ensureSchema(db);
    if (process.argv.includes("--reset")) await wipe(db);
    const done = await seedIfEmpty(db);
    console.log(done ? "Database seeded with sample data." : "Database already has data (use --reset to wipe and re-seed).");
    await db.destroy();
  })().catch((e) => { console.error(e); process.exit(1); });
}
