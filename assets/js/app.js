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

  const STORE_KEY = "wb_data_v2";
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

  /* ---------- Seed data ---------- */
  function seed() {
    const users = [
      { id: "u_demo", name: "Turan Smith", email: "demo@workbridge.com", password: hash("demo1234"), role: "worker", phone: "01711-000000", location: "Dhaka", headline: "Licensed electrician & AC technician", bio: "Electrician with 5+ years of experience in residential and commercial wiring. Certified, safety-first and on time.", skills: ["Electrical Wiring", "AC Repair", "Maintenance", "Safety Compliance"], experience: "mid", portfolio: "", verified: true, createdAt: ago(120), prefs: { email: true, sms: false, jobAlerts: true, messages: true, profileVisible: true, showContact: false } },
      { id: "u_bsc", name: "Building Solutions Co.", email: "hr@buildingsolutions.bd", password: hash("x" + Math.random()), role: "employer", location: "Dhaka", headline: "Commercial building maintenance since 2014", bio: "Quality construction and maintenance services across Dhaka for over 10 years.", skills: [], verified: true, rating: 4.6, reviews: 28, createdAt: ago(900) },
      { id: "u_cd", name: "City Developers Ltd.", email: "jobs@citydev.bd", password: hash("x" + Math.random()), role: "employer", location: "Chattogram", headline: "Residential projects in Chattogram", bio: "We build and renovate apartment complexes in Chattogram and Cox's Bazar.", skills: [], verified: true, rating: 4.4, reviews: 41, createdAt: ago(700) },
      { id: "u_tn", name: "TechNest BD", email: "talent@technest.bd", password: hash("x" + Math.random()), role: "employer", location: "Dhaka", headline: "Software studio for local SMEs", bio: "We help small businesses go online with websites, apps and digital tools.", skills: [], verified: true, rating: 4.8, reviews: 17, createdAt: ago(400) },
      { id: "u_hs", name: "HomeServe Sylhet", email: "hello@homeserve.bd", password: hash("x" + Math.random()), role: "employer", location: "Sylhet", headline: "Home services marketplace partner", bio: "Cleaning, plumbing and repair services for homes in Sylhet.", skills: [], verified: false, rating: 4.1, reviews: 9, createdAt: ago(300) },
      { id: "u_sa", name: "Salma Akter", email: "salma@example.com", password: hash("x" + Math.random()), role: "worker", location: "Chattogram", headline: "Graphic designer · brand & social media", bio: "Freelance designer helping local brands look professional.", skills: ["Branding", "Illustrator", "Social Media"], verified: true, rating: 4.9, reviews: 33, createdAt: ago(500) },
      { id: "u_rk", name: "Rafiq Karim", email: "rafiq@example.com", password: hash("x" + Math.random()), role: "worker", location: "Dhaka", headline: "Plumber · 8 years experience", bio: "Pipe fitting, bathroom installs, leak repair.", skills: ["Plumbing", "Pipe Fitting"], verified: true, rating: 4.7, reviews: 52, createdAt: ago(800) },
      { id: "u_nh", name: "Nusrat Hasan", email: "nusrat@example.com", password: hash("x" + Math.random()), role: "worker", location: "Dhaka", headline: "Math & physics tutor (BUET)", bio: "Tutoring SSC/HSC students for 4 years.", skills: ["Math", "Physics", "Tutoring"], verified: true, rating: 5, reviews: 21, createdAt: ago(350) },
      { id: "u_mk", name: "Mahmud Khan", email: "mahmud@example.com", password: hash("x" + Math.random()), role: "worker", location: "Dhaka", headline: "Electrician · industrial & residential", bio: "Certified electrician.", skills: ["Electrical Wiring", "Troubleshooting"], verified: false, rating: 4.3, reviews: 12, createdAt: ago(200) },
    ];

    const J = (o) => Object.assign({ kind: "job", status: "active", views: 50 + Math.floor(Math.random() * 400), urgent: false, remote: false, budgetType: "fixed", skills: [] }, o);
    const jobs = [
      J({ id: "j1", title: "Electrician for office rewiring", category: "electrical", jobType: "Contract", location: "Dhaka", area: "Motijheel", budgetMin: 15000, budgetMax: 20000, ownerId: "u_bsc", createdAt: ago(2), urgent: true, duration: "2 weeks", experience: "Mid level", skills: ["Electrical Wiring", "Maintenance", "Troubleshooting", "Safety Procedures"], description: "We need an experienced electrician to fix wiring issues across three floors of our Motijheel office building.\n\nYou will trace faults, replace damaged wiring, and upgrade the distribution boards to current safety standards. Work starts immediately and is expected to last about two weeks.\n\nRequirements:\n• 3+ years of commercial electrical work\n• Knowledge of BNBC electrical codes\n• Own basic tools; we provide materials" }),
      J({ id: "j2", title: "Plumber for 12-unit apartment block", category: "plumbing", jobType: "Contract", location: "Chattogram", area: "Khulshi", budgetMin: 25000, budgetMax: 35000, ownerId: "u_cd", createdAt: ago(1), duration: "3 weeks", experience: "Senior", skills: ["Plumbing", "Pipe Fitting", "Bathroom Installation"], description: "Install water lines and bathroom fittings for a new 12-unit residential building in Khulshi. You'll work alongside our site engineer.\n\nBring your own crew of 1–2 helpers if possible." }),
      J({ id: "j3", title: "Frontend developer (React) for SME portal", category: "it", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 60000, budgetMax: 90000, ownerId: "u_tn", createdAt: ago(0, 5), duration: "2 months", experience: "Mid level", skills: ["React", "JavaScript", "CSS", "REST APIs"], description: "Build the customer-facing portal for a retail SME client. Designs are ready in Figma; the API is in progress.\n\nYou'll ship responsive pages, form flows and a simple dashboard. Weekly check-ins over Google Meet." }),
      J({ id: "j4", title: "Home deep cleaning (3-bedroom flat)", category: "cleaning", jobType: "Temporary", location: "Sylhet", area: "Zindabazar", budgetMin: 3500, budgetMax: 3500, ownerId: "u_hs", createdAt: ago(0, 9), urgent: true, duration: "1 day", experience: "Entry level", skills: ["Deep Cleaning", "Kitchen Cleaning"], description: "One-day deep cleaning of a 3-bedroom flat before new tenants move in. Cleaning supplies provided." }),
      J({ id: "j5", title: "Logo and social media kit for bakery", category: "design", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 8000, budgetMax: 12000, ownerId: "u_tn", createdAt: ago(3), duration: "10 days", experience: "Any", skills: ["Branding", "Illustrator", "Social Media"], description: "A new home bakery in Dhanmondi needs a logo, colour palette and 10 Facebook/Instagram post templates." }),
      J({ id: "j6", title: "HSC physics tutor (3 days/week)", category: "teaching", jobType: "Part-time", location: "Dhaka", area: "Uttara", budgetMin: 8000, budgetMax: 10000, budgetType: "monthly", ownerId: "u_bsc", createdAt: ago(4), duration: "Ongoing", experience: "Any", skills: ["Physics", "Tutoring"], description: "Looking for a patient tutor for an HSC 2nd-year student in Uttara Sector 7. Evenings, 3 days a week." }),
      J({ id: "j7", title: "Delivery rider with own motorbike", category: "delivery", jobType: "Full-time", location: "Dhaka", area: "Gulshan", budgetMin: 18000, budgetMax: 22000, budgetType: "monthly", ownerId: "u_hs", createdAt: ago(5), duration: "Ongoing", experience: "Entry level", skills: ["Motorbike", "Navigation"], description: "Deliver groceries in Gulshan, Banani and Baridhara. Fuel allowance included. Must have a valid license." }),
      J({ id: "j8", title: "Mason for boundary wall construction", category: "construction", jobType: "Contract", location: "Rajshahi", budgetMin: 900, budgetMax: 1200, budgetType: "hourly", ownerId: "u_cd", createdAt: ago(6), duration: "1 week", experience: "Mid level", skills: ["Masonry", "Bricklaying"], description: "Build a 60-ft brick boundary wall around a family property in Rajshahi. Materials on site." }),
      J({ id: "j9", title: "AC servicing for 8 split units", category: "electrical", jobType: "Temporary", location: "Dhaka", area: "Banani", budgetMin: 6400, budgetMax: 8000, ownerId: "u_bsc", createdAt: ago(1, 3), urgent: true, duration: "2 days", experience: "Mid level", skills: ["AC Repair", "Maintenance"], description: "Annual servicing (cleaning, gas check) for 8 split AC units in a Banani office." }),
      J({ id: "j10", title: "WordPress site for travel agency", category: "it", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 25000, budgetMax: 40000, ownerId: "u_tn", createdAt: ago(8), duration: "1 month", experience: "Mid level", skills: ["WordPress", "PHP", "SEO"], description: "Build a 6-page WordPress site with a tour package listing and inquiry form." }),
      J({ id: "j11", title: "Bathroom leak repair", category: "plumbing", jobType: "Temporary", location: "Khulna", budgetMin: 2500, budgetMax: 4000, ownerId: "u_hs", createdAt: ago(2, 6), duration: "1 day", experience: "Any", skills: ["Plumbing", "Leak Repair"], description: "Persistent leak under the bathroom sink and a running toilet. Need someone this week." }),
      J({ id: "j12", title: "Office cleaner (morning shift)", category: "cleaning", jobType: "Part-time", location: "Chattogram", area: "Agrabad", budgetMin: 9000, budgetMax: 9000, budgetType: "monthly", ownerId: "u_cd", createdAt: ago(9), duration: "Ongoing", experience: "Entry level", skills: ["Office Cleaning"], description: "Clean a 2,000 sq ft office in Agrabad, 7–10 am, Saturday to Thursday." }),
      J({ id: "j13", title: "Video editor for YouTube channel", category: "design", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 1500, budgetMax: 2500, ownerId: "u_tn", createdAt: ago(11), duration: "Ongoing", experience: "Any", skills: ["Premiere Pro", "Video Editing"], description: "Edit 2 cooking videos per week (10–15 min each). Paid per video." }),
      J({ id: "j14", title: "Painter for 2-storey house exterior", category: "construction", jobType: "Contract", location: "Mymensingh", budgetMin: 30000, budgetMax: 40000, ownerId: "u_cd", createdAt: ago(12), duration: "10 days", experience: "Mid level", skills: ["Painting", "Surface Prep"], description: "Exterior weather-coat painting for a 2-storey house. Paint supplied by owner." }),
      // Services offered by workers
      J({ id: "s1", kind: "service", title: "Professional plumbing & leak repair", category: "plumbing", jobType: "Freelance", location: "Dhaka", budgetMin: 800, budgetType: "hourly", ownerId: "u_rk", createdAt: ago(3), duration: "On demand", experience: "Senior", skills: ["Plumbing", "Pipe Fitting", "Leak Repair"], description: "Eight years fixing leaks, fitting bathrooms and installing water pumps across Dhaka. Same-day visits when available." }),
      J({ id: "s2", kind: "service", title: "Brand identity & social media design", category: "design", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 5000, budgetMax: 15000, ownerId: "u_sa", createdAt: ago(5), duration: "Per project", experience: "Senior", skills: ["Branding", "Illustrator", "Social Media"], description: "Logos, brand kits and post templates for small businesses. 33 five-star reviews." }),
      J({ id: "s3", kind: "service", title: "Math & physics tutoring (SSC/HSC)", category: "teaching", jobType: "Part-time", location: "Dhaka", budgetMin: 6000, budgetType: "monthly", ownerId: "u_nh", createdAt: ago(7), duration: "Ongoing", experience: "Mid level", skills: ["Math", "Physics", "Tutoring"], description: "BUET student tutoring SSC/HSC math and physics, online or in Mirpur/Dhanmondi." }),
      // Demo user's own posts
      J({ id: "j15", title: "Helper for electrical installation work", category: "electrical", jobType: "Temporary", location: "Dhaka", area: "Mirpur", budgetMin: 1200, budgetType: "fixed", ownerId: "u_demo", createdAt: ago(4), duration: "3 days", experience: "Entry level", skills: ["Electrical Wiring"], description: "I need a helper for a 3-day flat rewiring job in Mirpur 10. Daily rate, lunch provided." }),
      J({ id: "s4", kind: "service", title: "Electrical wiring & AC repair", category: "electrical", jobType: "Freelance", location: "Dhaka", budgetMin: 700, budgetType: "hourly", ownerId: "u_demo", createdAt: ago(20), duration: "On demand", experience: "Mid level", skills: ["Electrical Wiring", "AC Repair"], description: "House wiring, fan/light installation, AC servicing. Licensed and insured." }),
    ];

    const applications = [
      { id: "a1", jobId: "j1", userId: "u_demo", cover: "I have rewired two commercial buildings in Motijheel and can start tomorrow.", rate: 18000, status: "interview", createdAt: ago(1, 2) },
      { id: "a2", jobId: "j9", userId: "u_demo", cover: "AC servicing is my speciality — I can finish all 8 units in one day.", rate: 7000, status: "pending", createdAt: ago(0, 20) },
      { id: "a3", jobId: "j14", userId: "u_demo", cover: "I have painting experience as well.", rate: 32000, status: "rejected", createdAt: ago(10) },
      { id: "a4", jobId: "j8", userId: "u_demo", cover: "Available for the full week.", rate: 1000, status: "accepted", createdAt: ago(5) },
      { id: "a5", jobId: "j15", userId: "u_mk", cover: "I can help for all 3 days and have my own tools.", rate: 1200, status: "pending", createdAt: ago(2) },
      { id: "a6", jobId: "j15", userId: "u_rk", cover: "I usually do plumbing but have helped on wiring jobs.", rate: 1100, status: "pending", createdAt: ago(1) },
    ];

    const conversations = [
      { id: "c1", members: ["u_demo", "u_bsc"], jobId: "j1", messages: [
        { from: "u_bsc", text: "Hi Turan, thanks for applying to the office rewiring job.", at: ago(1, 1) },
        { from: "u_bsc", text: "Could you come for a short site visit on Sunday at 10 am?", at: ago(1, 1) },
        { from: "u_demo", text: "Sunday 10 am works. Which floor should I come to?", at: ago(1) },
        { from: "u_bsc", text: "Reception on the ground floor. Ask for Mr. Karim.", at: ago(0, 22) },
      ], readBy: { u_demo: ago(0, 21) } },
      { id: "c2", members: ["u_demo", "u_cd"], jobId: "j8", messages: [
        { from: "u_cd", text: "Congratulations — you've been selected for the boundary wall job!", at: ago(4) },
        { from: "u_cd", text: "Can you start on Saturday? We'll share the site location.", at: ago(0, 3) },
      ], readBy: { u_demo: ago(4) } },
      { id: "c3", members: ["u_demo", "u_mk"], jobId: "j15", messages: [
        { from: "u_mk", text: "Assalamu alaikum, I applied for your helper position. Is it still open?", at: ago(2) },
      ], readBy: {} },
    ];

    const notifications = [
      { id: "n1", userId: "u_demo", type: "interview", text: "Building Solutions Co. invited you to interview for “Electrician for office rewiring”.", link: "applications.html", read: false, createdAt: ago(1, 1) },
      { id: "n2", userId: "u_demo", type: "message", text: "New message from City Developers Ltd.", link: "messages.html?c=c2", read: false, createdAt: ago(0, 3) },
      { id: "n3", userId: "u_demo", type: "application", text: "Mahmud Khan applied to your post “Helper for electrical installation work”.", link: "my-posts.html", read: false, createdAt: ago(2) },
      { id: "n4", userId: "u_demo", type: "accepted", text: "You were hired for “Mason for boundary wall construction”.", link: "applications.html", read: true, createdAt: ago(4) },
      { id: "n5", userId: "u_demo", type: "job", text: "3 new electrical jobs near Dhaka match your skills.", link: "search.html?cat=electrical&loc=Dhaka", read: true, createdAt: ago(6) },
      { id: "n6", userId: "u_demo", type: "system", text: "Welcome to WorkBridge! Complete your profile to get noticed.", link: "profile.html", read: true, createdAt: ago(30) },
    ];

    return { version: 2, users, jobs, applications, conversations, notifications, saved: { u_demo: ["j3", "j2"] }, contacts: [] };
  }

  /* ---------- Store ---------- */
  let cache = null;
  const db = {
    load() {
      if (cache) return cache;
      try { cache = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { cache = null; }
      if (!cache || cache.version !== 2) { cache = seed(); db.save(); }
      return cache;
    },
    save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(cache)); } catch (e) { console.warn("Storage unavailable", e); }
    },
    reset() { cache = seed(); db.save(); },
    get data() { return db.load(); },
  };
  // Keep tabs in sync
  window.addEventListener("storage", (e) => { if (e.key === STORE_KEY) { cache = null; } });

  /* ---------- Auth ---------- */
  const auth = {
    userId() { try { return localStorage.getItem(SESSION_KEY); } catch (e) { return null; } },
    user() {
      const id = auth.userId();
      return id ? db.data.users.find((u) => u.id === id) || null : null;
    },
    login(email, password) {
      const u = db.data.users.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
      if (!u) return { ok: false, field: "email", error: "We couldn't find an account with that email." };
      if (u.password !== hash(password)) return { ok: false, field: "password", error: "That password is incorrect. Try again or use the demo account." };
      localStorage.setItem(SESSION_KEY, u.id);
      return { ok: true, user: u };
    },
    register(data) {
      const email = data.email.trim().toLowerCase();
      if (db.data.users.some((u) => u.email.toLowerCase() === email)) return { ok: false, field: "email", error: "An account with this email already exists. Try logging in." };
      const u = {
        id: uid("u"), name: data.name.trim(), email, password: hash(data.password), role: data.role, phone: data.phone || "",
        location: data.location || "", headline: "", bio: "", skills: data.skills || [], experience: "", portfolio: "", verified: false,
        createdAt: new Date().toISOString(), prefs: { email: true, sms: false, jobAlerts: true, messages: true, profileVisible: true, showContact: false },
      };
      db.data.users.push(u);
      db.data.saved[u.id] = [];
      notify(u.id, { type: "system", text: "Welcome to WorkBridge, " + u.name.split(" ")[0] + "! Complete your profile to get noticed.", link: "profile.html" });
      db.save();
      localStorage.setItem(SESSION_KEY, u.id);
      return { ok: true, user: u };
    },
    logout() { localStorage.removeItem(SESSION_KEY); },
    changePassword(current, next) {
      const u = auth.user();
      if (!u || u.password !== hash(current)) return false;
      u.password = hash(next); db.save(); return true;
    },
    require() {
      if (!auth.user()) {
        const next = currentFile() + location.search;
        location.replace("login.html?next=" + encodeURIComponent(next));
        return false;
      }
      return true;
    },
    updateUser(patch) {
      const u = auth.user();
      if (!u) return;
      Object.assign(u, patch);
      db.save();
      return u;
    },
  };
  function safeNext(n) {
    // Only allow relative, same-site page links as redirect targets.
    return n && /^[a-z0-9\-]+\.html(\?[^#]*)?$/i.test(n) ? n : "dashboard.html";
  }

  /* ---------- Domain helpers ---------- */
  const userById = (id) => db.data.users.find((u) => u.id === id) || { id, name: "Unknown user", verified: false };
  const jobs = {
    all() { return db.data.jobs; },
    active() { return db.data.jobs.filter((j) => j.status === "active"); },
    get(id) { return db.data.jobs.find((j) => j.id === id) || null; },
    byOwner(uid_) { return db.data.jobs.filter((j) => j.ownerId === uid_); },
    create(data) {
      const job = Object.assign({ id: uid("j"), status: "active", views: 0, createdAt: new Date().toISOString() }, data);
      db.data.jobs.unshift(job); db.save(); return job;
    },
    update(id, patch) { const j = jobs.get(id); if (j) { Object.assign(j, patch); db.save(); } return j; },
    remove(id) {
      db.data.jobs = db.data.jobs.filter((j) => j.id !== id);
      db.data.applications = db.data.applications.filter((a) => a.jobId !== id);
      Object.keys(db.data.saved).forEach((k) => (db.data.saved[k] = db.data.saved[k].filter((x) => x !== id)));
      db.save();
    },
    isSaved(id) { const u = auth.userId(); return !!u && (db.data.saved[u] || []).includes(id); },
    toggleSave(id) {
      const u = auth.userId(); if (!u) return null;
      const list = db.data.saved[u] || (db.data.saved[u] = []);
      const i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1); else list.unshift(id);
      db.save();
      return i < 0;
    },
    applicants(id) { return db.data.applications.filter((a) => a.jobId === id && a.status !== "withdrawn"); },
    view(id) { const j = jobs.get(id); if (j) { j.views = (j.views || 0) + 1; db.save(); } },
  };
  const apps = {
    mine() { const u = auth.userId(); return db.data.applications.filter((a) => a.userId === u); },
    find(jobId) { const u = auth.userId(); return db.data.applications.find((a) => a.jobId === jobId && a.userId === u && a.status !== "withdrawn"); },
    create(jobId, cover, rate) {
      const u = auth.user(); const job = jobs.get(jobId);
      const a = { id: uid("a"), jobId, userId: u.id, cover, rate: Number(rate) || 0, status: "pending", createdAt: new Date().toISOString() };
      db.data.applications.unshift(a);
      notify(job.ownerId, { type: "application", text: `${u.name} applied to “${job.title}”.`, link: "my-posts.html" });
      notify(u.id, { type: "application", text: `Your application for “${job.title}” was sent.`, link: "applications.html" });
      db.save();
      return a;
    },
    setStatus(id, status) {
      const a = db.data.applications.find((x) => x.id === id); if (!a) return;
      a.status = status;
      const job = jobs.get(a.jobId);
      const msg = { interview: "invited you to interview for", accepted: "hired you for", rejected: "declined your application for" }[status];
      if (msg && job) notify(a.userId, { type: status, text: `${userById(job.ownerId).name} ${msg} “${job.title}”.`, link: "applications.html" });
      db.save();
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
    if (!userId) return;
    db.data.notifications.unshift({ id: uid("n"), userId, type, text, link, read: false, createdAt: new Date().toISOString() });
  }
  const notifs = {
    mine() { const u = auth.userId(); return db.data.notifications.filter((n) => n.userId === u); },
    unread() { return notifs.mine().filter((n) => !n.read).length; },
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
    other(c) { return userById(c.members.find((m) => m !== auth.userId())); },
    isUnread(c) {
      const u = auth.userId(); const l = last(c);
      if (!l || l.from === u) return false;
      const r = c.readBy && c.readBy[u];
      return !r || new Date(r) < new Date(l.at);
    },
    unreadCount() { return chats.mine().filter(chats.isUnread).length; },
    markRead(c) { c.readBy = c.readBy || {}; c.readBy[auth.userId()] = new Date().toISOString(); db.save(); },
    start(otherId, jobId) {
      const u = auth.userId();
      let c = db.data.conversations.find((x) => x.members.includes(u) && x.members.includes(otherId));
      if (!c) { c = { id: uid("c"), members: [u, otherId], jobId, messages: [], readBy: {} }; db.data.conversations.unshift(c); db.save(); }
      return c;
    },
    send(c, text) {
      const m = { from: auth.userId(), text, at: new Date().toISOString() };
      c.messages.push(m); chats.markRead(c); db.save(); return m;
    },
  };
  function last(c) { return c.messages[c.messages.length - 1] || { at: new Date(0).toISOString(), text: "" }; }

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
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-save]");
    if (!b) return;
    e.preventDefault();
    if (!auth.user()) { toast("Log in to save jobs.", "info", { action: { label: "Log in", onClick: () => (location.href = "login.html?next=" + encodeURIComponent(currentFile() + location.search)) } }); return; }
    const on = jobs.toggleSave(b.dataset.save);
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
          ${dl("settings.html", "fa-gear", "Settings")}` : `<div class="drawer-label">Account</div>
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
  function boot() {
    const body = document.body;
    if (body.dataset.auth === "required" && !auth.require()) return false;
    if (body.dataset.auth === "guest" && auth.user()) { location.replace(safeNext(params().get("next"))); return false; }
    if (!$(".skip-link")) {
      const s = document.createElement("a"); s.href = "#main"; s.className = "skip-link"; s.textContent = "Skip to content";
      body.prepend(s);
    }
    renderHeader(); renderFooter(); renderAccountNav(); showFlash();
    return true;
  }

  window.WB = {
    $, $$, esc, uid, initials, colorFor, avatar, money, budgetText, timeAgo, clockTime, params, currentFile, safeNext,
    CATEGORIES, CITIES, JOB_TYPES, STATUS, NOTIF_ICON, catById, userById,
    db, auth, jobs, apps, chats, notifs, notify, profileCompletion,
    toast, flash, confirm: confirmDialog, openModal, validate, liveValidate, setError, isEmail, isPhone, tagInput, jobCard,
    setTheme, applyTheme, refreshChrome, boot,
  };
})();
