/* Highlight the current section in the table of contents while scrolling. */
(async function () {
  if (!(await WB.boot())) return;
  const links = WB.$$(".toc a");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-20% 0px -70% 0px" });
  WB.$$(".legal h2[id]").forEach((h) => io.observe(h));
})();
