/* Profile editor with completeness meter, skill suggestions and unsaved-change protection. */
(async function () {
  if (!(await WB.boot())) return;
  const { $, esc } = WB;
  const form = $("#profile-form");
  let me = WB.auth.user();
  let dirty = false;

  $("#location").insertAdjacentHTML("beforeend", WB.CITIES.filter((c) => c !== "Remote").map((c) => `<option>${c}</option>`).join(""));
  const SUGGEST = ["Electrical Wiring", "Plumbing", "AC Repair", "Painting", "Masonry", "Cleaning", "Driving", "Cooking", "Tutoring", "Graphic Design", "Web Development", "Data Entry", "Customer Service", "Tailoring"];

  const skills = WB.tagInput($("#skills"), me.skills || [], { onChange: () => { markDirty(); suggest(); summary(); } });

  function fill() {
    ["name", "email", "phone", "location", "role", "headline", "bio", "experience", "portfolio"].forEach((k) => (form.elements[k].value = me[k] || ""));
    skills.set(me.skills || []);
    $("#bio-count").textContent = form.bio.value.length;
  }
  function current() {
    const o = {};
    ["name", "email", "phone", "location", "role", "headline", "bio", "experience", "portfolio"].forEach((k) => (o[k] = form.elements[k].value.trim()));
    o.skills = skills.get();
    return o;
  }
  function suggest() {
    const have = skills.get().map((s) => s.toLowerCase());
    $("#skill-suggest").innerHTML = SUGGEST.filter((s) => !have.includes(s.toLowerCase())).slice(0, 6)
      .map((s) => `<button class="chip chip-toggle" type="button" data-add="${esc(s)}"><i class="fa-solid fa-plus" aria-hidden="true"></i> ${esc(s)}</button>`).join("");
  }
  function summary() {
    const draft = Object.assign({}, me, current());
    const pc = WB.profileCompletion(draft);
    $("#profile-summary").innerHTML = `
      <div class="flex wrap" style="gap:1.25rem">
        ${WB.avatar(draft.name || "?", "avatar-lg")}
        <div style="flex:1;min-width:200px">
          <h2 class="mb-0" style="font-size:1.3rem">${esc(draft.name || "Your name")} ${me.verified ? '<i class="fa-solid fa-circle-check" style="color:var(--brand-500);font-size:1rem" title="Verified" aria-label="Verified"></i>' : ""}</h2>
          <div class="muted">${esc(draft.headline || "Add a headline so people know what you do")}</div>
          <div class="subtle"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ${esc(draft.location || "No city set")} · Member since ${new Date(me.createdAt).getFullYear()}</div>
        </div>
        <div style="min-width:220px;flex:1">
          <div class="flex between"><strong>Profile strength</strong><strong>${pc.pct}%</strong></div>
          <div class="progress mt-1" role="progressbar" aria-label="Profile strength" aria-valuenow="${pc.pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pc.pct}%"></span></div>
          <div class="subtle mt-1">${pc.items.filter((i) => !i.done).map((i) => i.label).slice(0, 2).join(" · ") || "Looking great!"}</div>
        </div>
      </div>`;
  }
  function markDirty() {
    dirty = true;
    $("#dirty-note").innerHTML = '<i class="fa-solid fa-circle" style="color:var(--warn-500);font-size:.5rem;vertical-align:middle" aria-hidden="true"></i> Unsaved changes';
  }

  const rules = {
    name: (v) => (v.length < 3 ? "Enter your full name." : ""),
    email: (v) => (!WB.isEmail(v) ? "Enter a valid email address." : WB.db.data.users.some((u) => u.id !== me.id && (u.email || "").toLowerCase() === v.toLowerCase()) ? "Another account already uses this email." : ""),
    phone: (v) => (v && !WB.isPhone(v) ? "Enter a Bangladeshi mobile number, e.g. 01712-345678." : ""),
    portfolio: (v) => (v && !/^https?:\/\/\S+\.\S+/.test(v) ? "Links must start with https://" : ""),
  };
  WB.liveValidate(form, rules);

  form.addEventListener("input", (e) => {
    if (e.target.id === "bio") $("#bio-count").textContent = e.target.value.length;
    if (e.target.id !== "skills-input") { markDirty(); summary(); }
  });
  form.addEventListener("change", () => summary());
  $("#skill-suggest").addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]"); if (!b) return;
    skills.set([...skills.get(), b.dataset.add]); markDirty(); suggest(); summary();
  });
  form.addEventListener("reset", (e) => {
    e.preventDefault(); fill(); suggest(); summary(); dirty = false; $("#dirty-note").textContent = "";
    document.querySelectorAll(".field.invalid").forEach((f) => f.classList.remove("invalid"));
    WB.toast("Changes undone.", "info");
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!WB.validate(form, rules)) return;
    const btn = form.querySelector("[type=submit]"); btn.classList.add("is-loading");
    const r = await WB.auth.updateUser(current());
    btn.classList.remove("is-loading");
    if (!r.ok) { WB.formError(form, r); return; }
    me = r.user;
    dirty = false; $("#dirty-note").textContent = "Saved ✓";
    summary(); WB.refreshChrome();
    WB.toast("Profile saved.");
  };
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  fill(); suggest(); summary();
  // Deep link from the dashboard checklist, e.g. profile.html#bio
  if (location.hash) {
    const el = document.getElementById(location.hash.slice(1) === "skills" ? "skills-input" : location.hash.slice(1));
    if (el) setTimeout(() => { el.scrollIntoView({ block: "center" }); el.focus(); }, 100);
  }
})();
