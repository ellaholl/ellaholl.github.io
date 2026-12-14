// Usage: node build.mjs
// Reads content/ and writes the static site:
//   index.html                 landing: the cover collage, then About me with links to the three sections
//   projects.html              all projects, grouped by category (content/projects/categories.json)
//   projects/<slug>.html       one page per content/projects/*.md
//   skills.html                the skill map (content/skills.json) with the projects and notes behind each skill
//   notes.html                 the notes library, filterable by topic
//   notes/<slug>.html          one page per content/notes/*.md (```mermaid blocks become diagrams)
//   creative.html              the art portfolio: a filterable gallery of content/creative/*.md, by year
//   creative/<slug>.html       one page per work or series
// Collage layouts live in content/collages/*.json (edit them visually with `npm run dev`, then open /?edit).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderStage, esc } from './assets/collage-render.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const read = f => readFileSync(join(root, f), 'utf8');
const json = f => JSON.parse(read(f));
const slugify = s => String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const list = v => String(v || '').split(',').map(t => t.trim()).filter(Boolean);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const when = d => { const [y, m] = String(d || '').split('-'); return m ? `${MONTHS[+m - 1] || ''} ${y}` : (y || ''); };

// ---------- markdown ----------
// Every generated page except index/projects/skills/creative lives one folder down, so site-relative
// links and images get "../".
const fixUrl = u => /^(https?:|mailto:|#|\/|data:)/.test(u) ? u : '../' + u;
function inline(s) {
  return esc(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => `<img src="${fixUrl(src)}" alt="${alt}" loading="lazy" data-zoom>`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => /^javascript:/i.test(u) ? t : `<a href="${fixUrl(u)}">${t}</a>`)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
function markdown(src) {
  const out = [], toc = [], lines = src.split('\n');
  let i = 0, diagrams = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) {
      const lang = l.slice(3).trim(), code = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
      i++;
      if (lang === 'mermaid') { // a diagram written as text, drawn in the browser by Mermaid
        diagrams++;
        out.push(`<figure class="diagram" data-zoom><div class="mermaid">${esc(code.join('\n'))}</div><button class="zoom-btn" type="button">Open full screen ⤢</button></figure>`);
      } else out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^\s*<[a-zA-Z!/]/.test(l)) { // raw HTML (embeds, iframes) passes through until a blank line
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
  return { html: out.join('\n'), toc, diagrams };
}
function parse(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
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
const categoriesAll = json('content/projects/categories.json').categories;
const categories = categoriesAll.filter(c => !c.hidden);
const skillMap = json('content/skills.json');
const skillById = new Map(skillMap.groups.flatMap(g => g.skills.map(s => [s.id, { ...s, group: g }])));
const collage = name => existsSync(join(root, `content/collages/${name}.json`)) ? json(`content/collages/${name}.json`) : { width: 1344, height: 600, pieces: [] };

// Reads every content/<folder>/*.md (files starting with _ are templates) into one list per collection.
function collection(folder, extra) {
  const dir = join(root, 'content', folder), out = [];
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter(f => f.endsWith('.md') && !f.startsWith('_'))) {
    const parsed = parse(read(`content/${folder}/${f}`));
    if (!parsed || !parsed.meta.title) { console.warn(`! ${folder}/${f}: needs a --- front matter block with a title, skipped`); continue; }
    const { meta, body } = parsed;
    if (/^(true|yes)$/i.test(meta.draft || '')) continue;
    const date = meta.date || '', md = markdown(body);
    const item = {
      slug: slugify(basename(f, '.md')), file: `content/${folder}/${f}`, title: meta.title, date, year: date.slice(0, 4),
      summary: meta.summary || '', tags: list(meta.tags), skills: list(meta.skills), role: meta.role || '', tools: meta.tools || '',
      cover: meta.cover || '', label: meta.label || '', labelColor: meta.labelcolor || '#ffffff', ...md, meta
    };
    for (const s of item.skills) if (!skillById.has(s)) console.warn(`! ${folder}/${f}: skill "${s}" is not in content/skills.json`);
    const kept = extra(item, meta);
    if (kept) out.push(kept);
  }
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));
}
const projects = collection('projects', (p, meta) => {
  const cat = categoriesAll.find(c => c.id === meta.category);
  if (!cat) { console.warn(`! ${p.file}: category "${meta.category}" is not in content/projects/categories.json, skipped`); return null; }
  if (cat.hidden) return null;
  return { ...p, category: cat.id, cover: p.cover || fallbackCover(p.title), repo: meta.repo || '', demo: meta.demo || '' };
});
const notes = collection('notes', (n, meta) => ({ ...n, topic: meta.topic || '' }));
const MEDIA = [{ id: 'photography', label: 'Photography' }, { id: 'art', label: 'Art' }, { id: 'life', label: 'Life' }];
const works = collection('creative', (w, meta) => {
  const images = list(meta.images);
  const cover = w.cover || images[0] || '';
  return { ...w, medium: MEDIA.some(m => m.id === meta.medium) ? meta.medium : 'art', place: meta.place || '', cover, images: images.length ? images : (cover ? [cover] : []) };
});
const inCat = id => projects.filter(p => p.category === id);
// About me's "Top skills": content/site.json topSkills if set, otherwise the skills with the most work behind them.
const topSkills = () => (site.topSkills?.length ? site.topSkills.filter(id => skillById.has(id))
  : [...skillById.keys()].sort((a, b) => [b, a].map(id => projects.filter(p => p.skills.includes(id)).length + notes.filter(n => n.skills.includes(id)).length).reduce((x, y) => x - y))).slice(0, 8);
const evidence = id => ({ projects: projects.filter(p => p.skills.includes(id)), notes: notes.filter(n => n.skills.includes(id)) });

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
const INSET = { hexagon: '-6px -14px', burst: '-10px -24px', slant: '-6px -16px', diamond: '-12px -20px', arrow: '-6px -18px' };
const TILT = { hexagon: '-3deg', burst: '4deg', slant: '-2deg', diamond: '0deg', arrow: '3deg' };
const tw = (shape, color) => `--c:${color};--s:${SHAPES[shape]};--in:${INSET[shape]};--r:${TILT[shape]}`;
// The four sections in the top bar, each its own page.
const SECTIONS = {
  skills: { label: 'Skills', href: 'skills.html', color: '#FFB3C7', shape: 'arrow' },
  notes: { label: 'Notes', href: 'notes.html', color: '#B9A2FF', shape: 'diamond' },
  projects: { label: 'Projects', href: 'projects.html', color: '#7EE0C3', shape: 'hexagon' },
  creative: { label: 'Creative', href: 'creative.html', color: '#F4B06A', shape: 'burst' }
};
const isImage = c => c && !/gradient\(|^#|^rgb|^hsl/.test(c);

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
  const ddLinks = {
    skills: skillMap.groups.map(g => `<a href="${base}skills.html#group-${g.id}">${esc(g.label)}<span>${g.skills.length}</span></a>`).join(''),
    notes: notes.map(n => `<a href="${base}notes/${n.slug}.html">${esc(n.title)}<span>${n.diagrams ? n.diagrams + ' ◇' : ''}</span></a>`).join('') || '<p class="dd-empty">Coming soon</p>',
    projects: projects.map(p => `<a href="${base}projects/${p.slug}.html">${esc(p.title)}<span>${esc(p.year)}</span></a>`).join('') || '<p class="dd-empty">Coming soon</p>',
    creative: MEDIA.map(m => `<a href="${base}creative.html#${m.id}">${m.label}<span>${works.filter(w => w.medium === m.id).length}</span></a>`).join('')
  };
  const allLabel = { skills: 'The whole skill map →', notes: 'All notes →', projects: 'All projects →', creative: 'All creative work →' };
  const tabs = Object.entries(SECTIONS).map(([id, s]) =>
    `<div class="tw" style="${tw(s.shape, s.color)}"><a class="tab${current === id ? ' on' : ''}" href="${base}${s.href}"${current === id ? ' aria-current="page"' : ''}>${s.label}</a><div class="dd">${ddLinks[id]}<a class="dd-all" href="${base}${s.href}">${allLabel[id]}</a></div></div>`).join('\n');
  return `<nav class="tabs" aria-label="Sections">${tabs}</nav>`;
}
function topbar(base, current, backHref, paper) {
  const back = backHref ? `<a class="back" href="${backHref}" aria-label="Go back" title="Back"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></a>` : '';
  return `<header class="bar${paper ? ' bar-paper' : ''}">
<div class="bar-l">${back}<a href="${base}index.html#top" class="eh-name">${esc(site.name)}</a></div>
${nav(base, current)}
</header>`;
}
const thumb = (cover, label, labelColor, base) => isImage(cover)
  ? `<div class="thumb"><img src="${base}${esc(cover)}" alt="" loading="lazy"></div>`
  : `<div class="thumb" style="background:${esc(cover)}">${label ? `<span class="thumb-label" style="color:${esc(labelColor)}">${esc(label)}</span>` : ''}</div>`;
const skillChips = (ids, base, cls = '') => ids.filter(id => skillById.has(id)).map(id => { const s = skillById.get(id); return `<a class="chip${cls}" href="${base}skills.html#skill-${id}" style="--dot:${s.group.color}">${esc(s.name)}</a>`; }).join('');
const projectCard = (p, base) => `<article class="card" id="${p.slug}"><a class="card-link" href="${base}projects/${p.slug}.html">${thumb(p.cover, p.label, p.labelColor, base)}<div class="card-t"><h3>${esc(p.title)}</h3><span>${esc(p.year)}</span></div>${p.summary ? `<p>${esc(p.summary)}</p>` : ''}</a>${p.skills.length ? `<div class="chips">${skillChips(p.skills.slice(0, 4), base)}</div>` : ''}</article>`;
const noteCard = (n, base) => `<a class="note-card" href="${base}notes/${n.slug}.html"><span class="note-meta">${esc([n.topic, when(n.date)].filter(Boolean).join(' · '))}</span><b>${esc(n.title)}</b>${n.summary ? `<span class="note-sum">${esc(n.summary)}</span>` : ''}<span class="note-foot">${n.diagrams ? `${n.diagrams} diagram${n.diagrams > 1 ? 's' : ''}` : 'Read'} →</span></a>`;
const footer = base => `<p class="legal">© ${new Date().getFullYear()} ${esc(site.name)} · <a href="${base}index.html#top">Back to top ↑</a></p>`;
const page = (title, base, bodyClass, inner, extraHead = '', scripts = '') => `${head(title, base, extraHead)}
<body class="${bodyClass}">
<div id="top"></div>
${inner}
<script src="${base}assets/site.js" defer></script>
${scripts}</body>
</html>
`;

// ---------- index.html: the cover, then About me with the three sections ----------
function indexPage() {
  const cover = collage('cover');
  const letters = [...site.name].map((ch, i) => ch === ' ' ? '<span class="sp"></span>' : `<span class="ltr" style="--i:${i};color:${['#7EE0C3', '#FFE27A', '#7FC8D1', '#F4B06A', '#FFB3C7', '#B9A2FF'][i % 6]}">${esc(ch)}</span>`).join('');
  const skillsCount = skillMap.groups.reduce((n, g) => n + g.skills.length, 0);
  const explore = [
    ['skills', `${skillsCount} skills`, 'A map of what I can do, linked to the projects and notes that show it.',
      `<span class="ex-chips">${skillMap.groups.slice(0, 5).map(g => `<i style="background:${g.color}">${esc(g.label)}</i>`).join('')}</span>`],
    ['notes', `${notes.length} note${notes.length === 1 ? '' : 's'} · ${notes.reduce((n, x) => n + x.diagrams, 0)} diagrams`, 'What I\'m learning, drawn out as big diagrams.',
      `<span class="ex-chips">${[...new Set(notes.map(n => n.topic).filter(Boolean))].slice(0, 4).map(t => `<i style="background:#B9A2FF">${esc(t)}</i>`).join('')}</span>`],
    ['projects', `${projects.length} project${projects.length === 1 ? '' : 's'}`, categories.map(c => c.label).join(', ') + '.',
      `<span class="ex-pics">${projects.slice(0, 3).map(p => isImage(p.cover) ? `<img src="${esc(p.cover)}" alt="">` : `<i style="background:${esc(p.cover)}"></i>`).join('')}</span>`],
    ['creative', `${works.length} work${works.length === 1 ? '' : 's'}`, 'Film photography, art and life, in a gallery by year.',
      `<span class="ex-pics">${works.slice(0, 3).map(w => `<img src="${esc(w.cover)}" alt="">`).join('')}</span>`]
  ].map(([id, count, text, preview]) => { const s = SECTIONS[id];
    return `<a class="ex" href="${s.href}" style="--c:${s.color};--s:${SHAPES[s.shape]}"><span class="ex-shape"></span><span class="ex-top"><b>${s.label}</b><span class="ex-count">${count}</span></span><span class="ex-text">${esc(text)}</span>${preview}<span class="ex-go">Open ${s.label.toLowerCase()} →</span></a>`; }).join('');
  return page(site.name, '', 'dark', `${topbar('', '')}
<section class="cover" aria-label="Cover">
<div class="collage flow fill" data-collage="cover" data-w="${cover.width}" data-h="${cover.height}">${renderStage(cover)}</div>
<a class="scroll-cue" href="#about">Scroll ↓</a>
</section>
<p class="big-name" aria-hidden="true">${esc(site.name)}</p>
<main>
<section id="about" class="about" aria-labelledby="about-t">
<div class="about-in">
<div class="about-l">
<p class="eyebrow">About me</p>
<h2 id="about-t" aria-label="${esc(site.name)}">${letters}</h2>
<p class="hi">Hi, I'm ${esc(site.name.split(' ')[0])}.</p>
<p class="bio">${esc(site.bio)}</p>
<p class="avail"><span></span>${esc(site.availability)}</p>
<div class="top-skills"><p class="eyebrow">Top skills</p><div class="chips">${skillChips(topSkills(), '', ' chip-lg')}</div><a class="top-skills-all" href="skills.html">See the full skill map, with the work behind each skill →</a></div>
</div>
<div class="about-r">
<img src="images/collage/montserrat.jpg" alt="" class="about-photo">
<a class="mail" href="mailto:${esc(site.email)}">${esc(site.email)}</a>
<div class="links">${site.links.map(l => `<a href="${esc(l.href)}">${esc(l.label)} ↗</a>`).join('')}</div>
</div>
<nav class="explore" aria-label="Explore">${explore}</nav>
${footer('')}
</div>
</section>
</main>`);
}

// ---------- projects.html ----------
function projectsPage() {
  const chips = categories.map(c => `<a class="chip chip-lg" href="#${c.id}" style="--dot:${c.color}">${esc(c.label)} <span>${inCat(c.id).length}</span></a>`).join('');
  const secs = categories.map((c, n) => {
    const items = inCat(c.id), cl = collage(c.id);
    return `<section id="${c.id}" class="sec" aria-labelledby="${c.id}-t">
<div class="collage bg" data-collage="${c.id}" data-w="${cl.width || 1344}" data-h="${cl.height || 900}">${renderStage(cl)}</div>
<div class="sec-in">
<div class="sec-hero"><p class="eyebrow">${String(n + 1).padStart(2, '0')} · ${items.length ? items.length + (items.length === 1 ? ' project' : ' projects') : 'coming soon'}</p><h2 id="${c.id}-t">${esc(c.label)}</h2><p class="blurb">${esc(c.blurb || '')}</p></div>
${items.length ? `<div class="cards">${items.map(p => projectCard(p, '')).join('')}</div>` : `<div class="empty">Nothing here yet. Add a markdown file to <code>content/projects/</code> with <code>category: ${c.id}</code>.</div>`}
</div>
</section>`;
  }).join('\n');
  return page(`Projects — ${site.name}`, '', 'dark', `${topbar('', 'projects', 'index.html#about')}
<main>
<header class="page-hero"><p class="eyebrow" style="color:${SECTIONS.projects.color}">Projects</p><h1>Things I've built and studied</h1><div class="chips">${chips}</div></header>
${secs}
<div class="page-foot">${footer('')}</div>
</main>`);
}

// ---------- projects/<slug>.html ----------
function projectPage(p) {
  const cat = categoriesAll.find(c => c.id === p.category);
  const sib = inCat(p.category), i = sib.indexOf(p), prev = sib[i - 1], next = sib[i + 1];
  const facts = [['Role', p.role], ['Tools', p.tools], ['Year', p.year]].filter(f => f[1]);
  const cover = isImage(p.cover) ? `<div class="pj-cover"><img src="../${esc(p.cover)}" alt="${esc(p.title)}" data-zoom></div>`
    : `<div class="pj-cover" style="background:${esc(p.cover)}">${p.label ? `<span class="thumb-label" style="color:${esc(p.labelColor)}">${esc(p.label)}</span>` : ''}</div>`;
  const pn = (q, dir) => q ? `<a class="nx${dir === 'next' ? ' nx-r' : ''}" href="${q.slug}.html"><span>${dir === 'next' ? 'Next →' : '← Previous'}</span><b>${esc(q.title)}</b></a>` : '<span></span>';
  const buttons = [[p.repo, 'Code on GitHub ↗'], [p.demo, 'Open the live version ↗']].filter(b => b[0]).map(([u, t]) => `<a class="btn" href="${esc(fixUrl(u))}">${t}</a>`).join('');
  return page(`${p.title} — ${site.name}`, '../', 'dark', `${topbar('../', 'projects', `../projects.html#${p.category}`)}
<main class="pj" style="--c:${cat.color}">
<header class="pj-hero">
<div class="pj-tags"><a class="pj-tag" href="../projects.html#${cat.id}" style="clip-path:${SHAPES.hexagon}">${esc(cat.label)}</a><span class="pj-meta">${esc(when(p.date))}</span></div>
<h1>${esc(p.title)}</h1>
${p.summary ? `<p class="pj-sum">${esc(p.summary)}</p>` : ''}
${buttons ? `<div class="btns">${buttons}</div>` : ''}
<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}${p.skills.length ? `<div class="facts-wide"><dt>Skills</dt><dd class="chips">${skillChips(p.skills, '../')}</dd></div>` : ''}</dl>
</header>
${cover}
<div class="pj-body">
${p.toc.length > 1 ? `<nav class="toc" aria-label="On this page"><p>On this page</p>${p.toc.map(t => `<a href="#${t.id}">${t.text}</a>`).join('')}</nav>` : '<span></span>'}
<article class="prose">${p.html}</article>
</div>
<div class="pn">${pn(prev, 'prev')}${pn(next, 'next')}</div>
<div class="pj-foot"><a href="mailto:${esc(site.email)}">${esc(site.email)}</a>${footer('../')}</div>
</main>`, '', p.diagrams ? mermaidScripts('../') : '');
}

// ---------- skills.html + notes/<slug>.html ----------
function mermaidScripts(base) {
  // Mermaid draws ```mermaid blocks as SVG. It is a big library, so only pages with diagrams load it.
  return `<script src="${base}assets/vendor/mermaid.min.js"></script>
<script>
mermaid.initialize({ startOnLoad: true, theme: 'base', securityLevel: 'strict', flowchart: { curve: 'basis', htmlLabels: true },
  themeVariables: { darkMode: true, background: '#16161A', fontFamily: 'Inter, system-ui, sans-serif', fontSize: '15px',
    primaryColor: '#232329', primaryTextColor: '#F2F2F0', primaryBorderColor: '#B9A2FF', lineColor: '#A9A9B0',
    secondaryColor: '#1F1A10', secondaryBorderColor: '#FFE27A', secondaryTextColor: '#F2F2F0',
    tertiaryColor: '#16161A', tertiaryBorderColor: '#7EE0C3', tertiaryTextColor: '#F2F2F0',
    clusterBkg: '#121216', clusterBorder: '#34343C', titleColor: '#F2F2F0', edgeLabelBackground: '#16161A',
    actorBkg: '#232329', actorBorder: '#B9A2FF', actorTextColor: '#F2F2F0', signalColor: '#A9A9B0', signalTextColor: '#F2F2F0',
    noteBkgColor: '#FFE27A', noteTextColor: '#3A2E00', noteBorderColor: '#FFE27A',
    pie1: '#B9A2FF', pie2: '#7EE0C3', pie3: '#FFE27A', pie4: '#F4B06A', pie5: '#FFB3C7', pie6: '#7FC8D1',
    pieTitleTextColor: '#F2F2F0', pieSectionTextColor: '#0E0E10', pieLegendTextColor: '#F2F2F0', pieStrokeColor: '#0E0E10' } });
</script>
`;
}
function skillsPage() {
  const cl = collage('skills');
  const map = skillMap.groups.map(g => `<div class="sk-group" id="group-${g.id}" style="--c:${g.color}"><h3><i></i>${esc(g.label)}</h3><div class="sk-chips">${g.skills.map(s => {
    const ev = evidence(s.id), n = ev.projects.length + ev.notes.length;
    return `<a class="sk-chip${n ? '' : ' sk-none'}" href="#skill-${s.id}" style="--w:${Math.min(n, 4)}">${esc(s.name)}${n ? `<span>${n}</span>` : ''}</a>`; }).join('')}</div></div>`).join('');
  const details = skillMap.groups.map(g => `<section class="sk-detail-group" style="--c:${g.color}" aria-label="${esc(g.label)}"><h3 class="sk-gh"><i></i>${esc(g.label)}</h3><div class="sk-cards">${g.skills.map(s => {
    const ev = evidence(s.id);
    const items = [
      ...ev.projects.map(p => `<a class="ev" href="projects/${p.slug}.html">${isImage(p.cover) ? `<img src="${esc(p.cover)}" alt="">` : `<i style="background:${esc(p.cover)}"></i>`}<span><small>Project</small>${esc(p.title)}</span></a>`),
      ...ev.notes.map(n => `<a class="ev" href="notes/${n.slug}.html"><i class="ev-note">${n.diagrams ? '◇' : '¶'}</i><span><small>Note${n.diagrams ? ` · ${n.diagrams} diagram${n.diagrams > 1 ? 's' : ''}` : ''}</small>${esc(n.title)}</span></a>`)];
    return `<article class="sk-card" id="skill-${s.id}"><h4>${esc(s.name)}</h4>${s.blurb ? `<p>${esc(s.blurb)}</p>` : ''}${items.length ? `<div class="evs">${items.join('')}</div>` : '<p class="sk-empty">Nothing linked yet.</p>'}</article>`; }).join('')}</div></section>`).join('');
  return page(`Skills — ${site.name}`, '', 'dark', `${topbar('', 'skills', 'index.html#about')}
<main>
<section class="sec sec-hero-only">
<div class="collage bg" data-collage="skills" data-w="${cl.width || 1344}" data-h="${cl.height || 800}">${renderStage(cl)}</div>
<div class="sec-in"><div class="sec-hero"><p class="eyebrow" style="color:${SECTIONS.skills.color}">Skills</p><h2>Skill map</h2><p class="blurb">${esc(skillMap.intro || '')}</p></div></div>
</section>
<section class="sk-map" aria-label="Skill map">${map}</section>
<div class="sk-details">${details}</div>

<div class="page-foot">${footer('')}</div>
</main>`);
}
function notesPage() {
  const topics = [...new Set(notes.map(n => n.topic).filter(Boolean))];
  const chips = [`<button type="button" class="f-chip on" data-f="all">All <span>${notes.length}</span></button>`, ...topics.map(t => `<button type="button" class="f-chip" data-f="${slugify(t)}">${esc(t)} <span>${notes.filter(n => n.topic === t).length}</span></button>`)].join('');
  return page(`Notes — ${site.name}`, '', 'dark', `${topbar('', 'notes', 'index.html#about')}
<main>
<header class="page-hero notes-hero"><p class="eyebrow" style="color:${SECTIONS.notes.color}">Notes</p><h1>Notes and diagrams</h1><p class="blurb">What I'm learning, drawn out as big diagrams. Open any diagram full screen to zoom in. Free to read and share.</p>${topics.length ? `<div class="f-chips f-dark" role="group" aria-label="Filter by topic">${chips}</div>` : ''}</header>
<section class="notes-lib" aria-label="All notes">
${notes.length ? `<div class="notes-grid">${notes.map(n => noteCard(n, '').replace('<a class="note-card"', `<a class="note-card" data-medium="${slugify(n.topic || 'other')}"`)).join('')}</div>` : '<div class="empty">No notes yet. Add a markdown file to <code>content/notes/</code>.</div>'}
</section>
<div class="page-foot">${footer('')}</div>
</main>`);
}
function notePage(n) {
  const i = notes.indexOf(n), prev = notes[i + 1], next = notes[i - 1];
  const pn = (q, dir) => q ? `<a class="nx${dir === 'next' ? ' nx-r' : ''}" href="${q.slug}.html"><span>${dir === 'next' ? 'Newer →' : '← Older'}</span><b>${esc(q.title)}</b></a>` : '<span></span>';
  return page(`${n.title} — ${site.name}`, '../', 'dark', `${topbar('../', 'notes', '../notes.html')}
<main class="pj note" style="--c:#B9A2FF">
<header class="pj-hero">
<div class="pj-tags"><a class="pj-tag" href="../notes.html" style="clip-path:${SHAPES.diamond};padding:8px 30px">Note</a><span class="pj-meta">${esc([n.topic, when(n.date)].filter(Boolean).join(' · '))}</span></div>
<h1>${esc(n.title)}</h1>
${n.summary ? `<p class="pj-sum">${esc(n.summary)}</p>` : ''}
${n.skills.length ? `<div class="chips" style="margin-top:24px">${skillChips(n.skills, '../')}</div>` : ''}
</header>
<div class="pj-body">
${n.toc.length > 1 ? `<nav class="toc" aria-label="On this page"><p>On this page</p>${n.toc.map(t => `<a href="#${t.id}">${t.text}</a>`).join('')}</nav>` : '<span></span>'}
<article class="prose">${n.html}</article>
</div>
<div class="pn">${pn(prev, 'prev')}${pn(next, 'next')}</div>
<div class="pj-foot">${footer('../')}</div>
</main>`, '', n.diagrams ? mermaidScripts('../') : '');
}

// ---------- creative.html + creative/<slug>.html ----------
function creativePage() {
  const years = [...new Set(works.map(w => w.year || '—'))];
  const chips = [`<button type="button" class="f-chip on" data-f="all">All <span>${works.length}</span></button>`, ...MEDIA.map(m => `<button type="button" class="f-chip" data-f="${m.id}">${m.label} <span>${works.filter(w => w.medium === m.id).length}</span></button>`)].join('');
  const grid = years.map(y => `<section class="cr-year" data-year="${esc(y)}" aria-label="${esc(y)}"><h2 class="cr-y">${esc(y)}</h2><div class="masonry">${works.filter(w => (w.year || '—') === y).map(w =>
    `<a class="work" data-medium="${w.medium}" href="creative/${w.slug}.html"><img src="${esc(w.cover)}" alt="${esc(w.title)}" loading="lazy"><span class="work-cap"><b>${esc(w.title)}</b><span>${esc([MEDIA.find(m => m.id === w.medium).label, w.place].filter(Boolean).join(' · '))}${w.images.length > 1 ? ` · ${w.images.length} images` : ''}</span></span></a>`).join('')}</div></section>`).join('');
  return page(`Creative — ${site.name}`, '', 'paper', `${topbar('', 'creative', 'index.html#about', true)}
<main class="cr">
<header class="cr-head"><p class="eyebrow">Creative</p><h1>Film, art, and everything in between</h1><div class="f-chips" role="group" aria-label="Filter">${chips}</div></header>
${works.length ? grid : '<div class="empty paper-empty">No work yet. Add a markdown file to <code>content/creative/</code>.</div>'}
</main>
<footer class="cr-foot"><a href="index.html#about">← Back to About me</a><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></footer>`);
}
function workPage(w) {
  const i = works.indexOf(w), prev = works[i + 1], next = works[i - 1];
  const pn = (q, dir) => q ? `<a class="cr-nx${dir === 'next' ? ' nx-r' : ''}" href="${q.slug}.html"><img src="../${esc(q.cover)}" alt=""><span><small>${dir === 'next' ? 'Newer →' : '← Older'}</small><b>${esc(q.title)}</b></span></a>` : '<span></span>';
  const meta = [MEDIA.find(m => m.id === w.medium).label, w.place, when(w.date), w.tools].filter(Boolean);
  return page(`${w.title} — ${site.name}`, '../', 'paper', `${topbar('../', 'creative', '../creative.html', true)}
<main class="cr-work">
<header class="cr-work-head"><p class="eyebrow">${esc(meta.join(' · '))}</p><h1>${esc(w.title)}</h1>${w.summary ? `<p class="cr-sum">${esc(w.summary)}</p>` : ''}</header>
<div class="cr-images">${w.images.map(src => `<figure><img src="../${esc(src)}" alt="${esc(w.title)}" loading="lazy" data-zoom></figure>`).join('')}</div>
${w.html.trim() ? `<article class="prose cr-text">${w.html}</article>` : ''}
<nav class="cr-pn" aria-label="More work">${pn(prev, 'prev')}${pn(next, 'next')}</nav>
</main>
<footer class="cr-foot"><a href="../creative.html">← All creative work</a><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></footer>`);
}

// ---------- write ----------
function writeFolder(dir, items, render) {
  const d = join(root, dir);
  if (!existsSync(d)) mkdirSync(d);
  const keep = new Set(items.map(x => `${x.slug}.html`));
  for (const f of readdirSync(d)) if (f.endsWith('.html') && !keep.has(f)) rmSync(join(d, f)); // a deleted or drafted page
  for (const x of items) writeFileSync(join(d, `${x.slug}.html`), render(x));
}
writeFileSync(join(root, 'index.html'), indexPage());
writeFileSync(join(root, 'projects.html'), projectsPage());
writeFileSync(join(root, 'skills.html'), skillsPage());
writeFileSync(join(root, 'notes.html'), notesPage());
writeFileSync(join(root, 'creative.html'), creativePage());
writeFolder('projects', projects, projectPage);
writeFolder('notes', notes, notePage);
writeFolder('creative', works, workPage);
for (const old of ['scrapbook.html']) if (existsSync(join(root, old))) rmSync(join(root, old)); // replaced by creative.html
if (existsSync(join(root, 'work'))) rmSync(join(root, 'work'), { recursive: true }); // project pages moved to projects/
console.log(`Built index, projects (${projects.length}), skills, notes (${notes.length}), creative (${works.length} works).`);
