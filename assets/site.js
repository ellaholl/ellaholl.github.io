// Scales each collage's fixed-size stage to fit its box, and positions the big cover name.
(function () {
  const doc = document.documentElement;
  doc.classList.add('js');
  const big = document.querySelector('.big-name');
  if (big && CSS.supports('animation-timeline: scroll()')) document.body.classList.add('has-big');

  function fit() {
    document.querySelectorAll('.collage').forEach(c => {
      const stage = c.querySelector('.stage');
      if (!stage) return;
      if (c.classList.contains('stack-mobile') && matchMedia('(max-width: 700px)').matches) { stage.style.transform = ''; return; }
      const W = +c.dataset.w, H = +c.dataset.h;
      const r = c.getBoundingClientRect();
      let k, dx = 0, dy = 0;
      const editing = document.body.classList.contains('edit-on');
      if (c.classList.contains('fill') && !editing) {
        c.style.aspectRatio = '';
        // Cover: fill the screen-sized box, cropping the overflow evenly (like a background photo).
        k = Math.max(r.width / W, r.height / H);
        dx = (r.width - W * k) / 2; dy = (r.height - H * k) / 2;
      } else if (c.classList.contains('bg')) {
        // Section backgrounds: fit inside the section, which is at least one screen tall.
        const sec = c.parentElement.getBoundingClientRect();
        k = Math.min(r.width / W, sec.height / H, 1.25);
        dx = (r.width - W * k) / 2;
      } else {
        k = r.width / W;
        c.style.aspectRatio = `${W} / ${H}`;
      }
      stage.style.transform = `translate(${dx}px,${dy}px) scale(${k})`;
      c.style.setProperty('--k', k);
    });
    const cover = document.querySelector('.cover');
    if (cover && big) {
      const h = cover.getBoundingClientRect().height;
      const small = innerWidth < 700;
      const ns = Math.max(2, Math.min(small ? 2.6 : 7, innerWidth / 205, h / 130));
      doc.style.setProperty('--coverH', h + 'px');
      doc.style.setProperty('--ns', ns);
      doc.style.setProperty('--nx', (small ? 16 : 40) + 'px');
      doc.style.setProperty('--ny', Math.max(cover.offsetTop + h - 24 * 1.2 * ns - 40, 90) + 'px');
    }
  }
  fit();
  addEventListener('resize', fit);
  addEventListener('load', fit);
  window.__fitCollages = fit;

  // Scrapbook timeline: light up the chapter you are looking at.
  const rail = document.querySelector('.tl-rail');
  if (rail && 'IntersectionObserver' in window) {
    const links = new Map([...rail.querySelectorAll('a[href^="#ev-"]')].map(a => [a.getAttribute('href').slice(4), a]));
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) {
        links.forEach(a => a.classList.remove('on'));
        const a = links.get(e.target.dataset.ev);
        if (a) { a.classList.add('on'); rail.scrollTo({ left: a.offsetLeft - rail.clientWidth / 2, top: a.offsetTop - rail.clientHeight / 2, behavior: 'smooth' }); }
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('.tl-ev').forEach(s => io.observe(s));
  }
})();
