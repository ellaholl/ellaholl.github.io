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
      const W = +c.dataset.w, H = +c.dataset.h;
      const r = c.getBoundingClientRect();
      // Home page collages (cover and section backgrounds) fill their whole box, edge to edge, without
      // cropping anything: pieces keep their size relative to each other (scale k), and their positions
      // spread out to the box. A piece touching an edge of the canvas stays on that edge; the others keep
      // their relative place. Edit mode uses this same rule, so you see what visitors see.
      // Other collages simply fit the width.
      const bar = document.querySelector('.bar')?.offsetHeight || 0;
      const screenH = innerHeight - bar;
      const home = c.classList.contains('fill') || c.classList.contains('bg');
      const editing = document.body.classList.contains('edit-on');
      if (!home) {
        const k = r.width / W;
        c.style.aspectRatio = `${W} / ${H}`;
        stage.style.transform = `scale(${k})`;
        c.style.setProperty('--k', k);
        return;
      }
      // Lay the collage out for the live page: the full window width (edit mode's side panel
      // narrows the page, so it is left out) and the height under the top bar. In edit mode the
      // finished layout is then shrunk as a whole to fit beside the panel: an exact, smaller copy.
      const liveW = c.classList.contains('bg') ? document.documentElement.clientWidth : (editing ? document.documentElement.clientWidth : r.width);
      let liveH;
      if (c.classList.contains('bg')) {
        // the section's live height: one screen at least, or its content measured at the live width
        const inner = c.parentElement.querySelector('.sec-in');
        let contentH = 0;
        if (inner) {
          if (editing) inner.style.width = Math.min(liveW, 1344) + 'px';
          contentH = inner.offsetHeight;
          inner.style.width = '';
        }
        liveH = Math.max(liveW >= 700 ? screenH : 0, contentH, 1);
      }
      else liveH = liveW < 700 ? Math.min(screenH, Math.max(liveW * H / W, liveW * 1.25)) : screenH;
      const kLive = Math.min(liveW / W, Math.min(liveH, screenH) / H);
      const EW = liveW / kLive, EH = liveH / kLive;              // the canvas stretched to the live box, in canvas units
      const k = r.width / EW;                                     // equals kLive on the live page
      if (!c.classList.contains('bg')) { c.style.aspectRatio = ''; c.style.height = Math.round(EH * k) + 'px'; }
      else if (editing) { c.parentElement.style.minHeight = '0'; c.parentElement.style.height = Math.round(EH * k) + 'px'; }
      else { c.parentElement.style.minHeight = ''; c.parentElement.style.height = ''; }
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
})();

// ---------- filters: creative by medium, notes by topic (also from #photography, #data, … in the address) ----------
(function () {
  const chips = document.querySelectorAll('.f-chip');
  if (!chips.length) return;
  const apply = f => {
    chips.forEach(c => c.classList.toggle('on', c.dataset.f === f));
    document.querySelectorAll('[data-medium]').forEach(w => { w.hidden = f !== 'all' && w.dataset.medium !== f; });
    document.querySelectorAll('.cr-year').forEach(y => { y.hidden = !y.querySelector('[data-medium]:not([hidden])'); });
  };
  chips.forEach(c => c.addEventListener('click', () => { apply(c.dataset.f); history.replaceState(null, '', c.dataset.f === 'all' ? location.pathname : '#' + c.dataset.f); }));
  const fromHash = () => { const h = location.hash.slice(1); apply([...chips].some(c => c.dataset.f === h) ? h : 'all'); };
  addEventListener('hashchange', fromHash); fromHash();
})();

// ---------- full-screen view for diagrams and images: scroll or pinch to zoom, drag to pan, Esc to close ----------
(function () {
  function open(src) {
    const isImg = src.tagName === 'IMG';
    const content = isImg ? Object.assign(new Image(), { src: src.currentSrc || src.src, alt: src.alt }) : src.querySelector('svg')?.cloneNode(true);
    if (!content) return;
    const box = document.createElement('div');
    box.className = 'zoom' + (document.body.classList.contains('paper') ? ' paper-zoom' : '');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Full screen view');
    const inner = document.createElement('div'); inner.className = 'zoom-inner'; inner.append(content);
    const bar = document.createElement('div'); bar.className = 'zoom-bar';
    const tip = document.createElement('div'); tip.className = 'zoom-tip'; tip.textContent = 'scroll to zoom · drag to move · Esc to close';
    let k = 1, x = 0, y = 0;
    const set = () => { inner.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
    const fit = () => {
      const w = isImg ? content.naturalWidth : (content.viewBox?.baseVal?.width || content.getBoundingClientRect().width);
      const h = isImg ? content.naturalHeight : (content.viewBox?.baseVal?.height || content.getBoundingClientRect().height);
      if (!isImg) { content.setAttribute('width', w); content.setAttribute('height', h); content.style.maxWidth = 'none'; }
      k = Math.min((innerWidth - 48) / w, (innerHeight - 96) / h);
      x = (innerWidth - w * k) / 2; y = (innerHeight - h * k) / 2; set();
    };
    const zoomAt = (f, cx, cy) => { const nk = Math.min(Math.max(k * f, 0.1), 12); x = cx - (cx - x) * nk / k; y = cy - (cy - y) * nk / k; k = nk; set(); };
    const btn = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', e => { e.stopPropagation(); fn(); }); bar.append(b); };
    btn('−', () => zoomAt(1 / 1.3, innerWidth / 2, innerHeight / 2));
    btn('+', () => zoomAt(1.3, innerWidth / 2, innerHeight / 2));
    btn('Fit', fit);
    btn('Close ✕', () => close());
    box.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
    const pts = new Map(); let last = null, pinch = null;
    box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; });
    box.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; }
      x += e.clientX - last[0]; y += e.clientY - last[1]; last = [e.clientX, e.clientY]; set();
    });
    const up = e => { pts.delete(e.pointerId); pinch = null; const v = [...pts.values()][0]; if (v) last = v; };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    const keys = e => { if (e.key === 'Escape') close(); };
    function close() { box.remove(); bar.remove(); tip.remove(); removeEventListener('keydown', keys); document.documentElement.style.overflow = ''; }
    addEventListener('keydown', keys);
    box.append(inner); document.body.append(box, bar, tip);
    document.documentElement.style.overflow = 'hidden';
    if (isImg && !content.complete) content.onload = fit; else fit();
    bar.querySelector('button:last-child').focus();
  }
  document.addEventListener('click', e => {
    if (document.body.classList.contains('edit-on')) return;
    const t = e.target.closest('[data-zoom]');
    if (!t) return;
    if (t.tagName !== 'IMG' && !e.target.closest('.zoom-btn')) return; // diagrams open from their button
    e.preventDefault(); open(t);
  });
})();

// ---------- light / dark mode: remembered in this browser; without a choice each page keeps its own look ----------
(function () {
  const btn = document.querySelector('.theme-t');
  if (!btn) return;
  const root = document.documentElement;
  const current = () => root.dataset.theme || (document.body.classList.contains('paper') ? 'light' : 'dark');
  const label = () => { const next = current() === 'dark' ? 'light' : 'dark'; btn.setAttribute('aria-label', `Switch to ${next} mode`); btn.title = `Switch to ${next} mode`; };
  label();
  btn.addEventListener('click', () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    label();
    dispatchEvent(new CustomEvent('themechange', { detail: next }));
  });
})();

// ---------- About me: sections are pulled into view as you scroll down ----------
// Each piece starts slightly off to one side and slides in when it reaches the screen; headings rise word by
// word, and the career line draws itself as you scroll. Skipped for "reduce motion" (and in edit mode, by CSS).
(function () {
  const root = document.querySelector('.home .about');
  if (!root || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tag = (els, type, step = 90, extra) => [...els].forEach((el, i) => { el.dataset.in = type; el.style.setProperty('--d', i * step + 'ms'); extra?.(el, i); });
  // headings: one masked span per word
  root.querySelectorAll('.hi, .sub-h').forEach(hd => {
    hd.innerHTML = hd.textContent.trim().split(/\s+/).map((w, i) => `<span class="w"><i style="--d:${i * 70}ms">${w}</i></span>`).join(' ');
    hd.dataset.in = 'words';
  });
  root.querySelectorAll('.about-sub-in > .eyebrow').forEach(e => { e.dataset.in = 'up'; });
  tag(root.querySelectorAll('.bio, .ab-edu, .about-r'), 'up', 120);
  root.querySelectorAll('.tl-org').forEach(org => { org.dataset.in = 'left'; tag(org.querySelectorAll('.tl-roles li'), 'left', 90); });
    tag(root.querySelectorAll('.hobbies li'), 'rise', 140, (el, i) => el.style.setProperty('--r', ['-5deg', '4deg', '-3deg'][i % 3]));
  tag(root.querySelectorAll('.about-block'), 'rise', 120, (el, i) => el.style.setProperty('--r', i % 2 ? '3deg' : '-3deg'));
  const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
  root.querySelectorAll('[data-in]').forEach(el => io.observe(el));
  // each timeline's line fills in as you scroll past it
  const lines = [...root.querySelectorAll('.tl')];
  if (lines.length) {
    let queued = false;
    const draw = () => { queued = false; for (const tl of lines) { const r = tl.getBoundingClientRect(); tl.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * 0.8 - r.top) / r.height)).toFixed(3)); } };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
    addEventListener('resize', draw); draw();
  }
  root.classList.add('motion');
})();

// Back arrow in the top bar: return to whatever page you came from (a preview on the home page,
// the Skills page, another project...), at the scroll position you left it. Jumps within this page
// (#links) are skipped over. With no earlier page on this site (opened from a link elsewhere, or a
// new tab), it falls back to the link's own href, the section's main page.
(function () {
  const back = document.querySelector('.bar .back');
  if (!back) return;
  const st = () => history.state || {};
  // How many #jumps deep we are on this page; kept in each history entry so the browser's own
  // back and forward buttons keep it right.
  let depth = st().hashDepth || 0;
  try { history.replaceState({ ...st(), hashDepth: depth }, ''); } catch (e) {}
  addEventListener('hashchange', () => {
    if (typeof st().hashDepth === 'number') { depth = st().hashDepth; return; }
    depth += 1;
    try { history.replaceState({ ...st(), hashDepth: depth }, ''); } catch (e) {}
  });
  let fromSite = false;
  try {
    const ref = new URL(document.referrer);
    fromSite = ref.origin === location.origin && ref.pathname !== location.pathname;
  } catch (e) {}
  back.addEventListener('click', ev => {
    if (!fromSite || history.length < 2 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
    ev.preventDefault();
    history.go(-(depth + 1));
  });
})();
