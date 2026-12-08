/* Post / edit a job or service, with live preview, quality tips and draft autosave. */
(function () {
  if (!WB.boot()) return;
  const { $, $$, esc } = WB;
  const me = WB.auth.user();
  const form = $("#post-form");
  const DRAFT_KEY = "wb_post_draft_" + me.id;

  $("#category").insertAdjacentHTML("beforeend", WB.CATEGORIES.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join(""));
  $("#jobType").insertAdjacentHTML("beforeend", WB.JOB_TYPES.map((t) => `<option>${t}</option>`).join(""));
  $("#location").insertAdjacentHTML("beforeend", WB.CITIES.map((c) => `<option>${c}</option>`).join(""));

  let budgetType = "fixed";
  const skills = WB.tagInput($("#skills"), [], { max: 10, onChange: () => { update(); saveDraft(); } });

  // Edit mode
  const editId = WB.params().get("edit");
  const editing = editId ? WB.jobs.get(editId) : null;
  if (editId && (!editing || editing.ownerId !== me.id)) {
    WB.flash("You can only edit your own posts.", "error");
    location.replace("my-posts.html");
    return;
  }

  function fill(d) {
    $$("input[name=kind]").forEach((r) => (r.checked = r.value === (d.kind || "job")));
    ["title", "category", "jobType", "description", "location", "area", "duration", "experience", "budgetMin", "budgetMax"].forEach((k) => {
      if (d[k] != null && form.elements[k]) form.elements[k].value = d[k];
    });
    form.remote.checked = !!d.remote; form.urgent.checked = !!d.urgent;
    setBudgetType(d.budgetType || "fixed");
    skills.set(d.skills || []);
  }

  if (editing) {
    document.title = "Edit post · WorkBridge";
    $("#page-title").textContent = "Edit your post";
    $("#crumb").textContent = "Edit";
    $("#submit-btn").innerHTML = '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Save changes';
    $("#discard").classList.add("hidden");
    fill(editing);
  } else {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
      if (d && (d.title || d.description)) { fill(d); WB.toast("We restored your unsaved draft.", "info"); }
      else if (WB.params().get("kind") === "service") fill({ kind: "service" });
    } catch (e) {}
  }

  function collect() {
    return {
      kind: form.querySelector("input[name=kind]:checked").value,
      title: form.title.value.trim(), category: form.category.value, jobType: form.jobType.value,
      description: form.description.value.trim(), location: form.location.value, area: form.area.value.trim(),
      duration: form.duration.value.trim(), experience: form.experience.value,
      remote: form.remote.checked, urgent: form.urgent.checked,
      budgetType, budgetMin: Number(form.budgetMin.value) || 0, budgetMax: Number(form.budgetMax.value) || 0,
      skills: skills.get(),
    };
  }

  function setBudgetType(t) {
    budgetType = t;
    $$("#budget-type [data-bt]").forEach((b) => { const on = b.dataset.bt === t; b.setAttribute("aria-pressed", on); b.setAttribute("aria-checked", on); });
    $("#min-req").classList.toggle("hidden", t === "negotiable");
    $("#budget-hint").textContent = { fixed: "One total payment for the whole job.", hourly: "Paid for each hour worked.", monthly: "A monthly salary for ongoing work.", negotiable: "You'll agree on the price with the applicant. A guide amount is still helpful." }[t];
  }
  $$("#budget-type [data-bt]").forEach((b) => (b.onclick = () => { setBudgetType(b.dataset.bt); update(); saveDraft(); }));

  const rules = {
    title: (v) => (v.length < 8 ? "Please write a title of at least 8 characters." : ""),
    category: (v) => (!v ? "Choose a category so people can find your post." : ""),
    jobType: (v) => (!v ? "Choose a job type." : ""),
    description: (v) => (v.length < 50 ? `Add a bit more detail — at least 50 characters (${v.length} so far).` : ""),
    location: (v) => (!v ? "Choose a city, or “Remote” for online work." : ""),
    budgetMin: (v) => (budgetType !== "negotiable" && !(Number(v) > 0) ? "Enter a budget greater than ৳0." : ""),
    budgetMax: (v, f) => (v && Number(v) < Number(f.budgetMin.value) ? "Maximum must be more than the minimum." : ""),
  };
  WB.liveValidate(form, rules);

  function update() {
    const d = collect();
    $("#title-count").textContent = d.title.length;
    $("#desc-count").textContent = d.description.length;
    const preview = Object.assign({ id: "preview", ownerId: me.id, createdAt: new Date().toISOString(), status: "active", views: 0 }, d, {
      title: d.title || "Your post title", description: d.description || "Your description will appear here.",
      location: d.location || "City", jobType: d.jobType || "Job type", category: d.category || "other",
    });
    $("#preview").innerHTML = WB.jobCard(preview, { showSave: false }).replace(/href="job-details[^"]*"/, 'href="#" tabindex="-1" aria-disabled="true"');
    const tips = [
      [d.title.length >= 15, "Use a specific title (15+ characters)"],
      [d.description.length >= 150, "Describe the work in detail (150+ characters)"],
      [d.skills.length >= 2, "Add at least 2 skills"],
      [budgetType === "negotiable" || d.budgetMin > 0, "Show a clear budget"],
      [!!d.area || d.location === "Remote", "Add the area or neighbourhood"],
    ];
    $("#tips").innerHTML = tips.map(([ok, t]) => `<li class="${ok ? "is-done" : ""}"><i class="fa-solid ${ok ? "fa-circle-check done" : "fa-circle todo"}" aria-hidden="true"></i><span>${t}</span><span class="sr-only">${ok ? "(done)" : "(to do)"}</span></li>`).join("");
  }

  let draftTimer;
  function saveDraft() {
    if (editing) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(collect())); } catch (e) {} }, 400);
  }
  form.addEventListener("input", () => { update(); saveDraft(); });
  form.addEventListener("change", () => { update(); saveDraft(); });

  $("#discard").onclick = async () => {
    if (!(await WB.confirm({ title: "Discard this draft?", text: "Everything you've typed will be cleared. This can't be undone.", confirmLabel: "Discard", danger: true }))) return;
    localStorage.removeItem(DRAFT_KEY);
    form.reset(); skills.set([]); setBudgetType("fixed"); update();
    $$(".field.invalid", form).forEach((f) => f.classList.remove("invalid"));
    WB.toast("Draft discarded.", "info");
  };

  form.onsubmit = (e) => {
    e.preventDefault();
    if (!WB.validate(form, rules)) { WB.toast("Please fix the highlighted fields.", "error"); return; }
    const d = collect();
    if (!d.budgetMax) d.budgetMax = d.budgetMin;
    const btn = $("#submit-btn"); btn.classList.add("is-loading");
    setTimeout(() => {
      let job;
      if (editing) { job = WB.jobs.update(editing.id, d); WB.flash("Your changes were saved."); }
      else {
        job = WB.jobs.create(Object.assign({ ownerId: me.id }, d));
        WB.notify(me.id, { type: "job", text: `Your post “${job.title}” is now live.`, link: "job-details.html?id=" + job.id });
        WB.db.save();
        localStorage.removeItem(DRAFT_KEY);
        WB.flash("Your post is live! Share the link to get applicants faster.");
      }
      location.href = "job-details.html?id=" + job.id;
    }, 500);
  };

  setBudgetType(budgetType); update();
})();
