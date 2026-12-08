/* Search page: filters synced to the URL so results can be shared and bookmarked. */
(async function () {
  if (!(await WB.boot())) return;
  const { $, $$, esc } = WB;
  const PER_PAGE = 6;

  // Build filter controls
  $("#loc").insertAdjacentHTML("beforeend", WB.CITIES.map((c) => `<option>${c}</option>`).join(""));
  $("#cat-filters").innerHTML = WB.CATEGORIES.map((c) => `<label class="check"><input type="checkbox" name="cat" value="${c.id}"> <span>${esc(c.name)}</span></label>`).join("");
  $("#type-filters").innerHTML = WB.JOB_TYPES.map((t) => `<label class="check"><input type="checkbox" name="type" value="${t}"> <span>${t}</span></label>`).join("");

  // State from URL
  const p = WB.params();
  const state = {
    q: p.get("q") || "",
    loc: p.get("loc") || "",
    kind: p.get("kind") || "",
    cats: p.getAll("cat"),
    types: p.getAll("type"),
    urgent: p.get("urgent") === "1",
    remote: p.get("remote") === "1",
    budget: Number(p.get("budget") || 0),
    sort: p.get("sort") || "newest",
    page: Number(p.get("page") || 1),
  };

  function syncControls() {
    $("#q").value = state.q;
    $("#loc").value = state.loc;
    $$("#kind-chips [data-kind]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === state.kind));
    $$("input[name=cat]").forEach((i) => (i.checked = state.cats.includes(i.value)));
    $$("input[name=type]").forEach((i) => (i.checked = state.types.includes(i.value)));
    $("#f-urgent").checked = state.urgent;
    $("#f-remote").checked = state.remote;
    $("#f-budget").value = String(state.budget);
    $("#sort").value = state.sort;
  }

  function writeUrl() {
    const u = new URLSearchParams();
    if (state.q) u.set("q", state.q);
    if (state.loc) u.set("loc", state.loc);
    if (state.kind) u.set("kind", state.kind);
    state.cats.forEach((c) => u.append("cat", c));
    state.types.forEach((t) => u.append("type", t));
    if (state.urgent) u.set("urgent", "1");
    if (state.remote) u.set("remote", "1");
    if (state.budget) u.set("budget", state.budget);
    if (state.sort !== "newest") u.set("sort", state.sort);
    if (state.page > 1) u.set("page", state.page);
    history.replaceState(null, "", "search.html" + (u.toString() ? "?" + u : ""));
  }

  function filtered() {
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    let list = WB.jobs.active().filter((j) => {
      if (state.kind && j.kind !== state.kind) return false;
      if (state.loc && j.location !== state.loc) return false;
      if (state.cats.length && !state.cats.includes(j.category)) return false;
      if (state.types.length && !state.types.includes(j.jobType)) return false;
      if (state.urgent && !j.urgent) return false;
      if (state.remote && !j.remote) return false;
      if (state.budget && Math.max(j.budgetMin || 0, j.budgetMax || 0) < state.budget) return false;
      if (words.length) {
        const hay = [j.title, j.description, j.skills.join(" "), WB.userById(j.ownerId).name, WB.catById(j.category).name, j.location, j.area].join(" ").toLowerCase();
        // Accept simple plural/role forms: "plumber" matches "plumbing"
        return words.every((w) => hay.includes(w) || hay.includes(w.replace(/(er|ers|s)$/, "")));
      }
      return true;
    });
    const top = (j) => Math.max(j.budgetMin || 0, j.budgetMax || 0);
    const sorters = {
      newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      "budget-high": (a, b) => top(b) - top(a),
      "budget-low": (a, b) => (a.budgetMin || 0) - (b.budgetMin || 0),
      popular: (a, b) => (b.views || 0) - (a.views || 0),
    };
    return list.sort(sorters[state.sort] || sorters.newest);
  }

  function activeChips() {
    const chips = [];
    if (state.q) chips.push(["q", `“${state.q}”`]);
    if (state.loc) chips.push(["loc", state.loc]);
    if (state.kind) chips.push(["kind", state.kind === "job" ? "Jobs only" : "Services only"]);
    state.cats.forEach((c) => chips.push(["cat:" + c, WB.catById(c).name]));
    state.types.forEach((t) => chips.push(["type:" + t, t]));
    if (state.urgent) chips.push(["urgent", "Urgent"]);
    if (state.remote) chips.push(["remote", "Remote"]);
    if (state.budget) chips.push(["budget", WB.money(state.budget) + "+"]);
    $("#active-filters").innerHTML = chips.map(([k, l]) => `<span class="chip">${esc(l)}<button type="button" data-remove="${esc(k)}" aria-label="Remove filter ${esc(l)}"><i class="fa-solid fa-xmark"></i></button></span>`).join("");
    const n = chips.length;
    const fc = $("#filter-count");
    fc.textContent = n; fc.classList.toggle("hidden", !n);
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    state.page = Math.min(Math.max(1, state.page), pages);
    const slice = list.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);

    $("#results-count").innerHTML = list.length
      ? `<strong>${list.length}</strong> ${list.length === 1 ? "result" : "results"}${state.loc ? " in " + esc(state.loc) : ""}`
      : "No results";
    $("#show-results").textContent = `Show ${list.length} ${list.length === 1 ? "result" : "results"}`;

    $("#results").innerHTML = slice.length ? slice.map((j) => WB.jobCard(j)).join("") : `
      <div class="empty">
        <div class="ico"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></div>
        <h3>No posts match your filters</h3>
        <p>Try removing a filter, searching a nearby city, or using a broader keyword like “repair”.</p>
        <div class="btn-group" style="justify-content:center">
          <button class="btn btn-primary" type="button" data-clear>Clear all filters</button>
          <a class="btn" href="post-job.html">Post what you need</a>
        </div>
      </div>`;

    // Pagination
    const pg = $("#pagination");
    if (pages <= 1) pg.innerHTML = "";
    else {
      let html = `<button type="button" data-page="${state.page - 1}" ${state.page === 1 ? "disabled" : ""} aria-label="Previous page"><i class="fa-solid fa-chevron-left"></i></button>`;
      for (let i = 1; i <= pages; i++) html += `<button type="button" data-page="${i}" ${i === state.page ? 'aria-current="page"' : ""} aria-label="Page ${i}">${i}</button>`;
      html += `<button type="button" data-page="${state.page + 1}" ${state.page === pages ? "disabled" : ""} aria-label="Next page"><i class="fa-solid fa-chevron-right"></i></button>`;
      pg.innerHTML = html;
    }
    activeChips();
    writeUrl();
  }

  function update(patch, keepPage) {
    Object.assign(state, patch);
    if (!keepPage) state.page = 1;
    syncControls(); render();
  }
  function clearAll() { update({ q: "", loc: "", kind: "", cats: [], types: [], urgent: false, remote: false, budget: 0 }); }

  // Events
  $("#search-form").onsubmit = (e) => { e.preventDefault(); update({ q: $("#q").value.trim(), loc: $("#loc").value }); };
  $("#loc").onchange = () => update({ loc: $("#loc").value });
  let t; $("#q").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => update({ q: $("#q").value.trim() }), 300); });
  $$("#kind-chips [data-kind]").forEach((b) => (b.onclick = () => update({ kind: b.dataset.kind })));
  $("#cat-filters").onchange = () => update({ cats: $$("input[name=cat]:checked").map((i) => i.value) });
  $("#type-filters").onchange = () => update({ types: $$("input[name=type]:checked").map((i) => i.value) });
  $("#f-urgent").onchange = (e) => update({ urgent: e.target.checked });
  $("#f-remote").onchange = (e) => update({ remote: e.target.checked });
  $("#f-budget").onchange = (e) => update({ budget: Number(e.target.value) });
  $("#sort").onchange = (e) => update({ sort: e.target.value });
  $("#clear-filters").onclick = clearAll;
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-clear]")) clearAll();
    const r = e.target.closest("[data-remove]");
    if (r) {
      const [k, v] = r.dataset.remove.split(":");
      if (k === "cat") update({ cats: state.cats.filter((c) => c !== v) });
      else if (k === "type") update({ types: state.types.filter((c) => c !== v) });
      else update({ [k]: k === "budget" ? 0 : (k === "urgent" || k === "remote") ? false : "" });
    }
    const pb = e.target.closest("[data-page]");
    if (pb && !pb.disabled) { update({ page: Number(pb.dataset.page) }, true); $("#results-count").scrollIntoView({ behavior: "smooth", block: "center" }); }
  });

  // Mobile filter drawer
  const panel = $("#filters"), scrim = $("#filters-scrim"), opener = $("#open-filters");
  const setOpen = (o) => {
    panel.classList.toggle("open", o); scrim.classList.toggle("open", o); opener.setAttribute("aria-expanded", o);
    document.body.style.overflow = o ? "hidden" : "";
    if (o) panel.querySelector("button, input").focus(); else opener.focus();
  };
  opener.onclick = () => setOpen(true);
  $$("[data-close-filters]").forEach((b) => (b.onclick = () => setOpen(false)));
  scrim.onclick = () => setOpen(false);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && panel.classList.contains("open")) setOpen(false); });

  document.addEventListener("wb:saved-changed", () => {});
  syncControls(); render();
})();
