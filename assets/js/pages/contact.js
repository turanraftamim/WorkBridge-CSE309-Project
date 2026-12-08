/* Help & contact: live FAQ search and a validated contact form. */
(async function () {
  if (!(await WB.boot())) return;
  const { $, $$ } = WB;
  const form = $("#contact-form");

  // Prefill for logged-in users
  const me = WB.auth.user();
  if (me) { form.name.value = me.name; form.email.value = me.email; }

  // FAQ filter
  $("#faq-search").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    let shown = 0;
    $$("#faq details").forEach((d) => {
      const match = !q || d.textContent.toLowerCase().includes(q);
      d.hidden = !match; if (match) shown++;
      d.open = !!q && match && shown <= 2;
    });
    $("#faq-empty").classList.toggle("hidden", shown > 0);
  });

  $("#c-msg").addEventListener("input", (e) => ($("#c-count").textContent = e.target.value.length));
  const rules = {
    name: (v) => (v.length < 2 ? "Enter your name." : ""),
    email: (v) => (!WB.isEmail(v) ? "Enter a valid email so we can reply." : ""),
    subject: (v) => (!v ? "Choose a topic." : ""),
    message: (v) => (v.length < 20 ? `Please give a little more detail (at least 20 characters, ${v.length} so far).` : ""),
  };
  WB.liveValidate(form, rules);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!WB.validate(form, rules)) return;
    const btn = form.querySelector("[type=submit]"); btn.classList.add("is-loading");
    let ref;
    try {
      ref = await WB.contact.send({ name: form.name.value.trim(), email: form.email.value.trim(), subject: form.subject.value, message: form.message.value.trim() });
    } catch (err) { btn.classList.remove("is-loading"); WB.formError(form, err); return; }
    const email = form.email.value;
    $("#contact-card").innerHTML = `<div class="text-center" style="padding:1.5rem 0">
      <div class="empty" style="border:0;padding:0;background:none"><div class="ico" style="background:var(--accent-50);color:var(--accent-500)"><i class="fa-solid fa-circle-check" aria-hidden="true"></i></div>
      <h2 style="font-size:1.3rem" tabindex="-1" id="sent-title">Message sent — thank you!</h2>
      <p>Your reference number is <strong>${WB.esc(ref)}</strong>. We'll reply to <strong>${WB.esc(email)}</strong> within 24 hours.</p>
      <a class="btn" href="index.html">Back to home</a></div></div>`;
    $("#sent-title").focus();
  };
})();
