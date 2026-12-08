/* Settings: theme, auto-saving preference switches, password change, reset and account deletion. */
(function () {
  if (!WB.boot()) return;
  const { $, $$ } = WB;
  const me = WB.auth.user();
  me.prefs = me.prefs || {};

  // Theme
  const theme = document.documentElement.getAttribute("data-theme") || "light";
  $$("input[name=theme]").forEach((r) => {
    r.checked = r.value === theme;
    r.onchange = () => { WB.setTheme(r.value); WB.refreshChrome(); WB.toast(`${r.value === "dark" ? "Dark" : "Light"} mode on.`); };
  });

  // Preference switches save instantly
  $$("[data-pref]").forEach((i) => {
    i.checked = !!me.prefs[i.dataset.pref];
    i.onchange = () => {
      me.prefs[i.dataset.pref] = i.checked; WB.db.save();
      const label = i.closest("label").querySelector("strong").textContent;
      WB.toast(`${label}: ${i.checked ? "on" : "off"}`);
    };
  });

  // Password
  const form = $("#pw-form");
  const rules = {
    current: (v) => (!v ? "Enter your current password." : ""),
    newpw: (v) => (v.length < 8 ? "Use at least 8 characters." : !(/[a-z]/i.test(v) && /\d/.test(v)) ? "Include at least one letter and one number." : ""),
    confirmpw: (v, f) => (v !== f.newpw.value ? "Passwords don't match." : ""),
  };
  WB.liveValidate(form, rules);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!WB.validate(form, rules)) return;
    if (!WB.auth.changePassword(form.current.value, form.newpw.value)) {
      WB.setError(form.current, "That's not your current password."); form.current.focus(); return;
    }
    form.reset();
    WB.toast("Password updated.");
  };

  $("#reset-data").onclick = async () => {
    const ok = await WB.confirm({ title: "Reset all demo data?", text: "Every account, post, message and application created in this browser will be replaced with the original sample data.", confirmLabel: "Reset data", danger: true });
    if (!ok) return;
    WB.db.reset(); WB.auth.logout();
    WB.flash("Demo data restored. Log in with demo@workbridge.com / demo1234.", "info");
    location.href = "login.html";
  };

  $("#delete-account").onclick = async () => {
    const ok = await WB.confirm({ title: "Delete your account?", text: "Your profile, posts, applications and messages will be permanently deleted. This can't be undone.", confirmLabel: "Delete my account", danger: true });
    if (!ok) return;
    const d = WB.db.data;
    d.jobs.filter((j) => j.ownerId === me.id).forEach((j) => WB.jobs.remove(j.id));
    d.users = d.users.filter((u) => u.id !== me.id);
    d.applications = d.applications.filter((a) => a.userId !== me.id);
    d.conversations = d.conversations.filter((c) => !c.members.includes(me.id));
    d.notifications = d.notifications.filter((n) => n.userId !== me.id);
    delete d.saved[me.id];
    WB.db.save(); WB.auth.logout();
    WB.flash("Your account was deleted.", "info");
    location.href = "index.html";
  };
})();
