// Shared by build.mjs (Node) and the local editor (browser).
// Turns one collage piece from content/collages/*.json into HTML.

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Default look for each kind of piece, used when a field is left out.
export const DEFAULTS = {
  image: { w: 320, h: 400, frame: 'print' },
  sticky: { w: 200, h: 200, bg: '#FFE27A', color: '#3A2E00', text: 'a note' },
  shape: { w: 200, h: 200, shape: 'circle', bg: '#F4B06A' },
  text: { w: 320, h: 120, text: 'Text', font: 'sans', size: 32, color: '#F2F2F0' },
  tile: { w: 84, h: 84, text: 'Js', label: 'JavaScript', bg: '#232329', color: '#F2F2F0' },
  badge: { w: 176, h: 176, text: 'CREATIVE WORK · CREATIVE WORK · ', bg: '#F4B06A', href: '/creative/' }
};

// Clean site addresses: every page is a folder, so "projects/x.html" -> "/projects/x/",
// "creative.html" -> "/creative/", "index.html#about" -> "/#about", "images/a.jpg" -> "/images/a.jpg".
// Links to other sites, mailto: and #anchors are left alone. Paths are from the site root.
export function clean(u) {
  if (!u || /^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(u)) return u || '';
  const [, raw, rest] = String(u).match(/^([^?#]*)(.*)$/);
  let path = raw.replace(/^(\.\.?\/)+/, '').replace(/^\/+/, '');
  if (/(^|\/)index\.html$/.test(path)) path = path.slice(0, -'index.html'.length);
  else if (/\.html$/.test(path)) path = path.slice(0, -'.html'.length) + '/';
  return '/' + path + rest;
}
const url = u => clean(u);

function burst(n, inner) {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const a = Math.PI * k / n - Math.PI / 2, r = k % 2 ? inner : 50;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`);
  }
  return `polygon(${pts.join(',')})`;
}

function inner(p, base, i) {
  switch (p.type) {
    case 'image':
      return `<img src="${esc(url(p.src, base))}" alt="${esc(p.alt || p.caption || '')}" loading="lazy" draggable="false" style="object-position:${esc(p.pos || '50% 50%')}">`;
    case 'sticky':
      return `<span class="pc-txt">${esc(p.text)}</span>`;
    case 'text':
      return `<span class="pc-txt">${esc(p.text)}</span>`;
    case 'tile':
      return `<span class="tile-mark">${esc(p.text)}</span><span class="tile-label">${esc(p.label || '')}</span>`;
    case 'shape':
      if (p.shape === 'planet') return `<span class="planet-core" style="background:${esc(p.color || '#F4B06A')};box-shadow:0 0 0 ${Math.round(p.w * 0.06)}px ${esc(p.bg)},0 0 0 ${Math.round(p.w * 0.09)}px ${esc(p.ring || '#D63A68')}"></span>`;
      return '';
    case 'badge': {
      const id = `ring-${p._uid || i}`;
      return `<svg class="pc-spin" aria-hidden="true" viewBox="0 0 176 176"><path fill="${esc(p.bg)}" d="${burstPath()}"/><defs><path id="${id}" d="M88,88 m-56,0 a56,56 0 1,1 112,0 a56,56 0 1,1 -112,0"/></defs><text fill="#161412" font-family="JetBrains Mono, monospace" font-size="12.5" font-weight="500" letter-spacing="2.2"><textPath href="#${id}">${esc(p.text)}</textPath></text></svg><span class="pc-arrow">→</span>`;
    }
  }
  return '';
}

function burstPath() {
  const d = [];
  for (let k = 0; k < 32; k++) {
    const a = Math.PI * k / 16, r = k % 2 ? 78 : 88;
    d.push(`${k ? 'L' : 'M'}${(88 + r * Math.cos(a)).toFixed(1)} ${(88 + r * Math.sin(a)).toFixed(1)}`);
  }
  return d.join(' ') + 'Z';
}

// One piece -> HTML. i is its index (the editor uses it), base is "" or "../".
export function renderPiece(raw, i = 0, base = '') {
  const p = { ...(DEFAULTS[raw.type] || {}), ...raw };
  const st = [`left:${p.x | 0}px`, `top:${p.y | 0}px`, `width:${p.w | 0}px`, `height:${p.h | 0}px`, `--ar:${(p.w / p.h).toFixed(3)}`];
  if (p.rotate) st.push(`--rot:${+p.rotate}deg`);
  if (p.z) st.push(`z-index:${p.z | 0}`);
  if (p.bg && p.type !== 'badge' && !(p.type === 'shape' && p.shape === 'outline')) st.push(`background:${p.bg}`);
  if (p.color) st.push(`color:${p.color}`);
  if (p.type === 'text') {
    st.push(`font-size:${+p.size || 32}px`);
    if (p.weight) st.push(`font-weight:${p.weight}`);
    if (p.align) st.push(`text-align:${p.align}`);
  }
  if (p.radius != null) st.push(`border-radius:${p.radius}${/%$/.test(p.radius) ? '' : 'px'}`);
  if (p.border) st.push(`border:${p.border}`);
  if (p.pad != null) st.push(`padding:${p.pad}`);
  if (p.type === 'shape' && p.shape === 'outline') st.push(`border:3px solid ${p.bg}`);
  if (p.type === 'shape' && p.shape === 'burst') st.push(`clip-path:${burst(p.points || 12, p.inner || 36)}`);
  const cls = ['pc', `pc-${p.type}`, `d${p.depth ?? 1}`];
  if (p.type === 'shape') cls.push(`pc-${p.shape || 'circle'}`);
  if (p.type === 'image') cls.push(`fr-${p.frame || 'print'}`);
  if (p.type === 'text') cls.push(`ft-${p.font || 'sans'}`);
  if (p.shadow) cls.push('pc-shadow');
  if (p.decor) cls.push('pc-decor');
  const cap = p.caption ? `<span class="cap">${esc(p.caption)}</span>` : '';
  const tag = p.href ? 'a' : 'div';
  const href = p.href ? ` href="${esc(url(p.href, base))}"` : '';
  const label = p.type === 'badge' ? ` aria-label="${esc(p.label || 'See my creative work')}"` : '';
  const hidden = !p.href && !p.caption && !['image', 'sticky', 'text', 'tile'].includes(p.type) ? ' aria-hidden="true"' : '';
  return `<${tag} class="${cls.join(' ')}" data-i="${i}" data-b="${p.x | 0},${p.y | 0},${p.w | 0},${p.h | 0}"${href}${label}${hidden} style="${st.join(';')}">${inner(p, base, i)}${cap}</${tag}>`;
}

export function renderStage(collage, base = '') {
  const w = collage.width || 1344, h = collage.height || 900;
  return `<div class="stage" style="width:${w}px;height:${h}px">${(collage.pieces || []).map((p, i) => renderPiece(p, i, base)).join('')}</div>`;
}
