/* API tests — run with `npm test`. Uses an in-memory SQLite database. */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createDb, ensureSchema } = require("../db");
const { seed, wipe } = require("../seed");
const { createApp } = require("../app");

let server, base, db;
const tokens = {};

async function call(method, path, { body, as } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: Object.assign({ "Content-Type": "application/json" }, as ? { Authorization: "Bearer " + tokens[as] } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

before(async () => {
  // Set TEST_DATABASE_URL to run the same tests against PostgreSQL
  db = process.env.TEST_DATABASE_URL ? createDb({ databaseUrl: process.env.TEST_DATABASE_URL }) : createDb({ file: ":memory:", databaseUrl: "" });
  await ensureSchema(db);
  await wipe(db);
  await seed(db);
  const app = createApp(db, { jwtSecret: "test-secret", corsOrigins: "*", rateLimit: 10000, authRateLimit: 10000 });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
  tokens.demo = (await call("POST", "/auth/login", { body: { email: "demo@workbridge.com", password: "demo1234" } })).data.token;
  tokens.admin = (await call("POST", "/auth/login", { body: { email: "admin@workbridge.com", password: "admin1234" } })).data.token;
});
after(async () => { server.close(); await db.destroy(); });

test("health check", async () => {
  const r = await call("GET", "/health");
  assert.equal(r.status, 200); assert.equal(r.data.ok, true);
});

test("login rejects a wrong password with a field error", async () => {
  const r = await call("POST", "/auth/login", { body: { email: "demo@workbridge.com", password: "nope" } });
  assert.equal(r.status, 400); assert.equal(r.data.field, "password");
});

test("register validates and creates an account", async () => {
  let r = await call("POST", "/auth/register", { body: { name: "A", email: "bad", password: "x" } });
  assert.equal(r.status, 400);
  r = await call("POST", "/auth/register", { body: { name: "Nadia Islam", email: "nadia@example.com", password: "secret123", role: "employer", location: "Dhaka" } });
  assert.equal(r.status, 201); assert.ok(r.data.token); assert.equal(r.data.user.role, "employer");
  assert.equal(r.data.user.password_hash, undefined);
  tokens.nadia = r.data.token;
  r = await call("POST", "/auth/register", { body: { name: "Nadia Again", email: "NADIA@example.com", password: "secret123" } });
  assert.equal(r.status, 400); assert.equal(r.data.field, "email");
});

test("bootstrap: anonymous sees public jobs only", async () => {
  const r = await call("GET", "/bootstrap");
  assert.equal(r.data.me, null);
  assert.ok(r.data.jobs.length > 10);
  assert.ok(r.data.jobs.every((j) => j.status === "active"));
  assert.ok(r.data.users.every((u) => u.email === undefined));
});

test("bootstrap: member gets their own data", async () => {
  const r = await call("GET", "/bootstrap", { as: "demo" });
  assert.equal(r.data.me.email, "demo@workbridge.com");
  assert.ok(r.data.applications.length >= 4);
  assert.deepEqual(r.data.saved.sort(), ["j2", "j3"]);
  assert.ok(r.data.conversations.length >= 3);
});

let newJob;
test("post, edit and close a job (owner only)", async () => {
  let r = await call("POST", "/jobs", { as: "nadia", body: { title: "Short" } });
  assert.equal(r.status, 400);
  r = await call("POST", "/jobs", { as: "nadia", body: {
    kind: "job", title: "Carpenter for kitchen cabinets", category: "construction", jobType: "Contract", location: "Dhaka",
    description: "Build and install kitchen cabinets in a two-bedroom flat in Dhanmondi. Materials provided.", budgetMin: 12000, budgetMax: 15000, skills: ["Carpentry"],
  } });
  assert.equal(r.status, 201); newJob = r.data.job;
  r = await call("PATCH", `/jobs/${newJob.id}`, { as: "demo", body: { status: "closed" } });
  assert.equal(r.status, 403);
  r = await call("PATCH", `/jobs/${newJob.id}`, { as: "nadia", body: { status: "closed" } });
  assert.equal(r.data.job.status, "closed");
  await call("PATCH", `/jobs/${newJob.id}`, { as: "nadia", body: { status: "active" } });
});

let appId;
test("apply, owner shortlists and hires, applicant is notified", async () => {
  let r = await call("POST", `/jobs/${newJob.id}/apply`, { as: "demo", body: { cover: "too short" } });
  assert.equal(r.status, 400);
  r = await call("POST", `/jobs/${newJob.id}/apply`, { as: "demo", body: { cover: "I've built cabinets for ten flats in Dhanmondi this year.", rate: 14000 } });
  assert.equal(r.status, 201); appId = r.data.application.id;
  r = await call("POST", `/jobs/${newJob.id}/apply`, { as: "demo", body: { cover: "I've built cabinets for ten flats in Dhanmondi this year." } });
  assert.equal(r.status, 400, "no duplicate applications");
  r = await call("PATCH", `/applications/${appId}`, { as: "demo", body: { status: "accepted" } });
  assert.equal(r.status, 403, "applicant can't hire themselves");
  r = await call("PATCH", `/applications/${appId}`, { as: "nadia", body: { status: "interview" } });
  assert.equal(r.data.application.status, "interview");
  r = await call("PATCH", `/applications/${appId}`, { as: "nadia", body: { status: "accepted" } });
  assert.equal(r.data.application.status, "accepted");
  const b = await call("GET", "/bootstrap", { as: "demo" });
  assert.ok(b.data.notifications.some((n) => n.type === "accepted" && n.text.includes("Carpenter")));
});

test("save and unsave a job", async () => {
  let r = await call("PUT", `/saved/${newJob.id}`, { as: "demo" });
  assert.equal(r.data.saved, true);
  r = await call("DELETE", `/saved/${newJob.id}`, { as: "demo" });
  assert.equal(r.data.saved, false);
});

test("messaging between two users", async () => {
  const me = (await call("GET", "/me", { as: "nadia" })).data.user;
  let r = await call("POST", "/conversations", { as: "demo", body: { userId: me.id, jobId: newJob.id } });
  assert.equal(r.status, 201);
  const cid = r.data.conversation.id;
  r = await call("POST", `/conversations/${cid}/messages`, { as: "demo", body: { text: "When can I start?" } });
  assert.equal(r.status, 201);
  r = await call("GET", "/conversations", { as: "nadia" });
  const c = r.data.conversations.find((x) => x.id === cid);
  assert.equal(c.messages[0].text, "When can I start?");
  r = await call("POST", "/conversations", { as: "demo", body: { userId: me.id } });
  assert.equal(r.data.conversation.id, cid, "reuses existing conversation");
  r = await call("POST", `/conversations/${cid}/messages`, { as: "admin", body: { text: "snoop" } });
  assert.equal(r.status, 404, "non-members can't post");
});

test("admin endpoints are protected and work", async () => {
  let r = await call("GET", "/admin/stats", { as: "demo" });
  assert.equal(r.status, 403);
  r = await call("GET", "/admin/stats");
  assert.equal(r.status, 401);
  r = await call("GET", "/admin/stats", { as: "admin" });
  assert.equal(r.status, 200); assert.ok(r.data.users >= 11);
  const users = (await call("GET", "/admin/users?q=nadia", { as: "admin" })).data.users;
  assert.equal(users.length, 1);
  r = await call("PATCH", `/admin/users/${users[0].id}`, { as: "admin", body: { status: "suspended" } });
  assert.equal(r.data.user.status, "suspended");
  r = await call("GET", "/me", { as: "nadia" });
  assert.equal(r.status, 401, "suspended users are locked out");
  r = await call("POST", "/auth/login", { body: { email: "nadia@example.com", password: "secret123" } });
  assert.equal(r.status, 403);
  await call("PATCH", `/admin/users/${users[0].id}`, { as: "admin", body: { status: "active" } });
  r = await call("POST", `/admin/users/${users[0].id}/reset-password`, { as: "admin" });
  const login = await call("POST", "/auth/login", { body: { email: "nadia@example.com", password: r.data.temporaryPassword } });
  assert.equal(login.status, 200);
  r = await call("PATCH", `/admin/jobs/${newJob.id}`, { as: "admin", body: { status: "removed" } });
  assert.equal(r.data.job.status, "removed");
  r = await call("GET", `/jobs/${newJob.id}`);
  assert.equal(r.status, 404);
});

test("reports and contact messages reach the admin", async () => {
  let r = await call("POST", "/jobs/j7/report", { as: "demo", body: { reason: "Scam or fraud", details: "Asked for a deposit" } });
  assert.equal(r.status, 201);
  r = await call("POST", "/contact", { body: { name: "Rina", email: "rina@example.com", subject: "Other", message: "Hello, I have a question about fees." } });
  assert.equal(r.status, 201); assert.match(r.data.reference, /^WB-/);
  const reports = (await call("GET", "/admin/reports", { as: "admin" })).data.reports;
  assert.ok(reports.some((x) => x.reason === "Scam or fraud"));
  const inbox = (await call("GET", "/admin/contact", { as: "admin" })).data.messages;
  assert.ok(inbox.some((x) => x.name === "Rina"));
});

test("change password and delete account", async () => {
  const reg = await call("POST", "/auth/register", { body: { name: "Temp User", email: "temp@example.com", password: "secret123" } });
  tokens.temp = reg.data.token;
  let r = await call("POST", "/me/password", { as: "temp", body: { current: "wrong", next: "newpass123" } });
  assert.equal(r.status, 400);
  r = await call("POST", "/me/password", { as: "temp", body: { current: "secret123", next: "newpass123" } });
  assert.equal(r.status, 200);
  r = await call("DELETE", "/me", { as: "temp" });
  assert.equal(r.status, 200);
  r = await call("POST", "/auth/login", { body: { email: "temp@example.com", password: "newpass123" } });
  assert.equal(r.status, 400);
});
