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
      const W = +c.dataset.w, H = +c.dataset.h, min = +c.dataset.min || 0;
      const box = c.getBoundingClientRect().width;
      const k = Math.max(box / W, min);
      const dx = (box - W * k) / 2; // a minimum scale crops the sides evenly
      stage.style.transform = `translate(${dx}px,0) scale(${k})`;
      if (c.classList.contains('flow') && min) c.style.aspectRatio = `${box} / ${H * k}`;
      c.style.setProperty('--k', k);
      if (c.classList.contains('bg')) c.parentElement.style.minHeight = Math.round(H * k) + 'px';
    });
    const cover = document.querySelector('.cover');
    if (cover && big) {
      const h = cover.getBoundingClientRect().height;
      const small = innerWidth < 700;
      const ns = small ? 2.6 : Math.min(7, innerWidth / 205);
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
})();
