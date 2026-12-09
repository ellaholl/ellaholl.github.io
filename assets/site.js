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
      // Every collage is scaled by width only, exactly as in edit mode, so what you arrange
      // is what visitors see on any screen: nothing is cropped, the box grows to fit.
      const k = r.width / W, dx = 0, dy = 0;
      if (c.classList.contains('bg')) {
        // Section backgrounds: the section is at least one screen tall, and tall enough for the whole collage.
        c.parentElement.style.minHeight = `max(${Math.ceil(H * k)}px, var(--sec-min))`;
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
