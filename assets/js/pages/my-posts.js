/* My posts: close/reopen/delete posts, review applicants (shortlist, hire, decline, message). */
(async function () {
  if (!(await WB.boot())) return;
  const { $, $$, esc } = WB;
  const me = WB.auth.user();
  let filter = "all";
  const open = new Set(location.hash ? [location.hash.replace("#post-", "")] : []);

  function render() {
    const posts = WB.jobs.byOwner(me.id)
      .filter((j) => filter === "all" || j.status === filter)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (!posts.length) {
      $("#posts").innerHTML = `<div class="empty"><div class="ico"><i class="fa-regular fa-rectangle-list" aria-hidden="true"></i></div>
        <h3>${filter === "all" ? "You haven't posted anything yet" : "No " + filter + " posts"}</h3>
        <p>Post a job to find help, or list a service so clients can find you.</p>
        <div class="btn-group" style="justify-content:center"><a class="btn btn-primary" href="post-job.html">Post a job</a><a class="btn" href="post-job.html?kind=service">Offer a service</a></div></div>`;
      return;
    }

    $("#posts").innerHTML = posts.map((j) => {
      const apps = WB.jobs.applicants(j.id);
      const pending = apps.filter((a) => a.status === "pending").length;
      const active = j.status === "active";
      const isOpen = open.has(j.id);
      return `<article class="row-card" id="post-${j.id}">
        <div>
          <div class="flex wrap" style="gap:.4rem;margin-bottom:.3rem">
            <span class="badge ${active ? "badge-success" : "badge-muted"}">${active ? "Active" : "Closed"}</span>
            <span class="badge badge-muted">${j.kind === "service" ? "Service" : "Job"}</span>
            ${pending ? `<span class="badge badge-warn">${pending} new</span>` : ""}
          </div>
          <h3><a href="job-details.html?id=${j.id}">${esc(j.title)}</a></h3>
          <div class="job-meta" style="margin:0">
            <span><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${esc(j.location)}</span>
            <span><i class="fa-regular fa-clock" aria-hidden="true"></i>${WB.timeAgo(j.createdAt)}</span>
            <span><i class="fa-regular fa-eye" aria-hidden="true"></i>${j.views} view${j.views === 1 ? "" : "s"}</span>
            <span class="price" style="font-size:.9rem">${esc(WB.budgetText(j))}</span>
          </div>
        </div>
        <div class="actions">
          ${j.kind === "job" ? `<button class="btn btn-sm ${apps.length ? "btn-primary" : ""}" type="button" data-toggle="${j.id}" aria-expanded="${isOpen}" aria-controls="apps-${j.id}"><i class="fa-solid fa-users" aria-hidden="true"></i> ${apps.length} applicant${apps.length === 1 ? "" : "s"}</button>` : ""}
          <a class="btn btn-sm" href="post-job.html?edit=${j.id}" aria-label="Edit ${esc(j.title)}"><i class="fa-solid fa-pen" aria-hidden="true"></i> Edit</a>
          <button class="btn btn-sm" type="button" data-status-toggle="${j.id}">${active ? '<i class="fa-solid fa-lock" aria-hidden="true"></i> Close' : '<i class="fa-solid fa-lock-open" aria-hidden="true"></i> Reopen'}</button>
          <button class="btn btn-sm btn-danger-soft" type="button" data-delete="${j.id}" aria-label="Delete ${esc(j.title)}"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
        </div>
        ${j.kind === "job" ? `<div class="applicants ${isOpen ? "open" : ""}" id="apps-${j.id}">
          ${apps.length ? apps.map((a) => applicant(a)).join("") : `<p class="muted mb-0">No applicants yet. Tip: share your post link to reach more people.</p>`}
        </div>` : ""}
      </article>`;
    }).join("");
  }

  function applicant(a) {
    const u = WB.userById(a.userId);
    const st = WB.STATUS[a.status];
    const decided = a.status === "accepted" || a.status === "rejected";
    return `<div class="applicant">
      ${WB.avatar(u.name)}
      <div class="grow">
        <div class="flex wrap" style="gap:.5rem"><strong>${esc(u.name)}</strong>${u.verified ? '<i class="fa-solid fa-circle-check" style="color:var(--brand-500)" aria-label="Verified"></i>' : ""}
          ${u.rating ? `<span class="subtle"><i class="fa-solid fa-star" style="color:#f5a524" aria-hidden="true"></i> ${u.rating}</span>` : ""}
          <span class="badge ${st.cls}">${st.label}</span></div>
        <div class="subtle">${esc(u.headline || "")} · proposed <strong class="price">${WB.money(a.rate)}</strong> · ${WB.timeAgo(a.createdAt)}</div>
        <p>“${esc(a.cover)}”</p>
      </div>
      <div class="btn-group">
        <button class="btn btn-sm" type="button" data-msg="${u.id}" data-job="${a.jobId}"><i class="fa-regular fa-comment-dots" aria-hidden="true"></i> Message</button>
        ${decided ? "" : `
          ${a.status !== "interview" ? `<button class="btn btn-sm" type="button" data-set="interview" data-app="${a.id}">Shortlist</button>` : ""}
          <button class="btn btn-sm btn-accent" type="button" data-set="accepted" data-app="${a.id}">Hire</button>
          <button class="btn btn-sm btn-ghost" type="button" data-set="rejected" data-app="${a.id}">Decline</button>`}
      </div>
    </div>`;
  }

  $$("#status-chips [data-status]").forEach((b) => (b.onclick = () => {
    filter = b.dataset.status;
    $$("#status-chips [data-status]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    render();
  }));

  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-toggle]");
    if (t) {
      const id = t.dataset.toggle;
      open.has(id) ? open.delete(id) : open.add(id);
      $("#apps-" + id).classList.toggle("open");
      t.setAttribute("aria-expanded", open.has(id));
    }
    const s = e.target.closest("[data-status-toggle]");
    if (s) {
      const j = WB.jobs.get(s.dataset.statusToggle);
      const closing = j.status === "active";
      try {
        await WB.jobs.setStatus(j.id, closing ? "closed" : "active");
        render();
        WB.toast(closing ? "Post closed. It no longer appears in search." : "Post reopened and visible in search.", "success", {
          action: { label: "Undo", onClick: async () => { await WB.jobs.setStatus(j.id, closing ? "active" : "closed").catch((er) => WB.toast(er.message, "error")); render(); } },
        });
      } catch (err) { WB.toast(err.message, "error"); }
    }
    const d = e.target.closest("[data-delete]");
    if (d) {
      const j = WB.jobs.get(d.dataset.delete);
      const ok = await WB.confirm({ title: "Delete this post?", text: `“${j.title}” and all of its applications will be permanently removed. If you just want to stop new applicants, close the post instead.`, confirmLabel: "Delete post", danger: true });
      if (!ok) return;
      try { await WB.jobs.remove(j.id); render(); WB.toast("Post deleted.", "info"); }
      catch (err) { WB.toast(err.message, "error"); }
    }
    const st = e.target.closest("[data-set]");
    if (st) {
      const status = st.dataset.set;
      const a = WB.apps.get(st.dataset.app);
      const name = WB.userById(a.userId).name;
      if (status === "accepted") {
        const ok = await WB.confirm({ title: `Hire ${name}?`, text: "We'll let them know they've been hired. You can still message them to agree on the details.", confirmLabel: "Hire" });
        if (!ok) return;
      }
      try {
        await WB.apps.setStatus(a.id, status);
        render();
        WB.toast({ interview: `${name} shortlisted for interview.`, accepted: `You hired ${name}! 🎉`, rejected: `${name} was notified.` }[status]);
      } catch (err) { WB.toast(err.message, "error"); }
    }
    const m = e.target.closest("[data-msg]");
    if (m) location.href = `messages.html?to=${m.dataset.msg}&job=${m.dataset.job}`;
  });

  render();
  if (location.hash) setTimeout(() => $(location.hash)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
})();
