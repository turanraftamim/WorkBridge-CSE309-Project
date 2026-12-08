/* Dashboard overview — every number here is computed from the user's real data. */
(async function () {
  if (!(await WB.boot())) return;
  const { $, esc } = WB;
  const me = WB.auth.user();
  const first = me.name.split(" ")[0];
  const hour = new Date().getHours();
  $("#greeting").textContent = `${hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}, ${first}`;

  const myApps = WB.apps.mine().filter((a) => a.status !== "withdrawn");
  const myPosts = WB.jobs.byOwner(me.id);
  const unreadMsgs = WB.chats.unreadCount();
  const saved = (WB.db.data.saved[me.id] || []).filter((id) => WB.jobs.get(id));
  const pendingApplicants = myPosts.reduce((n, j) => n + WB.jobs.applicants(j.id).filter((a) => a.status === "pending").length, 0);
  const interviews = myApps.filter((a) => a.status === "interview").length;

  const bits = [];
  if (unreadMsgs) bits.push(`${unreadMsgs} unread message${unreadMsgs > 1 ? "s" : ""}`);
  if (interviews) bits.push(`${interviews} interview invite${interviews > 1 ? "s" : ""}`);
  if (pendingApplicants) bits.push(`${pendingApplicants} new applicant${pendingApplicants > 1 ? "s" : ""} to review`);
  $("#summary").textContent = bits.length ? "You have " + bits.join(", ") + "." : "You're all caught up. Here's what's new.";

  const stat = (href, icon, bg, fg, n, label) => `<a class="stat-card" href="${href}" style="--c-bg:${bg};--c-fg:${fg}"><span class="ico"><i class="fa-solid ${icon}" aria-hidden="true"></i></span><strong>${n}</strong><span>${label}</span></a>`;
  $("#stats").innerHTML =
    stat("applications.html", "fa-file-lines", "var(--brand-50)", "var(--brand-600)", myApps.length, "Applications") +
    stat("my-posts.html", "fa-rectangle-list", "var(--accent-50)", "var(--accent-500)", myPosts.filter((j) => j.status === "active").length, "Active posts") +
    stat("messages.html", "fa-comment-dots", "var(--warn-50)", "var(--warn-500)", unreadMsgs, "Unread messages") +
    stat("saved-jobs.html", "fa-bookmark", "var(--info-50)", "var(--info-500)", saved.length, "Saved jobs");

  // Recommendations: score by skill overlap, city and category of past applications
  const mySkills = (me.skills || []).map((s) => s.toLowerCase());
  const appliedIds = new Set(myApps.map((a) => a.jobId));
  const appliedCats = new Set(myApps.map((a) => WB.jobs.get(a.jobId)?.category).filter(Boolean));
  const recs = WB.jobs.active()
    .filter((j) => j.kind === "job" && j.ownerId !== me.id && !appliedIds.has(j.id))
    .map((j) => {
      let s = j.skills.filter((k) => mySkills.includes(k.toLowerCase())).length * 3;
      if (me.location && j.location === me.location) s += 2;
      if (j.remote) s += 1;
      if (appliedCats.has(j.category)) s += 1;
      return { j, s };
    })
    .sort((a, b) => b.s - a.s || new Date(b.j.createdAt) - new Date(a.j.createdAt))
    .slice(0, 3);
  $("#rec-why").textContent = mySkills.length ? `Based on your skills (${me.skills.slice(0, 3).join(", ")}) and location.` : "Add skills to your profile for better matches.";
  $("#recommended").innerHTML = recs.map(({ j }) => WB.jobCard(j, { compact: true })).join("") || `<p class="muted">No recommendations yet.</p>`;

  // Recent applications
  $("#recent-apps").innerHTML = myApps.slice(0, 4).map((a) => {
    const j = WB.jobs.get(a.jobId); if (!j) return "";
    const st = WB.STATUS[a.status];
    return `<li class="list-item">${WB.avatar(WB.userById(j.ownerId).name)}
      <div class="grow"><a class="title" href="job-details.html?id=${j.id}">${esc(j.title)}</a><div class="meta">${esc(WB.userById(j.ownerId).name)} · applied ${WB.timeAgo(a.createdAt)}</div></div>
      <span class="badge ${st.cls}">${st.label}</span></li>`;
  }).join("") || `<li class="muted">You haven't applied to anything yet. <a href="search.html">Find a job</a></li>`;

  // Profile completion
  const pc = WB.profileCompletion(me);
  $("#pc-pct").textContent = pc.pct + "%";
  $("#pc-bar").setAttribute("aria-valuenow", pc.pct);
  $("#pc-bar span").style.width = pc.pct + "%";
  const todo = pc.items.filter((i) => !i.done);
  $("#pc-list").innerHTML = todo.length
    ? todo.slice(0, 4).map((i) => `<li><i class="fa-regular fa-circle todo" aria-hidden="true"></i><a href="profile.html#${i.key}">${i.label}</a></li>`).join("")
    : `<li class="is-done"><i class="fa-solid fa-circle-check done" aria-hidden="true"></i>Your profile is complete — great job!</li>`;

  // Activity
  $("#activity").innerHTML = WB.notifs.mine().slice(0, 5).map((n) => {
    const [icon, bg, fg] = WB.NOTIF_ICON[n.type] || WB.NOTIF_ICON.system;
    return `<li class="list-item"><span class="dot-ico" style="--c-bg:${bg};--c-fg:${fg}"><i class="fa-solid ${icon}" aria-hidden="true"></i></span>
      <div class="grow"><a class="title" style="font-weight:500;font-size:.93rem" href="${esc(n.link || "notifications.html")}">${esc(n.text)}</a><div class="meta">${WB.timeAgo(n.createdAt)}</div></div></li>`;
  }).join("") || `<li class="muted">No activity yet.</li>`;

  // Posts
  $("#my-posts").innerHTML = myPosts.slice(0, 4).map((j) => {
    const n = WB.jobs.applicants(j.id).length;
    return `<li class="list-item"><div class="grow"><a class="title" href="job-details.html?id=${j.id}">${esc(j.title)}</a>
      <div class="meta">${j.kind === "service" ? "Service" : n + " applicant" + (n === 1 ? "" : "s")} · ${j.views} view${j.views === 1 ? "" : "s"}</div></div>
      <span class="badge ${j.status === "active" ? "badge-success" : "badge-muted"}">${j.status === "active" ? "Active" : "Closed"}</span></li>`;
  }).join("") || `<li class="muted">No posts yet. <a href="post-job.html">Create one</a></li>`;

  // Responsive: stack columns on narrow screens
  const mq = matchMedia("(max-width: 1080px)");
  const lay = () => ($("#dash-grid").style.gridTemplateColumns = mq.matches ? "1fr" : "1.5fr 1fr");
  mq.addEventListener("change", lay); lay();
})();
