/* Login and registration */
(function () {
  if (!WB.boot()) return;
  const { $, $$ } = WB;
  const next = WB.safeNext(WB.params().get("next"));

  // Carry the redirect target across login <-> register links
  if (WB.params().get("next")) {
    $$("#register-link, #login-link").forEach((a) => (a.href += "?next=" + encodeURIComponent(next)));
  }

  // Show / hide password
  $$(".toggle-pw").forEach((b) => (b.onclick = () => {
    const input = b.parentElement.querySelector("input");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    b.setAttribute("aria-pressed", show);
    b.setAttribute("aria-label", show ? "Hide password" : "Show password");
    b.querySelector("i").className = show ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
  }));

  /* ---------- Login ---------- */
  const login = $("#login-form");
  if (login) {
    const rules = {
      email: (v) => (!v ? "Enter your email address." : !WB.isEmail(v) ? "That doesn't look like an email address (e.g. name@example.com)." : ""),
      password: (v) => (!v ? "Enter your password." : ""),
    };
    WB.liveValidate(login, rules);
    $("#fill-demo").onclick = () => {
      login.email.value = "demo@workbridge.com"; login.password.value = "demo1234";
      $$(".field", login).forEach((f) => f.classList.remove("invalid"));
      login.querySelector("[type=submit]").focus();
    };
    $("#forgot").onclick = (e) => {
      e.preventDefault();
      WB.toast("Password reset needs a server. For the demo, use the demo account or create a new one.", "info");
    };
    login.onsubmit = (e) => {
      e.preventDefault();
      if (!WB.validate(login, rules)) return;
      const btn = login.querySelector("[type=submit]"); btn.classList.add("is-loading");
      setTimeout(() => {
        const r = WB.auth.login(login.email.value, login.password.value);
        btn.classList.remove("is-loading");
        if (!r.ok) { WB.setError(login.elements[r.field], r.error); login.elements[r.field].focus(); return; }
        WB.flash(`Welcome back, ${r.user.name.split(" ")[0]}!`);
        location.href = next;
      }, 400);
    };
  }

  /* ---------- Register ---------- */
  const reg = $("#register-form");
  if (reg) {
    $("#location").insertAdjacentHTML("beforeend", WB.CITIES.filter((c) => c !== "Remote").map((c) => `<option>${c}</option>`).join(""));

    function strength(pw) {
      let s = 0;
      if (pw.length >= 8) s++;
      if (pw.length >= 12) s++;
      if (/[a-z]/i.test(pw) && /\d/.test(pw)) s++;
      if (/[^a-z0-9]/i.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) s++;
      return s;
    }
    reg.password.addEventListener("input", () => {
      const s = strength(reg.password.value);
      const map = [["0%", "transparent", ""], ["25%", "#d92d20", "Weak"], ["50%", "#c27803", "Fair"], ["75%", "#1c7ed6", "Good"], ["100%", "#0e9f6e", "Strong"]];
      const [w, c, l] = reg.password.value ? map[Math.max(1, s)] : map[0];
      $("#pw-bar").style.width = w; $("#pw-bar").style.background = c;
      $("#pw-label").textContent = l ? "Strength: " + l : "";
    });

    const rules = {
      name: (v) => (v.length < 3 ? "Enter your full name (at least 3 characters)." : ""),
      email: (v) => (!v ? "Enter your email address." : !WB.isEmail(v) ? "That doesn't look like an email address (e.g. name@example.com)." : ""),
      phone: (v) => (v && !WB.isPhone(v) ? "Enter a Bangladeshi mobile number, e.g. 01712-345678." : ""),
      password: (v) => (v.length < 8 ? "Use at least 8 characters." : !(/[a-z]/i.test(v) && /\d/.test(v)) ? "Include at least one letter and one number." : ""),
      terms: () => (!reg.terms.checked ? "Please accept the terms to continue." : ""),
    };
    WB.liveValidate(reg, rules);
    reg.terms.addEventListener("change", () => WB.setError(reg.terms, rules.terms()));

    reg.onsubmit = (e) => {
      e.preventDefault();
      if (!WB.validate(reg, rules)) return;
      const btn = reg.querySelector("[type=submit]"); btn.classList.add("is-loading");
      setTimeout(() => {
        const r = WB.auth.register({
          name: reg.name.value, email: reg.email.value, phone: reg.phone.value.trim(), password: reg.password.value,
          role: reg.querySelector("input[name=role]:checked").value, location: reg.location.value,
        });
        btn.classList.remove("is-loading");
        if (!r.ok) { WB.setError(reg.elements[r.field], r.error); reg.elements[r.field].focus(); return; }
        WB.flash(`Welcome to WorkBridge, ${r.user.name.split(" ")[0]}! Let's set up your profile.`);
        location.href = WB.params().get("next") ? next : (r.user.role === "employer" ? "post-job.html" : "profile.html");
      }, 500);
    };
  }
})();
