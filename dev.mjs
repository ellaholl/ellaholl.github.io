// Local server for working on the site.
//
//   npm run dev       live view at http://localhost:4000 (reloads when you change content)
//                     edit mode at http://localhost:4000/?edit (drag and drop collages, then Save)
//   npm run preview   the exact files GitHub Pages will serve, no editor, no reload
//
// Edit mode only exists here, on your computer. Saving writes content/collages/<name>.json
// and dropped images into images/collage/, then rebuilds the HTML. Publish by committing and pushing.
import http from 'node:http';
import { readFile, writeFile, mkdir, stat, unlink, readdir } from 'node:fs/promises';
import { watch, existsSync } from 'node:fs';
import { join, extname, normalize, basename } from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('.', import.meta.url));
const PREVIEW = process.argv.includes('--preview');
const PORT = +(process.env.PORT || (PREVIEW ? 4001 : 4000));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.mp4': 'video/mp4' };

function build() {
  try { execFileSync(process.execPath, [join(root, 'build.mjs')], { cwd: root, stdio: 'inherit' }); return true; }
  catch { console.error('Build failed, see the error above.'); return false; }
}

// ---- live reload (dev only) ----
const clients = new Set();
const reload = () => { for (const res of clients) res.write('data: reload\n\n'); };
let timer, quietUntil = 0;
function rebuildSoon() {
  if (Date.now() < quietUntil) return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (build()) reload(); }, 150);
}

const EDIT_TAGS = '<link rel="stylesheet" href="/assets/editor.css">\n<script type="module" src="/assets/editor.js"></script>\n';
const RELOAD_TAG = '<script>new EventSource("/__dev/events").onmessage = () => location.reload();</script>\n';

async function body(req, limit = 60e6) { return body_(req, limit); }
async function body_(req, limit = 60e6) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw new Error('too large'); chunks.push(c); }
  return Buffer.concat(chunks);
}
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };


// ---- pages: list, read and write the markdown files behind work/<slug>.html ----
const slugify = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const KEYS = ['title', 'date', 'tags', 'role', 'tools', 'cover', 'summary', 'label', 'labelcolor', 'draft'];
function parseMd(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split('\n')) { const k = line.match(/^([A-Za-z_]+):\s*(.*)$/); if (k) meta[k[1].toLowerCase()] = k[2].trim(); }
  return { meta, body: m[2].replace(/^\n+/, '') };
}
const oneLine = v => String(v ?? '').replace(/[\r\n]+/g, ' ').trim();
function writeMd(meta, body) {
  const lines = KEYS.filter(k => oneLine(meta[k])).map(k => `${k}: ${oneLine(meta[k])}`);
  return `---\n${lines.join('\n')}\n---\n\n${String(body || '').trim()}\n`;
}
async function allPosts() {
  const sections = JSON.parse(await readFile(join(root, 'content/sections.json'), 'utf8'));
  const posts = [];
  for (const s of sections) {
    const dir = join(root, 'content', s.id);
    if (!existsSync(dir)) continue;
    for (const f of await readdir(dir)) {
      if (!f.endsWith('.md') || f.startsWith('_')) continue;
      const { meta } = parseMd(await readFile(join(dir, f), 'utf8'));
      posts.push({ slug: slugify(f.slice(0, -3)), file: `content/${s.id}/${f}`, section: s.id, title: meta.title || f, hidden: !!s.hidden, draft: /^(true|yes)$/i.test(meta.draft || '') });
    }
  }
  return { sections: sections.map(s => ({ id: s.id, label: s.label || s.id, group: s.group, hidden: !!s.hidden })), posts };
}
async function getPost(req, res, url) {
  const { posts } = await allPosts();
  const p = posts.find(x => x.slug === url.searchParams.get('slug'));
  if (!p) return send(res, 404, { error: 'no such page' });
  const { meta, body } = parseMd(await readFile(join(root, p.file), 'utf8'));
  send(res, 200, { ...p, meta, body });
}
async function savePost(req, res) {
  const { slug, section, meta = {}, body = '' } = JSON.parse((await body_(req)).toString('utf8'));
  const { sections, posts } = await allPosts();
  if (!sections.some(s => s.id === section)) return send(res, 400, { error: 'unknown section' });
  if (!oneLine(meta.title)) return send(res, 400, { error: 'a page needs a title' });
  let post = slug && posts.find(x => x.slug === slug);
  let file;
  if (post) {
    file = post.file;
    if (post.section !== section) { // moved to another section
      const next = `content/${section}/${file.split('/').pop()}`;
      await mkdir(join(root, 'content', section), { recursive: true });
      await writeFile(join(root, next), writeMd(meta, body)); await unlink(join(root, file)); file = next;
    }
  } else {
    let s = slugify(meta.title) || 'page', n = 2;
    while (posts.some(x => x.slug === s)) s = `${slugify(meta.title)}-${n++}`;
    await mkdir(join(root, 'content', section), { recursive: true });
    file = `content/${section}/${s}.md`; post = { slug: s };
  }
  quietUntil = Date.now() + 1500;
  await writeFile(join(root, file), writeMd(meta, body));
  const ok = build();
  console.log(`Saved ${file}`);
  send(res, ok ? 200 : 500, { ok, slug: post.slug, file, href: `work/${post.slug}.html` });
}

// ---- scrapbook chapters (content/timeline.json) ----
async function saveTimeline(req, res) {
  const t = JSON.parse((await body_(req, 1e6)).toString('utf8'));
  if (!Array.isArray(t.events)) return send(res, 400, { error: 'bad timeline' });
  const ids = new Set();
  for (const e of t.events) {
    e.id = slugify(e.id || e.title || 'chapter') || 'chapter';
    let id = e.id, n = 2; while (ids.has(id)) id = `${e.id}-${n++}`; e.id = id; ids.add(id);
    for (const k of ['title', 'date', 'place', 'note']) e[k] = oneLine(e[k]);
    const file = join(root, 'content/collages', `scrap-${e.id}.json`);
    if (!existsSync(file)) await writeFile(file, JSON.stringify({ width: 1200, height: 560, pieces: [
      { type: 'sticky', x: 80, y: 80, w: 240, h: 220, rotate: -4, text: '[Edit mode:\ndrop photos here]', depth: 2, shadow: true }] }, null, 2) + '\n');
  }
  quietUntil = Date.now() + 1500;
  await writeFile(join(root, 'content/timeline.json'), JSON.stringify({ order: t.order === 'oldest-first' ? 'oldest-first' : 'newest-first', events: t.events }, null, 2) + '\n');
  send(res, build() ? 200 : 500, { ok: true });
}

async function save(req, res) {
  const { name, data } = JSON.parse((await body(req, 5e6)).toString('utf8'));
  if (!/^[a-z0-9-]+$/.test(name || '') || !data || !Array.isArray(data.pieces)) return send(res, 400, { error: 'bad collage' });
  quietUntil = Date.now() + 1500; // our own write should not trigger a page reload
  await writeFile(join(root, 'content/collages', `${name}.json`), JSON.stringify(data, null, 2) + '\n');
  const ok = build();
  send(res, ok ? 200 : 500, { ok });
}

// Saves a dropped image into images/collage/. On a Mac, `sips` (built in) shrinks it to at most
// 2000px and turns HEIC/TIFF into JPEG so pages stay fast. PNGs stay PNG to keep transparency.
async function upload(req, res, url) {
  const orig = basename(url.searchParams.get('name') || 'image.jpg');
  let ext = extname(orig).toLowerCase();
  if (!/^\.(jpe?g|png|gif|webp|heic|heif|tiff?|avif|svg)$/.test(ext)) return send(res, 400, { error: 'not an image' });
  const stem = orig.slice(0, -ext.length).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image';
  const dir = join(root, 'images/collage');
  await mkdir(dir, { recursive: true });
  let name = `${stem}${ext}`, i = 2;
  const free = n => !existsSync(join(dir, n)) && !existsSync(join(dir, n.replace(/\.[^.]+$/, '.jpg')));
  while (!free(name)) name = `${stem}-${i++}${ext}`;
  quietUntil = Date.now() + 1500;
  let file = join(dir, name);
  await writeFile(file, await body(req));
  let width = null, height = null;
  if (process.platform === 'darwin' && ext !== '.svg' && ext !== '.gif') {
    try {
      if (/^\.(heic|heif|tiff?|webp|avif)$/.test(ext)) {
        const out = file.replace(/\.[^.]+$/, '.jpg');
        await run('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', '-Z', '2000', file, '--out', out]);
        await unlink(file); file = out; name = basename(out);
      } else if (ext === '.png') {
        await run('sips', ['-Z', '2000', file]);
      } else {
        await run('sips', ['-s', 'formatOptions', '82', '-Z', '2000', file]);
      }
      const { stdout } = await run('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]);
      width = +(stdout.match(/pixelWidth: (\d+)/) || [])[1] || null;
      height = +(stdout.match(/pixelHeight: (\d+)/) || [])[1] || null;
    } catch (e) { console.warn('Could not resize', name, e.message); }
  }
  console.log(`Added images/collage/${name}`);
  send(res, 200, { src: `images/collage/${name}`, width, height });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (!PREVIEW && req.method === 'POST' && url.pathname === '/__edit/save') return await save(req, res);
    if (!PREVIEW && req.method === 'POST' && url.pathname === '/__edit/upload') return await upload(req, res, url);
    if (!PREVIEW && url.pathname === '/__edit/posts') return send(res, 200, await allPosts());
    if (!PREVIEW && req.method === 'POST' && url.pathname === '/__edit/timeline') return await saveTimeline(req, res);
    if (!PREVIEW && req.method === 'GET' && url.pathname === '/__edit/post') return await getPost(req, res, url);
    if (!PREVIEW && req.method === 'POST' && url.pathname === '/__edit/post') return await savePost(req, res);
    if (!PREVIEW && url.pathname === '/__dev/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(': hi\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
    }
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || /(^|[\\/])\.(?!well-known)/.test(path)) { res.writeHead(403); return res.end(); }
    if (!existsSync(file) || !(await stat(file)).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    let data = await readFile(file);
    const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    if (!PREVIEW && type.startsWith('text/html')) {
      const editing = url.searchParams.has('edit');
      data = Buffer.from(data.toString('utf8').replace('</body>', (editing ? EDIT_TAGS : RELOAD_TAG) + '</body>'));
    }
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(data);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: e.message });
  }
});

build();
if (!PREVIEW) {
  for (const p of ['content', 'assets/collage-render.js', 'assets/site.css', 'assets/site.js', 'build.mjs']) {
    try { watch(join(root, p), { recursive: true }, rebuildSoon); } catch { watch(join(root, p), rebuildSoon); }
  }
}
server.listen(PORT, () => {
  const base = `http://localhost:${PORT}`;
  if (PREVIEW) console.log(`\n  Production preview: ${base}\n  (exactly what GitHub Pages will serve; press Ctrl+C to stop)\n`);
  else console.log(`\n  Live view:  ${base}\n  Edit mode:  ${base}/?edit\n  (press Ctrl+C to stop)\n`);
});
