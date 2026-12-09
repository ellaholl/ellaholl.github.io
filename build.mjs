// Usage: node build.mjs
// Reads content/ and writes the static site: index.html, scrapbook.html and work/<slug>.html.
// A section with "hidden": true in content/sections.json is left off the site (its posts get no pages).
// Collage layouts live in content/collages/*.json (edit them visually with `npm run dev`, then open /?edit).
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderStage, esc } from './assets/collage-render.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const read = f => readFileSync(join(root, f), 'utf8');
const json = f => JSON.parse(read(f));

// ---------- markdown ----------
const slugify = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function inline(s) {
  return esc(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => `<img src="${fixUrl(src)}" alt="${alt}" loading="lazy">`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => /^javascript:/i.test(u) ? t : `<a href="${fixUrl(u)}">${t}</a>`)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
// Project pages live one folder down (work/), so site-relative links and images need "../".
const fixUrl = u => /^(https?:|mailto:|#|\/|data:)/.test(u) ? u : '../' + u;

function markdown(src) {
  const out = [], toc = [], lines = src.split('\n');
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) {
      const code = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); continue;
    }
    // Raw HTML blocks (embeds, iframes) pass through untouched until a blank line.
    if (/^\s*<[a-zA-Z!/]/.test(l)) {
      const block = [];
      while (i < lines.length && lines[i].trim()) block.push(lines[i++]);
      out.push(block.join('\n')); continue;
    }
    let m = l.match(/^(#{1,3})\s+(.*)/);
    if (m) {
      const n = m[1].length + 1, html = inline(m[2]), id = slugify(m[2]);
      if (m[1].length === 2) toc.push({ id, text: html });
      out.push(`<h${n} id="${id}">${html}</h${n}>`); i++; continue;
    }
    if (/^>\s?/.test(l)) {
      const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${inline(q.join(' '))}</blockquote>`); continue;
    }
    if (/^([-*]|\d+\.)\s+/.test(l)) {
      const tag = /^\d/.test(l) ? 'ol' : 'ul', li = [];
      while (i < lines.length && /^([-*]|\d+\.)\s+/.test(lines[i])) li.push(`<li>${inline(lines[i++].replace(/^([-*]|\d+\.)\s+/, ''))}</li>`);
      out.push(`<${tag}>${li.join('')}</${tag}>`); continue;
    }
    const p = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,3}\s|>|([-*]|\d+\.)\s|\s*<[a-zA-Z!/])/.test(lines[i])) p.push(lines[i++]);
    out.push(`<p>${inline(p.join(' '))}</p>`);
  }
  return { html: out.join('\n'), toc };
}

function parse(text) {
  text = text.replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return null;
  const meta = {};
  for (const line of m[1].split('\n')) {
    const k = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (k) meta[k[1].toLowerCase()] = k[2].trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return { meta, body: m[2] };
}

function fallbackCover(title) {
  let h = 0; for (const c of title) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(145deg,hsl(${h},55%,42%),hsl(${(h + 60) % 360},60%,28%))`;
}

// ---------- content ----------
const site = json('content/site.json');
const sections = json('content/sections.json').filter(s => !s.hidden);
const work = sections.filter(s => s.group === 'work');
const collage = name => existsSync(join(root, `content/collages/${name}.json`)) ? json(`content/collages/${name}.json`) : { width: 1344, height: 600, pieces: [] };

const posts = [], seen = new Set(), known = new Set(json('content/sections.json').map(s => s.id)); // hidden sections count as known
for (const d of readdirSync(join(root, 'content'))) {
  const dir = join(root, 'content', d);
  if (statSync(dir).isDirectory() && !known.has(d) && d !== 'collages') console.warn(`! content/${d} is not listed in content/sections.json, skipped`);
}
for (const sec of sections) {
  const dir = join(root, 'content', sec.id);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter(f => f.endsWith('.md') && !f.startsWith('_'))) {
    const parsed = parse(readFileSync(join(dir, f), 'utf8'));
    if (!parsed || !parsed.meta.title) { console.warn(`! ${sec.id}/${f}: needs a --- front matter block with a title, skipped`); continue; }
    const { meta, body } = parsed;
    if (/^(true|yes)$/i.test(meta.draft || '')) continue;
    let slug = slugify(basename(f, '.md'));
    if (seen.has(slug)) slug = `${sec.id}-${slug}`;
    seen.add(slug);
    const date = meta.date || '';
    const md = markdown(body);
    posts.push({
      slug, section: sec.id, title: meta.title, date, year: date.slice(0, 4),
      tags: (meta.tags || '').split(',').map(t => t.trim()).filter(Boolean),
      role: meta.role || '', tools: meta.tools || '', summary: meta.summary || '',
      cover: meta.cover || fallbackCover(meta.title), label: meta.label || '', labelColor: meta.labelcolor || '#ffffff',
      html: md.html, toc: md.toc
    });
  }
}
posts.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));
const inSec = id => posts.filter(p => p.section === id);

// ---------- shared bits ----------
const SHAPES = {
  hexagon: 'polygon(12% 0,88% 0,100% 50%,88% 100%,12% 100%,0 50%)',
  burst: 'polygon(50.0% 0.0%,58.9% 11.0%,71.7% 5.0%,74.9% 18.7%,89.1% 18.8%,86.0% 32.6%,98.7% 38.9%,90.0% 50.0%,98.7% 61.1%,86.0% 67.4%,89.1% 81.2%,74.9% 81.3%,71.7% 95.0%,58.9% 89.0%,50.0% 100.0%,41.1% 89.0%,28.3% 95.0%,25.1% 81.3%,10.9% 81.2%,14.0% 67.4%,1.3% 61.1%,10.0% 50.0%,1.3% 38.9%,14.0% 32.6%,10.9% 18.8%,25.1% 18.7%,28.3% 5.0%,41.1% 11.0%)',
  slant: 'polygon(16% 0,100% 0,84% 100%,0 100%)',
  diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)',
  arrow: 'polygon(0 0,84% 0,100% 50%,84% 100%,0 100%,12% 50%)'
};
// How far each hover shape reaches past its tab. Kept small vertically so the shape stays inside the
// 72px top bar (it sits at the top of the window, so anything taller would be cut off).
const INSET = { hexagon: '-6px -14px', burst: '-10px -24px', slant: '-6px -16px', diamond: '-12px -30px', arrow: '-6px -18px' };
const TILT = { hexagon: '-3deg', burst: '4deg', slant: '-2deg', diamond: '0deg', arrow: '3deg' };
const tw = (shape, color) => `--c:${color};--s:${SHAPES[shape]};--in:${INSET[shape]};--r:${TILT[shape]}`;

function head(title, base, extra = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(site.bio)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${base}assets/site.css">
${extra}</head>`;
}

function nav(base, current) {
  const tabs = work.map(s => {
    const list = inSec(s.id);
    const links = list.map(p => `<a href="${base}work/${p.slug}.html">${esc(p.title)}<span>${esc(p.year)}</span></a>`).join('');
    const dd = `<div class="dd">${links || '<p class="dd-empty">Coming soon</p>'}<a class="dd-all" href="${base}index.html#${s.id}">See the whole section →</a></div>`;
    return `<div class="tw" style="${tw(s.shape, s.color)}"><a class="tab${current === s.id ? ' on' : ''}" href="${base}index.html#${s.id}">${esc(s.label)}</a>${dd}</div>`;
  }).join('\n');
  const about = `<div class="tw" style="${tw('arrow', '#FFB3C7')}"><a class="tab" href="${base}index.html#about">About me</a><div class="dd dd-r"><a href="${base}index.html#about">Bio</a><a href="${base}scrapbook.html">Scrapbook</a><a href="mailto:${esc(site.email)}">Email me</a>${site.links.filter(l => /résumé|resume|linkedin/i.test(l.label)).map(l => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join('')}</div></div>`;
  return `<nav class="tabs" aria-label="Sections">${tabs}\n${about}</nav>`;
}

function topbar(base, current, backHref) {
  const back = backHref ? `<a class="back" href="${backHref}" aria-label="Go back" title="Back"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></a>` : '';
  return `<header class="bar">
<div class="bar-l">${back}<a href="${base}index.html#top" class="eh-name">${esc(site.name)}</a></div>
${nav(base, current)}
</header>`;
}

const thumb = (p, base) => /^(linear|radial|repeating)-gradient|^#|^rgb|^hsl/.test(p.cover)
  ? `<div class="thumb" style="background:${esc(p.cover)}">${p.label ? `<span class="thumb-label" style="color:${esc(p.labelColor)}">${esc(p.label)}</span>` : ''}</div>`
  : `<div class="thumb"><img src="${base}${esc(p.cover)}" alt="" loading="lazy"></div>`;

const card = (p, base) => `<a class="card" id="${p.slug}" href="${base}work/${p.slug}.html">${thumb(p, base)}<div class="card-t"><h3>${esc(p.title)}</h3><span>${esc(p.year)}</span></div><p>${esc(p.tags.slice(0, 3).join(' · '))}</p></a>`;

const footer = (base) => `<p class="legal">© ${new Date().getFullYear()} ${esc(site.name)} · <a href="${base}index.html#top">Back to top ↑</a></p>`;

// ---------- index.html ----------
function indexPage() {
  const cover = collage('cover');
  const secs = work.map((s, n) => {
    const list = inSec(s.id), c = collage(s.id);
    return `<section id="${s.id}" class="sec" aria-labelledby="${s.id}-t">
<div class="collage bg" data-collage="${s.id}" data-w="${c.width || 1344}" data-h="${c.height || 900}">${renderStage(c)}</div>
<div class="sec-in">
<div class="sec-hero"><p class="eyebrow">${String(n + 1).padStart(2, '0')} · ${list.length ? list.length + (list.length === 1 ? ' project' : ' projects') : 'coming soon'}</p><h2 id="${s.id}-t">${esc(s.label)}</h2><p class="blurb">${esc(s.blurb || '')}</p></div>
${list.length ? `<div class="cards">${list.map(p => card(p, '')).join('')}</div>` : `<div class="empty">Nothing here yet. Add a markdown file to <code>content/${s.id}/</code> and it will show up here.</div>`}
</div>
</section>`;
  }).join('\n');
  const letters = [...site.name].map((ch, i) => ch === ' ' ? '<span class="sp"></span>' : `<span class="ltr" style="--i:${i};color:${['#7EE0C3', '#FFE27A', '#7FC8D1', '#F4B06A', '#FFB3C7', '#B9A2FF'][i % 6]}">${esc(ch)}</span>`).join('');
  return `${head(site.name, '')}
<body class="dark">
<div id="top"></div>
${topbar('', '')}
<section class="cover" aria-label="Cover">
<div class="collage flow fill" data-collage="cover" data-w="${cover.width}" data-h="${cover.height}">${renderStage(cover)}</div>
<a class="scroll-cue" href="#${work[0].id}">Scroll ↓</a>
</section>
<p class="big-name" aria-hidden="true">${esc(site.name)}</p>
<main>
${secs}
<section id="about" class="about" aria-labelledby="about-t">
<div class="about-in">
<div class="about-l">
<p class="eyebrow">${String(work.length + 1).padStart(2, '0')} · About me</p>
<h2 id="about-t" aria-label="${esc(site.name)}">${letters}</h2>
<p class="hi">Hi, I'm ${esc(site.name.split(' ')[0])}.</p>
<p class="bio">${esc(site.bio)}</p>
<p class="avail"><span></span>${esc(site.availability)}</p>
</div>
<div class="about-r">
<img src="images/collage/montserrat.jpg" alt="" class="about-photo">
<a class="mail" href="mailto:${esc(site.email)}">${esc(site.email)}</a>
<div class="links">${site.links.map(l => `<a href="${esc(l.href)}">${esc(l.label)} ↗</a>`).join('')}</div>
</div>
<a class="otc" href="scrapbook.html"><span><span class="eyebrow">Scrapbook</span><span class="otc-t">${esc(site.scrapbook)}</span></span><span class="otc-pics"><img src="images/collage/oregon.jpg" alt=""><img src="images/collage/montserrat.jpg" alt=""><span class="otc-planet"></span></span></a>
${footer('')}
</div>
</section>
</main>
<script src="assets/site.js" defer></script>
</body>
</html>
`;
}

// ---------- scrapbook.html ----------
// content/timeline.json lists the chapters of your life; each has its own collage, content/collages/scrap-<id>.json.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const when = d => { const [y, m] = String(d || '').split('-'); return m ? `${MONTHS[+m - 1] || ''} ${y}` : (y || ''); };
function timeline() {
  const t = existsSync(join(root, 'content/timeline.json')) ? json('content/timeline.json') : { events: [] };
  const evs = [...(t.events || [])].filter(e => e.id).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (t.order !== 'oldest-first') evs.reverse();
  return evs;
}
function creativePage() {
  const c = collage('creative');
  const evs = timeline();
  const years = [];
  for (const e of evs) { const y = String(e.date || '').slice(0, 4) || '—'; if (!years.length || years.at(-1).year !== y) years.push({ year: y, evs: [] }); years.at(-1).evs.push(e); }
  const rail = `<nav class="tl-rail" aria-label="Timeline">
<a class="tl-top" href="#top">Everything</a>
${years.map(y => `<div class="tl-year"><span class="tl-y">${esc(y.year)}</span>${y.evs.map(e => `<a href="#ev-${esc(e.id)}"><i></i><span>${esc(e.title)}</span><small>${esc(when(e.date).replace(/ \d{4}$/, ''))}</small></a>`).join('')}</div>`).join('\n')}
</nav>`;
  const chapters = evs.map(e => {
    const cc = collage(`scrap-${e.id}`);
    if (!cc.width || cc.width === 1344) cc.width = 1200;
    return `<section class="tl-ev" id="ev-${esc(e.id)}" data-ev="${esc(e.id)}" aria-labelledby="ev-${esc(e.id)}-t">
<header class="tl-head"><p class="tl-when">${esc(when(e.date))}${e.place ? ` · ${esc(e.place)}` : ''}</p><h2 id="ev-${esc(e.id)}-t">${esc(e.title)}</h2>${e.note ? `<p class="tl-note">${esc(e.note)}</p>` : ''}</header>
<div class="collage flow stack-mobile" data-collage="scrap-${esc(e.id)}" data-w="${cc.width}" data-h="${cc.height}" style="aspect-ratio:${cc.width}/${cc.height}">${renderStage(cc)}</div>
</section>`;
  }).join('\n');
  return `${head(`Scrapbook — ${site.name}`, '')}
<body class="paper">
<div id="top"></div>
<header class="bar bar-paper">
<div class="bar-l"><a href="index.html" class="eh-name">${esc(site.name)}</a></div>
<a class="pill" href="index.html">← Back to my work</a>
</header>
<div class="tl">
${rail}
<main class="tl-main">
<div class="creative">
<div class="cr-title"><p class="eyebrow">Film, art, and everything in between</p><h1>Scrap<br>book</h1></div>
<div class="collage flow stack-mobile" data-collage="creative" data-w="${c.width}" data-h="${c.height}" style="aspect-ratio:${c.width}/${c.height}">${renderStage(c)}</div>
</div>
<div class="tl-intro"><p class="eyebrow">Timeline</p><h2>Chapters</h2></div>
${chapters}
</main>
</div>
<footer class="cr-foot"><a href="index.html">← Back to my work</a><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></footer>
<script src="assets/site.js" defer></script>
</body>
</html>
`;
}

// ---------- work/<slug>.html ----------
function projectPage(p) {
  const sec = sections.find(s => s.id === p.section);
  const isWork = sec.group === 'work';
  const color = sec.color || '#F4B06A', shape = sec.shape || 'slant';
  const sib = inSec(p.section), i = sib.indexOf(p);
  const prev = sib[i - 1], next = sib[i + 1];
  const backHref = isWork ? `../index.html#${p.section}` : '../scrapbook.html';
  const facts = [['Role', p.role], ['Tools', p.tools], ['Year', p.year], ['Tags', p.tags.join(', ')]].filter(f => f[1]);
  const coverImg = /gradient|^#/.test(p.cover)
    ? `<div class="pj-cover" style="background:${esc(p.cover)}">${p.label ? `<span class="thumb-label" style="color:${esc(p.labelColor)}">${esc(p.label)}</span>` : ''}</div>`
    : `<div class="pj-cover"><img src="../${esc(p.cover)}" alt="${esc(p.title)}"></div>`;
  const pn = (q, dir) => q ? `<a class="nx${dir === 'next' ? ' nx-r' : ''}" href="${q.slug}.html"><span>${dir === 'next' ? 'Next →' : '← Previous'}</span><b>${esc(q.title)}</b></a>` : '<span></span>';
  return `${head(`${p.title} — ${site.name}`, '../')}
<body class="dark">
${topbar('../', p.section, backHref)}
<main class="pj" style="--c:${color}">
<header class="pj-hero">
<div class="pj-tags"><span class="pj-tag" style="clip-path:${SHAPES[shape]}">${esc(sec.label)}</span><span class="pj-meta">${esc([p.year, p.tags[0]].filter(Boolean).join(' · '))}</span></div>
<h1>${esc(p.title)}</h1>
${p.summary ? `<p class="pj-sum">${esc(p.summary)}</p>` : ''}
${facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
</header>
${coverImg}
<div class="pj-body">
${p.toc.length > 1 ? `<nav class="toc" aria-label="On this page"><p>On this page</p>${p.toc.map(t => `<a href="#${t.id}">${t.text}</a>`).join('')}</nav>` : '<span></span>'}
<article class="prose">${p.html}</article>
</div>
<div class="pn">${pn(prev, 'prev')}${pn(next, 'next')}</div>
<div class="pj-foot"><a href="mailto:${esc(site.email)}">${esc(site.email)}</a>${footer('../')}</div>
</main>
<script src="../assets/site.js" defer></script>
</body>
</html>
`;
}

// ---------- write ----------
writeFileSync(join(root, 'index.html'), indexPage());
writeFileSync(join(root, 'scrapbook.html'), creativePage());
if (existsSync(join(root, 'creative.html'))) rmSync(join(root, 'creative.html')); // renamed to scrapbook.html
const workDir = join(root, 'work');
if (!existsSync(workDir)) mkdirSync(workDir);
const pages = new Set(posts.map(p => `${p.slug}.html`));
for (const f of readdirSync(workDir)) if (f.endsWith('.html') && !pages.has(f)) rmSync(join(workDir, f)); // a deleted or drafted post
for (const p of posts) writeFileSync(join(workDir, `${p.slug}.html`), projectPage(p));
console.log(`Built index.html, scrapbook.html and ${posts.length} project pages.`);
