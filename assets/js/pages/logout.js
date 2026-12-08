/* Log the user out before rendering the header, so it shows the logged-out state. */
(function () {
  const u = WB.auth.user();
  WB.auth.logout();
  WB.boot();
  if (u) WB.$("#bye").textContent = `See you soon, ${u.name.split(" ")[0]}!`;
})();
