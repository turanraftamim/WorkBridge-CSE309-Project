/* Job details: view, apply, save, share, message the poster, manage own post. */
(async function () {
  if (!(await WB.boot())) return;
  const { $, esc } = WB;
  const root = $("#job-root");
  const id = WB.params().get("id");
  const job = id && WB.jobs.get(id);

  if (!job) {
    root.innerHTML = `<div class="empty mt-4 mb-3">
      <div class="ico"><i class="fa-solid fa-file-circle-question" aria-hidden="true"></i></div>
      <h1 style="font-size:1.4rem">We couldn't find that post</h1>
      <p>It may have been removed by the poster, or the link is incomplete.</p>
      <a class="btn btn-primary" href="search.html">Browse open jobs</a></div>`;
    return;
  }

  WB.jobs.view(job.id);
  document.title = job.title + " · WorkBridge";
  const owner = WB.userById(job.ownerId);
  const cat = WB.catById(job.category);
  const isService = job.kind === "service";

  function render() {
    const me = WB.auth.user();
    const mine = me && me.id === job.ownerId;
    const applied = me && WB.apps.find(job.id);
    const saved = WB.jobs.isSaved(job.id);
    const applicants = WB.jobs.applicants(job.id).length;
    const closed = job.status !== "active";

    let primary;
    if (mine) primary = `<a class="btn btn-primary btn-block" href="post-job.html?edit=${job.id}"><i class="fa-solid fa-pen" aria-hidden="true"></i> Edit post</a>
      <a class="btn btn-block" href="my-posts.html#post-${job.id}"><i class="fa-solid fa-users" aria-hidden="true"></i> View ${applicants} applicant${applicants === 1 ? "" : "s"}</a>`;
    else if (closed) primary = `<button class="btn btn-block" disabled>This post is closed</button>`;
    else if (applied) primary = `<div class="alert alert-success"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><p><strong>Applied ${WB.timeAgo(applied.createdAt)}.</strong> Status: ${WB.STATUS[applied.status].label}. <a href="applications.html">Track it</a></p></div>`;
    else primary = isService
      ? `<button class="btn btn-primary btn-block btn-lg" type="button" data-contact><i class="fa-solid fa-comment-dots" aria-hidden="true"></i> Contact to hire</button>`
      : `<button class="btn btn-primary btn-block btn-lg" type="button" data-apply><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Apply now</button>`;

    root.innerHTML = `
      <div class="detail-layout">
        <article>
          <nav aria-label="Breadcrumb"><ol class="breadcrumb">
            <li><a href="index.html">Home</a></li>
            <li><a href="search.html">Find work</a></li>
            <li><a href="search.html?cat=${cat.id}">${esc(cat.name)}</a></li>
            <li aria-current="page">${esc(job.title)}</li>
          </ol></nav>

          <div class="card">
            <div class="flex wrap" style="gap:.4rem;margin-bottom:.6rem">
              <span class="badge ${isService ? "badge-success" : "badge-brand"}">${isService ? "Service offered" : "Hiring"}</span>
              ${job.urgent ? `<span class="badge badge-danger"><i class="fa-solid fa-fire" aria-hidden="true"></i> Urgent</span>` : ""}
              ${job.remote ? `<span class="badge badge-info"><i class="fa-solid fa-house-laptop" aria-hidden="true"></i> Remote</span>` : ""}
              ${closed ? `<span class="badge badge-muted">Closed</span>` : ""}
            </div>
            <h1 style="font-size:clamp(1.5rem,1.2vw + 1.1rem,2rem)">${esc(job.title)}</h1>
            <div class="job-meta" style="font-size:.93rem">
              <span><i class="fa-solid fa-building" aria-hidden="true"></i>${esc(owner.name)}</span>
              <span><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${esc(job.location)}${job.area ? ", " + esc(job.area) : ""}</span>
              <span><i class="fa-regular fa-clock" aria-hidden="true"></i>Posted ${WB.timeAgo(job.createdAt)}</span>
              <span><i class="fa-regular fa-eye" aria-hidden="true"></i>${job.views} view${job.views === 1 ? "" : "s"}</span>
              ${isService ? "" : `<span><i class="fa-solid fa-users" aria-hidden="true"></i>${applicants} applicant${applicants === 1 ? "" : "s"}</span>`}
            </div>
            <div class="btn-group mt-2">
              <button class="btn btn-sm" type="button" data-save="${job.id}" aria-pressed="${saved}"><i class="fa-${saved ? "solid" : "regular"} fa-bookmark" aria-hidden="true"></i> <span class="lbl">${saved ? "Saved" : "Save"}</span></button>
              <button class="btn btn-sm" type="button" data-share><i class="fa-solid fa-link" aria-hidden="true"></i> Copy link</button>
              ${!mine ? `<button class="btn btn-sm" type="button" data-contact><i class="fa-regular fa-comment-dots" aria-hidden="true"></i> Message</button>` : ""}
            </div>
          </div>

          <div class="card">
            <h2 style="font-size:1.15rem">${isService ? "About this service" : "Job description"}</h2>
            <div class="prose">${job.description.split(/\n\n+/).map((para) => `<p>${esc(para).replace(/\n/g, "<br>")}</p>`).join("")}</div>
            <h3 class="mt-3">Skills</h3>
            <div class="chips">${job.skills.map((s) => `<a class="chip" href="search.html?q=${encodeURIComponent(s)}">${esc(s)}</a>`).join("") || '<span class="muted">Not specified</span>'}</div>
          </div>

        </article>

        <aside class="detail-aside">
          <div class="card">
            <div class="subtle">${isService ? "Rate" : "Budget"}</div>
            <div class="price" style="font-size:1.6rem">${esc(WB.budgetText(job))}</div>
            <hr style="margin:1rem 0">
            <ul class="fact-list">
              <li><i class="fa-solid fa-briefcase" aria-hidden="true"></i><div><small>Job type</small><strong>${esc(job.jobType)}</strong></div></li>
              <li><i class="fa-regular fa-calendar" aria-hidden="true"></i><div><small>Duration</small><strong>${esc(job.duration || "Not specified")}</strong></div></li>
              <li><i class="fa-solid fa-signal" aria-hidden="true"></i><div><small>Experience</small><strong>${esc(job.experience || "Any")}</strong></div></li>
              <li><i class="fa-solid ${cat.icon}" aria-hidden="true"></i><div><small>Category</small><strong>${esc(cat.name)}</strong></div></li>
            </ul>
            <div class="mt-3" style="display:grid;gap:.6rem">${primary}</div>
          </div>

          <div class="card">
            <div class="flex mb-2">${WB.avatar(owner.name)}<div><strong>${esc(owner.name)}</strong> ${owner.verified ? '<i class="fa-solid fa-circle-check" style="color:var(--brand-500)" title="Verified" aria-label="Verified"></i>' : ""}<div class="subtle">${esc(owner.headline || owner.location || "")}</div></div></div>
            ${owner.rating ? `<div class="flex mb-2" style="gap:.4rem"><i class="fa-solid fa-star" style="color:#f5a524" aria-hidden="true"></i><strong>${owner.rating}</strong><span class="subtle">(${owner.reviews} reviews)</span></div>` : ""}
            <p class="muted" style="font-size:.93rem">${esc(owner.bio || "")}</p>
            <div class="subtle"><i class="fa-regular fa-calendar" aria-hidden="true"></i> Member since ${new Date(owner.createdAt || Date.now()).getFullYear()} · ${WB.jobs.byOwner(owner.id).length} posts</div>
          </div>

          <div class="alert alert-info"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i><p><strong>Stay safe:</strong> never pay to apply for a job, and keep conversations on WorkBridge until you meet in person.</p></div>
          ${!mine ? `<button class="btn btn-ghost btn-sm" type="button" data-report style="justify-self:start"><i class="fa-regular fa-flag" aria-hidden="true"></i> Report this post</button>` : ""}
        </aside>

        <section class="card detail-extra" aria-labelledby="similar-title">
          <div class="card-head"><h2 id="similar-title">Similar ${isService ? "services" : "jobs"}</h2><a href="search.html?cat=${cat.id}">See all</a></div>
          <div class="job-list" id="similar"></div>
        </section>
      </div>
      ${!mine && !closed && !applied ? `<div class="mobile-apply-bar">
        <button class="btn" type="button" data-save="${job.id}" aria-pressed="${saved}" aria-label="Save"><i class="fa-${saved ? "solid" : "regular"} fa-bookmark"></i></button>
        <button class="btn btn-primary" type="button" ${isService ? "data-contact" : "data-apply"}>${isService ? "Contact to hire" : "Apply now · " + esc(WB.budgetText(job))}</button>
      </div>` : ""}`;

    document.body.classList.toggle("has-apply-bar", !!$(".mobile-apply-bar"));

    const similar = WB.jobs.active().filter((j) => j.id !== job.id && j.category === job.category).slice(0, 3);
    $("#similar").innerHTML = similar.length ? similar.map((j) => WB.jobCard(j, { compact: true })).join("") : `<p class="muted mb-0">No similar posts right now.</p>`;
  }

  function needLogin(action) {
    WB.toast(`Log in or create a free account to ${action}.`, "info", { action: { label: "Log in", onClick: () => (location.href = "login.html?next=" + encodeURIComponent("job-details.html?id=" + job.id)) } });
  }

  // Apply modal
  const modal = $("#apply-modal"), form = $("#apply-form");
  const rules = {
    cover: (v) => (v.length < 30 ? `Please write at least 30 characters (${v.length} so far).` : ""),
    rate: (v) => (v && Number(v) < 0 ? "Rate can't be negative." : ""),
  };
  WB.liveValidate(form, rules);
  $("#cover").addEventListener("input", (e) => ($("#cover-count").textContent = e.target.value.length));

  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-apply]")) {
      if (!WB.auth.user()) return needLogin("apply");
      $("#apply-job-name").innerHTML = `<strong>${esc(job.title)}</strong> · ${esc(owner.name)} · ${esc(WB.budgetText(job))}`;
      $("#rate").value = job.budgetMax || job.budgetMin || "";
      $("#rate-hint").textContent = "Posted budget: " + WB.budgetText(job);
      WB.openModal(modal);
      $("#cover").focus();
    }
    if (e.target.closest("[data-contact]")) {
      if (!WB.auth.user()) return needLogin("send messages");
      location.href = `messages.html?to=${owner.id}&job=${job.id}`;
    }
    if (e.target.closest("[data-share]")) {
      const url = location.href;
      try { await navigator.clipboard.writeText(url); WB.toast("Link copied. Share it with anyone."); }
      catch (err) { prompt("Copy this link:", url); }
    }
  });

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!WB.validate(form, rules)) return;
    const btn = form.querySelector("[type=submit]");
    btn.classList.add("is-loading");
    try {
      await WB.apps.create(job.id, form.cover.value.trim(), form.rate.value);
      modal.close(); form.reset();
      render(); WB.refreshChrome();
      WB.toast("Application sent! We'll notify you when the employer responds.", "success", { action: { label: "Track", onClick: () => (location.href = "applications.html") } });
    } catch (err) { WB.formError(form, err); }
    finally { btn.classList.remove("is-loading"); }
  };

  // Report a post
  const rModal = $("#report-modal"), rForm = $("#report-form");
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-report]")) return;
    if (!WB.auth.user()) return needLogin("report a post");
    WB.openModal(rModal);
  });
  rForm.onsubmit = async (e) => {
    e.preventDefault();
    if (!WB.validate(rForm, { reason: (v) => (!v ? "Choose a reason." : "") })) return;
    const btn = rForm.querySelector("[type=submit]"); btn.classList.add("is-loading");
    try {
      await WB.jobs.report(job.id, rForm.reason.value, rForm.details.value.trim());
      rModal.close(); rForm.reset();
      WB.toast("Thanks — our team will review this post.");
    } catch (err) { WB.formError(rForm, err); }
    finally { btn.classList.remove("is-loading"); }
  };

  render();
})();
