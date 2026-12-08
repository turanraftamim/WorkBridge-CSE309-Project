/* ==========================================================================
   WorkBridge — shared app core
   - Data store (localStorage) with seed data, so the site works on GitHub
     Pages with no backend.
   - Auth (demo-grade: data never leaves the browser).
   - Shared header, footer and account navigation.
   - UI helpers: toasts, confirm dialogs, formatting, job cards.
   Each page loads this file, then its own script from assets/js/pages/.
   ========================================================================== */
(function () {
  "use strict";

  const STORE_KEY = "wb_data_v3";
  const SESSION_KEY = "wb_session";
  const THEME_KEY = "wb_theme";
  const DAY = 864e5;

  /* ---------- Small helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const uid = (p = "id") => p + "_" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 36e5).toISOString();

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function hash(str) {
    // Demo-only obfuscation so passwords are not stored as plain text.
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return "h" + h.toString(36);
  }
  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  }
  const PALETTE = ["#2952cc", "#0e9f6e", "#7c3aed", "#d97706", "#db2777", "#0891b2", "#4f46e5", "#16a34a", "#dc2626", "#9333ea"];
  function colorFor(str) {
    let h = 0;
    for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }
  function avatar(name, cls = "") {
    return `<span class="avatar ${cls}" style="--av:${colorFor(name)}" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  function money(n) {
    return "৳" + Number(n || 0).toLocaleString("en-IN");
  }
  function budgetText(job) {
    const unit = job.budgetType === "hourly" ? "/hr" : job.budgetType === "monthly" ? "/mo" : "";
    if (job.budgetType === "negotiable" && !job.budgetMin) return "Negotiable";
    if (job.budgetMax && job.budgetMax !== job.budgetMin) return `${money(job.budgetMin)}–${money(job.budgetMax).slice(1)}${unit}`;
    return money(job.budgetMin) + unit;
  }
  function timeAgo(iso) {
    const s = Math.max(1, Math.floor((Date.now() - new Date(iso)) / 1000));
    if (s < 60) return "just now";
    const m = Math.floor(s / 60);
    if (m < 60) return m + " min ago";
    const h = Math.floor(m / 60);
    if (h < 24) return h + (h === 1 ? " hour ago" : " hours ago");
    const d = Math.floor(h / 24);
    if (d < 7) return d === 1 ? "yesterday" : d + " days ago";
    if (d < 30) return Math.floor(d / 7) + (d < 14 ? " week ago" : " weeks ago");
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  function clockTime(iso) {
    return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  function params() {
    return new URLSearchParams(location.search);
  }
  function currentFile() {
    const f = location.pathname.split("/").pop();
    return f || "index.html";
  }

  /* ---------- Reference data ---------- */
  const CATEGORIES = [
    { id: "construction", name: "Construction & Repair", icon: "fa-helmet-safety", bg: "#fef3e2", fg: "#c2410c" },
    { id: "electrical", name: "Electrical", icon: "fa-bolt", bg: "#fef9c3", fg: "#a16207" },
    { id: "plumbing", name: "Plumbing", icon: "fa-faucet-drip", bg: "#e0f2fe", fg: "#0369a1" },
    { id: "cleaning", name: "Cleaning", icon: "fa-broom", bg: "#dcfce7", fg: "#15803d" },
    { id: "design", name: "Design & Creative", icon: "fa-pen-nib", bg: "#fce7f3", fg: "#be185d" },
    { id: "it", name: "IT & Programming", icon: "fa-code", bg: "#e0e7ff", fg: "#4338ca" },
    { id: "teaching", name: "Teaching & Tutoring", icon: "fa-chalkboard-user", bg: "#ede9fe", fg: "#6d28d9" },
    { id: "delivery", name: "Driving & Delivery", icon: "fa-motorcycle", bg: "#ffe4e6", fg: "#be123c" },
  ];
  const CITIES = ["Dhaka", "Chattogram", "Sylhet", "Khulna", "Rajshahi", "Barishal", "Rangpur", "Mymensingh", "Remote"];
  const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Freelance", "Temporary"];
  const catById = (id) => CATEGORIES.find((c) => c.id === id) || { id: "other", name: "Other", icon: "fa-briefcase", bg: "#f1f4f9", fg: "#566179" };

  /* ---------- Mode: real server (API) or browser-only demo ---------- */
  const CONFIG = window.WB_CONFIG || {};
  const API = (CONFIG.apiBase || "").replace(/\/$/, "");
  const MODE = API ? "api" : "local";
  const TOKEN_KEY = "wb_token";
  const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } };
  const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {} };

  class ApiError extends Error { constructor(msg, status, field) { super(msg); this.status = status; this.field = field; } }
  async function api(method, path, body) {
    let res;
    try {
      const headers = { "Content-Type": "application/json" };
      const t = getToken(); if (t) headers.Authorization = "Bearer " + t;
      res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } catch (e) {
      throw new ApiError("Can't reach the server. Check your internet connection and try again.", 0);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && getToken() && path !== "/auth/login") setToken(null);
      throw new ApiError(data.error || "Something went wrong. Please try again.", res.status, data.field);
    }
    return data;
  }

  /* ---------- Local (demo) store ---------- */
  let cache = null;
  function localSeed() {
    const d = window.WB_SEED();
    d.users.forEach((u) => { u.password = u.password ? hash(u.password) : "!"; });
    return d;
  }
  const db = {
    load() {
      if (cache) return cache;
      if (MODE === "api") { cache = emptyData(); return cache; }
      try { cache = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { cache = null; }
      if (!cache || cache.version !== 3) { cache = localSeed(); db.save(); }
      return cache;
    },
    save() {
      if (MODE !== "local") return;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(cache)); } catch (e) { console.warn("Storage unavailable", e); }
    },
    reset() { cache = localSeed(); db.save(); },
    get data() { return db.load(); },
  };
  function emptyData() { return { me: null, users: [], jobs: [], applications: [], conversations: [], notifications: [], saved: {}, contacts: [], reports: [] }; }
  window.addEventListener("storage", (e) => { if (e.key === STORE_KEY && MODE === "local") cache = null; });

  // Load everything the current page needs from the server into the cache
  async function loadRemote() {
    const d = await api("GET", "/bootstrap");
    const data = emptyData();
    data.me = d.me;
    data.users = d.users.map((u) => (d.me && u.id === d.me.id ? d.me : u));
    if (d.me && !data.users.some((u) => u.id === d.me.id)) data.users.push(d.me);
    data.jobs = d.jobs;
    data.applications = d.applications;
    data.conversations = d.conversations;
    data.notifications = d.notifications;
    if (d.me) data.saved[d.me.id] = d.saved;
    cache = data;
    if (!d.me && getToken()) setToken(null);
  }
  const upsert = (list, item) => { const i = list.findIndex((x) => x.id === item.id); if (i >= 0) list[i] = Object.assign(list[i], item); else list.unshift(item); return list[i >= 0 ? i : 0]; };

  /* ---------- Auth ---------- */
  const fail = (e) => ({ ok: false, error: e.message, field: e.field, status: e.status });
  const auth = {
    mode: MODE,
    userId() {
      if (MODE === "api") return db.data.me ? db.data.me.id : null;
      try { return localStorage.getItem(SESSION_KEY); } catch (e) { return null; }
    },
    user() {
      if (MODE === "api") return db.data.me;
      const id = auth.userId();
      const u = id ? db.data.users.find((x) => x.id === id) : null;
      return u && u.status !== "suspended" ? u : null;
    },
    isAdmin() { const u = auth.user(); return !!(u && u.isAdmin); },
    async login(email, password) {
      if (MODE === "api") {
        try { const r = await api("POST", "/auth/login", { email, password }); setToken(r.token); return { ok: true, user: r.user }; }
        catch (e) { return fail(e); }
      }
      const u = db.data.users.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
      if (!u) return { ok: false, field: "email", error: "We couldn't find an account with that email." };
      if (u.password !== hash(password)) return { ok: false, field: "password", error: "That password is incorrect. Try again or use the demo account." };
      if (u.status === "suspended") return { ok: false, error: "Your account has been suspended. Contact support." };
      localStorage.setItem(SESSION_KEY, u.id);
      return { ok: true, user: u };
    },
    async register(data) {
      if (MODE === "api") {
        try { const r = await api("POST", "/auth/register", data); setToken(r.token); return { ok: true, user: r.user }; }
        catch (e) { return fail(e); }
      }
      const email = data.email.trim().toLowerCase();
      if (db.data.users.some((u) => u.email.toLowerCase() === email)) return { ok: false, field: "email", error: "An account with this email already exists. Try logging in." };
      const u = {
        id: uid("u"), name: data.name.trim(), email, password: hash(data.password), role: data.role, isAdmin: false, status: "active",
        phone: data.phone || "", location: data.location || "", headline: "", bio: "", skills: data.skills || [], experience: "", portfolio: "",
        verified: false, rating: null, reviews: 0, createdAt: new Date().toISOString(),
        prefs: { email: true, sms: false, jobAlerts: true, messages: true, profileVisible: true, showContact: false },
      };
      db.data.users.push(u);
      db.data.saved[u.id] = [];
      notify(u.id, { type: "system", text: "Welcome to WorkBridge, " + u.name.split(" ")[0] + "! Complete your profile to get noticed.", link: "profile.html" });
      db.save();
      localStorage.setItem(SESSION_KEY, u.id);
      return { ok: true, user: u };
    },
    logout() {
      setToken(null);
      try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
      if (MODE === "api" && cache) cache.me = null;
    },
    require() {
      if (!auth.user()) {
        const next = currentFile() + location.search;
        location.replace("login.html?next=" + encodeURIComponent(next));
        return false;
      }
      return true;
    },
    async updateUser(patch) {
      const u = auth.user(); if (!u) return { ok: false, error: "Please log in again." };
      if (MODE === "api") {
        try { const r = await api("PATCH", "/me", patch); Object.assign(u, r.user); return { ok: true, user: u }; }
        catch (e) { return fail(e); }
      }
      if (patch.email && db.data.users.some((x) => x.id !== u.id && x.email.toLowerCase() === patch.email.toLowerCase())) return { ok: false, field: "email", error: "Another account already uses this email." };
      if (patch.prefs) patch = Object.assign({}, patch, { prefs: Object.assign({}, u.prefs, patch.prefs) });
      Object.assign(u, patch); db.save();
      return { ok: true, user: u };
    },
    async changePassword(current, next) {
      if (MODE === "api") {
        try { await api("POST", "/me/password", { current, next }); return { ok: true }; } catch (e) { return fail(e); }
      }
      const u = auth.user();
      if (!u || u.password !== hash(current)) return { ok: false, field: "current", error: "That's not your current password." };
      u.password = hash(next); db.save(); return { ok: true };
    },
    async deleteAccount() {
      const me = auth.user();
      if (MODE === "api") {
        try { await api("DELETE", "/me"); auth.logout(); return { ok: true }; } catch (e) { return fail(e); }
      }
      deleteUserLocal(me.id); auth.logout(); return { ok: true };
    },
  };
  function deleteUserLocal(id) {
    const d = db.data;
    d.jobs.filter((j) => j.ownerId === id).map((j) => j.id).forEach(removeJobLocal);
    d.users = d.users.filter((u) => u.id !== id);
    d.applications = d.applications.filter((a) => a.userId !== id);
    d.conversations = d.conversations.filter((c) => !c.members.includes(id));
    d.notifications = d.notifications.filter((n) => n.userId !== id);
    delete d.saved[id];
    db.save();
  }
  function removeJobLocal(id) {
    const d = db.data;
    d.jobs = d.jobs.filter((j) => j.id !== id);
    d.applications = d.applications.filter((a) => a.jobId !== id);
    d.reports = (d.reports || []).filter((r) => r.jobId !== id);
    Object.keys(d.saved).forEach((k) => (d.saved[k] = d.saved[k].filter((x) => x !== id)));
  }
  function safeNext(n) {
    // Only allow relative, same-site page links as redirect targets.
    return n && /^[a-z0-9\-]+\.html(\?[^#]*)?$/i.test(n) ? n : "dashboard.html";
  }

  /* ---------- Domain helpers (reads are synchronous from the cache; writes are async) ---------- */
  const userById = (id) => db.data.users.find((u) => u.id === id) || { id, name: "Former member", verified: false };
  const jobs = {
    all() { return db.data.jobs; },
    active() { return db.data.jobs.filter((j) => j.status === "active"); },
    get(id) { return db.data.jobs.find((j) => j.id === id && j.status !== "removed") || null; },
    byOwner(uid_) { return db.data.jobs.filter((j) => j.ownerId === uid_ && j.status !== "removed"); },
    async create(data) {
      if (MODE === "api") { const r = await api("POST", "/jobs", data); return upsert(db.data.jobs, r.job); }
      const job = Object.assign({ id: uid("j"), status: "active", views: 0, ownerId: auth.userId(), createdAt: new Date().toISOString() }, data);
      db.data.jobs.unshift(job);
      notify(job.ownerId, { type: "job", text: `Your post “${job.title}” is now live.`, link: "job-details.html?id=" + job.id });
      db.save(); return job;
    },
    async update(id, patch) {
      if (MODE === "api") { const r = await api("PATCH", "/jobs/" + id, patch); return upsert(db.data.jobs, r.job); }
      const j = jobs.get(id); if (j) { Object.assign(j, patch); db.save(); } return j;
    },
    setStatus(id, status) { return jobs.update(id, { status }); },
    async remove(id) {
      if (MODE === "api") await api("DELETE", "/jobs/" + id);
      removeJobLocal(id); db.save();
    },
    isSaved(id) { const u = auth.userId(); return !!u && (db.data.saved[u] || []).includes(id); },
    async toggleSave(id) {
      const u = auth.userId(); if (!u) return null;
      const list = db.data.saved[u] || (db.data.saved[u] = []);
      const on = !list.includes(id);
      if (MODE === "api") await api(on ? "PUT" : "DELETE", "/saved/" + id);
      if (on) list.unshift(id); else list.splice(list.indexOf(id), 1);
      db.save(); return on;
    },
    applicants(id) { return db.data.applications.filter((a) => a.jobId === id && a.status !== "withdrawn"); },
    view(id) {
      const j = jobs.get(id); if (!j) return;
      j.views = (j.views || 0) + 1;
      if (MODE === "api") api("POST", `/jobs/${id}/view`).catch(() => {}); else db.save();
    },
    async report(id, reason, details) {
      if (MODE === "api") return api("POST", `/jobs/${id}/report`, { reason, details });
      (db.data.reports = db.data.reports || []).unshift({ id: uid("r"), jobId: id, reporterId: auth.userId(), reason, details, status: "open", createdAt: new Date().toISOString() });
      db.save();
    },
  };
  const apps = {
    mine() { const u = auth.userId(); return db.data.applications.filter((a) => a.userId === u); },
    find(jobId) { const u = auth.userId(); return db.data.applications.find((a) => a.jobId === jobId && a.userId === u && a.status !== "withdrawn"); },
    get(id) { return db.data.applications.find((a) => a.id === id); },
    async create(jobId, cover, rate) {
      if (MODE === "api") {
        const r = await api("POST", `/jobs/${jobId}/apply`, { cover, rate: Number(rate) || 0 });
        await refreshNotifications();
        return upsert(db.data.applications, r.application);
      }
      const u = auth.user(); const job = jobs.get(jobId);
      const old = db.data.applications.find((a) => a.jobId === jobId && a.userId === u.id);
      const a = old || { id: uid("a"), jobId, userId: u.id };
      Object.assign(a, { cover, rate: Number(rate) || 0, status: "pending", createdAt: new Date().toISOString() });
      if (!old) db.data.applications.unshift(a);
      notify(job.ownerId, { type: "application", text: `${u.name} applied to “${job.title}”.`, link: "my-posts.html#post-" + job.id });
      notify(u.id, { type: "application", text: `Your application for “${job.title}” was sent.`, link: "applications.html" });
      db.save(); return a;
    },
    async setStatus(id, status) {
      if (MODE === "api") { const r = await api("PATCH", "/applications/" + id, { status }); return upsert(db.data.applications, r.application); }
      const a = apps.get(id); if (!a) return;
      a.status = status;
      const job = jobs.get(a.jobId);
      const msg = { interview: "invited you to interview for", accepted: "hired you for", rejected: "declined your application for" }[status];
      if (msg && job) notify(a.userId, { type: status, text: `${userById(job.ownerId).name} ${msg} “${job.title}”.`, link: "applications.html" });
      db.save(); return a;
    },
  };
  const STATUS = {
    pending: { label: "Under review", cls: "badge-warn", icon: "fa-hourglass-half", step: 1 },
    interview: { label: "Interview", cls: "badge-info", icon: "fa-calendar-check", step: 2 },
    accepted: { label: "Hired", cls: "badge-success", icon: "fa-circle-check", step: 3 },
    rejected: { label: "Not selected", cls: "badge-danger", icon: "fa-circle-xmark", step: 3 },
    withdrawn: { label: "Withdrawn", cls: "badge-muted", icon: "fa-rotate-left", step: 0 },
  };

  function notify(userId, { type = "system", text, link = "" }) {
    // Local demo only — on the server, notifications are created by the API.
    if (!userId || MODE === "api") return;
    db.data.notifications.unshift({ id: uid("n"), userId, type, text, link, read: false, createdAt: new Date().toISOString() });
  }
  async function refreshNotifications() {
    if (MODE !== "api" || !auth.user()) return;
    try { const d = await api("GET", "/bootstrap"); db.data.notifications = d.notifications; } catch (e) {}
  }
  const notifs = {
    mine() { const u = auth.userId(); return db.data.notifications.filter((n) => n.userId === u); },
    unread() { return notifs.mine().filter((n) => !n.read).length; },
    get(id) { return db.data.notifications.find((n) => n.id === id); },
    async markRead(id) {
      const n = notifs.get(id); if (!n || n.read) return;
      n.read = true; db.save();
      if (MODE === "api") await api("PATCH", "/notifications/" + id, { read: true }).catch(() => {});
    },
    async markAll() {
      notifs.mine().forEach((n) => (n.read = true)); db.save();
      if (MODE === "api") await api("POST", "/notifications/read-all");
    },
    async remove(id) {
      db.data.notifications = db.data.notifications.filter((n) => n.id !== id); db.save();
      if (MODE === "api") await api("DELETE", "/notifications/" + id).catch(() => {});
    },
  };
  const NOTIF_ICON = {
    interview: ["fa-calendar-check", "var(--info-50)", "var(--info-500)"],
    accepted: ["fa-circle-check", "var(--accent-50)", "var(--accent-500)"],
    rejected: ["fa-circle-xmark", "var(--danger-50)", "var(--danger-500)"],
    application: ["fa-file-lines", "var(--brand-50)", "var(--brand-600)"],
    message: ["fa-comment-dots", "var(--warn-50)", "var(--warn-500)"],
    job: ["fa-briefcase", "var(--brand-50)", "var(--brand-600)"],
    system: ["fa-bell", "var(--surface-2)", "var(--text-muted)"],
  };

  const chats = {
    mine() {
      const u = auth.userId();
      return db.data.conversations.filter((c) => c.members.includes(u))
        .sort((a, b) => new Date(last(b).at) - new Date(last(a).at));
    },
    get(id) { return db.data.conversations.find((c) => c.id === id); },
    other(c) { return userById(c.members.find((m) => m !== auth.userId())); },
    isUnread(c) {
      const u = auth.userId(); const l = last(c);
      if (!l || !l.from || l.from === u) return false;
      const r = c.readBy && c.readBy[u];
      return !r || new Date(r) < new Date(l.at);
    },
    unreadCount() { return chats.mine().filter(chats.isUnread).length; },
    markRead(c) {
      if (!chats.isUnread(c)) return;
      c.readBy = c.readBy || {}; c.readBy[auth.userId()] = new Date().toISOString(); db.save();
      db.data.notifications.forEach((n) => { if (n.link === "messages.html?c=" + c.id) n.read = true; });
      if (MODE === "api") api("POST", `/conversations/${c.id}/read`).catch(() => {});
    },
    async start(otherId, jobId) {
      if (MODE === "api") {
        const r = await api("POST", "/conversations", { userId: otherId, jobId });
        if (!db.data.users.some((u) => u.id === r.user.id)) db.data.users.push(r.user);
        return upsert(db.data.conversations, r.conversation);
      }
      const u = auth.userId();
      let c = db.data.conversations.find((x) => x.members.includes(u) && x.members.includes(otherId));
      if (!c) { c = { id: uid("c"), members: [u, otherId], jobId, messages: [], readBy: {} }; db.data.conversations.unshift(c); db.save(); }
      return c;
    },
    async send(c, text) {
      if (MODE === "api") {
        const r = await api("POST", `/conversations/${c.id}/messages`, { text });
        c.messages.push(r.message); c.readBy = c.readBy || {}; c.readBy[auth.userId()] = r.message.at;
        return r.message;
      }
      const m = { from: auth.userId(), text, at: new Date().toISOString() };
      c.messages.push(m); c.readBy = c.readBy || {}; c.readBy[auth.userId()] = m.at; db.save(); return m;
    },
    // Fetch new messages from the server (used for polling). Returns true if anything changed.
    async refresh() {
      if (MODE !== "api" || !auth.user()) return false;
      const r = await api("GET", "/conversations");
      r.users.forEach((u) => { if (!db.data.users.some((x) => x.id === u.id)) db.data.users.push(u); });
      const before = JSON.stringify(db.data.conversations.map((c) => [c.id, c.messages.length]));
      r.conversations.forEach((c) => upsert(db.data.conversations, c));
      return before !== JSON.stringify(db.data.conversations.map((c) => [c.id, c.messages.length]));
    },
  };
  function last(c) { return c.messages[c.messages.length - 1] || { at: new Date(0).toISOString(), text: "" }; }

  const contact = {
    async send(d) {
      if (MODE === "api") return (await api("POST", "/contact", d)).reference;
      (db.data.contacts = db.data.contacts || []).unshift(Object.assign({ id: uid("m"), userId: auth.userId(), status: "open", createdAt: new Date().toISOString() }, d));
      db.save();
      return "WB-" + Math.floor(100000 + Math.random() * 900000);
    },
  };

  function profileCompletion(u) {
    const items = [
      { key: "name", label: "Add your full name", done: !!u.name },
      { key: "phone", label: "Add a phone number", done: !!u.phone },
      { key: "location", label: "Set your location", done: !!u.location },
      { key: "headline", label: "Write a short headline", done: !!u.headline },
      { key: "bio", label: "Write a bio (40+ characters)", done: (u.bio || "").length >= 40 },
      { key: "skills", label: "Add at least 3 skills", done: (u.skills || []).length >= 3 },
      { key: "experience", label: "Choose your experience level", done: !!u.experience },
    ];
    const pct = Math.round((items.filter((i) => i.done).length / items.length) * 100);
    return { pct, items };
  }

  /* ---------- Theme ---------- */
  function applyTheme(t) {
    const theme = t || (function () { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } })() || "light";
    document.documentElement.setAttribute("data-theme", theme);
    return theme;
  }
  function setTheme(t) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} applyTheme(t); }
  applyTheme();

  /* ---------- Toasts ---------- */
  function toast(message, type = "success", opts = {}) {
    let region = $(".toast-region");
    if (!region) {
      region = document.createElement("div");
      region.className = "toast-region"; region.setAttribute("role", "status"); region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    const icon = { success: "fa-circle-check", error: "fa-circle-exclamation", info: "fa-circle-info" }[type];
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.innerHTML = `<i class="fa-solid ${icon}" aria-hidden="true"></i><div class="grow">${esc(message)}${opts.action ? ` <button class="link" type="button">${esc(opts.action.label)}</button>` : ""}</div><button class="close" type="button" aria-label="Dismiss notification"><i class="fa-solid fa-xmark"></i></button>`;
    region.appendChild(el);
    const kill = () => { el.classList.add("leaving"); setTimeout(() => el.remove(), 200); };
    el.querySelector(".close").onclick = kill;
    if (opts.action) el.querySelector(".link").onclick = () => { opts.action.onClick(); kill(); };
    setTimeout(kill, opts.duration || (opts.action ? 6000 : 3800));
  }
  // Toasts that should survive a redirect
  function flash(message, type = "success") { sessionStorage.setItem("wb_flash", JSON.stringify({ message, type })); }
  function showFlash() {
    const f = sessionStorage.getItem("wb_flash");
    if (f) { sessionStorage.removeItem("wb_flash"); const { message, type } = JSON.parse(f); setTimeout(() => toast(message, type), 150); }
  }

  /* ---------- Dialogs ---------- */
  function confirmDialog({ title, text, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false }) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "modal";
      d.setAttribute("aria-labelledby", "cd-title");
      d.innerHTML = `
        <div class="modal-head"><h2 id="cd-title">${esc(title)}</h2>
          <button class="icon-btn" type="button" data-x aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="modal-body"><p class="mb-0 muted">${esc(text)}</p></div>
        <div class="modal-foot">
          <button class="btn" type="button" data-x>${esc(cancelLabel)}</button>
          <button class="btn ${danger ? "btn-danger" : "btn-primary"}" type="button" data-ok>${esc(confirmLabel)}</button>
        </div>`;
      document.body.appendChild(d);
      let result = false;
      d.addEventListener("close", () => { d.remove(); resolve(result); });
      $$("[data-x]", d).forEach((b) => (b.onclick = () => d.close()));
      $("[data-ok]", d).onclick = () => { result = true; d.close(); };
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
      d.showModal();
      $("[data-ok]", d).focus();
    });
  }
  function openModal(d) {
    d.showModal();
    if (!d.dataset.bound) {
      d.dataset.bound = 1;
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
      $$("[data-close]", d).forEach((b) => (b.onclick = () => d.close()));
    }
  }

  /* ---------- Form validation ---------- */
  function setError(input, message) {
    const field = input.closest(".field");
    if (!field) return;
    let err = field.querySelector(".error-msg");
    if (!err) { err = document.createElement("div"); err.className = "error-msg"; err.id = (input.id || uid("f")) + "-err"; field.appendChild(err); }
    if (message) {
      field.classList.add("invalid"); err.textContent = message;
      input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", err.id);
    } else {
      field.classList.remove("invalid"); input.removeAttribute("aria-invalid");
    }
  }
  function validate(form, rules) {
    // rules: { fieldName: (value, form) => errorMessage | "" }
    let firstBad = null;
    Object.entries(rules).forEach(([name, rule]) => {
      const input = form.elements[name];
      if (!input) return;
      const el = input.length && !input.tagName ? input[0] : input;
      const msg = rule(input.value != null ? String(input.value).trim() : "", form);
      setError(el, msg);
      if (msg && !firstBad) firstBad = el;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }
  function liveValidate(form, rules) {
    Object.entries(rules).forEach(([name, rule]) => {
      const input = form.elements[name];
      if (!input || !input.addEventListener) return;
      const run = () => { if (input.closest(".field")?.classList.contains("invalid") || input.dataset.touched) setError(input, rule(String(input.value).trim(), form)); };
      input.addEventListener("blur", () => { input.dataset.touched = 1; run(); });
      input.addEventListener("input", run);
    });
  }
  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const isPhone = (v) => /^(\+?88)?01[3-9]\d{2}-?\d{6}$/.test(v.replace(/\s/g, ""));

  /* ---------- Tag input (skills) ---------- */
  function tagInput(container, initial = [], { max = 15, onChange } = {}) {
    let tags = [...initial];
    const input = container.querySelector("input");
    function render() {
      $$(".chip", container).forEach((c) => c.remove());
      tags.forEach((t, i) => {
        const chip = document.createElement("span");
        chip.className = "chip";
        chip.innerHTML = `${esc(t)}<button type="button" aria-label="Remove ${esc(t)}"><i class="fa-solid fa-xmark"></i></button>`;
        chip.querySelector("button").onclick = () => { tags.splice(i, 1); render(); input.focus(); onChange && onChange(tags); };
        container.insertBefore(chip, input);
      });
    }
    function add(raw) {
      raw.split(",").map((s) => s.trim()).filter(Boolean).forEach((v) => {
        if (tags.length < max && !tags.some((t) => t.toLowerCase() === v.toLowerCase())) tags.push(v.slice(0, 30));
      });
      render(); onChange && onChange(tags);
    }
    input.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === ",") && input.value.trim()) { e.preventDefault(); add(input.value); input.value = ""; }
      else if (e.key === "Backspace" && !input.value && tags.length) { tags.pop(); render(); onChange && onChange(tags); }
    });
    input.addEventListener("blur", () => { if (input.value.trim()) { add(input.value); input.value = ""; } });
    container.addEventListener("click", (e) => { if (e.target === container) input.focus(); });
    render();
    return { get: () => [...tags], set: (t) => { tags = [...t]; render(); } };
  }

  /* ---------- Job card ---------- */
  function jobCard(job, { showSave = true, compact = false } = {}) {
    const owner = userById(job.ownerId);
    const cat = catById(job.category);
    const saved = jobs.isSaved(job.id);
    const applied = auth.userId() && apps.find(job.id);
    return `
      <article class="job-card" data-job="${job.id}">
        <span class="logo" style="--av:${colorFor(owner.name)}" aria-hidden="true">${esc(initials(owner.name))}</span>
        <div>
          <div class="flex wrap" style="gap:.4rem;margin-bottom:.25rem">
            ${job.kind === "service" ? `<span class="badge badge-success"><i class="fa-solid fa-hand-holding-heart"></i> Service</span>` : ""}
            ${job.urgent ? `<span class="badge badge-danger"><i class="fa-solid fa-fire"></i> Urgent</span>` : ""}
            ${job.status === "closed" ? `<span class="badge badge-muted">Closed</span>` : ""}
            ${applied ? `<span class="badge badge-brand"><i class="fa-solid fa-check"></i> Applied</span>` : ""}
          </div>
          <h3><a href="job-details.html?id=${job.id}">${esc(job.title)}</a></h3>
          <div class="company">${esc(owner.name)}${owner.verified ? ' <i class="fa-solid fa-circle-check" style="color:var(--brand-500)" title="Verified" aria-label="Verified"></i>' : ""}</div>
          <div class="job-meta">
            <span><i class="fa-solid fa-location-dot"></i>${esc(job.location)}${job.area ? ", " + esc(job.area) : ""}</span>
            <span><i class="fa-solid fa-briefcase"></i>${esc(job.jobType)}</span>
            <span><i class="fa-solid ${cat.icon}"></i>${esc(cat.name)}</span>
            <span><i class="fa-regular fa-clock"></i>${timeAgo(job.createdAt)}</span>
          </div>
          ${compact ? "" : `<p class="desc">${esc(job.description.split("\n")[0])}</p>`}
          ${compact ? "" : `<div class="chips">${job.skills.slice(0, 4).map((s) => `<span class="chip">${esc(s)}</span>`).join("")}</div>`}
        </div>
        <div class="side">
          <div class="price">${esc(budgetText(job))}</div>
          ${showSave ? `<button class="icon-btn save-btn" type="button" data-save="${job.id}" aria-pressed="${saved}" aria-label="${saved ? "Remove from saved" : "Save job"}: ${esc(job.title)}" title="${saved ? "Saved" : "Save"}"><i class="fa-${saved ? "solid" : "regular"} fa-bookmark"></i></button>` : ""}
        </div>
      </article>`;
  }
  // Delegate save buttons everywhere
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-save]");
    if (!b || b.dataset.busy) return;
    e.preventDefault();
    if (!auth.user()) { toast("Log in to save jobs.", "info", { action: { label: "Log in", onClick: () => (location.href = "login.html?next=" + encodeURIComponent(currentFile() + location.search)) } }); return; }
    let on;
    b.dataset.busy = 1;
    try { on = await jobs.toggleSave(b.dataset.save); }
    catch (err) { toast(err.message, "error"); return; }
    finally { delete b.dataset.busy; }
    $$(`[data-save="${b.dataset.save}"]`).forEach((x) => {
      x.setAttribute("aria-pressed", on);
      x.setAttribute("aria-label", on ? "Remove from saved" : "Save job");
      x.title = on ? "Saved" : "Save";
      const i = x.querySelector("i"); if (i) i.className = `fa-${on ? "solid" : "regular"} fa-bookmark`;
      const lbl = x.querySelector(".lbl"); if (lbl) lbl.textContent = on ? "Saved" : "Save";
    });
    toast(on ? "Saved. Find it any time in Saved jobs." : "Removed from saved jobs.", on ? "success" : "info", on ? { action: { label: "View", onClick: () => (location.href = "saved-jobs.html") } } : {});
    document.dispatchEvent(new CustomEvent("wb:saved-changed"));
  });

  /* ---------- Layout: header, footer, account nav ---------- */
  function renderHeader() {
    const host = $("#site-header");
    if (!host) return;
    const u = auth.user();
    const file = currentFile();
    const cur = (f) => (file === f ? ' aria-current="page"' : "");
    const unreadN = u ? notifs.unread() : 0;
    const unreadM = u ? chats.unreadCount() : 0;
    const links = [
      ["search.html", "fa-magnifying-glass", "Find work"],
      ["post-job.html", "fa-plus", "Post a job"],
      ["about.html", "fa-circle-info", "How it works"],
    ];
    host.className = "site-header";
    host.innerHTML = `
      <div class="container nav">
        <a class="brand" href="index.html" aria-label="WorkBridge home"><span class="brand-mark"><i class="fa-solid fa-bridge"></i></span>WorkBridge</a>
        <nav aria-label="Main"><ul class="nav-links">
          ${links.map(([h, i, t]) => `<li><a href="${h}"${cur(h)}><i class="fa-solid ${i}" aria-hidden="true"></i>${t}</a></li>`).join("")}
          ${u ? `<li><a href="dashboard.html"${cur("dashboard.html")}><i class="fa-solid fa-gauge" aria-hidden="true"></i>Dashboard</a></li>` : ""}
          ${u && u.isAdmin ? `<li><a href="admin.html"${cur("admin.html")}><i class="fa-solid fa-user-shield" aria-hidden="true"></i>Admin</a></li>` : ""}
        </ul></nav>
        <div class="nav-actions">
          ${u ? `
            <a class="icon-btn hide-mobile" href="messages.html"${cur("messages.html")} aria-label="Messages${unreadM ? `, ${unreadM} unread` : ""}" title="Messages"><i class="fa-regular fa-comment-dots"></i>${unreadM ? `<span class="count-badge">${unreadM}</span>` : ""}</a>
            <a class="icon-btn" href="notifications.html"${cur("notifications.html")} aria-label="Notifications${unreadN ? `, ${unreadN} unread` : ""}" title="Notifications"><i class="fa-regular fa-bell"></i>${unreadN ? `<span class="count-badge" data-notif-count>${unreadN}</span>` : ""}</a>
            <div class="menu hide-mobile">
              <button class="menu-trigger" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="user-menu">${avatar(u.name, "avatar-sm")}<span class="name">${esc(u.name.split(" ")[0])}</span><i class="fa-solid fa-chevron-down" style="font-size:.7rem;color:var(--text-subtle)" aria-hidden="true"></i></button>
              <div class="menu-panel" id="user-menu" role="menu">
                <div class="menu-head"><strong>${esc(u.name)}</strong><span class="subtle">${esc(u.email)}</span></div>
                <a role="menuitem" href="dashboard.html"><i class="fa-solid fa-gauge"></i>Dashboard</a>
                <a role="menuitem" href="profile.html"><i class="fa-regular fa-user"></i>My profile</a>
                <a role="menuitem" href="my-posts.html"><i class="fa-regular fa-rectangle-list"></i>My posts</a>
                <a role="menuitem" href="applications.html"><i class="fa-regular fa-file-lines"></i>Applications</a>
                <a role="menuitem" href="saved-jobs.html"><i class="fa-regular fa-bookmark"></i>Saved jobs</a>
                <a role="menuitem" href="settings.html"><i class="fa-solid fa-gear"></i>Settings</a>
                ${u.isAdmin ? `<a role="menuitem" href="admin.html"><i class="fa-solid fa-user-shield"></i>Admin panel</a>` : ""}
                <div class="menu-sep"></div>
                <button role="menuitem" type="button" data-theme-toggle><i class="fa-solid fa-circle-half-stroke"></i><span>Dark mode</span></button>
                <a role="menuitem" href="logout.html"><i class="fa-solid fa-arrow-right-from-bracket"></i>Log out</a>
              </div>
            </div>` : `
            <button class="icon-btn hide-mobile" type="button" data-theme-toggle aria-label="Toggle dark mode" title="Toggle dark mode"><i class="fa-solid fa-circle-half-stroke"></i></button>
            <a class="btn btn-ghost hide-mobile" href="login.html"${cur("login.html")}>Log in</a>
            <a class="btn btn-primary" href="register.html">Sign up free</a>`}
          <button class="icon-btn burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-drawer"><i class="fa-solid fa-bars"></i></button>
        </div>
      </div>`;

    // Mobile drawer
    const drawer = document.createElement("div");
    drawer.className = "mobile-drawer"; drawer.id = "mobile-drawer";
    drawer.setAttribute("role", "dialog"); drawer.setAttribute("aria-modal", "true"); drawer.setAttribute("aria-label", "Menu");
    const dl = (h, i, t, extra = "") => `<a href="${h}"${cur(h)}><i class="fa-solid ${i}" aria-hidden="true"></i>${t}${extra}</a>`;
    drawer.innerHTML = `
      <div class="drawer-head">
        ${u ? `<div class="flex">${avatar(u.name)}<div><strong>${esc(u.name)}</strong><div class="subtle">${esc(u.email)}</div></div></div>` : `<a class="brand" href="index.html"><span class="brand-mark"><i class="fa-solid fa-bridge"></i></span>WorkBridge</a>`}
        <button class="icon-btn" type="button" data-close-drawer aria-label="Close menu"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <nav aria-label="Mobile">
        ${dl("index.html", "fa-house", "Home")}
        ${links.map(([h, i, t]) => dl(h, i, t)).join("")}
        ${u ? `<div class="drawer-label">Your account</div>
          ${dl("dashboard.html", "fa-gauge", "Dashboard")}
          ${dl("messages.html", "fa-comment-dots", "Messages", unreadM ? ` <span class="badge badge-brand" style="margin-left:auto">${unreadM}</span>` : "")}
          ${dl("notifications.html", "fa-bell", "Notifications", unreadN ? ` <span class="badge badge-brand" style="margin-left:auto">${unreadN}</span>` : "")}
          ${dl("my-posts.html", "fa-rectangle-list", "My posts")}
          ${dl("applications.html", "fa-file-lines", "Applications")}
          ${dl("saved-jobs.html", "fa-bookmark", "Saved jobs")}
          ${dl("profile.html", "fa-user", "Profile")}
          ${dl("settings.html", "fa-gear", "Settings")}
          ${u.isAdmin ? dl("admin.html", "fa-user-shield", "Admin panel") : ""}` : `<div class="drawer-label">Account</div>
          ${dl("login.html", "fa-right-to-bracket", "Log in")}
          ${dl("register.html", "fa-user-plus", "Create account")}`}
        <div class="drawer-label">More</div>
        ${dl("contact.html", "fa-headset", "Help & contact")}
        <a href="#" data-theme-toggle><i class="fa-solid fa-circle-half-stroke" aria-hidden="true"></i><span>Dark mode</span></a>
        ${u ? dl("logout.html", "fa-arrow-right-from-bracket", "Log out") : ""}
      </nav>`;
    const scrim = document.createElement("div");
    scrim.className = "scrim";
    document.body.append(drawer, scrim);

    const burger = $(".burger", host);
    const openDrawer = (open) => {
      drawer.classList.toggle("open", open); scrim.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", open);
      document.body.style.overflow = open ? "hidden" : "";
      if (open) $("[data-close-drawer]", drawer).focus(); else burger.focus();
    };
    burger.onclick = () => openDrawer(true);
    $("[data-close-drawer]", drawer).onclick = () => openDrawer(false);
    scrim.onclick = () => openDrawer(false);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && drawer.classList.contains("open")) openDrawer(false); });

    // User dropdown
    const trigger = $(".menu-trigger", host);
    if (trigger) {
      const panel = $("#user-menu");
      const set = (open) => { panel.classList.toggle("open", open); trigger.setAttribute("aria-expanded", open); };
      trigger.onclick = (e) => { e.stopPropagation(); set(!panel.classList.contains("open")); if (panel.classList.contains("open")) panel.querySelector("a").focus(); };
      document.addEventListener("click", (e) => { if (!panel.contains(e.target)) set(false); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && panel.classList.contains("open")) { set(false); trigger.focus(); } });
      panel.addEventListener("keydown", (e) => {
        const items = $$("[role=menuitem]", panel); const i = items.indexOf(document.activeElement);
        if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
        if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      });
    }

    // Theme toggles
    const syncThemeLabels = () => {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      $$("[data-theme-toggle] span").forEach((s) => (s.textContent = dark ? "Light mode" : "Dark mode"));
    };
    $$("[data-theme-toggle]").forEach((b) => b.addEventListener("click", (e) => {
      e.preventDefault();
      setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
      syncThemeLabels();
    }));
    syncThemeLabels();
  }

  function renderFooter() {
    const host = $("#site-footer");
    if (!host) return;
    host.className = "site-footer";
    host.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a class="brand" href="index.html"><span class="brand-mark"><i class="fa-solid fa-bridge"></i></span>WorkBridge</a>
            <p>Connecting Bangladesh's skilled workers with people who need them — safely, fairly and fast.</p>
            <div class="socials">
              <a href="https://www.facebook.com/" aria-label="WorkBridge on Facebook" rel="noopener" target="_blank"><i class="fa-brands fa-facebook-f"></i></a>
              <a href="https://x.com/" aria-label="WorkBridge on X" rel="noopener" target="_blank"><i class="fa-brands fa-x-twitter"></i></a>
              <a href="https://www.instagram.com/" aria-label="WorkBridge on Instagram" rel="noopener" target="_blank"><i class="fa-brands fa-instagram"></i></a>
              <a href="https://www.linkedin.com/" aria-label="WorkBridge on LinkedIn" rel="noopener" target="_blank"><i class="fa-brands fa-linkedin-in"></i></a>
            </div>
          </div>
          <div><h3>For workers</h3><ul>
            <li><a href="search.html">Browse jobs</a></li>
            <li><a href="register.html">Create a profile</a></li>
            <li><a href="saved-jobs.html">Saved jobs</a></li>
            <li><a href="applications.html">Track applications</a></li>
          </ul></div>
          <div><h3>For employers</h3><ul>
            <li><a href="post-job.html">Post a job</a></li>
            <li><a href="search.html?kind=service">Find a service</a></li>
            <li><a href="my-posts.html">Manage posts</a></li>
            <li><a href="about.html#how">How it works</a></li>
          </ul></div>
          <div><h3>Company</h3><ul>
            <li><a href="about.html">About us</a></li>
            <li><a href="contact.html">Help & contact</a></li>
            <li><a href="terms.html">Terms of service</a></li>
            <li><a href="terms.html#privacy">Privacy policy</a></li>
          </ul></div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} WorkBridge · CSE309 project</span>
          <span title="${MODE === "api" ? "Data is stored securely on the WorkBridge server" : "No server connected — data is saved only in this browser"}"><i class="fa-solid ${MODE === "api" ? "fa-server" : "fa-flask"}" aria-hidden="true"></i> ${MODE === "api" ? "Live server" : "Demo mode · data saved in this browser"}</span>
          <span>Made in Bangladesh <i class="fa-solid fa-heart" style="color:#f87171" aria-hidden="true"></i></span>
        </div>
      </div>`;
  }

  function renderAccountNav() {
    const host = $("#account-nav");
    if (!host) return;
    const u = auth.user(); if (!u) return;
    const file = currentFile();
    const nM = chats.unreadCount(), nN = notifs.unread();
    const item = (h, i, t, n) => `<li><a href="${h}"${file === h ? ' aria-current="page"' : ""}><i class="fa-solid ${i}" aria-hidden="true"></i>${t}${n ? `<span class="pill" aria-label="${n} unread">${n}</span>` : ""}</a></li>`;
    host.className = "account-nav";
    host.setAttribute("aria-label", "Account");
    host.innerHTML = `
      <div class="who">${avatar(u.name)}<div><strong>${esc(u.name)}</strong><small>${esc(u.role)}${u.verified ? ' · <i class="fa-solid fa-circle-check" style="color:var(--brand-500)"></i> Verified' : ""}</small></div></div>
      <ul>
        ${item("dashboard.html", "fa-gauge", "Overview")}
        ${item("my-posts.html", "fa-rectangle-list", "My posts")}
        ${item("applications.html", "fa-file-lines", "Applications")}
        ${item("saved-jobs.html", "fa-bookmark", "Saved jobs")}
        ${item("messages.html", "fa-comment-dots", "Messages", nM)}
        ${item("notifications.html", "fa-bell", "Notifications", nN)}
        ${item("profile.html", "fa-user", "Profile")}
        ${item("settings.html", "fa-gear", "Settings")}
      </ul>`;
  }

  function refreshChrome() {
    // Re-render header/nav after counts change (e.g. reading notifications)
    $$(".mobile-drawer, .scrim").forEach((n) => n.remove());
    renderHeader(); renderAccountNav();
  }

  /* ---------- Boot ---------- */
  // Shows a friendly loader while the server wakes up (free hosting sleeps when idle).
  function showLoader() {
    const main = $("#main") || document.body;
    const el = document.createElement("div");
    el.id = "wb-loader"; el.className = "container section text-center"; el.setAttribute("role", "status");
    el.innerHTML = `<div class="spinner"></div><p class="muted" id="wb-loader-msg">Loading…</p>`;
    main.style.display = "none";
    main.parentNode.insertBefore(el, main);
    const t = setTimeout(() => { const m = $("#wb-loader-msg"); if (m) m.textContent = "Waking up the server — this can take up to a minute the first time…"; }, 3500);
    return () => { clearTimeout(t); el.remove(); main.style.display = ""; };
  }
  async function boot() {
    const body = document.body;
    if (!$(".skip-link")) {
      const s = document.createElement("a"); s.href = "#main"; s.className = "skip-link"; s.textContent = "Skip to content";
      body.prepend(s);
    }
    if (MODE === "api") {
      const done = showLoader();
      let attempt = 0;
      for (;;) {
        try { await loadRemote(); break; }
        catch (e) {
          if (e.status === 401) { setToken(null); continue; }
          if (++attempt < 3) { await new Promise((r) => setTimeout(r, 2500)); continue; }
          done(); renderHeader(); renderFooter();
          const main = $("#main");
          main.innerHTML = `<div class="container container-narrow section"><div class="empty"><div class="ico" style="background:var(--danger-50);color:var(--danger-500)"><i class="fa-solid fa-plug-circle-xmark" aria-hidden="true"></i></div>
            <h1 style="font-size:1.4rem">We can't reach WorkBridge right now</h1><p>${esc(e.message)}</p>
            <button class="btn btn-primary" type="button" onclick="location.reload()">Try again</button></div></div>`;
          return false;
        }
      }
      done();
    }
    if (body.dataset.auth === "required" && !auth.require()) return false;
    if (body.dataset.auth === "admin" && !auth.require()) return false;
    if (body.dataset.auth === "guest" && auth.user()) { location.replace(safeNext(params().get("next"))); return false; }
    renderHeader(); renderFooter(); renderAccountNav(); showFlash();
    return true;
  }
  // Shows a server/validation error next to the right form field, or as a toast.
  function formError(form, err) {
    const input = err.field && form.elements[err.field];
    if (input && input.closest && input.closest(".field")) { setError(input, err.message || err.error); input.focus(); }
    else toast(err.message || err.error || "Something went wrong.", "error");
  }

  window.WB = {
    $, $$, esc, uid, initials, colorFor, avatar, money, budgetText, timeAgo, clockTime, params, currentFile, safeNext,
    CATEGORIES, CITIES, JOB_TYPES, STATUS, NOTIF_ICON, catById, userById,
    MODE, api, db, auth, jobs, apps, chats, notifs, notify, contact, profileCompletion, formError, hash,
    toast, flash, confirm: confirmDialog, openModal, validate, liveValidate, setError, isEmail, isPhone, tagInput, jobCard,
    setTheme, applyTheme, refreshChrome, boot,
  };
})();
