/* Home page */
(async function () {
  if (!(await WB.boot())) return;
  const { $, $$, esc } = WB;

  // Locations in hero search
  $("#hero-loc").insertAdjacentHTML("beforeend", WB.CITIES.map((c) => `<option>${c}</option>`).join(""));

  // Category tiles with live counts
  const active = WB.jobs.active();
  $("#cat-grid").innerHTML = WB.CATEGORIES.map((c) => {
    const n = active.filter((j) => j.category === c.id).length;
    return `<a class="cat-tile" href="search.html?cat=${c.id}" style="--c-bg:${c.bg};--c-fg:${c.fg}">
      <span class="ico"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></span>
      <span><strong>${esc(c.name)}</strong><small>${n} open ${n === 1 ? "post" : "posts"}</small></span></a>`;
  }).join("");

  // Latest jobs (hiring posts only)
  const latest = active.filter((j) => j.kind === "job").sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);
  $("#latest-jobs").innerHTML = latest.map((j) => WB.jobCard(j)).join("");

  // Role tabs (keyboard accessible)
  const tabs = $$("[role=tab]");
  const cta = $("#how-cta");
  function select(tab) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
      $("#" + t.getAttribute("aria-controls")).hidden = !on;
    });
    const employer = tab.id === "tab-employer";
    cta.textContent = employer ? "Post your first job" : "Create your free profile";
    cta.href = employer ? "post-job.html" : (WB.auth.user() ? "profile.html" : "register.html");
  }
  tabs.forEach((t, i) => {
    t.onclick = () => select(t);
    t.onkeydown = (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
        n.focus(); select(n);
      }
    };
  });

  // Logged-in users get a more relevant CTA
  if (WB.auth.user()) {
    const p = $("[data-cta-primary]");
    p.textContent = "Go to dashboard"; p.href = "dashboard.html";
    cta.textContent = "Complete your profile"; cta.href = "profile.html";
  }
})();
