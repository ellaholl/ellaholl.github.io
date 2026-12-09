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
      // Home page collages (cover and section backgrounds) are scaled to fit the screen both ways,
      // never cropped: as wide as the window allows, but never taller than the space under the top bar.
      // Edit mode uses this same rule, so what you arrange is exactly what visitors see.
      // Scrapbook collages are long scrolling pages, so they only fit the width.
      const screenH = innerHeight - (document.querySelector('.bar')?.offsetHeight || 0);
      const home = c.classList.contains('fill') || c.classList.contains('bg');
      const k = home ? Math.min(r.width / W, screenH / H) : r.width / W;
      const dx = (r.width - W * k) / 2, dy = 0;
      if (c.classList.contains('bg')) {
        c.parentElement.style.minHeight = `max(${Math.ceil(H * k)}px, var(--sec-min))`;
      } else if (home) {
        c.style.aspectRatio = '';
        c.style.height = Math.ceil(H * k) + 'px';
      } else {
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
      // On the cover the name starts inside the collage, which may sit centred with margins on wide screens.
      const st = cover.querySelector('.stage')?.getBoundingClientRect();
      doc.style.setProperty('--nx0', Math.max(small ? 16 : 40, (st ? st.left : 0) + 40 * (st ? st.width / 1440 : 1)) + 'px');
      // Start the big name at the bottom of the cover, or of the screen if the cover is taller than it.
      const bottom = Math.min(cover.offsetTop + h, innerHeight);
      doc.style.setProperty('--ny', Math.max(bottom - 24 * 1.2 * ns - 40, 90) + 'px');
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
