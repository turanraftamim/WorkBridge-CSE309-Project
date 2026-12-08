/* Applications tracker with status progress, filters and withdraw (with confirmation). */
(async function () {
  if (!(await WB.boot())) return;
  const { $, $$, esc } = WB;
  let filter = WB.params().get("status") || "all";
  let sort = "new";

  const NEXT = {
    pending: "The employer is reviewing applications. You'll get a notification when they respond.",
    interview: "You've been shortlisted! Message the employer to arrange a time.",
    accepted: "Congratulations! Confirm the start date and details with the employer.",
    rejected: "This one didn't work out. Similar jobs are posted every day.",
    withdrawn: "You withdrew this application.",
  };

  function render() {
    const all = WB.apps.mine();
    const count = (s) => all.filter((a) => a.status === s).length;
    const stat = (n, label, bg, fg, icon) => `<div class="stat-card" style="--c-bg:${bg};--c-fg:${fg}"><span class="ico"><i class="fa-solid ${icon}" aria-hidden="true"></i></span><strong>${n}</strong><span>${label}</span></div>`;
    $("#app-stats").innerHTML =
      stat(all.filter((a) => a.status !== "withdrawn").length, "Total active", "var(--brand-50)", "var(--brand-600)", "fa-file-lines") +
      stat(count("pending"), "Under review", "var(--warn-50)", "var(--warn-500)", "fa-hourglass-half") +
      stat(count("interview"), "Interviews", "var(--info-50)", "var(--info-500)", "fa-calendar-check") +
      stat(count("accepted"), "Hired", "var(--accent-50)", "var(--accent-500)", "fa-circle-check");

    const filters = [["all", "All"], ["pending", "Under review"], ["interview", "Interview"], ["accepted", "Hired"], ["rejected", "Not selected"], ["withdrawn", "Withdrawn"]];
    $("#status-chips").innerHTML = filters.map(([k, l]) => {
      const n = k === "all" ? all.length : count(k);
      return `<button class="chip chip-toggle" type="button" data-f="${k}" aria-pressed="${filter === k}">${l} <span class="subtle" style="color:inherit;opacity:.75">${n}</span></button>`;
    }).join("");

    const list = all.filter((a) => filter === "all" || a.status === filter)
      .sort((a, b) => (sort === "new" ? -1 : 1) * (new Date(a.createdAt) - new Date(b.createdAt)));

    if (!list.length) {
      $("#apps").innerHTML = `<div class="empty"><div class="ico"><i class="fa-regular fa-file-lines" aria-hidden="true"></i></div>
        <h3>${filter === "all" ? "No applications yet" : "Nothing here"}</h3>
        <p>${filter === "all" ? "When you apply for jobs, you can track their progress here." : "No applications with this status."}</p>
        <a class="btn btn-primary" href="search.html">Browse jobs</a></div>`;
      return;
    }

    $("#apps").innerHTML = list.map((a) => {
      const j = WB.jobs.get(a.jobId);
      if (!j) return "";
      const owner = WB.userById(j.ownerId);
      const st = WB.STATUS[a.status];
      const steps = ["Applied", "Reviewed", "Interview", "Decision"];
      const reached = { pending: 1, interview: 3, accepted: 4, rejected: 4, withdrawn: 0 }[a.status];
      return `<article class="row-card">
        <div>
          <div class="flex wrap" style="gap:.5rem;margin-bottom:.3rem"><span class="badge ${st.cls}"><i class="fa-solid ${st.icon}" aria-hidden="true"></i> ${st.label}</span><span class="subtle">Applied ${WB.timeAgo(a.createdAt)}</span></div>
          <h3><a href="job-details.html?id=${j.id}">${esc(j.title)}</a></h3>
          <div class="job-meta" style="margin:0 0 .3rem"><span><i class="fa-solid fa-building" aria-hidden="true"></i>${esc(owner.name)}</span><span><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${esc(j.location)}</span><span>Your rate: <strong class="price">${WB.money(a.rate)}</strong></span></div>
          ${a.status !== "withdrawn" ? `<div class="timeline ${a.status === "rejected" ? "is-rejected" : a.status === "accepted" ? "is-accepted" : ""}" role="img" aria-label="Progress: step ${reached} of 4">${steps.map((s, i) => `<span class="${i < reached ? "on" : ""}" title="${s}"></span>`).join("")}</div>` : ""}
          <p class="subtle mt-1 mb-0"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> ${NEXT[a.status]}</p>
        </div>
        <div class="actions">
          ${a.status === "interview" || a.status === "accepted" ? `<a class="btn btn-sm btn-primary" href="messages.html?to=${owner.id}&job=${j.id}"><i class="fa-regular fa-comment-dots" aria-hidden="true"></i> Message</a>` : ""}
          ${a.status === "rejected" ? `<a class="btn btn-sm" href="search.html?cat=${j.category}">Similar jobs</a>` : ""}
          <a class="btn btn-sm" href="job-details.html?id=${j.id}">View job</a>
          ${a.status === "pending" || a.status === "interview" ? `<button class="btn btn-sm btn-ghost" type="button" data-withdraw="${a.id}">Withdraw</button>` : ""}
        </div>
      </article>`;
    }).join("");
  }

  document.addEventListener("click", async (e) => {
    const f = e.target.closest("[data-f]");
    if (f) { filter = f.dataset.f; render(); }
    const w = e.target.closest("[data-withdraw]");
    if (w) {
      const a = WB.apps.get(w.dataset.withdraw);
      const j = WB.jobs.get(a.jobId);
      const ok = await WB.confirm({ title: "Withdraw application?", text: `The employer will no longer see your application for “${j.title}”. You can apply again later while the job is open.`, confirmLabel: "Withdraw", danger: true });
      if (!ok) return;
      const prev = a.status;
      try {
        await WB.apps.setStatus(a.id, "withdrawn"); render();
        WB.toast("Application withdrawn.", "info", prev === "pending" ? { action: { label: "Undo", onClick: async () => { await WB.apps.setStatus(a.id, "pending").catch((er) => WB.toast(er.message, "error")); render(); } } } : {});
      } catch (err) { WB.toast(err.message, "error"); }
    }
  });
  $("#sort").onchange = (e) => { sort = e.target.value; render(); };
  render();
})();
