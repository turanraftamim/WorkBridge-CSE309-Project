/* Messaging: conversation list, thread, compose, simulated replies (no server on GitHub Pages). */
(function () {
  if (!WB.boot()) return;
  const { $, $$, esc } = WB;
  const me = WB.auth.user();
  const chat = $("#chat");
  let activeId = null;
  let query = "";

  // Deep links: ?to=userId&job=jobId starts/opens a chat, ?c=id opens one
  const p = WB.params();
  if (p.get("to") && p.get("to") !== me.id && WB.db.data.users.some((u) => u.id === p.get("to"))) {
    activeId = WB.chats.start(p.get("to"), p.get("job")).id;
  } else if (p.get("c")) activeId = p.get("c");
  else if (matchMedia("(min-width: 961px)").matches) activeId = WB.chats.mine()[0]?.id || null;

  function renderList() {
    const list = WB.chats.mine().filter((c) => WB.chats.other(c).name.toLowerCase().includes(query));
    $("#convos").innerHTML = list.map((c) => {
      const other = WB.chats.other(c);
      const last = c.messages[c.messages.length - 1];
      const unread = WB.chats.isUnread(c);
      return `<li><button class="convo ${unread ? "unread" : ""}" type="button" data-c="${c.id}" aria-current="${c.id === activeId}">
        ${WB.avatar(other.name)}
        <span class="grow"><span class="name"><span>${esc(other.name)}</span><small>${last ? WB.timeAgo(last.at) : ""}</small></span>
        <span class="preview">${last ? (last.from === me.id ? "You: " : "") + esc(last.text) : "<em>New conversation</em>"}</span></span>
        ${unread ? '<span class="unread-dot" aria-label="Unread"></span>' : ""}
      </button></li>`;
    }).join("") || `<li class="muted" style="padding:1rem">${query ? "No matches." : "No conversations yet. Message an employer from any job page."}</li>`;
  }

  function renderThread() {
    chat.classList.toggle("has-active", !!activeId);
    const c = WB.db.data.conversations.find((x) => x.id === activeId);
    if (!c) return;
    WB.chats.markRead(c);
    const other = WB.chats.other(c);
    const job = c.jobId && WB.jobs.get(c.jobId);
    let lastDay = "";
    const body = c.messages.map((m) => {
      const day = new Date(m.at).toDateString();
      const sep = day !== lastDay ? `<div class="subtle text-center" style="font-size:.78rem;margin:.5rem 0">${day === new Date().toDateString() ? "Today" : new Date(m.at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</div>` : "";
      lastDay = day;
      return sep + `<div class="bubble ${m.from === me.id ? "me" : "them"}">${esc(m.text)}<time datetime="${m.at}">${WB.clockTime(m.at)}</time></div>`;
    }).join("");

    $("#thread").innerHTML = `
      <div class="chat-head">
        <button class="icon-btn back" type="button" data-back aria-label="Back to conversations"><i class="fa-solid fa-arrow-left"></i></button>
        ${WB.avatar(other.name)}
        <div class="grow" style="min-width:0"><strong>${esc(other.name)}</strong>
          <div class="subtle" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${job ? `Re: <a href="job-details.html?id=${job.id}">${esc(job.title)}</a>` : esc(other.headline || "")}</div></div>
      </div>
      <div class="chat-body" id="chat-body" aria-live="polite">${body || `<div class="chat-empty"><p>Say hello to ${esc(other.name.split(" ")[0])}. Be clear about what you need and when.</p></div>`}</div>
      <form class="chat-compose" id="compose">
        <label class="sr-only" for="msg">Message ${esc(other.name)}</label>
        <input class="input" id="msg" autocomplete="off" maxlength="1000" placeholder="Write a message…">
        <button class="btn btn-primary" type="submit" aria-label="Send"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i><span class="hide-sm">Send</span></button>
      </form>`;
    const b = $("#chat-body"); b.scrollTop = b.scrollHeight;

    $("#compose").onsubmit = (e) => {
      e.preventDefault();
      const input = $("#msg");
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      WB.chats.send(c, text);
      input.value = "";
      renderThread(); renderList();
      $("#msg").focus();
      simulateReply(c);
    };
    WB.refreshChrome();
  }

  // Simulated replies so the demo feels alive
  const REPLIES = [
    "Thanks for your message! I'll get back to you shortly.",
    "Sounds good. When are you available?",
    "Got it 👍 Can you share a bit more detail?",
    "That works for me. Let's confirm tomorrow.",
    "Thank you! Could we talk on the phone this evening?",
  ];
  function simulateReply(c) {
    const other = WB.chats.other(c);
    setTimeout(() => {
      if (activeId === c.id) $("#chat-body")?.insertAdjacentHTML("beforeend", `<div class="typing" id="typing">${esc(other.name.split(" ")[0])} is typing…</div>`);
      const b = $("#chat-body"); if (b) b.scrollTop = b.scrollHeight;
    }, 700);
    setTimeout(() => {
      c.messages.push({ from: other.id, text: REPLIES[Math.floor(Math.random() * REPLIES.length)], at: new Date().toISOString() });
      WB.db.save();
      if (activeId === c.id) renderThread(); else WB.toast(`New message from ${other.name}`, "info");
      renderList();
    }, 2200);
  }

  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-c]");
    if (c) {
      activeId = c.dataset.c;
      history.replaceState(null, "", "messages.html?c=" + activeId);
      renderList(); renderThread();
      $("#msg")?.focus();
    }
    if (e.target.closest("[data-back]")) {
      activeId = null; chat.classList.remove("has-active");
      history.replaceState(null, "", "messages.html");
      renderList();
    }
  });
  $("#convo-search").addEventListener("input", (e) => { query = e.target.value.trim().toLowerCase(); renderList(); });

  renderList();
  if (activeId) renderThread();
})();
