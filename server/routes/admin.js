/* Admin API. Mounted at /api/admin; every route requires an admin account. */
const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const L = require("../lib");
const { ah, bad, HttpError, uid, now } = L;

module.exports = function adminRoutes(db, auth) {
  const r = express.Router();
  r.use(auth.admin);

  const count = async (table, where) => Number((await (where ? db(table).where(where) : db(table)).count({ n: "*" }).first()).n);

  r.get("/stats", ah(async (req, res) => {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const [users, workers, employers, suspended, jobs, activeJobs, applications, hires, messages, openReports, openContacts, newUsers, newJobs] = await Promise.all([
      count("users"), count("users", { role: "worker" }), count("users", { role: "employer" }), count("users", { status: "suspended" }),
      count("jobs"), count("jobs", { status: "active" }), count("applications"), count("applications", { status: "accepted" }),
      count("messages"), count("reports", { status: "open" }), count("contact_messages", { status: "open" }),
      Number((await db("users").where("created_at", ">=", since).count({ n: "*" }).first()).n),
      Number((await db("jobs").where("created_at", ">=", since).count({ n: "*" }).first()).n),
    ]);
    const byCategory = await db("jobs").where({ status: "active" }).select("category").count({ n: "*" }).groupBy("category");
    const recentUsers = await db("users").orderBy("created_at", "desc").limit(5);
    res.json({
      users, workers, employers, suspended, jobs, activeJobs, applications, hires, messages, openReports, openContacts, newUsers, newJobs,
      byCategory: byCategory.map((x) => ({ category: x.category, n: Number(x.n) })),
      recentUsers: recentUsers.map(L.adminUser),
    });
  }));

  /* ---------- users ---------- */
  r.get("/users", ah(async (req, res) => {
    const q = db("users");
    const text = String(req.query.q || "").trim();
    if (text) q.where((w) => w.whereILike("name", `%${text}%`).orWhereILike("email", `%${text}%`));
    if (req.query.status) q.where({ status: req.query.status });
    if (req.query.role === "admin") q.where({ is_admin: true });
    else if (req.query.role) q.where({ role: req.query.role });
    const rows = await q.orderBy("created_at", "desc").limit(500);
    const ids = rows.map((u) => u.id);
    const posts = ids.length ? await db("jobs").whereIn("owner_id", ids).select("owner_id").count({ n: "*" }).groupBy("owner_id") : [];
    const apps = ids.length ? await db("applications").whereIn("user_id", ids).select("user_id").count({ n: "*" }).groupBy("user_id") : [];
    const pc = Object.fromEntries(posts.map((p) => [p.owner_id, Number(p.n)]));
    const ac = Object.fromEntries(apps.map((p) => [p.user_id, Number(p.n)]));
    res.json({ users: rows.map((u) => Object.assign(L.adminUser(u), { posts: pc[u.id] || 0, applications: ac[u.id] || 0 })) });
  }));

  r.patch("/users/:id", ah(async (req, res) => {
    const u = await db("users").where({ id: req.params.id }).first();
    if (!u) throw new HttpError(404, "User not found.");
    const b = req.body || {};
    const patch = {};
    if ("status" in b) patch.status = L.oneOf(b, "status", ["active", "suspended"]);
    if ("verified" in b) patch.verified = !!b.verified;
    if ("isAdmin" in b) patch.is_admin = !!b.isAdmin;
    if ("role" in b) patch.role = L.oneOf(b, "role", ["worker", "employer"]);
    if (u.id === req.user.id && (patch.status === "suspended" || patch.is_admin === false)) throw bad("You can't suspend yourself or remove your own admin access.");
    if (Object.keys(patch).length) await db("users").where({ id: u.id }).update(patch);
    if (patch.verified === true && !L.bool(u.verified)) {
      await db("notifications").insert({ id: uid("n"), user_id: u.id, type: "accepted", text: "Your account is now verified. A blue tick will show on your profile and posts.", link: "profile.html", read: false, created_at: now() });
    }
    res.json({ user: L.adminUser(await db("users").where({ id: u.id }).first()) });
  }));

  r.post("/users/:id/reset-password", ah(async (req, res) => {
    const u = await db("users").where({ id: req.params.id }).first();
    if (!u) throw new HttpError(404, "User not found.");
    const temp = "wb-" + crypto.randomBytes(4).toString("hex") + "7";
    await db("users").where({ id: u.id }).update({ password_hash: await bcrypt.hash(temp, 10) });
    res.json({ temporaryPassword: temp });
  }));

  r.delete("/users/:id", ah(async (req, res) => {
    if (req.params.id === req.user.id) throw bad("You can't delete your own account from the admin panel.");
    const n = await db("users").where({ id: req.params.id }).del();
    if (!n) throw new HttpError(404, "User not found.");
    res.json({ ok: true });
  }));

  /* ---------- posts ---------- */
  r.get("/jobs", ah(async (req, res) => {
    const q = db("jobs").leftJoin("users", "jobs.owner_id", "users.id").select("jobs.*", "users.name as owner_name", "users.email as owner_email");
    const text = String(req.query.q || "").trim();
    if (text) q.where((w) => w.whereILike("jobs.title", `%${text}%`).orWhereILike("users.name", `%${text}%`));
    if (req.query.status) q.where("jobs.status", req.query.status);
    const rows = await q.orderBy("jobs.created_at", "desc").limit(500);
    const ids = rows.map((j) => j.id);
    const apps = ids.length ? await db("applications").whereIn("job_id", ids).select("job_id").count({ n: "*" }).groupBy("job_id") : [];
    const ac = Object.fromEntries(apps.map((p) => [p.job_id, Number(p.n)]));
    const reps = ids.length ? await db("reports").whereIn("job_id", ids).where({ status: "open" }).select("job_id").count({ n: "*" }).groupBy("job_id") : [];
    const rc = Object.fromEntries(reps.map((p) => [p.job_id, Number(p.n)]));
    res.json({ jobs: rows.map((j) => Object.assign(L.job(j), { ownerName: j.owner_name, ownerEmail: j.owner_email, applications: ac[j.id] || 0, openReports: rc[j.id] || 0 })) });
  }));

  r.patch("/jobs/:id", ah(async (req, res) => {
    const j = await db("jobs").where({ id: req.params.id }).first();
    if (!j) throw new HttpError(404, "Post not found.");
    const status = L.oneOf(req.body || {}, "status", ["active", "closed", "removed"]);
    await db("jobs").where({ id: j.id }).update({ status, updated_at: now() });
    if (status === "removed" && j.status !== "removed") {
      await db("notifications").insert({ id: uid("n"), user_id: j.owner_id, type: "rejected", text: `Your post “${j.title}” was removed by a moderator for breaking our rules.`, link: "terms.html", read: false, created_at: now() });
    }
    res.json({ job: L.job(await db("jobs").where({ id: j.id }).first()) });
  }));

  r.delete("/jobs/:id", ah(async (req, res) => {
    const n = await db("jobs").where({ id: req.params.id }).del();
    if (!n) throw new HttpError(404, "Post not found.");
    res.json({ ok: true });
  }));

  /* ---------- reports ---------- */
  r.get("/reports", ah(async (req, res) => {
    const rows = await db("reports")
      .leftJoin("jobs", "reports.job_id", "jobs.id")
      .leftJoin("users", "reports.reporter_id", "users.id")
      .select("reports.*", "jobs.title as job_title", "jobs.status as job_status", "users.name as reporter_name")
      .orderBy("reports.created_at", "desc").limit(500);
    res.json({ reports: rows.map((x) => ({ id: x.id, jobId: x.job_id, jobTitle: x.job_title, jobStatus: x.job_status, reporterId: x.reporter_id, reporterName: x.reporter_name, reason: x.reason, details: x.details, status: x.status, createdAt: x.created_at })) });
  }));
  r.patch("/reports/:id", ah(async (req, res) => {
    const status = L.oneOf(req.body || {}, "status", ["open", "resolved", "dismissed"]);
    const n = await db("reports").where({ id: req.params.id }).update({ status });
    if (!n) throw new HttpError(404, "Report not found.");
    res.json({ ok: true });
  }));

  /* ---------- contact inbox ---------- */
  r.get("/contact", ah(async (req, res) => {
    const rows = await db("contact_messages").orderBy("created_at", "desc").limit(500);
    res.json({ messages: rows.map((m) => ({ id: m.id, userId: m.user_id, name: m.name, email: m.email, subject: m.subject, message: m.message, status: m.status, createdAt: m.created_at })) });
  }));
  r.patch("/contact/:id", ah(async (req, res) => {
    const status = L.oneOf(req.body || {}, "status", ["open", "resolved"]);
    const n = await db("contact_messages").where({ id: req.params.id }).update({ status });
    if (!n) throw new HttpError(404, "Message not found.");
    res.json({ ok: true });
  }));
  r.delete("/contact/:id", ah(async (req, res) => {
    await db("contact_messages").where({ id: req.params.id }).del();
    res.json({ ok: true });
  }));

  return r;
};
