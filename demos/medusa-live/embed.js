// Shared by both pages: fit the note's iframe to the page, and follow the site's light/dark switch.
export function initEmbed() {
  if (window.parent !== window) {
    // The note matches this message to its iframe by e.source, so both demos can sit on one page.
    const post = () => window.parent.postMessage({ type: "medusa-demo-height", height: Math.ceil(document.querySelector(".app").getBoundingClientRect().bottom + scrollY) }, location.origin);
    new ResizeObserver(post).observe(document.body);
    post();
  }
  window.addEventListener("storage", e => { if (e.key === "theme" && e.newValue) document.documentElement.dataset.theme = e.newValue; });
}
