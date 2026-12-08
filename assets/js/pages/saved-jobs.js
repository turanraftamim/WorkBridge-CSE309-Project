/* Saved jobs list; un-saving removes the card with an undo option. */
(async function () {
  if (!(await WB.boot())) return;
  const { $ } = WB;
  const me = WB.auth.user();

  function render() {
    const ids = WB.db.data.saved[me.id] || [];
    const list = ids.map((id) => WB.jobs.get(id)).filter(Boolean);
    const closed = list.filter((j) => j.status !== "active");
    $("#saved-sub").textContent = list.length ? `${list.length} saved ${list.length === 1 ? "post" : "posts"}. Apply before they close!` : "Jobs you bookmarked to look at later.";
    $("#clear-closed").classList.toggle("hidden", !closed.length);
    $("#saved").innerHTML = list.length ? list.map((j) => WB.jobCard(j)).join("") : `
      <div class="empty"><div class="ico"><i class="fa-regular fa-bookmark" aria-hidden="true"></i></div>
        <h3>No saved jobs yet</h3>
        <p>Tap the <i class="fa-regular fa-bookmark" aria-hidden="true"></i> bookmark on any job to keep it here for later.</p>
        <a class="btn btn-primary" href="search.html">Browse jobs</a></div>`;
  }
  document.addEventListener("wb:saved-changed", render);
  $("#clear-closed").onclick = async () => {
    const closed = (WB.db.data.saved[me.id] || []).filter((id) => WB.jobs.get(id)?.status !== "active");
    try { for (const id of closed) await WB.jobs.toggleSave(id); WB.toast("Closed posts removed.", "info"); }
    catch (err) { WB.toast(err.message, "error"); }
    render();
  };
  render();
})();
