/* Shared helpers: ids, row → JSON mappers, validation, errors. */
const crypto = require("crypto");

const uid = (p) => `${p}_${crypto.randomBytes(6).toString("hex")}${Date.now().toString(36).slice(-4)}`;
const now = () => new Date().toISOString();
const parse = (v, fallback) => { try { return v == null ? fallback : typeof v === "string" ? JSON.parse(v) : v; } catch { return fallback; } };
const bool = (v) => v === true || v === 1 || v === "1" || v === "t";

class HttpError extends Error {
  constructor(status, message, field) { super(message); this.status = status; this.field = field; }
}
const bad = (message, field) => new HttpError(400, message, field);

// Wrap async route handlers so thrown errors reach the error middleware
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------- Mappers (DB row → API JSON, matching the front end's shapes) ---------- */
function publicUser(r) {
  if (!r) return null;
  return {
    id: r.id, name: r.name, role: r.role, location: r.location || "", headline: r.headline || "", bio: r.bio || "",
    skills: parse(r.skills, []), experience: r.experience || "", portfolio: r.portfolio || "",
    verified: bool(r.verified), rating: r.rating == null ? null : Number(r.rating), reviews: r.reviews || 0, createdAt: r.created_at,
  };
}
function privateUser(r) {
  if (!r) return null;
  return Object.assign(publicUser(r), {
    email: r.email, phone: r.phone || "", prefs: parse(r.prefs, {}), isAdmin: bool(r.is_admin), status: r.status,
  });
}
function adminUser(r) {
  return Object.assign(privateUser(r), {});
}
function job(r) {
  return {
    id: r.id, ownerId: r.owner_id, kind: r.kind, title: r.title, category: r.category, jobType: r.job_type,
    location: r.location, area: r.area || "", description: r.description, skills: parse(r.skills, []),
    budgetType: r.budget_type, budgetMin: r.budget_min || 0, budgetMax: r.budget_max || 0, duration: r.duration || "",
    experience: r.experience || "Any", remote: bool(r.remote), urgent: bool(r.urgent), status: r.status,
    views: r.views || 0, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
const application = (r) => ({ id: r.id, jobId: r.job_id, userId: r.user_id, cover: r.cover, rate: r.rate || 0, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at });
const notification = (r) => ({ id: r.id, userId: r.user_id, type: r.type, text: r.text, link: r.link || "", read: bool(r.read), createdAt: r.created_at });

/* ---------- Validation ---------- */
const CATEGORIES = ["construction", "electrical", "plumbing", "cleaning", "design", "it", "teaching", "delivery"];
const CITIES = ["Dhaka", "Chattogram", "Sylhet", "Khulna", "Rajshahi", "Barishal", "Rangpur", "Mymensingh", "Remote"];
const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Freelance", "Temporary"];
const BUDGET_TYPES = ["fixed", "hourly", "monthly", "negotiable"];
const EXPERIENCE = ["Any", "Entry level", "Mid level", "Senior"];

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const isPhone = (v) => /^(\+?88)?01[3-9]\d{2}-?\d{6}$/.test(String(v).replace(/\s/g, ""));

function str(body, key, { min = 0, max = 500, required = false, label = key } = {}) {
  let v = body[key];
  if (v == null) v = "";
  if (typeof v !== "string" && typeof v !== "number") throw bad(`${label} is invalid.`, key);
  v = String(v).trim();
  if (required && !v) throw bad(`${label} is required.`, key);
  if (v && v.length < min) throw bad(`${label} must be at least ${min} characters.`, key);
  if (v.length > max) throw bad(`${label} must be at most ${max} characters.`, key);
  return v;
}
function oneOf(body, key, list, { required = true, label = key, fallback } = {}) {
  const v = body[key];
  if ((v == null || v === "") && !required) return fallback;
  if (!list.includes(v)) throw bad(`${label} must be one of: ${list.join(", ")}.`, key);
  return v;
}
function int(body, key, { min = 0, max = 100000000, label = key } = {}) {
  const v = body[key];
  if (v == null || v === "") return 0;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw bad(`${label} must be a number between ${min} and ${max}.`, key);
  return Math.round(n);
}
function skills(body, key = "skills", max = 15) {
  const v = body[key];
  if (v == null) return [];
  if (!Array.isArray(v)) throw bad("Skills must be a list.", key);
  return [...new Set(v.map((s) => String(s).trim().slice(0, 30)).filter(Boolean))].slice(0, max);
}
function password(v, key = "password") {
  if (typeof v !== "string" || v.length < 8) throw bad("Password must be at least 8 characters.", key);
  if (!(/[a-z]/i.test(v) && /\d/.test(v))) throw bad("Password must include a letter and a number.", key);
  if (v.length > 200) throw bad("Password is too long.", key);
  return v;
}

module.exports = {
  uid, now, parse, bool, HttpError, bad, ah,
  publicUser, privateUser, adminUser, job, application, notification,
  CATEGORIES, CITIES, JOB_TYPES, BUDGET_TYPES, EXPERIENCE, isEmail, isPhone, str, oneOf, int, skills, password,
};
