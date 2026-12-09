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
      // Home page collages (cover and section backgrounds) fill their whole box, edge to edge, without
      // cropping anything: pieces keep their size relative to each other (scale k), and their positions
      // spread out to the box. A piece touching an edge of the canvas stays on that edge; the others keep
      // their relative place. Edit mode uses this same rule, so you see what visitors see.
      // Scrapbook collages are long scrolling pages: they simply fit the width.
      const bar = document.querySelector('.bar')?.offsetHeight || 0;
      const screenH = innerHeight - bar;
      const home = c.classList.contains('fill') || c.classList.contains('bg');
      if (!home) {
        const k = r.width / W;
        c.style.aspectRatio = `${W} / ${H}`;
        stage.style.transform = `scale(${k})`;
        c.style.setProperty('--k', k);
        return;
      }
      let boxH;
      if (c.classList.contains('bg')) boxH = c.parentElement.getBoundingClientRect().height;
      else {
        boxH = innerWidth < 700 ? Math.min(screenH, Math.max(r.width * H / W, r.width * 1.25)) : screenH;
        c.style.aspectRatio = ''; c.style.height = Math.round(boxH) + 'px';
      }
      const k = Math.min(r.width / W, Math.min(boxH, screenH) / H);
      const EW = r.width / k, EH = boxH / k; // the canvas stretched to the box, in canvas units
      stage.style.width = EW + 'px'; stage.style.height = EH + 'px';
      stage.style.transform = `scale(${k})`;
      stage.dataset.ew = EW; stage.dataset.eh = EH;
      const place = (pos, size, full, ext) => {
        const lo = pos <= 8, hi = pos + size >= full - 8;
        if (lo && hi) return [pos, size + ext - full, 1];          // spans the canvas: stretch with it
        if (lo) return [pos, size, 1];                             // pinned to the start edge
        if (hi) return [pos + ext - full, size, 1];                // pinned to the end edge
        return [(pos + size / 2) * ext / full - size / 2, size, ext / full]; // keeps its relative place
      };
      for (const pc of stage.querySelectorAll('.pc[data-b]')) {
        const [x, y, w, h] = pc.dataset.b.split(',').map(Number);
        const [nx, nw, fx] = place(x, w, W, EW), [ny, nh, fy] = place(y, h, H, EH);
        Object.assign(pc.style, { left: nx + 'px', top: ny + 'px', width: nw + 'px', height: nh + 'px' });
        pc.dataset.fx = fx; pc.dataset.fy = fy;
      }
      c.style.setProperty('--k', k);
      return;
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
