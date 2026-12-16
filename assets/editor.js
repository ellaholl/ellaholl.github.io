// Local collage editor. Loaded only by `npm run dev` when the URL has ?edit. Never part of the live site.
import { renderPiece, DEFAULTS, clean } from './collage-render.js';

const $ = (sel, el = document) => el.querySelector(sel);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};
const NAMES = { cover: 'Cover', skills: 'Skills', 'hobby-photos': 'Hobby photos' };
const label = n => NAMES[n] || n[0].toUpperCase() + n.slice(1);

document.body.classList.add('edit-on');
window.__fitCollages?.(); // in edit mode the cover shows its whole canvas, not a screen-sized crop

// Keep ?edit on links to other pages of the site, so you stay in edit mode while clicking around.
document.querySelectorAll('a[href]').forEach(a => {
  const u = new URL(a.getAttribute('href'), location.href);
  if (u.origin === location.origin && /(\.html|\/)$/.test(u.pathname)) { u.searchParams.set('edit', ''); a.href = u.pathname + '?edit' + u.hash; }
});

// ---- the bar at the bottom of the screen ----
const exitUrl = location.pathname + location.hash;
const status = h('span', { class: 'ed-status' }, 'Click “Edit collage” on any collage. Drop photos onto it, drag pieces around, then Save.');
document.body.append(h('div', { class: 'ed-bar' }, h('b', {}, 'Edit mode'), status, h('a', { href: exitUrl }, 'Exit to live view')));

// ---- one "Edit" button per collage ----
const collages = [...document.querySelectorAll('.collage[data-collage]')];
for (const c of collages) {
  const host = c.classList.contains('bg') ? c.parentElement : c;
  const btn = h('button', { class: 'ed-open', type: 'button', onclick: () => open(c) }, `✎ Edit ${label(c.dataset.collage).toLowerCase()} collage`);
  if (c.classList.contains('bg')) btn.classList.add('ed-open-bg');
  host.append(btn);
}

let S = null; // { el, name, data, sel, dirty, undo, redo }

async function open(c) {
  if (S) { if (S.el === c) return; if (!(await close())) return; }
  const name = c.dataset.collage;
  const data = await (await fetch(`/content/collages/${name}.json?ts=${Date.now()}`)).json();
  data.pieces ||= [];
  S = { el: c, name, data, sel: null, dirty: false, undo: [], redo: [] };
  c.classList.add('ed-active');
  if (c.classList.contains('bg')) c.closest('.sec')?.classList.add('ed-sec'); // a background collage: fade the section's text while you edit it
  document.body.classList.add('ed-editing');
  buildPanel();
  render();
  c.scrollIntoView({ behavior: 'smooth', block: 'start' });
  status.textContent = `Editing the ${label(name).toLowerCase()} collage. Drag to move, corner to resize, top dot to rotate. Shift keeps proportions or snaps the angle.`;
}

async function close() {
  if (!S) return true;
  if (S.dirty && !confirm('You have unsaved changes to this collage. Discard them?')) return false;
  S.el.classList.remove('ed-active');
  S.el.closest('.sec')?.classList.remove('ed-sec');
  document.body.classList.remove('ed-editing');
  $('.ed-panel')?.remove();
  window.__fitCollages?.();
  if (S.dirty) location.reload(); // put the saved version back
  S = null;
  status.textContent = 'Click “Edit collage” on any collage.';
  return true;
}

// ---- drawing ----
const stage = () => $('.stage', S.el);
const scale = () => parseFloat(getComputedStyle(S.el).getPropertyValue('--k')) || stage().getBoundingClientRect().width / (S.data.width || 1344) || 1;
// Home collages stretch to fill the screen; convert a point on the stretched canvas back to the saved canvas.
const toBase = (x, y) => { const st = stage(); const ew = +st.dataset.ew || S.data.width || 1344, eh = +st.dataset.eh || S.data.height || 900; return { x: x * (S.data.width || 1344) / ew, y: y * (S.data.height || 900) / eh }; };

function render() {
  const st = stage();
  st.style.width = (S.data.width || 1344) + 'px';
  st.style.height = (S.data.height || 900) + 'px';
  S.el.dataset.h = S.data.height;
  st.innerHTML = S.data.pieces.map((p, i) => renderPiece(p, i, '')).join('');
  window.__fitCollages?.();
  const el = S.sel != null && st.querySelector(`.pc[data-i="${S.sel}"]`);
  if (el) {
    const p = S.data.pieces[S.sel];
    const box = h('div', { class: 'ed-sel', style: `left:${el.style.left};top:${el.style.top};width:${el.style.width};height:${el.style.height};rotate:${p.rotate || 0}deg` },
      h('span', { class: 'ed-h ed-rot', 'data-act': 'rotate', title: 'Rotate' }),
      h('span', { class: 'ed-h ed-size', 'data-act': 'resize', title: 'Resize (Shift keeps proportions)' }));
    st.append(box);
  }
  fillPanel();
}

function changed() {
  S.dirty = true;
  $('.ed-save').textContent = 'Save';
  $('.ed-save').classList.add('ed-dirty');
}
function snapshot() { S.undo.push(JSON.stringify(S.data)); if (S.undo.length > 100) S.undo.shift(); S.redo = []; }

// ---- pointer: select, move, resize, rotate ----
document.addEventListener('pointerdown', e => {
  if (!S || !S.el.contains(e.target) || e.button !== 0) return;
  const handle = e.target.closest('.ed-h');
  const piece = e.target.closest('.pc');
  if (!handle && !piece) { if (e.target.closest('.stage')) { S.sel = null; render(); } return; }
  e.preventDefault();
  if (piece) S.sel = +piece.dataset.i;
  const p = S.data.pieces[S.sel];
  const d = { ...DEFAULTS[p.type], ...p };
  const act = handle ? handle.dataset.act : 'move';
  const k = scale(), x0 = e.clientX, y0 = e.clientY;
  const start = { x: d.x, y: d.y, w: d.w, h: d.h, r: d.rotate || 0 };
  const pel = stage().querySelector(`.pc[data-i="${S.sel}"]`);
  const fx = +pel?.dataset.fx || 1, fy = +pel?.dataset.fy || 1; // how far it moves on screen per canvas unit
  const pr = pel ? pel.getBoundingClientRect() : null;
  const cx = pr ? pr.left + pr.width / 2 : x0, cy = pr ? pr.top + pr.height / 2 : y0;
  let moved = false;
  snapshot();
  render();
  const onMove = ev => {
    const dx = (ev.clientX - x0) / k / (act === 'move' ? fx : 1), dy = (ev.clientY - y0) / k / (act === 'move' ? fy : 1);
    if (Math.abs(dx) + Math.abs(dy) > 1) moved = true;
    if (act === 'move') { p.x = Math.round(start.x + dx); p.y = Math.round(start.y + dy); }
    if (act === 'resize') {
      let w = Math.max(20, start.w + dx), hh = Math.max(20, start.h + dy);
      if (ev.shiftKey || p.type === 'badge') { const r = start.w / start.h; if (w / hh > r) hh = w / r; else w = hh * r; }
      p.w = Math.round(w); p.h = Math.round(hh);
    }
    if (act === 'rotate') {
      let a = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90;
      if (ev.shiftKey) a = Math.round(a / 15) * 15;
      a = ((a + 540) % 360) - 180;
      p.rotate = Math.round(a * 2) / 2;
    }
    render();
  };
  const onUp = () => {
    removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp);
    if (moved) changed(); else S.undo.pop();
  };
  addEventListener('pointermove', onMove); addEventListener('pointerup', onUp);
});
// Links inside a collage should not navigate while editing.
document.addEventListener('click', e => { if (S && S.el.contains(e.target) && e.target.closest('a')) e.preventDefault(); }, true);

// ---- keyboard ----
document.addEventListener('keydown', e => {
  if (!S || $('.ed-cut')) return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  const p = S.data.pieces[S.sel];
  if (!p) return;
  const step = e.shiftKey ? 10 : 1;
  const nudge = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (nudge) { e.preventDefault(); snapshot(); p.x += nudge[0]; p.y += nudge[1]; changed(); render(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act('delete'); }
  else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); act('duplicate'); }
  else if (e.key === ']') act('forward');
  else if (e.key === '[') act('back');
  else if (e.key === 'Escape') { S.sel = null; render(); }
});
function undo() { if (!S.undo.length) return; S.redo.push(JSON.stringify(S.data)); S.data = JSON.parse(S.undo.pop()); S.sel = null; changed(); render(); }
function redo() { if (!S.redo.length) return; S.undo.push(JSON.stringify(S.data)); S.data = JSON.parse(S.redo.pop()); S.sel = null; changed(); render(); }

function act(what) {
  const ps = S.data.pieces, p = ps[S.sel];
  if (!p) return;
  snapshot();
  if (what === 'delete') { ps.splice(S.sel, 1); S.sel = null; }
  if (what === 'duplicate') { ps.push({ ...p, x: p.x + 24, y: p.y + 24 }); S.sel = ps.length - 1; }
  // Pieces paint in list order: later ones sit on top.
  if (what === 'forward' && S.sel < ps.length - 1) { [ps[S.sel], ps[S.sel + 1]] = [ps[S.sel + 1], ps[S.sel]]; S.sel++; }
  if (what === 'back' && S.sel > 0) { [ps[S.sel], ps[S.sel - 1]] = [ps[S.sel - 1], ps[S.sel]]; S.sel--; }
  if (what === 'top') { ps.push(ps.splice(S.sel, 1)[0]); S.sel = ps.length - 1; }
  if (what === 'bottom') { ps.unshift(ps.splice(S.sel, 1)[0]); S.sel = 0; }
  changed(); render();
}

// Where to put a new piece: the middle of what you can see of the collage.
function visibleCenter(w, hh) {
  const r = stage().getBoundingClientRect(), k = scale();
  const top = Math.max(r.top, 80), bottom = Math.min(r.bottom, innerHeight - 60);
  const cy = ((top + bottom) / 2 - r.top) / k, cx = ((Math.max(r.left, 0) + Math.min(r.right, innerWidth - 320)) / 2 - r.left) / k;
  const b = toBase(cx, cy);
  return { x: Math.round(b.x - w / 2), y: Math.round(b.y - hh / 2) };
}
function add(type, extra = {}) {
  const base = { ...DEFAULTS[type] };
  const p = { type, ...visibleCenter(base.w, base.h), w: base.w, h: base.h, depth: 2, ...extra };
  if (type === 'sticky') { p.text = 'a note'; p.rotate = -3; p.shadow = true; }
  if (type === 'shape') { p.shape = 'circle'; p.bg = '#F4B06A'; }
  if (type === 'text') { p.text = 'Text'; p.font = 'sans'; p.size = 32; p.color = S.name === 'creative' ? '#161412' : '#F2F2F0'; }
  if (type === 'tile') { p.text = 'Js'; p.label = 'JavaScript'; p.bg = '#232329'; p.color = '#F2F2F0'; p.shadow = true; }
  if (type === 'badge') { p.text = DEFAULTS.badge.text; p.href = '/creative/'; }
  snapshot();
  S.data.pieces.push(p); S.sel = S.data.pieces.length - 1;
  changed(); render();
}

// ---- photos: drop onto the collage, or pick with the button ----
async function addFiles(files, at) {
  const imgs = [...files].filter(f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name));
  for (const [n, f] of imgs.entries()) {
    status.textContent = `Adding ${f.name}…`;
    const r = await fetch(`/__edit/upload?name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f });
    const info = await r.json();
    if (!r.ok) { status.textContent = `Could not add ${f.name}: ${info.error}`; continue; }
    let { width, height } = info;
    if (!width) ({ width, height } = await new Promise(ok => { const im = new Image(); im.onload = () => ok({ width: im.naturalWidth, height: im.naturalHeight }); im.onerror = () => ok({ width: 4, height: 5 }); im.src = '/' + info.src; }));
    const w = 340, hh = Math.round(w * height / width);
    const pos = at ? { x: Math.round(at.x - w / 2 + n * 30), y: Math.round(at.y - hh / 2 + n * 30) } : visibleCenter(w, hh);
    snapshot();
    const frame = /\.png$/i.test(info.src) && await hasTransparency('/' + info.src) ? 'sticker' : 'print';
    S.data.pieces.push({ type: 'image', src: info.src, ...pos, w, h: hh, frame, rotate: Math.round((Math.random() * 8 - 4) * 2) / 2, depth: 2 });
    S.sel = S.data.pieces.length - 1;
    changed(); render();
    status.textContent = `Added ${info.src}. Remember to Save.`;
  }
}
document.addEventListener('dragover', e => { if (S && e.dataTransfer?.types.includes('Files')) { e.preventDefault(); S.el.classList.add('ed-drop'); } });
document.addEventListener('dragleave', e => { if (S && !e.relatedTarget) S.el.classList.remove('ed-drop'); });
document.addEventListener('drop', e => {
  if (!S || !e.dataTransfer?.files.length) return;
  e.preventDefault(); S.el.classList.remove('ed-drop');
  const r = stage().getBoundingClientRect(), k = scale();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  addFiles(e.dataTransfer.files, inside ? toBase((e.clientX - r.left) / k, (e.clientY - r.top) / k) : null);
});

// ---- saving ----
async function save() {
  if (!S) return;
  const btn = $('.ed-save'); btn.textContent = 'Saving…';
  const r = await fetch('/__edit/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: S.name, data: S.data }) });
  if (r.ok) { S.dirty = false; btn.textContent = 'Saved ✓'; btn.classList.remove('ed-dirty'); status.textContent = `Saved content/collages/${S.name}.json and rebuilt the site.`; }
  else { btn.textContent = 'Save failed, try again'; }
}
addEventListener('beforeunload', e => { if (S?.dirty) { e.preventDefault(); e.returnValue = ''; } });

// ---- side panel ----
const COLORS = ['#F2F2F0', '#161412', '#0E0E10', '#FFE27A', '#FFB3C7', '#7EE0C3', '#7FC8D1', '#B9A2FF', '#F4B06A', '#D63A68', '#3A1A6B', '#2A4BD7'];
function buildPanel() {
  $('.ed-panel')?.remove();
  const file = h('input', { type: 'file', accept: 'image/*,.heic', multiple: true, hidden: true, onchange: e => addFiles(e.target.files) });
  const panel = h('aside', { class: 'ed-panel', 'aria-label': 'Collage editor' },
    h('div', { class: 'ed-head' }, h('div', {}, h('small', {}, 'Editing'), h('b', {}, `${label(S.name)} collage`)), h('button', { type: 'button', class: 'ed-x', onclick: close }, 'Done')),
    h('p', { class: 'ed-tip' }, 'Drop photos straight onto the collage, or add pieces here.'),
    h('div', { class: 'ed-add' },
      h('button', { type: 'button', onclick: () => file.click() }, '+ Photo'), file,
      h('button', { type: 'button', onclick: () => add('sticky') }, '+ Sticky note'),
      h('button', { type: 'button', onclick: () => add('shape') }, '+ Shape'),
      h('button', { type: 'button', onclick: () => add('text') }, '+ Text'),
      h('button', { type: 'button', onclick: () => add('tile') }, '+ Tool tile'),
      h('button', { type: 'button', onclick: () => add('badge') }, '+ Badge')),
    h('label', { class: 'ed-row' }, 'Collage height', h('input', { type: 'number', min: 200, step: 10, class: 'ed-height', onchange: e => { snapshot(); S.data.height = Math.max(200, +e.target.value); changed(); render(); } })),
    h('div', { class: 'ed-props' }),
    h('div', { class: 'ed-foot' },
      h('button', { type: 'button', class: 'ed-save', onclick: save }, 'Saved ✓'),
      h('button', { type: 'button', onclick: undo, title: 'Undo (Cmd+Z)' }, 'Undo'),
      h('button', { type: 'button', onclick: redo, title: 'Redo (Cmd+Shift+Z)' }, 'Redo')),
    h('p', { class: 'ed-keys' }, 'Arrows nudge (Shift = 10px) · Delete removes · Cmd+D duplicates · [ ] layer order · Cmd+S saves'));
  document.body.append(panel);
}

function field(p, key, labelText, kind = 'text', opts) {
  const set = v => { snapshot(); if (v === '' || v == null) delete p[key]; else p[key] = v; changed(); render(); };
  const val = p[key] ?? DEFAULTS[p.type]?.[key] ?? '';
  let input;
  if (kind === 'select') input = h('select', { onchange: e => set(isNaN(+e.target.value) || e.target.value === '' ? e.target.value : +e.target.value) }, opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(val) }, t)));
  else if (kind === 'textarea') input = h('textarea', { rows: 3, onchange: e => set(e.target.value) }, String(val));
  else if (kind === 'check') input = h('input', { type: 'checkbox', checked: !!val, onchange: e => set(e.target.checked || '') });
  else if (kind === 'number') input = h('input', { type: 'number', value: val, onchange: e => set(e.target.value === '' ? '' : +e.target.value) });
  else if (kind === 'color') {
    const txt = h('input', { type: 'text', value: val, placeholder: 'none', onchange: e => set(e.target.value.trim()) });
    const sw = h('div', { class: 'ed-sw' }, COLORS.map(c => h('button', { type: 'button', style: `background:${c}`, title: c, onclick: () => set(c) })));
    return h('div', { class: 'ed-row ed-col' }, h('span', {}, labelText), txt, sw);
  } else input = h('input', { type: 'text', value: val, onchange: e => set(e.target.value) });
  return h('label', { class: `ed-row${kind === 'check' ? ' ed-check' : ''}` }, h('span', {}, labelText), input);
}

function fillPanel() {
  const box = $('.ed-props'); if (!box) return;
  $('.ed-height').value = S.data.height || 900;
  box.innerHTML = '';
  const p = S.data.pieces[S.sel];
  if (!p) { box.append(h('p', { class: 'ed-tip' }, `${S.data.pieces.length} pieces. Click one to change it.`)); return; }
  const kind = { image: 'Photo', sticky: 'Sticky note', shape: 'Shape', text: 'Text', tile: 'Tool tile', badge: 'Badge' }[p.type] || p.type;
  box.append(h('p', { class: 'ed-kind' }, kind));
  if (p.type === 'image') box.append(h('button', { type: 'button', class: 'ed-cutbtn', onclick: () => openCutter(p) }, '✂ Cut out…'), field(p, 'frame', 'Frame', 'select', [['print', 'White print border'], ['sticker', 'Sticker cutout (white outline)'], ['none', 'No border'], ['round', 'Circle']]), field(p, 'pos', 'Crop focus (x% y%)'), field(p, 'alt', 'Description (for screen readers)'), field(p, 'radius', 'Corner rounding', 'number'));
  if (p.type === 'sticky') box.append(field(p, 'text', 'Text', 'textarea'), field(p, 'bg', 'Paper colour', 'color'), field(p, 'color', 'Ink colour', 'color'));
  if (p.type === 'text') box.append(field(p, 'text', 'Text', 'textarea'), field(p, 'font', 'Font', 'select', [['sans', 'Inter'], ['mono', 'JetBrains Mono']]), field(p, 'size', 'Size', 'number'), field(p, 'color', 'Colour', 'color'), field(p, 'bg', 'Background', 'color'), field(p, 'align', 'Align', 'select', [['', 'Left'], ['center', 'Centre'], ['right', 'Right']]), field(p, 'radius', 'Corner rounding', 'number'), field(p, 'border', 'Border (e.g. 2px solid #B9A2FF)'));
  if (p.type === 'shape') box.append(field(p, 'shape', 'Shape', 'select', [['circle', 'Circle'], ['square', 'Square'], ['outline', 'Outline'], ['burst', 'Starburst'], ['planet', 'Planet']]), field(p, 'bg', 'Colour', 'color'), ...(p.shape === 'planet' ? [field(p, 'color', 'Core colour', 'color'), field(p, 'ring', 'Ring colour', 'color')] : []), field(p, 'radius', 'Corner rounding', 'number'));
  if (p.type === 'tile') box.append(field(p, 'text', 'Letters'), field(p, 'label', 'Name under it'), field(p, 'bg', 'Tile colour', 'color'), field(p, 'color', 'Letter colour', 'color'));
  if (p.type === 'badge') box.append(field(p, 'text', 'Text around the edge'), field(p, 'bg', 'Colour', 'color'));
  box.append(pageBlock(p));
  box.append(
    field(p, 'href', 'Link (e.g. /creative/montserrat/)'),
    field(p, 'caption', 'Caption on hover'),
    field(p, 'depth', 'Scroll drift', 'select', [[0, 'Still'], [1, 'Slow'], [2, 'Medium'], [3, 'Fast']]),
    field(p, 'rotate', 'Rotation (degrees)', 'number'),
    h('div', { class: 'ed-grid' }, field(p, 'x', 'X', 'number'), field(p, 'y', 'Y', 'number'), field(p, 'w', 'Width', 'number'), field(p, 'h', 'Height', 'number')),
    field(p, 'shadow', 'Drop shadow', 'check'),
    h('div', { class: 'ed-acts' },
      h('button', { type: 'button', onclick: () => act('top') }, 'To front'), h('button', { type: 'button', onclick: () => act('bottom') }, 'To back'),
      h('button', { type: 'button', onclick: () => act('duplicate') }, 'Duplicate'), h('button', { type: 'button', class: 'ed-del', onclick: () => act('delete') }, 'Delete')));
}

// ---- cut out: erase the parts of a photo you don't want; the rest becomes a sticker ----
function loadImage(src) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }); }
async function hasTransparency(src) {
  try {
    const im = await loadImage(src), c = document.createElement('canvas');
    c.width = 64; c.height = 64; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 200) return true;
  } catch {}
  return false;
}

async function openCutter(p) {
  const from = p.cutFrom || p.src;
  let im;
  try { im = await loadImage('/' + from); } catch { status.textContent = `Could not open ${from}`; return; }
  const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight));
  const W = Math.round(im.naturalWidth * k), H = Math.round(im.naturalHeight * k);
  const base = Object.assign(document.createElement('canvas'), { width: W, height: H });
  base.getContext('2d').drawImage(im, 0, 0, W, H);
  const mask = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const mg = mask.getContext('2d');
  mg.fillStyle = '#fff'; mg.fillRect(0, 0, W, H);
  const view = Object.assign(document.createElement('canvas'), { width: W, height: H, className: 'ed-cut-canvas' });
  const vg = view.getContext('2d');
  const history = [];
  let tool = 'erase', size = Math.round(Math.max(W, H) / 25), lasso = null, drawing = false, last = null;
  const temp = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const tg = temp.getContext('2d');

  function redraw() {
    vg.clearRect(0, 0, W, H);
    vg.globalAlpha = 0.18; vg.drawImage(base, 0, 0); vg.globalAlpha = 1; // the erased part, faint, so you can see what you removed
    tg.clearRect(0, 0, W, H); tg.globalCompositeOperation = 'source-over'; tg.drawImage(base, 0, 0);
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0); tg.globalCompositeOperation = 'source-over';
    vg.drawImage(temp, 0, 0);
    if (lasso && lasso.length > 1) {
      vg.save(); vg.strokeStyle = '#F4B06A'; vg.lineWidth = Math.max(2, W / 400); vg.setLineDash([12, 8]);
      vg.beginPath(); lasso.forEach(([x, y], i) => i ? vg.lineTo(x, y) : vg.moveTo(x, y)); vg.stroke(); vg.restore();
    }
  }
  const snap = () => { history.push(mg.getImageData(0, 0, W, H)); if (history.length > 25) history.shift(); };
  const at = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  function stroke(a, b) {
    mg.save();
    mg.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
    mg.strokeStyle = mg.fillStyle = '#fff'; mg.lineCap = mg.lineJoin = 'round'; mg.lineWidth = size;
    mg.beginPath(); mg.moveTo(...a); mg.lineTo(...b); mg.stroke();
    mg.restore();
  }
  view.addEventListener('pointerdown', e => {
    e.preventDefault(); view.setPointerCapture(e.pointerId); drawing = true; snap();
    last = at(e);
    if (tool === 'lasso') lasso = [last]; else { stroke(last, last); redraw(); }
  });
  view.addEventListener('pointermove', e => {
    const pt = at(e);
    cursor.style.width = cursor.style.height = (size * view.getBoundingClientRect().width / W) + 'px';
    cursor.style.left = e.clientX + 'px'; cursor.style.top = e.clientY + 'px';
    cursor.hidden = tool === 'lasso';
    if (!drawing) return;
    if (tool === 'lasso') lasso.push(pt); else stroke(last, pt);
    last = pt; redraw();
  });
  view.addEventListener('pointerleave', () => { cursor.hidden = true; });
  view.addEventListener('pointerup', () => {
    if (!drawing) return; drawing = false;
    if (tool === 'lasso' && lasso?.length > 2) {
      // keep only what is inside the loop you drew
      mg.save(); mg.globalCompositeOperation = 'destination-in'; mg.fillStyle = '#fff';
      mg.beginPath(); lasso.forEach(([x, y], i) => i ? mg.lineTo(x, y) : mg.moveTo(x, y)); mg.closePath(); mg.fill(); mg.restore();
    }
    lasso = null; redraw();
  });

  const cursor = h('div', { class: 'ed-cut-cursor', hidden: true });
  const toolBtns = {};
  const pick = t => { tool = t; for (const [k2, b] of Object.entries(toolBtns)) b.classList.toggle('on', k2 === t); };
  const btn = (t, text, tip) => (toolBtns[t] = h('button', { type: 'button', title: tip, onclick: () => pick(t) }, text));
  const sizeIn = h('input', { type: 'range', min: 4, max: Math.round(Math.max(W, H) / 6), value: size, oninput: e => { size = +e.target.value; } });
  const close = () => { modal.remove(); cursor.remove(); removeEventListener('keydown', keys, true); };
  const keys = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); if (history.length) { mg.putImageData(history.pop(), 0, 0); redraw(); } }
    if (e.key === 'e') pick('erase'); if (e.key === 'r') pick('restore'); if (e.key === 'l') pick('lasso');
  };
  addEventListener('keydown', keys, true);

  async function apply() {
    useBtn.textContent = 'Saving…'; useBtn.disabled = true;
    tg.clearRect(0, 0, W, H); tg.drawImage(base, 0, 0); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0); tg.globalCompositeOperation = 'source-over';
    // trim the empty edges
    const d = tg.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { useBtn.textContent = 'Nothing left to keep'; useBtn.disabled = false; return; }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    const out = Object.assign(document.createElement('canvas'), { width: cw, height: ch });
    out.getContext('2d').drawImage(temp, x0, y0, cw, ch, 0, 0, cw, ch);
    const blob = await new Promise(ok => out.toBlob(ok, 'image/png'));
    const stem = from.split('/').pop().replace(/\.[^.]+$/, '').replace(/-cutout(-\d+)?$/, '');
    const r = await fetch(`/__edit/upload?name=${encodeURIComponent(stem + '-cutout.png')}`, { method: 'POST', body: blob });
    const info = await r.json();
    if (!r.ok) { useBtn.textContent = 'Upload failed'; useBtn.disabled = false; return; }
    snapshot();
    const wNew = Math.round(p.w * cw / W) || p.w;      // keep the kept part the same size on the collage
    p.x = Math.round(p.x + p.w * x0 / W); p.y = Math.round(p.y + (p.h || p.w * H / W) * y0 / H);
    p.w = Math.max(40, wNew); p.h = Math.round(p.w * ch / cw);
    p.cutFrom = from; p.src = info.src; p.frame = 'sticker'; delete p.pos;
    changed(); render(); close();
    status.textContent = `Cut out saved as ${info.src}. Press Save to keep it on the collage.`;
  }
  const useBtn = h('button', { type: 'button', class: 'ed-cut-use', onclick: apply }, 'Use cutout');
  const modal = h('div', { class: 'ed-cut', role: 'dialog', 'aria-label': 'Cut out' },
    h('div', { class: 'ed-cut-bar' },
      h('b', {}, '✂ Cut out'),
      btn('erase', 'Erase', 'Erase (E): paint over what you want gone'), btn('restore', 'Restore', 'Restore (R): paint back what you erased'), btn('lasso', 'Keep inside loop', 'Lasso (L): draw a loop around what you want to keep'),
      h('label', { class: 'ed-cut-size' }, 'Brush', sizeIn),
      h('button', { type: 'button', onclick: () => { if (history.length) { mg.putImageData(history.pop(), 0, 0); redraw(); } } }, 'Undo'),
      h('button', { type: 'button', onclick: () => { snap(); mg.globalCompositeOperation = 'source-over'; mg.fillStyle = '#fff'; mg.fillRect(0, 0, W, H); redraw(); } }, 'Start over'),
      h('span', { class: 'ed-cut-gap' }),
      h('button', { type: 'button', onclick: close }, 'Cancel'), useBtn),
    h('p', { class: 'ed-cut-tip' }, 'Tip: draw a loop around yourself with “Keep inside loop”, then tidy the edges with Erase and Restore. What stays becomes a sticker with a white outline.'),
    h('div', { class: 'ed-cut-stage' }, view));
  document.body.append(modal, cursor);
  pick('lasso');
  redraw();
}

// ---- pages: give a piece its own page (projects/, creative/ or notes/<name>.html), edit it, or unlink it ----
let POSTS = null;
async function posts(refresh) { if (!POSTS || refresh) POSTS = await (await fetch('/__edit/posts')).json(); return POSTS; }
const keyOf = href => { const m = String(href || '').match(/^(?:\.\.\/|\/)?(projects|creative|notes)\/([a-z0-9-]+)(?:\.html|\/)$/); return m && `${m[1]}/${m[2]}`; };

function pageBlock(p) {
  const box = h('div', { class: 'ed-page' }, h('p', { class: 'ed-kind' }, 'Page'));
  const key = keyOf(p.href);
  posts().then(({ posts: list }) => {
    const linked = key && list.find(x => x.key === key);
    if (linked) {
      const note = linked.draft ? ' (draft, so the page is not built)' : '';
      box.append(
        h('p', { class: 'ed-tip' }, 'Opens its own page: ', h('b', {}, linked.title), ` · ${linked.sectionLabel}`, note),
        h('div', { class: 'ed-acts' },
          h('button', { type: 'button', class: 'ed-cutbtn', onclick: () => openPage({ piece: p, key: linked.key }) }, 'Edit page…'),
          h('a', { class: 'ed-btnlink', href: clean(linked.href), target: '_blank' }, 'View page ↗'),
          h('button', { type: 'button', onclick: () => { snapshot(); delete p.href; changed(); render(); } }, 'Unlink'),
        ));
    } else {
      if (p.href) box.append(h('p', { class: 'ed-tip' }, `Links to ${p.href}.`));
      else box.append(h('p', { class: 'ed-tip' }, 'No page: clicking this piece does nothing.'));
      const pick = h('select', { onchange: e => { if (!e.target.value) return; snapshot(); p.href = e.target.value; changed(); render(); } },
        h('option', { value: '' }, 'Link to an existing page…'),
        list.filter(x => !x.hidden && !x.draft).map(x => h('option', { value: x.href }, `${x.title}  ·  ${x.sectionLabel}`)));
      box.append(h('div', { class: 'ed-acts ed-acts-1' },
        h('button', { type: 'button', class: 'ed-cutbtn', onclick: () => openPage({ piece: p }) }, '+ Make a page for this'),
        pick));
    }
  });
  return box;
}

// The fields each kind of page uses. Fields a page has but this list doesn't show are kept as they are.
const FIELDS = [
  ['title', 'Title'], ['date', 'Date (YYYY-MM-DD)'], ['summary', 'One-line summary'],
  ['topic', 'Topic (groups notes, e.g. Data)', 'notes'],
  ['skills', 'Skills (ids from content/skills.json, comma separated)', 'projects notes'],
  ['role', 'Role', 'projects'], ['tools', 'Tools or camera (e.g. 35mm film)', 'projects creative'],
  ['repo', 'Code link (GitHub)', 'projects'], ['demo', 'Live version link', 'projects'],
  ['place', 'Place', 'creative'], ['images', 'All images, comma separated', 'creative'],
  ['cover', 'Cover image', 'projects creative'], ['tags', 'Tags (comma separated)']];
const NEW_BODY = {
  notes: 'Explain the idea here. Markdown works: **bold**, [links](https://example.com), lists.\n\n## Diagram\n\n```mermaid\nflowchart LR\n  A[Idea] --> B[Next step]\n```',
  other: 'Write about this here. Markdown works: **bold**, *italic*, [links](https://example.com), lists, and images like ![a photo](images/collage/your-photo.jpg).' };

// Opens the page form: for a collage piece (piece), an existing page (key), or a new page in a section.
async function openPage({ piece = null, key = null, section = null } = {}) {
  const { sections } = await posts(true);
  const usable = sections.filter(s => !s.hidden);
  let data;
  if (key) data = await (await fetch(`/__edit/post?key=${encodeURIComponent(key)}`)).json();
  else {
    const img = piece?.type === 'image' ? (piece.cutFrom || piece.src) : '';
    const guess = piece ? (piece.caption || piece.alt || (img.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')).replace(/^\([a-z]\)\s*/i, '').split('·')[0].trim() : '';
    // a photo on the cover most likely belongs in Creative; anything on a project collage, in Projects
    section ||= piece?.type === 'image' && S?.name === 'cover' ? 'creative:photography' : `projects:${S?.name}`;
    section = (usable.find(s => s.id === section) || usable[0]).id;
    data = { section, meta: { title: guess && guess[0].toUpperCase() + guess.slice(1), date: new Date().toISOString().slice(0, 10), cover: img },
      body: NEW_BODY[section] || NEW_BODY.other };
  }
  const m = data.meta || {};
  const sec = h('select', { onchange: show }, usable.map(s => h('option', { value: s.id, selected: s.id === data.section }, s.label)));
  const rows = FIELDS.map(([k, text, only]) => h('label', { class: 'ed-row', 'data-only': only || false }, h('span', {}, text), h('input', { type: 'text', value: m[k] || '', 'data-k': k })));
  function show() { const folder = sec.value.split(':')[0]; rows.forEach(r => { r.hidden = !!r.dataset.only && !r.dataset.only.split(' ').includes(folder); }); }
  const bodyIn = h('textarea', { class: 'ed-page-body', rows: 18 }, data.body || '');
  const draft = h('input', { type: 'checkbox', checked: /^(true|yes)$/i.test(m.draft || '') });
  const msg = h('span', { class: 'ed-tip' });
  async function savePage() {
    const meta = { ...m, draft: draft.checked ? 'true' : '' };
    modal.querySelectorAll('label:not([hidden]) [data-k]').forEach(i => { meta[i.dataset.k] = i.value; });
    if (!meta.title?.trim()) { msg.textContent = 'Give the page a title first.'; return; }
    msg.textContent = 'Saving…';
    const out = await postPage({ key, section: sec.value, meta, body: bodyIn.value });
    if (!out.ok) { msg.textContent = out.error || 'Could not save the page.'; return; }
    if (!piece) { location.href = `/${out.href}?edit`; return; }
    if (piece.href !== out.href) { snapshot(); piece.href = out.href; changed(); }
    await posts(true);
    modal.remove(); render();
    if (S.dirty) await save();
    status.textContent = `Saved ${out.file}. This piece now opens /${out.href}.`;
  }
  const modal = h('div', { class: 'ed-cut ed-pagemodal', role: 'dialog', 'aria-label': 'Page' },
    h('div', { class: 'ed-cut-bar' }, h('b', {}, key ? 'Edit page' : 'New page'), msg, h('span', { class: 'ed-cut-gap' }),
      key ? h('a', { class: 'ed-btnlink', href: `/${key}/`, target: '_blank' }, 'View page ↗') : null,
      h('button', { type: 'button', onclick: () => modal.remove() }, 'Cancel'), h('button', { type: 'button', class: 'ed-cut-use', onclick: savePage }, 'Save page')),
    h('div', { class: 'ed-page-grid' },
      h('div', { class: 'ed-page-fields' }, rows[0], h('label', { class: 'ed-row' }, h('span', {}, 'Section'), sec), ...rows.slice(1),
        m.cover && /\.(jpe?g|png|gif|webp|avif|svg)$/i.test(m.cover) ? h('img', { class: 'ed-page-cover', src: '/' + m.cover, alt: '' }) : null,
        h('label', { class: 'ed-row ed-check' }, h('span', {}, 'Draft (hide the page for now)'), draft)),
      h('label', { class: 'ed-row ed-page-text' }, h('span', {}, 'Page text (markdown)'), bodyIn)));
  show();
  document.body.append(modal);
  rows[0].querySelector('input').focus();
}
async function postPage(data) {
  const r = await fetch('/__edit/post', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  return { ...(await r.json()), ok: r.ok };
}

// ---- pages built from markdown (projects/, notes/, creative/): edit the text, and draw diagrams with a live preview ----
const pageKey = $('main[data-page]')?.dataset.page, newIn = $('main[data-new]')?.dataset.new;
const barBtn = (text, fn) => h('button', { type: 'button', class: 'ed-barbtn', onclick: fn }, text);
if (pageKey) {
  status.before(barBtn('✎ Edit this page', () => openPage({ key: pageKey })));
  status.textContent = collages.length ? 'Edit the page text, a diagram, or a collage.' : 'Edit the page text, or click ✎ on a diagram to redraw it.';
  const figs = document.querySelectorAll('.prose .diagram');
  figs.forEach((f, i) => f.append(h('button', { type: 'button', class: 'ed-open', onclick: () => openDiagram(i) }, '✎ Edit diagram')));
  $('.prose')?.after(h('button', { type: 'button', class: 'ed-open ed-adddia', onclick: () => openDiagram(figs.length) }, '+ Add a diagram'));
}
if (newIn) {
  status.before(barBtn('+ New page', () => openPage({ section: newIn })));
  if (!collages.length) status.textContent = 'Add a page here, or open one to edit it.';
}

// ```mermaid blocks in a page's markdown, in the order they appear on the page.
const MERMAID = /^```mermaid[^\n]*\n([\s\S]*?)^```[^\n]*$/gm;
const loadScript = src => new Promise((ok, no) => document.head.append(h('script', { src, onload: ok, onerror: no })));
let previews = 0;

async function openDiagram(i) {
  const data = await (await fetch(`/__edit/post?key=${encodeURIComponent(pageKey)}`)).json();
  const blocks = [...data.body.matchAll(MERMAID)], block = blocks[i];
  if (!window.mermaid) { await loadScript('/assets/vendor/mermaid.min.js'); await loadScript('/assets/mermaid-init.js'); }
  const code = h('textarea', { class: 'ed-page-body ed-dia-code', spellcheck: 'false', oninput: () => { clearTimeout(code.t); code.t = setTimeout(draw, 250); } },
    block ? block[1].replace(/\n$/, '') : 'flowchart LR\n  A[Start] --> B{Decide}\n  B -->|yes| C[Do it]\n  B -->|no| D[Skip]');
  const view = h('div', { class: 'ed-dia-view' }), msg = h('span', { class: 'ed-tip' });
  async function draw() {
    try {
      await mermaid.parse(code.value);
      view.innerHTML = (await mermaid.render(`ed-dia-${++previews}`, code.value)).svg;
      view.classList.remove('ed-stale'); msg.textContent = '';
    } catch (e) { view.classList.add('ed-stale'); msg.textContent = String(e.message || e).split('\n')[0]; }
  }
  async function write(text) {
    const at = block ? block.index : data.body.length, end = block ? at + block[0].length : at;
    const piece = text == null ? '' : `${block ? '' : '\n\n'}\`\`\`mermaid\n${text.trim()}\n\`\`\``;
    msg.textContent = 'Saving…';
    const out = await postPage({ key: pageKey, section: data.section, meta: data.meta, body: data.body.slice(0, at) + piece + data.body.slice(end) });
    if (out.ok) location.reload(); else msg.textContent = out.error || 'Could not save.';
  }
  const modal = h('div', { class: 'ed-cut ed-pagemodal', role: 'dialog', 'aria-label': 'Diagram' },
    h('div', { class: 'ed-cut-bar' }, h('b', {}, block ? `Diagram ${i + 1}` : 'New diagram'), msg, h('span', { class: 'ed-cut-gap' }),
      h('a', { class: 'ed-btnlink', href: 'https://mermaid.js.org/intro/syntax-reference.html', target: '_blank' }, 'Syntax help ↗'),
      block ? h('button', { type: 'button', class: 'ed-del', onclick: () => confirm('Delete this diagram from the page?') && write(null) }, 'Delete') : null,
      h('button', { type: 'button', onclick: () => modal.remove() }, 'Cancel'),
      h('button', { type: 'button', class: 'ed-cut-use', onclick: () => write(code.value) }, 'Save diagram')),
    h('div', { class: 'ed-page-grid ed-dia-grid' }, code, view));
  document.body.append(modal);
  code.focus(); draw();
}
