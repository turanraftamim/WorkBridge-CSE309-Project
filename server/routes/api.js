/* Public + member REST API. Mounted at /api. */
const express = require("express");
const bcrypt = require("bcryptjs");
const L = require("../lib");
const { ah, bad, HttpError, uid, now } = L;

module.exports = function apiRoutes(db, auth, { authLimiter }) {
  const r = express.Router();

  /* ---------- helpers ---------- */
  async function notify(userId, type, text, link = "") {
    if (!userId) return;
    await db("notifications").insert({ id: uid("n"), user_id: userId, type, text, link, read: false, created_at: now() });
  }
  async function getJobOr404(id) {
    const j = await db("jobs").where({ id }).first();
    if (!j || j.status === "removed") throw new HttpError(404, "That post doesn't exist or was removed.");
    return j;
  }
  const isAdmin = (u) => u && (u.is_admin === true || u.is_admin === 1);
  async function conversationsFor(userId, onlyIds) {
    let q = db("conversation_members").where({ user_id: userId }).select("conversation_id");
    if (onlyIds) q = q.whereIn("conversation_id", onlyIds);
    const ids = (await q).map((x) => x.conversation_id);
    if (!ids.length) return [];
    const [convs, members, msgs] = await Promise.all([
      db("conversations").whereIn("id", ids),
      db("conversation_members").whereIn("conversation_id", ids),
      db("messages").whereIn("conversation_id", ids).orderBy("created_at", "asc"),
    ]);
    return convs.map((c) => {
      const mem = members.filter((m) => m.conversation_id === c.id);
      return {
        id: c.id, jobId: c.job_id, updatedAt: c.updated_at,
        members: mem.map((m) => m.user_id),
        readBy: Object.fromEntries(mem.filter((m) => m.last_read_at).map((m) => [m.user_id, m.last_read_at])),
        messages: msgs.filter((m) => m.conversation_id === c.id).map((m) => ({ id: m.id, from: m.sender_id, text: m.body, at: m.created_at })),
      };
    });
  }

  /* ---------- health ---------- */
  r.get("/health", ah(async (req, res) => {
    await db.raw("select 1");
    res.json({ ok: true, db: db.client.config.client, time: now() });
  }));

  /* ---------- auth ---------- */
  r.post("/auth/register", authLimiter, ah(async (req, res) => {
    const b = req.body || {};
    const name = L.str(b, "name", { min: 3, max: 120, required: true, label: "Full name" });
    const email = L.str(b, "email", { max: 190, required: true, label: "Email" }).toLowerCase();
    if (!L.isEmail(email)) throw bad("Enter a valid email address.", "email");
    const pw = L.password(b.password);
    const role = L.oneOf(b, "role", ["worker", "employer"], { required: false, fallback: "worker" });
    const phone = L.str(b, "phone", { max: 30 });
    if (phone && !L.isPhone(phone)) throw bad("Enter a Bangladeshi mobile number, e.g. 01712-345678.", "phone");
    const location = b.location ? L.oneOf(b, "location", L.CITIES) : "";
    if (await db("users").where({ email }).first()) throw bad("An account with this email already exists. Try logging in.", "email");
    const user = {
      id: uid("u"), name, email, password_hash: await bcrypt.hash(pw, 10), role, is_admin: false, status: "active",
      phone, location, headline: "", bio: "", skills: JSON.stringify(L.skills(b)), experience: "", portfolio: "",
      verified: false, rating: null, reviews: 0,
      prefs: JSON.stringify({ email: true, sms: false, jobAlerts: true, messages: true, profileVisible: true, showContact: false }),
      created_at: now(),
    };
    await db("users").insert(user);
    await notify(user.id, "system", `Welcome to WorkBridge, ${name.split(" ")[0]}! Complete your profile to get noticed.`, "profile.html");
    res.status(201).json({ token: auth.sign(user), user: L.privateUser(user) });
  }));

  r.post("/auth/login", authLimiter, ah(async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const pw = String(req.body?.password || "");
    const user = await db("users").where({ email }).first();
    if (!user) throw bad("We couldn't find an account with that email.", "email");
    if (!(await bcrypt.compare(pw, user.password_hash))) throw bad("That password is incorrect.", "password");
    if (user.status !== "active") throw new HttpError(403, "Your account has been suspended. Contact support.");
    res.json({ token: auth.sign(user), user: L.privateUser(user) });
  }));

  /* ---------- bootstrap: everything the front end needs in one request ---------- */
  r.get("/bootstrap", ah(async (req, res) => {
    const me = req.user;
    const active = await db("jobs").where({ status: "active" }).orderBy("created_at", "desc");
    if (!me) {
      const owners = await db("users").whereIn("id", [...new Set(active.map((j) => j.owner_id))]);
      return res.json({ me: null, users: owners.map(L.publicUser), jobs: active.map(L.job), applications: [], saved: [], conversations: [], notifications: [] });
    }
    const [mine, myApps, saved, notifs, convs] = await Promise.all([
      db("jobs").where({ owner_id: me.id }).whereNot({ status: "removed" }),
      db("applications").where({ user_id: me.id }),
      db("saved_jobs").where({ user_id: me.id }).orderBy("created_at", "desc"),
      db("notifications").where({ user_id: me.id }).orderBy("created_at", "desc").limit(200),
      conversationsFor(me.id),
    ]);
    const onMine = mine.length ? await db("applications").whereIn("job_id", mine.map((j) => j.id)) : [];
    const extraIds = [...myApps.map((a) => a.job_id), ...saved.map((s) => s.job_id)];
    const extra = extraIds.length ? await db("jobs").whereIn("id", extraIds).whereNot({ status: "removed" }) : [];
    const jobMap = new Map();
    [...active, ...mine, ...extra].forEach((j) => jobMap.set(j.id, j));
    const userIds = new Set([me.id]);
    jobMap.forEach((j) => userIds.add(j.owner_id));
    onMine.forEach((a) => userIds.add(a.user_id));
    convs.forEach((c) => c.members.forEach((m) => userIds.add(m)));
    const users = await db("users").whereIn("id", [...userIds]);
    res.json({
      me: L.privateUser(me),
      users: users.map(L.publicUser),
      jobs: [...jobMap.values()].map(L.job),
      applications: [...myApps, ...onMine.filter((a) => a.user_id !== me.id)].map(L.application),
      saved: saved.map((s) => s.job_id).filter((id) => jobMap.has(id)),
      conversations: convs,
      notifications: notifs.map(L.notification),
    });
  }));

  /* ---------- me ---------- */
  r.get("/me", auth.required, (req, res) => res.json({ user: L.privateUser(req.user) }));

  r.patch("/me", auth.required, ah(async (req, res) => {
    const b = req.body || {};
    const patch = {};
    if ("name" in b) patch.name = L.str(b, "name", { min: 3, max: 120, required: true, label: "Full name" });
    if ("email" in b) {
      const email = L.str(b, "email", { required: true, max: 190 }).toLowerCase();
      if (!L.isEmail(email)) throw bad("Enter a valid email address.", "email");
      if (await db("users").where({ email }).whereNot({ id: req.user.id }).first()) throw bad("Another account already uses this email.", "email");
      patch.email = email;
    }
    if ("phone" in b) { patch.phone = L.str(b, "phone", { max: 30 }); if (patch.phone && !L.isPhone(patch.phone)) throw bad("Enter a Bangladeshi mobile number, e.g. 01712-345678.", "phone"); }
    if ("location" in b) patch.location = b.location ? L.oneOf(b, "location", L.CITIES) : "";
    if ("role" in b) patch.role = L.oneOf(b, "role", ["worker", "employer"]);
    if ("headline" in b) patch.headline = L.str(b, "headline", { max: 120 });
    if ("bio" in b) patch.bio = L.str(b, "bio", { max: 800 });
    if ("experience" in b) patch.experience = L.oneOf(b, "experience", ["", "entry", "mid", "senior"]);
    if ("portfolio" in b) { patch.portfolio = L.str(b, "portfolio", { max: 300 }); if (patch.portfolio && !/^https?:\/\/\S+\.\S+/.test(patch.portfolio)) throw bad("Links must start with https://", "portfolio"); }
    if ("skills" in b) patch.skills = JSON.stringify(L.skills(b));
    if ("prefs" in b) {
      const keys = ["email", "sms", "jobAlerts", "messages", "profileVisible", "showContact"];
      const cur = L.parse(req.user.prefs, {});
      keys.forEach((k) => { if (k in (b.prefs || {})) cur[k] = !!b.prefs[k]; });
      patch.prefs = JSON.stringify(cur);
    }
    if (Object.keys(patch).length) await db("users").where({ id: req.user.id }).update(patch);
    res.json({ user: L.privateUser(await db("users").where({ id: req.user.id }).first()) });
  }));

  r.post("/me/password", auth.required, authLimiter, ah(async (req, res) => {
    if (!(await bcrypt.compare(String(req.body?.current || ""), req.user.password_hash))) throw bad("That's not your current password.", "current");
    const pw = L.password(req.body?.next, "newpw");
    await db("users").where({ id: req.user.id }).update({ password_hash: await bcrypt.hash(pw, 10) });
    res.json({ ok: true });
  }));

  r.delete("/me", auth.required, ah(async (req, res) => {
    await db("users").where({ id: req.user.id }).del();
    res.json({ ok: true });
  }));

  /* ---------- jobs ---------- */
  r.get("/jobs", ah(async (req, res) => {
    const q = db("jobs").where({ status: "active" });
    const { q: text, loc, cat, kind, type } = req.query;
    if (text) q.where((w) => w.whereILike("title", `%${text}%`).orWhereILike("description", `%${text}%`));
    if (loc) q.where({ location: loc });
    if (cat) q.where({ category: cat });
    if (kind) q.where({ kind });
    if (type) q.where({ job_type: type });
    const page = Math.max(1, Number(req.query.page) || 1);
    const per = Math.min(50, Math.max(1, Number(req.query.per) || 20));
    const rows = await q.orderBy("created_at", "desc").limit(per).offset((page - 1) * per);
    res.json({ page, jobs: rows.map(L.job) });
  }));

  r.get("/jobs/:id", ah(async (req, res) => {
    const j = await getJobOr404(req.params.id);
    const owner = await db("users").where({ id: j.owner_id }).first();
    res.json({ job: L.job(j), owner: L.publicUser(owner) });
  }));

  function readJob(b) {
    const budgetType = L.oneOf(b, "budgetType", L.BUDGET_TYPES, { required: false, fallback: "fixed", label: "Budget type" });
    const budgetMin = L.int(b, "budgetMin", { label: "Minimum budget" });
    let budgetMax = L.int(b, "budgetMax", { label: "Maximum budget" });
    if (budgetType !== "negotiable" && budgetMin <= 0) throw bad("Enter a budget greater than ৳0.", "budgetMin");
    if (!budgetMax) budgetMax = budgetMin;
    if (budgetMax < budgetMin) throw bad("Maximum must be more than the minimum.", "budgetMax");
    const description = L.str(b, "description", { min: 50, max: 2000, required: true, label: "Description" });
    return {
      kind: L.oneOf(b, "kind", ["job", "service"], { required: false, fallback: "job" }),
      title: L.str(b, "title", { min: 8, max: 80, required: true, label: "Title" }),
      category: L.oneOf(b, "category", L.CATEGORIES, { label: "Category" }),
      job_type: L.oneOf(b, "jobType", L.JOB_TYPES, { label: "Job type" }),
      location: L.oneOf(b, "location", L.CITIES, { label: "City" }),
      area: L.str(b, "area", { max: 40 }),
      description, skills: JSON.stringify(L.skills(b, "skills", 10)),
      budget_type: budgetType, budget_min: budgetMin, budget_max: budgetMax,
      duration: L.str(b, "duration", { max: 30 }),
      experience: L.oneOf(b, "experience", L.EXPERIENCE, { required: false, fallback: "Any" }),
      remote: !!b.remote, urgent: !!b.urgent,
    };
  }

  r.post("/jobs", auth.required, ah(async (req, res) => {
    const row = Object.assign(readJob(req.body || {}), { id: uid("j"), owner_id: req.user.id, status: "active", views: 0, created_at: now(), updated_at: now() });
    await db("jobs").insert(row);
    await notify(req.user.id, "job", `Your post “${row.title}” is now live.`, `job-details.html?id=${row.id}`);
    res.status(201).json({ job: L.job(row) });
  }));

  r.patch("/jobs/:id", auth.required, ah(async (req, res) => {
    const j = await getJobOr404(req.params.id);
    if (j.owner_id !== req.user.id && !isAdmin(req.user)) throw new HttpError(403, "You can only edit your own posts.");
    const b = req.body || {};
    let patch;
    if (Object.keys(b).length === 1 && "status" in b) patch = { status: L.oneOf(b, "status", ["active", "closed"]) };
    else patch = readJob(b);
    patch.updated_at = now();
    await db("jobs").where({ id: j.id }).update(patch);
    res.json({ job: L.job(await db("jobs").where({ id: j.id }).first()) });
  }));

  r.delete("/jobs/:id", auth.required, ah(async (req, res) => {
    const j = await getJobOr404(req.params.id);
    if (j.owner_id !== req.user.id && !isAdmin(req.user)) throw new HttpError(403, "You can only delete your own posts.");
    await db("jobs").where({ id: j.id }).del();
    res.json({ ok: true });
  }));

  r.post("/jobs/:id/view", ah(async (req, res) => {
    await db("jobs").where({ id: req.params.id }).increment("views", 1);
    res.json({ ok: true });
  }));

  r.post("/jobs/:id/report", auth.required, ah(async (req, res) => {
    const j = await getJobOr404(req.params.id);
    const reason = L.str(req.body || {}, "reason", { required: true, max: 60, label: "Reason" });
    const details = L.str(req.body || {}, "details", { max: 1000 });
    await db("reports").insert({ id: uid("r"), job_id: j.id, reporter_id: req.user.id, reason, details, status: "open", created_at: now() });
    res.status(201).json({ ok: true });
  }));

  /* ---------- applications ---------- */
  r.post("/jobs/:id/apply", auth.required, ah(async (req, res) => {
    const j = await getJobOr404(req.params.id);
    if (j.status !== "active") throw bad("This post is closed.");
    if (j.kind !== "job") throw bad("Services can't be applied to. Send a message instead.");
    if (j.owner_id === req.user.id) throw bad("You can't apply to your own post.");
    const cover = L.str(req.body || {}, "cover", { min: 30, max: 600, required: true, label: "Your note" });
    const rate = L.int(req.body || {}, "rate", { label: "Rate" });
    const existing = await db("applications").where({ job_id: j.id, user_id: req.user.id }).first();
    let app;
    if (existing && existing.status !== "withdrawn") throw bad("You've already applied to this job.");
    if (existing) {
      await db("applications").where({ id: existing.id }).update({ cover, rate, status: "pending", created_at: now(), updated_at: now() });
      app = await db("applications").where({ id: existing.id }).first();
    } else {
      app = { id: uid("a"), job_id: j.id, user_id: req.user.id, cover, rate, status: "pending", created_at: now(), updated_at: now() };
      await db("applications").insert(app);
    }
    await notify(j.owner_id, "application", `${req.user.name} applied to “${j.title}”.`, `my-posts.html#post-${j.id}`);
    await notify(req.user.id, "application", `Your application for “${j.title}” was sent.`, "applications.html");
    res.status(201).json({ application: L.application(app) });
  }));

  r.patch("/applications/:id", auth.required, ah(async (req, res) => {
    const a = await db("applications").where({ id: req.params.id }).first();
    if (!a) throw new HttpError(404, "Application not found.");
    const j = await db("jobs").where({ id: a.job_id }).first();
    const status = L.oneOf(req.body || {}, "status", ["pending", "interview", "accepted", "rejected", "withdrawn"]);
    const mineAsApplicant = a.user_id === req.user.id;
    const mineAsOwner = j && j.owner_id === req.user.id;
    if (mineAsApplicant && ["withdrawn", "pending"].includes(status)) {
      if (status === "withdrawn" && !["pending", "interview"].includes(a.status)) throw bad("Only open applications can be withdrawn.");
      if (status === "pending" && a.status !== "withdrawn") throw bad("Nothing to restore.");
    } else if (mineAsOwner && ["interview", "accepted", "rejected"].includes(status)) {
      if (!["pending", "interview"].includes(a.status)) throw bad("A decision has already been made on this application.");
      const msg = { interview: "invited you to interview for", accepted: "hired you for", rejected: "declined your application for" }[status];
      const owner = await db("users").where({ id: j.owner_id }).first();
      await notify(a.user_id, status, `${owner.name} ${msg} “${j.title}”.`, "applications.html");
    } else throw new HttpError(403, "You can't make that change.");
    await db("applications").where({ id: a.id }).update({ status, updated_at: now() });
    res.json({ application: L.application(await db("applications").where({ id: a.id }).first()) });
  }));

  /* ---------- saved ---------- */
  r.put("/saved/:jobId", auth.required, ah(async (req, res) => {
    await getJobOr404(req.params.jobId);
    const exists = await db("saved_jobs").where({ user_id: req.user.id, job_id: req.params.jobId }).first();
    if (!exists) await db("saved_jobs").insert({ user_id: req.user.id, job_id: req.params.jobId, created_at: now() });
    res.json({ saved: true });
  }));
  r.delete("/saved/:jobId", auth.required, ah(async (req, res) => {
    await db("saved_jobs").where({ user_id: req.user.id, job_id: req.params.jobId }).del();
    res.json({ saved: false });
  }));

  /* ---------- conversations & messages ---------- */
  r.get("/conversations", auth.required, ah(async (req, res) => {
    const convs = await conversationsFor(req.user.id);
    const ids = new Set(); convs.forEach((c) => c.members.forEach((m) => ids.add(m)));
    const users = ids.size ? await db("users").whereIn("id", [...ids]) : [];
    const unread = await db("notifications").where({ user_id: req.user.id, read: false }).count({ n: "*" }).first();
    res.json({ conversations: convs, users: users.map(L.publicUser), unreadNotifications: Number(unread.n) });
  }));

  r.post("/conversations", auth.required, ah(async (req, res) => {
    const otherId = String(req.body?.userId || "");
    if (otherId === req.user.id) throw bad("You can't message yourself.");
    const other = await db("users").where({ id: otherId, status: "active" }).first();
    if (!other) throw new HttpError(404, "That person isn't available.");
    const shared = await db("conversation_members").whereIn("user_id", [req.user.id, otherId])
      .groupBy("conversation_id").havingRaw("count(*) = 2").select("conversation_id").first();
    let id = shared?.conversation_id;
    if (!id) {
      id = uid("c");
      const jobId = req.body?.jobId && (await db("jobs").where({ id: req.body.jobId }).first()) ? req.body.jobId : null;
      await db.transaction(async (trx) => {
        await trx("conversations").insert({ id, job_id: jobId, created_at: now(), updated_at: now() });
        await trx("conversation_members").insert([{ conversation_id: id, user_id: req.user.id, last_read_at: now() }, { conversation_id: id, user_id: otherId, last_read_at: null }]);
      });
    }
    const [conv] = await conversationsFor(req.user.id, [id]);
    res.status(201).json({ conversation: conv, user: L.publicUser(other) });
  }));

  async function memberOr404(convId, userId) {
    const m = await db("conversation_members").where({ conversation_id: convId, user_id: userId }).first();
    if (!m) throw new HttpError(404, "Conversation not found.");
    return m;
  }

  r.post("/conversations/:id/messages", auth.required, ah(async (req, res) => {
    await memberOr404(req.params.id, req.user.id);
    const text = L.str(req.body || {}, "text", { required: true, max: 1000, label: "Message" });
    const msg = { id: uid("m"), conversation_id: req.params.id, sender_id: req.user.id, body: text, created_at: now() };
    await db("messages").insert(msg);
    await db("conversations").where({ id: req.params.id }).update({ updated_at: msg.created_at });
    await db("conversation_members").where({ conversation_id: req.params.id, user_id: req.user.id }).update({ last_read_at: msg.created_at });
    const others = await db("conversation_members").where({ conversation_id: req.params.id }).whereNot({ user_id: req.user.id });
    for (const o of others) {
      const link = `messages.html?c=${req.params.id}`;
      const dup = await db("notifications").where({ user_id: o.user_id, link, read: false }).first();
      if (!dup) await notify(o.user_id, "message", `New message from ${req.user.name}.`, link);
    }
    res.status(201).json({ message: { id: msg.id, from: msg.sender_id, text: msg.body, at: msg.created_at } });
  }));

  r.post("/conversations/:id/read", auth.required, ah(async (req, res) => {
    await memberOr404(req.params.id, req.user.id);
    const t = now();
    await db("conversation_members").where({ conversation_id: req.params.id, user_id: req.user.id }).update({ last_read_at: t });
    await db("notifications").where({ user_id: req.user.id, link: `messages.html?c=${req.params.id}`, read: false }).update({ read: true });
    res.json({ ok: true, at: t });
  }));

  /* ---------- notifications ---------- */
  r.patch("/notifications/:id", auth.required, ah(async (req, res) => {
    await db("notifications").where({ id: req.params.id, user_id: req.user.id }).update({ read: !!req.body?.read });
    res.json({ ok: true });
  }));
  r.post("/notifications/read-all", auth.required, ah(async (req, res) => {
    await db("notifications").where({ user_id: req.user.id }).update({ read: true });
    res.json({ ok: true });
  }));
  r.delete("/notifications/:id", auth.required, ah(async (req, res) => {
    await db("notifications").where({ id: req.params.id, user_id: req.user.id }).del();
    res.json({ ok: true });
  }));

  /* ---------- contact ---------- */
  r.post("/contact", authLimiter, ah(async (req, res) => {
    const b = req.body || {};
    const row = {
      id: uid("m"), user_id: req.user?.id || null,
      name: L.str(b, "name", { min: 2, max: 120, required: true, label: "Name" }),
      email: L.str(b, "email", { required: true, max: 190, label: "Email" }),
      subject: L.str(b, "subject", { required: true, max: 80, label: "Topic" }),
      message: L.str(b, "message", { min: 20, max: 1500, required: true, label: "Message" }),
      status: "open", created_at: now(),
    };
    if (!L.isEmail(row.email)) throw bad("Enter a valid email so we can reply.", "email");
    await db("contact_messages").insert(row);
    res.status(201).json({ ok: true, reference: "WB-" + row.id.slice(2, 8).toUpperCase() });
  }));

  return r;
};
