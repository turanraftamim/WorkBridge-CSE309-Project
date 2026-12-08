/* Notifications: filter, mark read, delete; clicking one marks it read and follows its link. */
(async function () {
  if (!(await WB.boot())) return;
  const { $, $$, esc } = WB;
  let filter = "all";

  function render() {
    const all = WB.notifs.mine().filter((n) => !hidden.has(n.id));
    const unread = all.filter((n) => !n.read).length;
    $("#notif-sub").textContent = unread ? `You have ${unread} unread notification${unread > 1 ? "s" : ""}.` : "You're all caught up.";
    $("#mark-all").disabled = !unread;
    const list = filter === "unread" ? all.filter((n) => !n.read) : all;
    $("#notifs").innerHTML = list.map((n) => {
      const [icon, bg, fg] = WB.NOTIF_ICON[n.type] || WB.NOTIF_ICON.system;
      return `<div class="notif ${n.read ? "" : "unread"}">
        <span class="dot-ico" style="--c-bg:${bg};--c-fg:${fg}"><i class="fa-solid ${icon}" aria-hidden="true"></i></span>
        <div class="grow">
          ${n.link ? `<a href="${esc(n.link)}" data-open="${n.id}">${esc(n.text)}</a>` : `<span>${esc(n.text)}</span>`}
          <div class="subtle">${n.read ? "" : '<span class="sr-only">Unread. </span>'}${WB.timeAgo(n.createdAt)}</div>
        </div>
        <div class="actions">
          ${n.read ? "" : `<button class="icon-btn" type="button" data-read="${n.id}" aria-label="Mark as read" title="Mark as read"><i class="fa-solid fa-check"></i></button>`}
          <button class="icon-btn" type="button" data-del="${n.id}" aria-label="Delete notification" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
        </div>
      </div>`;
    }).join("") || `<div class="empty"><div class="ico"><i class="fa-regular fa-bell" aria-hidden="true"></i></div><h3>${filter === "unread" ? "No unread notifications" : "No notifications yet"}</h3><p>We'll let you know about new applicants, interview invites and messages.</p></div>`;
  }
  const hidden = new Set(); // deletions waiting for their undo window to pass
  const after = () => { render(); WB.refreshChrome(); };

  document.addEventListener("click", async (e) => {
    const f = e.target.closest("[data-nf]");
    if (f) { filter = f.dataset.nf; $$("[data-nf]").forEach((b) => b.setAttribute("aria-pressed", b === f)); render(); }
    const r = e.target.closest("[data-read]");
    if (r) { await WB.notifs.markRead(r.dataset.read); after(); }
    const o = e.target.closest("[data-open]");
    if (o) { e.preventDefault(); await WB.notifs.markRead(o.dataset.open); location.href = o.getAttribute("href"); }
    const d = e.target.closest("[data-del]");
    if (d) {
      const id = d.dataset.del;
      hidden.add(id); render();
      const timer = setTimeout(async () => { hidden.delete(id); await WB.notifs.remove(id); after(); }, 5000);
      WB.toast("Notification deleted.", "info", { action: { label: "Undo", onClick: () => { clearTimeout(timer); hidden.delete(id); render(); } } });
    }
  });
  $("#mark-all").onclick = async () => {
    try { await WB.notifs.markAll(); after(); WB.toast("All notifications marked as read."); }
    catch (err) { WB.toast(err.message, "error"); }
  };
  render();
})();
