/* Admin panel. Talks to /api/admin/* on the live server, or edits the browser
   store in demo mode — both behind the same small `A` adapter below. */
(async function () {
  if (!(await WB.boot())) return;
  const { $, $$, esc } = WB;
  const me = WB.auth.user();
  if (!me.isAdmin) {
    $("#main").innerHTML = `<div class="container container-narrow section"><div class="empty"><div class="ico" style="background:var(--danger-50);color:var(--danger-500)"><i class="fa-solid fa-lock" aria-hidden="true"></i></div>
      <h1 style="font-size:1.4rem">Admins only</h1><p>You don't have permission to view this page.</p><a class="btn btn-primary" href="dashboard.html">Go to dashboard</a></div></div>`;
    return;
  }

  /* ---------- Data adapter ---------- */
  const live = WB.MODE === "api";
  const D = () => WB.db.data;
  const local = {
    stats() {
      const d = D(), since = Date.now() - 7 * 864e5;
      const active = d.jobs.filter((j) => j.status === "active");
      const byCat = {}; active.forEach((j) => (byCat[j.category] = (byCat[j.category] || 0) + 1));
      return {
        users: d.users.length, workers: d.users.filter((u) => u.role === "worker").length, employers: d.users.filter((u) => u.role === "employer").length,
        suspended: d.users.filter((u) => u.status === "suspended").length, jobs: d.jobs.length, activeJobs: active.length,
        applications: d.applications.length, hires: d.applications.filter((a) => a.status === "accepted").length,
        messages: d.conversations.reduce((n, c) => n + c.messages.length, 0),
        openReports: (d.reports || []).filter((r) => r.status === "open").length, openContacts: (d.contacts || []).filter((m) => m.status === "open").length,
        newUsers: d.users.filter((u) => new Date(u.createdAt) >= since).length, newJobs: d.jobs.filter((j) => new Date(j.createdAt) >= since).length,
        byCategory: Object.entries(byCat).map(([category, n]) => ({ category, n })),
        recentUsers: [...d.users].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
      };
    },
    users() {
      return D().users.map((u) => Object.assign({}, u, { posts: D().jobs.filter((j) => j.ownerId === u.id).length, applications: D().applications.filter((a) => a.userId === u.id).length }));
    },
    updateUser(id, patch) {
      const u = D().users.find((x) => x.id === id);
      if (patch.verified && !u.verified) WB.notify(u.id, { type: "accepted", text: "Your account is now verified. A blue tick will show on your profile and posts.", link: "profile.html" });
      Object.assign(u, patch); WB.db.save();
    },
    resetPassword(id) {
      const temp = "wb-" + Math.random().toString(36).slice(2, 8) + "7";
      D().users.find((x) => x.id === id).password = WB.hash(temp); WB.db.save(); return temp;
    },
    deleteUser(id) {
      const d = D();
      d.jobs.filter((j) => j.ownerId === id).forEach((j) => local.deleteJob(j.id));
      d.users = d.users.filter((u) => u.id !== id);
      d.applications = d.applications.filter((a) => a.userId !== id);
      d.conversations = d.conversations.filter((c) => !c.members.includes(id));
      d.notifications = d.notifications.filter((n) => n.userId !== id);
      delete d.saved[id]; WB.db.save();
    },
    jobs() {
      return D().jobs.map((j) => {
        const o = WB.userById(j.ownerId);
        return Object.assign({}, j, { ownerName: o.name, ownerEmail: o.email, applications: D().applications.filter((a) => a.jobId === j.id).length, openReports: (D().reports || []).filter((r) => r.jobId === j.id && r.status === "open").length });
      });
    },
    setJobStatus(id, status) {
      const j = D().jobs.find((x) => x.id === id);
      if (status === "removed" && j.status !== "removed") WB.notify(j.ownerId, { type: "rejected", text: `Your post “${j.title}” was removed by a moderator for breaking our rules.`, link: "terms.html" });
      j.status = status; WB.db.save();
    },
    deleteJob(id) {
      const d = D();
      d.jobs = d.jobs.filter((j) => j.id !== id); d.applications = d.applications.filter((a) => a.jobId !== id);
      d.reports = (d.reports || []).filter((r) => r.jobId !== id);
      Object.keys(d.saved).forEach((k) => (d.saved[k] = d.saved[k].filter((x) => x !== id))); WB.db.save();
    },
    reports() {
      return (D().reports || []).map((r) => {
        const j = D().jobs.find((x) => x.id === r.jobId) || {};
        return Object.assign({}, r, { jobTitle: j.title, jobStatus: j.status, reporterName: WB.userById(r.reporterId).name });
      });
    },
    setReport(id, status) { D().reports.find((r) => r.id === id).status = status; WB.db.save(); },
    contacts() { return D().contacts || []; },
    setContact(id, status) { D().contacts.find((m) => m.id === id).status = status; WB.db.save(); },
    deleteContact(id) { D().contacts = D().contacts.filter((m) => m.id !== id); WB.db.save(); },
  };
  const remote = {
    stats: () => WB.api("GET", "/admin/stats"),
    users: async () => (await WB.api("GET", "/admin/users")).users,
    updateUser: (id, patch) => WB.api("PATCH", "/admin/users/" + id, patch),
    resetPassword: async (id) => (await WB.api("POST", `/admin/users/${id}/reset-password`)).temporaryPassword,
    deleteUser: (id) => WB.api("DELETE", "/admin/users/" + id),
    jobs: async () => (await WB.api("GET", "/admin/jobs")).jobs,
    setJobStatus: (id, status) => WB.api("PATCH", "/admin/jobs/" + id, { status }),
    deleteJob: (id) => WB.api("DELETE", "/admin/jobs/" + id),
    reports: async () => (await WB.api("GET", "/admin/reports")).reports,
    setReport: (id, status) => WB.api("PATCH", "/admin/reports/" + id, { status }),
    contacts: async () => (await WB.api("GET", "/admin/contact")).messages,
    setContact: (id, status) => WB.api("PATCH", "/admin/contact/" + id, { status }),
    deleteContact: (id) => WB.api("DELETE", "/admin/contact/" + id),
  };
  const A = live ? remote : local;
  const run = async (fn, okMsg) => {
    try { const r = await fn(); if (okMsg) WB.toast(okMsg); return r ?? true; }
    catch (err) { WB.toast(err.message || "Something went wrong.", "error"); return false; }
  };

  /* ---------- State ---------- */
  const S = { users: [], jobs: [], reports: [], contacts: [], uq: "", uf: "", jq: "", jf: "", rf: "open", mf: "open" };
  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  async function loadAll() {
    const [stats, users, jobsList, reports, contacts] = await Promise.all([A.stats(), A.users(), A.jobs(), A.reports(), A.contacts()]);
    Object.assign(S, { stats, users, jobs: jobsList, reports, contacts });
    renderAll();
  }
  function renderAll() { renderStats(); renderUsers(); renderJobs(); renderReports(); renderInbox(); }

  /* ---------- Overview ---------- */
  function renderStats() {
    const s = S.stats;
    $("#admin-sub").textContent = `${s.openReports} open report${s.openReports === 1 ? "" : "s"} · ${s.openContacts} support message${s.openContacts === 1 ? "" : "s"} waiting · ${live ? "live database" : "demo data in this browser"}`;
    const card = (n, label, sub, icon, bg, fg, tab) => `<button class="stat-card" type="button" ${tab ? `data-goto="${tab}"` : ""} style="--c-bg:${bg};--c-fg:${fg};text-align:left;cursor:${tab ? "pointer" : "default"};font:inherit"><span class="ico"><i class="fa-solid ${icon}" aria-hidden="true"></i></span><strong>${n}</strong><span>${label}</span>${sub ? `<div class="subtle">${sub}</div>` : ""}</button>`;
    $("#stats").innerHTML =
      card(s.users, "Members", `${s.workers} workers · ${s.employers} employers · +${s.newUsers} this week`, "fa-users", "var(--brand-50)", "var(--brand-600)", "t-users") +
      card(s.activeJobs, "Active posts", `${s.jobs} total · +${s.newJobs} this week`, "fa-briefcase", "var(--accent-50)", "var(--accent-500)", "t-posts") +
      card(s.applications, "Applications", `${s.hires} hires · ${s.messages} messages sent`, "fa-file-lines", "var(--info-50)", "var(--info-500)") +
      card(s.openReports + s.openContacts, "Needs attention", `${s.openReports} reports · ${s.openContacts} support · ${s.suspended} suspended`, "fa-triangle-exclamation", "var(--danger-50)", "var(--danger-500)", s.openReports ? "t-reports" : "t-inbox");
    const max = Math.max(1, ...s.byCategory.map((c) => c.n));
    $("#cat-bars").innerHTML = s.byCategory.sort((a, b) => b.n - a.n).map((c) => {
      const cat = WB.catById(c.category);
      return `<div class="mb-1"><div class="flex between" style="font-size:.9rem"><span><i class="fa-solid ${cat.icon}" style="color:${cat.fg};width:18px" aria-hidden="true"></i> ${esc(cat.name)}</span><strong>${c.n}</strong></div>
        <div class="progress" style="height:8px" aria-hidden="true"><span style="width:${(c.n / max) * 100}%"></span></div></div>`;
    }).join("") || `<p class="muted">No active posts.</p>`;
    $("#recent-users").innerHTML = s.recentUsers.map((u) => `<li class="list-item">${WB.avatar(u.name)}<div class="grow"><span class="title">${esc(u.name)}</span><div class="meta">${esc(u.email)} · ${esc(u.role)} · joined ${WB.timeAgo(u.createdAt)}</div></div></li>`).join("");
    const br = $("#b-reports"), bi = $("#b-inbox");
    br.textContent = s.openReports; br.classList.toggle("hidden", !s.openReports);
    bi.textContent = s.openContacts; bi.classList.toggle("hidden", !s.openContacts);
  }

  /* ---------- Users ---------- */
  function renderUsers() {
    const q = S.uq.toLowerCase();
    const list = S.users.filter((u) => {
      if (q && !(u.name.toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q))) return false;
      if (S.uf === "admin") return u.isAdmin;
      if (S.uf === "suspended") return u.status === "suspended";
      if (S.uf) return u.role === S.uf;
      return true;
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    $("#u-count").textContent = `${list.length} of ${S.users.length} users`;
    $("#users").innerHTML = list.map((u) => {
      const self = u.id === me.id;
      return `<tr>
        <td><div class="flex">${WB.avatar(u.name, "avatar-sm")}<div style="min-width:0"><strong>${esc(u.name)}</strong> ${u.verified ? '<i class="fa-solid fa-circle-check" style="color:var(--brand-500)" title="Verified" aria-label="Verified"></i>' : ""}${u.isAdmin ? ' <span class="badge badge-brand">Admin</span>' : ""}<div class="subtle">${esc(u.email || "")}</div></div></div></td>
        <td style="text-transform:capitalize">${esc(u.role)}</td>
        <td class="subtle">${u.posts} posts · ${u.applications} apps</td>
        <td class="subtle">${fmtDate(u.createdAt)}</td>
        <td><span class="badge ${u.status === "suspended" ? "badge-danger" : "badge-success"}">${u.status === "suspended" ? "Suspended" : "Active"}</span></td>
        <td><div class="menu row-menu">
          <button class="btn btn-sm" type="button" data-umenu="${u.id}" aria-haspopup="true" aria-expanded="false" aria-label="Actions for ${esc(u.name)}">Manage <i class="fa-solid fa-chevron-down" aria-hidden="true" style="font-size:.7rem"></i></button>
          <div class="menu-panel" role="menu">
            <button role="menuitem" type="button" data-ua="verify" data-id="${u.id}"><i class="fa-solid fa-circle-check"></i>${u.verified ? "Remove verified tick" : "Mark as verified"}</button>
            ${self ? "" : `<button role="menuitem" type="button" data-ua="suspend" data-id="${u.id}"><i class="fa-solid ${u.status === "suspended" ? "fa-unlock" : "fa-ban"}"></i>${u.status === "suspended" ? "Reactivate account" : "Suspend account"}</button>
            <button role="menuitem" type="button" data-ua="admin" data-id="${u.id}"><i class="fa-solid fa-user-shield"></i>${u.isAdmin ? "Remove admin access" : "Make admin"}</button>`}
            <button role="menuitem" type="button" data-ua="reset" data-id="${u.id}"><i class="fa-solid fa-key"></i>Reset password</button>
            ${self ? "" : `<div class="menu-sep"></div><button role="menuitem" type="button" data-ua="delete" data-id="${u.id}" style="color:var(--danger-500)"><i class="fa-solid fa-trash-can" style="color:inherit"></i>Delete user</button>`}
          </div></div></td>
      </tr>`;
    }).join("") || `<tr><td colspan="6" class="muted text-center" style="padding:2rem">No users match.</td></tr>`;
  }

  async function userAction(action, id) {
    const u = S.users.find((x) => x.id === id);
    if (action === "verify") { if (await run(() => A.updateUser(id, { verified: !u.verified }), u.verified ? "Verified tick removed." : `${u.name} is now verified.`)) await reload(); }
    if (action === "suspend") {
      const suspending = u.status !== "suspended";
      if (suspending && !(await WB.confirm({ title: `Suspend ${u.name}?`, text: "They'll be logged out and won't be able to log in until you reactivate the account. Their posts stay as they are.", confirmLabel: "Suspend", danger: true }))) return;
      if (await run(() => A.updateUser(id, { status: suspending ? "suspended" : "active" }), suspending ? "Account suspended." : "Account reactivated.")) await reload();
    }
    if (action === "admin") {
      if (!u.isAdmin && !(await WB.confirm({ title: `Make ${u.name} an admin?`, text: "Admins can manage every user, post and report on WorkBridge.", confirmLabel: "Make admin" }))) return;
      if (await run(() => A.updateUser(id, { isAdmin: !u.isAdmin }), u.isAdmin ? "Admin access removed." : `${u.name} is now an admin.`)) await reload();
    }
    if (action === "reset") {
      if (!(await WB.confirm({ title: `Reset ${u.name}'s password?`, text: "Their current password will stop working. You'll get a temporary password to send them.", confirmLabel: "Reset password" }))) return;
      const temp = await run(() => A.resetPassword(id));
      if (temp) showTempPassword(u, temp);
    }
    if (action === "delete") {
      if (!(await WB.confirm({ title: `Delete ${u.name}?`, text: "This permanently deletes the account with all of its posts, applications and messages. This can't be undone.", confirmLabel: "Delete user", danger: true }))) return;
      if (await run(() => A.deleteUser(id), "User deleted.")) await reload();
    }
  }
  function showTempPassword(u, temp) {
    const d = document.createElement("dialog");
    d.className = "modal";
    d.innerHTML = `<div class="modal-head"><h2>Temporary password</h2><button class="icon-btn" type="button" data-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="modal-body"><p>Send this to <strong>${esc(u.name)}</strong> (${esc(u.email || "")}). They should change it in Settings after logging in.</p>
      <div class="flex"><code class="kbd" style="font-size:1.1rem;padding:.5rem .8rem" id="temp-pw">${esc(temp)}</code><button class="btn btn-sm" type="button" id="copy-pw"><i class="fa-regular fa-copy" aria-hidden="true"></i> Copy</button></div></div>
      <div class="modal-foot"><button class="btn btn-primary" type="button" data-close>Done</button></div>`;
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    WB.openModal(d);
    $("#copy-pw", d).onclick = async () => { try { await navigator.clipboard.writeText(temp); WB.toast("Copied."); } catch (e) {} };
  }

  /* ---------- Posts ---------- */
  function renderJobs() {
    const q = S.jq.toLowerCase();
    const list = S.jobs.filter((j) => (!S.jf || j.status === S.jf) && (!q || j.title.toLowerCase().includes(q) || (j.ownerName || "").toLowerCase().includes(q)))
      .sort((a, b) => (b.openReports - a.openReports) || (new Date(b.createdAt) - new Date(a.createdAt)));
    $("#j-count").textContent = `${list.length} of ${S.jobs.length} posts`;
    const badge = { active: "badge-success", closed: "badge-muted", removed: "badge-danger" };
    $("#posts").innerHTML = list.map((j) => `<tr>
      <td><a href="job-details.html?id=${j.id}" ${j.status === "removed" ? 'aria-disabled="true"' : ""}><strong>${esc(j.title)}</strong></a>${j.openReports ? ` <span class="badge badge-danger"><i class="fa-regular fa-flag" aria-hidden="true"></i> ${j.openReports}</span>` : ""}
        <div class="subtle">${esc(WB.catById(j.category).name)} · ${esc(j.location)} · ${j.kind === "service" ? "Service" : "Job"}</div></td>
      <td>${esc(j.ownerName || "")}<div class="subtle">${fmtDate(j.createdAt)}</div></td>
      <td class="price" style="font-size:.9rem">${esc(WB.budgetText(j))}</td>
      <td class="subtle">${j.views} views · ${j.applications} apps</td>
      <td><span class="badge ${badge[j.status]}" style="text-transform:capitalize">${j.status}</span></td>
      <td><div class="btn-group" style="flex-wrap:nowrap">
        ${j.status === "removed" ? `<button class="btn btn-sm" type="button" data-ja="restore" data-id="${j.id}">Restore</button>` : `<button class="btn btn-sm" type="button" data-ja="remove" data-id="${j.id}">Take down</button>`}
        <button class="btn btn-sm btn-danger-soft" type="button" data-ja="delete" data-id="${j.id}" aria-label="Delete ${esc(j.title)}"><i class="fa-solid fa-trash-can"></i></button>
      </div></td></tr>`).join("") || `<tr><td colspan="6" class="muted text-center" style="padding:2rem">No posts match.</td></tr>`;
  }
  async function jobAction(action, id) {
    const j = S.jobs.find((x) => x.id === id);
    if (action === "remove") {
      if (!(await WB.confirm({ title: "Take down this post?", text: `“${j.title}” will be hidden from everyone and the poster will be notified. You can restore it later.`, confirmLabel: "Take down", danger: true }))) return;
      if (await run(() => A.setJobStatus(id, "removed"), "Post taken down.")) await reload();
    }
    if (action === "restore" && (await run(() => A.setJobStatus(id, "active"), "Post restored."))) await reload();
    if (action === "delete") {
      if (!(await WB.confirm({ title: "Delete this post permanently?", text: `“${j.title}” and its applications will be deleted forever. To keep a record, take it down instead.`, confirmLabel: "Delete", danger: true }))) return;
      if (await run(() => A.deleteJob(id), "Post deleted.")) await reload();
    }
  }

  /* ---------- Reports ---------- */
  function renderReports() {
    const list = S.reports.filter((r) => !S.rf || r.status === S.rf);
    const badge = { open: "badge-warn", resolved: "badge-success", dismissed: "badge-muted" };
    $("#reports").innerHTML = list.map((r) => `<article class="row-card">
      <div>
        <div class="flex wrap" style="gap:.5rem;margin-bottom:.3rem"><span class="badge ${badge[r.status]}" style="text-transform:capitalize">${r.status}</span><strong>${esc(r.reason)}</strong><span class="subtle">${WB.timeAgo(r.createdAt)} by ${esc(r.reporterName || "a member")}</span></div>
        <h3>${r.jobTitle ? `<a href="job-details.html?id=${r.jobId}">${esc(r.jobTitle)}</a>` : "Deleted post"} ${r.jobStatus === "removed" ? '<span class="badge badge-danger">Taken down</span>' : ""}</h3>
        ${r.details ? `<p class="muted mb-0">“${esc(r.details)}”</p>` : ""}
      </div>
      <div class="actions">
        ${r.status === "open" ? `${r.jobStatus && r.jobStatus !== "removed" ? `<button class="btn btn-sm btn-danger" type="button" data-ra="takedown" data-id="${r.id}">Take down post</button>` : ""}
          <button class="btn btn-sm" type="button" data-ra="resolved" data-id="${r.id}">Mark resolved</button>
          <button class="btn btn-sm btn-ghost" type="button" data-ra="dismissed" data-id="${r.id}">Dismiss</button>`
        : `<button class="btn btn-sm btn-ghost" type="button" data-ra="open" data-id="${r.id}">Reopen</button>`}
      </div></article>`).join("") || `<div class="empty"><div class="ico" style="background:var(--accent-50);color:var(--accent-500)"><i class="fa-solid fa-shield-heart" aria-hidden="true"></i></div><h3>No ${S.rf || ""} reports</h3><p>When members report a post, it shows up here.</p></div>`;
  }
  async function reportAction(action, id) {
    const r = S.reports.find((x) => x.id === id);
    if (action === "takedown") {
      if (!(await WB.confirm({ title: "Take down the reported post?", text: `“${r.jobTitle}” will be hidden and the report marked resolved.`, confirmLabel: "Take down", danger: true }))) return;
      if ((await run(() => A.setJobStatus(r.jobId, "removed"))) && (await run(() => A.setReport(id, "resolved"), "Post taken down and report resolved."))) await reload();
      return;
    }
    const msg = { resolved: "Report resolved.", dismissed: "Report dismissed.", open: "Report reopened." }[action];
    if (await run(() => A.setReport(id, action), msg)) await reload();
  }

  /* ---------- Support inbox ---------- */
  function renderInbox() {
    const list = S.contacts.filter((m) => !S.mf || m.status === S.mf).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    $("#inbox").innerHTML = list.map((m) => `<article class="row-card">
      <div>
        <div class="flex wrap" style="gap:.5rem;margin-bottom:.3rem"><span class="badge ${m.status === "open" ? "badge-warn" : "badge-success"}" style="text-transform:capitalize">${m.status}</span><span class="badge badge-muted">${esc(m.subject)}</span><span class="subtle">${WB.timeAgo(m.createdAt)}</span></div>
        <h3>${esc(m.name)} <span class="subtle" style="font-weight:500">&lt;${esc(m.email)}&gt;</span></h3>
        <p class="muted mb-0" style="white-space:pre-line">${esc(m.message)}</p>
      </div>
      <div class="actions">
        <a class="btn btn-sm btn-primary" href="mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: " + m.subject + " — WorkBridge support")}"><i class="fa-regular fa-envelope" aria-hidden="true"></i> Reply</a>
        <button class="btn btn-sm" type="button" data-ma="${m.status === "open" ? "resolved" : "open"}" data-id="${m.id}">${m.status === "open" ? "Mark resolved" : "Reopen"}</button>
        <button class="btn btn-sm btn-danger-soft" type="button" data-ma="delete" data-id="${m.id}" aria-label="Delete message"><i class="fa-solid fa-trash-can"></i></button>
      </div></article>`).join("") || `<div class="empty"><div class="ico" style="background:var(--accent-50);color:var(--accent-500)"><i class="fa-regular fa-envelope-open" aria-hidden="true"></i></div><h3>Inbox zero</h3><p>No ${S.mf ? "open " : ""}support messages.</p></div>`;
  }
  async function inboxAction(action, id) {
    if (action === "delete") {
      if (!(await WB.confirm({ title: "Delete this message?", text: "It will be permanently removed from the inbox.", confirmLabel: "Delete", danger: true }))) return;
      if (await run(() => A.deleteContact(id), "Message deleted.")) await reload();
      return;
    }
    if (await run(() => A.setContact(id, action), action === "resolved" ? "Marked as resolved." : "Reopened.")) await reload();
  }

  /* ---------- Tabs, menus, events ---------- */
  const tabs = $$("[role=tab]");
  function selectTab(tab, focus) {
    tabs.forEach((t) => { const on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; $("#" + t.getAttribute("aria-controls")).hidden = !on; });
    if (focus) tab.focus();
    history.replaceState(null, "", "#" + tab.id.slice(2));
  }
  tabs.forEach((t, i) => {
    t.onclick = () => selectTab(t);
    t.onkeydown = (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") selectTab(tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length], true);
    };
  });
  const closeMenus = () => $$(".row-menu .menu-panel.open").forEach((p) => { p.classList.remove("open"); p.previousElementSibling.setAttribute("aria-expanded", "false"); });

  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-goto]"); if (g) selectTab($("#" + g.dataset.goto), true);
    const m = e.target.closest("[data-umenu]");
    if (m) {
      const panel = m.nextElementSibling, open = !panel.classList.contains("open");
      closeMenus();
      if (open) { panel.classList.add("open"); m.setAttribute("aria-expanded", "true"); panel.querySelector("button").focus(); }
      e.stopPropagation(); return;
    }
    if (!e.target.closest(".row-menu .menu-panel")) closeMenus();
    const ua = e.target.closest("[data-ua]"); if (ua) { closeMenus(); userAction(ua.dataset.ua, ua.dataset.id); }
    const ja = e.target.closest("[data-ja]"); if (ja) jobAction(ja.dataset.ja, ja.dataset.id);
    const ra = e.target.closest("[data-ra]"); if (ra) reportAction(ra.dataset.ra, ra.dataset.id);
    const ma = e.target.closest("[data-ma]"); if (ma) inboxAction(ma.dataset.ma, ma.dataset.id);
    const rf = e.target.closest("[data-rf]"); if (rf) { S.rf = rf.dataset.rf; $$("[data-rf]").forEach((b) => b.setAttribute("aria-pressed", b === rf)); renderReports(); }
    const mf = e.target.closest("[data-mf]"); if (mf) { S.mf = mf.dataset.mf; $$("[data-mf]").forEach((b) => b.setAttribute("aria-pressed", b === mf)); renderInbox(); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });
  $("#u-q").addEventListener("input", (e) => { S.uq = e.target.value.trim(); renderUsers(); });
  $("#u-filter").onchange = (e) => { S.uf = e.target.value; renderUsers(); };
  $("#j-q").addEventListener("input", (e) => { S.jq = e.target.value.trim(); renderJobs(); });
  $("#j-filter").onchange = (e) => { S.jf = e.target.value; renderJobs(); };

  async function reload() { await run(loadAll); }
  $("#refresh").onclick = async (e) => { e.currentTarget.classList.add("is-loading"); await reload(); e.currentTarget.classList.remove("is-loading"); WB.toast("Up to date."); };

  const start = location.hash && $("#t-" + location.hash.slice(1));
  if (start) selectTab(start);
  await reload();
})();
