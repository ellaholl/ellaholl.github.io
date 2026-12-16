// Usage: node build.mjs
// Reads content/ and writes the static site:
//   /                    index.html: the cover collage, then About me with links to the three sections
//   /projects/           all projects in one list, newest first
//   /projects/<slug>/    one page per content/projects/*.md
//   /skills/             the skill map (content/skills.json) with the projects and notes behind each skill
//   /notes/              the notes library, filterable by topic
//   /notes/<slug>/       one page per content/notes/*.md (```mermaid blocks become diagrams)
//   /creative/           the art portfolio: a filterable gallery of content/creative/*.md, by year
//   /creative/<slug>/    one page per work or series
//   404.html             the "page not found" page GitHub Pages shows
// Each page is written as <address>/index.html so its address has no ".html". The pages are put
// together with relative links as if they lived at their old addresses (projects/<slug>.html and so
// on), then one last step (finalize) turns every link into a clean address from the site root.
// The old .html addresses stay as tiny pages that forward to the new ones, so shared links keep working.
// Collage layouts live in content/collages/*.json (edit them visually with `npm run dev`, then open /?edit).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderStage, esc, clean } from './assets/collage-render.js';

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
const projects = collection('projects', (p, meta) => ({ ...p, cover: p.cover || fallbackCover(p.title), repo: meta.repo || '', demo: meta.demo || '' }));
const notes = collection('notes', (n, meta) => ({ ...n, topic: meta.topic || '' }));
const MEDIA = [{ id: 'photography', label: 'Photography' }, { id: 'art', label: 'Art' }, { id: 'life', label: 'Life' }];
const works = collection('creative', (w, meta) => {
  const images = list(meta.images);
  const cover = w.cover || images[0] || '';
  return { ...w, medium: MEDIA.some(m => m.id === meta.medium) ? meta.medium : 'art', place: meta.place || '', cover, images: images.length ? images : (cover ? [cover] : []) };
});
// About me's "Top skills": content/site.json topSkills if set, otherwise the skills with the most work behind them.
const topSkills = () => (site.topSkills?.length ? site.topSkills.filter(id => skillById.has(id))
  : [...skillById.keys()].sort((a, b) => [b, a].map(id => projects.filter(p => p.skills.includes(id)).length + notes.filter(n => n.skills.includes(id)).length).reduce((x, y) => x - y))).slice(0, 8);
// What backs up a skill: projects and notes that list it, and jobs from the career timeline (skills.json "work").
const evidence = id => ({ projects: projects.filter(p => p.skills.includes(id)), notes: notes.filter(n => n.skills.includes(id)), work: (skillById.get(id)?.work || []).map(w => typeof w === 'string' ? { org: w, note: '' } : { org: w.org || '', note: w.note || '' }) });
// A skill's "work" entries are either a company name or { org, note }: the note is one optional sentence on how you used the skill there.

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
<script>try { const t = localStorage.getItem('theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) {}</script>
${ANALYTICS}${extra}</head>`;
}
// Cloudflare Web Analytics: counts visits without cookies. The token is a GitHub repository secret
// (CF_ANALYTICS_TOKEN) that the Action passes in when it builds the live site, so it is never in the
// repo; local builds leave it out. It only loads on the live domain (content/site.json "domain").
const ANALYTICS_TOKEN = process.env.CF_ANALYTICS_TOKEN || '';
const ANALYTICS = ANALYTICS_TOKEN && site.domain ? `<script>if (location.hostname === ${JSON.stringify(site.domain)}) { const s = document.createElement('script'); s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js'; s.setAttribute('data-cf-beacon', ${JSON.stringify(JSON.stringify({ token: ANALYTICS_TOKEN })).replace(/</g, '\\u003c')}); document.head.append(s); }</script>\n` : '';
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
// Light/dark switch. It shows the mode it switches to: a sun on dark pages, a moon on light ones.
const THEME_BTN = `<button class="theme-t" type="button" aria-label="Switch between light and dark mode" title="Light or dark mode"><svg class="i-sun" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="i-moon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg></button>`;
function topbar(base, current, backHref, paper) {
  const back = backHref ? `<a class="back" href="${backHref}" aria-label="Go back" title="Back"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></a>` : '';
  return `<header class="bar${paper ? ' bar-paper' : ''}">
<div class="bar-l">${back}<a href="${base}index.html#top" class="eh-name">${esc(site.name)}</a></div>
<div class="bar-r">${nav(base, current)}${THEME_BTN}</div>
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
// "2025-11" → "Nov 2025"; "" → "Present" (for an end date) or nothing.
const ym = (d, end) => { if (!d) return end ? 'Present' : ''; const [y, m] = String(d).split('-'); return m ? `${MONTHS[+m - 1].slice(0, 3)} ${y}` : y; };
function indexPage() {
  const cover = collage('cover');
  const sub = (name, id, label, inner) => { const cl = collage(name);
    return `<section class="sec about-sub" id="${id}" aria-labelledby="${id}-t">
<div class="collage bg" data-collage="${name}" data-w="${cl.width || 1440}" data-h="${cl.height || 900}">${renderStage(cl)}</div>
<div class="sec-in about-in about-sub-in"><p class="eyebrow">${label}</p>${inner}</div>
</section>`; };
  // Work and extracurricular timelines (content/site.json "career" and "extracurricular"): one entry per organisation,
  // its roles newest first. "education" is a short line in About me.
  const roles = list => `<ol class="tl-roles">${(list || []).map(r =>
    `<li><span class="tl-when">${esc([ym(r.from), ym(r.to, true)].filter(Boolean).join(' – '))}</span><span class="tl-title">${esc(r.title)}</span></li>`).join('')}</ol>`;
  const timeline = items => (items || []).map(c => `<li class="tl-org"><div class="tl-head"><h3>${esc(c.org)}</h3><span>${esc(c.place || '')}</span></div>${roles(c.roles)}</li>`).join('');
  const career = timeline(site.career), extracurricular = timeline(site.extracurricular);
  const education = (site.education || []).map(e => `<p class="ab-edu"><span>Education</span>${esc(e.title)}<br>${esc(e.org)}${e.to ? ` · ${esc(ym(e.to))}` : ''}</p>`).join('');
  // Hobbies: the names (content/site.json hobbies[]) as one horizontal list, then the hobby photos as their own
  // collage (content/collages/hobby-photos.json, editable in edit mode). With no photo collage, names + text.
  const hobs = site.hobbies || [], hobPics = collage('hobby-photos');
  const hobbies = !hobs.length ? '' : hobPics.pieces.length
    ? `<ul class="hob-list">${hobs.map(h => `<li>${esc(h.name)}</li>`).join('')}</ul><div class="collage hob-photos" data-collage="hobby-photos" data-w="${hobPics.width || 960}" data-h="${hobPics.height || 460}">${renderStage(hobPics)}</div>`
    : `<ul class="hobbies">${hobs.map(h => `<li><h3>${esc(h.name)}</h3>${h.text ? `<p>${esc(h.text)}</p>` : ''}</li>`).join('')}</ul>`;
  // Previews of the four pages, all built the same way: label and count, a few links, then "see all".
  const block = (id, count, items, more) => { const sec = SECTIONS[id];
    return `<div class="about-block" style="--c:${sec.color}"><p class="eyebrow">${sec.label}<span>${count}</span></p>${items.length ? `<div class="chips">${items.join('')}</div>` : ''}<a class="ab-all" href="${sec.href}">${esc(more)} →</a></div>`; };
  const chip = (href, text, color) => `<a class="chip" href="${href}" style="--dot:${color}">${esc(text)}</a>`;
  const B = {
    skills: block('skills', skillById.size,
      topSkills().slice(0, 3).map(id => { const s = skillById.get(id); return chip(`skills.html#skill-${id}`, s.name, s.group.color); }), 'See the full skill map'),
    notes: block('notes', notes.length,
      notes.slice(0, 3).map(n => chip(`notes/${n.slug}.html`, n.title, SECTIONS.notes.color)), 'See all notes'),
    projects: block('projects', projects.length,
      projects.slice(0, 3).map(p => chip(`projects/${p.slug}.html`, p.title, SECTIONS.projects.color)), 'See all projects'),
    creative: block('creative', works.length,
      works.slice(0, 3).map(w => chip(`creative/${w.slug}.html`, w.title, SECTIONS.creative.color)), 'See the full portfolio')
  };
  return page(site.name, '', 'dark home', `${topbar('', '')}
<section class="cover" aria-label="Cover">
<div class="collage flow fill" data-collage="cover" data-w="${cover.width}" data-h="${cover.height}">${renderStage(cover)}</div>
<a class="scroll-cue" href="#about">Scroll ↓</a>
</section>
<p class="big-name" aria-hidden="true">${esc(site.name)}</p>
<main>
<div class="about" id="about">
${sub('about', 'about-me', 'About me', `<div class="about-intro">
<div class="about-l">
<h2 class="hi" id="about-me-t">Hi, I'm ${esc(site.name.split(' ')[0])}.</h2>
<p class="bio">${esc(site.bio)}</p>
${education}
</div>
<div class="about-r">
<a class="mail" href="mailto:${esc(site.email)}">${esc(site.email)}</a>
<div class="links">${site.links.map(l => `<a href="${esc(l.href)}">${esc(l.label)} ↗</a>`).join('')}</div>
</div>
</div>`)}
${career || extracurricular ? sub('career', 'career', 'Career', `<div class="career-grid">
<div class="tl-cols">
<div class="tl-col"><h2 class="sub-h" id="career-t">Engineering experience</h2><ol class="tl">${career}</ol></div>
${extracurricular ? `<div class="tl-col"><h2 class="sub-h">Leadership &amp; volunteering</h2><ol class="tl">${extracurricular}</ol></div>` : ''}
</div>
<nav class="career-side" aria-label="My work">${B.skills}${B.projects}${B.notes}</nav>
</div>`) : ''}
${hobbies ? sub('hobbies', 'hobbies', 'Hobbies', `<div class="hob-grid"><div><h2 class="sub-h" id="hobbies-t">Off the clock</h2>${site.hobbiesIntro ? `<p class="hob-intro">${esc(site.hobbiesIntro)}</p>` : ''}${hobbies}</div><aside class="hob-side" aria-label="Creative work">${B.creative}</aside></div>`) : ''}
<div class="about-more">${footer('')}</div>
</div>
</main>`);
}

// ---------- projects.html ----------
function projectsPage() {
  const cl = collage('projects'), n = projects.length;
  return page(`Projects — ${site.name}`, '', 'dark', `${topbar('', 'projects', 'index.html#about')}
<main data-new="projects">
<header class="page-hero"><p class="eyebrow" style="color:${SECTIONS.projects.color}">Projects</p><h1>Things I've built and studied</h1></header>
<section id="all" class="sec" aria-labelledby="all-t">
<div class="collage bg" data-collage="projects" data-w="${cl.width || 1344}" data-h="${cl.height || 900}">${renderStage(cl)}</div>
<div class="sec-in">
<div class="sec-hero"><p class="eyebrow">${n ? n + (n === 1 ? ' project' : ' projects') : 'coming soon'}</p><h2 id="all-t">All projects</h2></div>
${n ? `<div class="cards">${projects.map(p => projectCard(p, '')).join('')}</div>` : `<div class="empty">Nothing here yet. Add a markdown file to <code>content/projects/</code>.</div>`}
</div>
</section>
<div class="page-foot">${footer('')}</div>
</main>`);
}

// ---------- projects/<slug>.html ----------
function projectPage(p) {
  const i = projects.indexOf(p), prev = projects[i - 1], next = projects[i + 1];
  const facts = [['Role', p.role], ['Tools', p.tools], ['Year', p.year]].filter(f => f[1]);
  const cover = isImage(p.cover) ? `<div class="pj-cover"><img src="../${esc(p.cover)}" alt="${esc(p.title)}" data-zoom></div>`
    : `<div class="pj-cover" style="background:${esc(p.cover)}">${p.label ? `<span class="thumb-label" style="color:${esc(p.labelColor)}">${esc(p.label)}</span>` : ''}</div>`;
  const pn = (q, dir) => q ? `<a class="nx${dir === 'next' ? ' nx-r' : ''}" href="${q.slug}.html"><span>${dir === 'next' ? 'Next →' : '← Previous'}</span><b>${esc(q.title)}</b></a>` : '<span></span>';
  const buttons = [[p.repo, 'Code on GitHub ↗'], [p.demo, 'Open the live version ↗']].filter(b => b[0]).map(([u, t]) => `<a class="btn" href="${esc(fixUrl(u))}">${t}</a>`).join('');
  return page(`${p.title} — ${site.name}`, '../', 'dark', `${topbar('../', 'projects', `../projects.html#${p.slug}`)}
<main class="pj" style="--c:${SECTIONS.projects.color}" data-page="projects/${p.slug}">
<header class="pj-hero">
<div class="pj-tags"><a class="pj-tag" href="../projects.html" style="clip-path:${SHAPES.hexagon}">Project</a><span class="pj-meta">${esc(when(p.date))}</span></div>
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
  return `<script src="${base}assets/vendor/mermaid.min.js"></script>\n<script src="${base}assets/mermaid-init.js"></script>\n`;
}
function skillsPage() {
  // Two halves (content/skills.json "sections": tools vs. methods), each a row of groups. Every pill is the same
  // size; the small number is how many projects, notes and jobs back the skill up (listed further down).
  const sections = skillMap.sections?.length ? skillMap.sections : [{ id: '', label: '' }];
  const inSection = sec => skillMap.groups.filter(g => (g.section || '') === sec.id || sections.length === 1);
  const count = id => { const ev = evidence(id); return ev.projects.length + ev.notes.length + ev.work.length; };
  const group = g => `<div class="sk-group" id="group-${g.id}" style="--c:${g.color}"><h3><i></i>${esc(g.label)}</h3><div class="sk-chips">${g.skills.map(s => {
    const n = count(s.id);
    return `<a class="sk-chip" href="#skill-${s.id}">${esc(s.name)}${n ? `<span title="${n} project${n > 1 ? 's, notes or jobs' : ', note or job'}">${n}</span>` : ''}</a>`; }).join('')}</div></div>`;
  const secHead = sec => sec.label ? `<div class="sk-sec-head"><h2 class="sk-sec-h">${esc(sec.label)}<span>${inSection(sec).reduce((n, g) => n + g.skills.length, 0)}</span></h2>${sec.blurb ? `<p>${esc(sec.blurb)}</p>` : ''}</div>` : '';
  const map = sections.map(sec => `<div class="sk-sec sk-sec-${sec.id}">${secHead(sec)}<div class="sk-grid">${inSection(sec).map(group).join('')}</div></div>`).join('');
  const detailGroup = g => `<section class="sk-detail-group" style="--c:${g.color}" aria-label="${esc(g.label)}"><h3 class="sk-gh"><i></i>${esc(g.label)}</h3><div class="sk-cards">${g.skills.map(s => {
    const ev = evidence(s.id);
    const items = [
      ...ev.projects.map(p => `<a class="ev" href="projects/${p.slug}.html">${isImage(p.cover) ? `<img src="${esc(p.cover)}" alt="">` : `<i style="background:${esc(p.cover)}"></i>`}<span><small>Project</small>${esc(p.title)}</span></a>`),
      ...ev.notes.map(n => `<a class="ev" href="notes/${n.slug}.html"><i class="ev-note">${n.diagrams ? '◇' : '¶'}</i><span><small>Note${n.diagrams ? ` · ${n.diagrams} diagram${n.diagrams > 1 ? 's' : ''}` : ''}</small>${esc(n.title)}</span></a>`),
      ...ev.work.map(w => `<a class="ev" href="index.html#career"><i class="ev-work">◼</i><span><small>Work</small>${esc(w.org)}${w.note ? `<em class="ev-say">${esc(w.note)}</em>` : ''}</span></a>`)];
    return `<article class="sk-card" id="skill-${s.id}"><h4>${esc(s.name)}</h4>${s.blurb ? `<p>${esc(s.blurb)}</p>` : ''}${items.length ? `<div class="evs">${items.join('')}</div>` : '<p class="sk-empty">Nothing linked yet.</p>'}</article>`; }).join('')}</div></section>`;
  const details = sections.map(sec => `<div class="sk-sec sk-sec-${sec.id}">${secHead(sec)}<div class="sk-detail-list">${inSection(sec).map(detailGroup).join('')}</div></div>`).join('');
  return page(`Skills — ${site.name}`, '', 'dark', `${topbar('', 'skills', 'index.html#about')}
<main>
<header class="page-hero sk-hero"><p class="eyebrow" style="color:${SECTIONS.skills.color}">Skills</p><h1>Skill map</h1><p class="blurb">${esc(skillMap.intro || '')}</p></header>
<section class="sk-map" aria-label="Skill map">${map}</section>
<section class="sk-details" aria-labelledby="sk-breakdown-t"><header class="sk-break"><p class="eyebrow">Breakdown</p><h2 id="sk-breakdown-t">Where I've used each skill</h2></header>${details}</section>

<div class="page-foot">${footer('')}</div>
</main>`);
}
function notesPage() {
  const topics = [...new Set(notes.map(n => n.topic).filter(Boolean))];
  const chips = [`<button type="button" class="f-chip on" data-f="all">All <span>${notes.length}</span></button>`, ...topics.map(t => `<button type="button" class="f-chip" data-f="${slugify(t)}">${esc(t)} <span>${notes.filter(n => n.topic === t).length}</span></button>`)].join('');
  return page(`Notes — ${site.name}`, '', 'dark', `${topbar('', 'notes', 'index.html#about')}
<main data-new="notes">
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
<main class="pj note" style="--c:#B9A2FF" data-page="notes/${n.slug}">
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
<main class="cr" data-new="creative:photography">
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
<main class="cr-work" data-page="creative/${w.slug}">
<header class="cr-work-head"><p class="eyebrow">${esc(meta.join(' · '))}</p><h1>${esc(w.title)}</h1>${w.summary ? `<p class="cr-sum">${esc(w.summary)}</p>` : ''}</header>
<div class="cr-images">${w.images.map(src => `<figure><img src="../${esc(src)}" alt="${esc(w.title)}" loading="lazy" data-zoom></figure>`).join('')}</div>
${w.html.trim() ? `<article class="prose cr-text">${w.html}</article>` : ''}
<nav class="cr-pn" aria-label="More work">${pn(prev, 'prev')}${pn(next, 'next')}</nav>
</main>
<footer class="cr-foot"><a href="../creative.html">← All creative work</a><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></footer>`);
}

// ---------- write ----------
// Marks every file this script writes, so it only ever deletes its own pages (never a hand-made
// folder such as projects/coffee-rewards/).
const MARK = '<meta name="generator" content="build.mjs">';
// Every href/src in a page, resolved from the page's old address, as a clean address from the root.
const SKIP = /^([a-z][a-z0-9+.-]*:|#|\/\/)/i;
function finalize(html, from) {
  return html.replace('<head>', `<head>\n${MARK}`).replace(/(\s(?:href|src)=")([^"]*)"/g, (all, pre, v) => {
    if (!v || SKIP.test(v)) return all;
    const u = new URL(v, `https://site.invalid/${from}`);
    return `${pre}${clean(u.pathname + u.search + u.hash)}"`;
  });
}
// The page that used to live at an old .html address: sends visitors (and search engines) on.
const forward = to => `<!DOCTYPE html>
<html lang="en">
<head>
${MARK}
<meta charset="utf-8">
<title>Moved</title>
<link rel="canonical" href="${to}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${to}">
<script>location.replace(${JSON.stringify(to)} + location.hash)</script>
</head>
<body><p>This page has moved to <a href="${to}">${esc(to)}</a>.</p></body>
</html>
`;
const ours = f => existsSync(f) && readFileSync(f, 'utf8').includes(MARK);
// Writes the page whose old address was `from` (e.g. "projects/x.html") to projects/x/index.html,
// and leaves a forwarding page at the old address.
function out(from, html) {
  const dir = from === 'index.html' || from === '404.html' ? '' : from.slice(0, -'.html'.length);
  const file = dir ? join(root, dir, 'index.html') : join(root, from);
  if (dir) { mkdirSync(join(root, dir), { recursive: true }); writeFileSync(join(root, from), forward(clean(from))); }
  writeFileSync(file, finalize(html, from));
}
function writeFolder(dir, items, render) {
  const d = join(root, dir);
  mkdirSync(d, { recursive: true });
  const keep = new Set(items.map(x => x.slug));
  for (const f of readdirSync(d)) { // a deleted or drafted page: remove its folder and its old address
    const name = f.replace(/\.html$/, ''), p = join(d, f);
    if (keep.has(name) || f === 'index.html') continue; // index.html is the section page itself
    if (f.endsWith('.html') && ours(p)) rmSync(p);
    else if (ours(join(p, 'index.html'))) rmSync(p, { recursive: true });
  }
  for (const x of items) {
    if (existsSync(join(d, x.slug)) && !ours(join(d, x.slug, 'index.html'))) { console.warn(`! ${dir}/${x.slug}/ is a hand-made folder; rename content/${dir}/${x.slug}.md`); continue; }
    out(`${dir}/${x.slug}.html`, render(x));
  }
}
function notFoundPage() {
  return page(`Page not found — ${site.name}`, '', 'dark', `${topbar('', '')}
<main>
<header class="page-hero"><p class="eyebrow">404</p><h1>This page doesn't exist</h1><p class="blurb">It may have moved. Try the <a href="index.html">home page</a> or the sections above.</p></header>
</main>`);
}
out('index.html', indexPage());
out('projects.html', projectsPage());
out('skills.html', skillsPage());
out('notes.html', notesPage());
out('creative.html', creativePage());
out('404.html', notFoundPage());
writeFolder('projects', projects, projectPage);
writeFolder('notes', notes, notePage);
writeFolder('creative', works, workPage);
console.log(`Built index, projects (${projects.length}), skills, notes (${notes.length}), creative (${works.length} works).`);
