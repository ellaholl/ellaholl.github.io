// The editorial page: a magazine shopping article that reads the store through an edge cache.
// Readers only arrive when you send them; the store only changes when you (or a checkout) change it.
import { createEdgeCache } from "./cache.js";
import { renderCacheTimeline, hideStaleTip } from "./charts.js";

const PAGE_KEY = "article/fall-capsule";
const PAGE_TTL = 300000; // the article text barely changes, so the edge keeps it 5 minutes
const CROWD = 30, CROWD_EVERY = 500;

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const money = n => (n == null ? "" : `$${Number(n).toFixed(Number(n) % 1 ? 2 : 0)}`);
const avail = stock => stock == null ? "In stock" : stock <= 0 ? "Sold out" : stock <= 2 ? `Only ${stock} left` : "In stock";
const short = key => key;
// What a reader would notice: the price, and whether it's in stock / almost gone / sold out.
const sameForReader = (a, b) => a?.price === b?.price && avail(a?.stock) === avail(b?.stock);
const SOURCE = { hit: "from the cache", stale: "old copy from the cache", miss: "cache asked the store", joined: "waited on another reader's request" };

export function initCacheView(store, W) {
  const keyOf = id => `product/${id}`;
  const cache = createEdgeCache({ same: sameForReader });
  const els = Object.fromEntries(["cards", "art-meta", "one-reader", "crowd", "crowd-status", "ttl", "ttl-out", "mode", "purge", "clear-cache",
    "c-hit", "c-origin", "c-wait", "c-wrong", "keys", "admin", "admin-note", "cache-timeline", "ct-meta"].map(id => [id, $(id)]));
  const visible = true;
  let readers = 0, last = null, crowdLeft = 0;
  const totals = { reads: 0, cached: 0, wrong: 0, waitMs: 0 };

  const origin = id => { const p = store.products().find(x => x.id === id); return p ? { price: p.price, stock: p.stock ?? null } : null; };

  async function reader() {
    const n = ++readers;
    els["art-meta"].textContent = `${readers} reader${readers === 1 ? "" : "s"} so far`;
    await cache.read(PAGE_KEY, () => "article", { ttlMs: PAGE_TTL, reader: n });
    const list = store.products();
    const reads = await Promise.all(list.map(p => cache.read(keyOf(p.id), () => origin(p.id), { reader: n, label: p.title })));
    for (const r of reads) { totals.reads++; totals.waitMs += r.end - r.start; if (r.outcome === "hit" || r.outcome === "stale") totals.cached++; if (r.wrong) totals.wrong++; }
    if (!last || n >= last.n) last = { n, reads };
    draw();
  }

  function sendCrowd() {
    crowdLeft = CROWD;
    els.crowd.disabled = true;
    const tick = () => {
      if (!crowdLeft) { els.crowd.disabled = false; els["crowd-status"].textContent = ""; return; }
      crowdLeft--; reader();
      els["crowd-status"].textContent = `${CROWD - crowdLeft} of ${CROWD} arrived`;
      setTimeout(tick, CROWD_EVERY);
    };
    tick();
  }

  // ---------- the article, as the last reader saw it ----------
  function renderCards() {
    els.cards.textContent = "";
    const list = store.products();
    for (const p of list) {
      const r = last?.reads.find(x => x.key === keyOf(p.id));
      const li = el("li", `card${r?.wrong ? " wrong" : ""}`);
      const sw = el("span", "swatch"); sw.style.background = p.swatch || "var(--panel3)";
      const body = el("div", "c-body");
      body.append(el("span", "p-title", p.title));
      if (!r) { body.append(el("span", "c-src", "not loaded yet")); li.append(sw, body); els.cards.append(li); continue; }
      const row = el("div", "p-row");
      row.append(el("span", "", money(r.value?.price)), el("span", `stock${r.value?.stock === 0 ? " out" : ""}`, avail(r.value?.stock)));
      body.append(row, el("span", `c-src ${r.outcome}`, `${SOURCE[r.outcome]} · ${Math.round(r.end - r.start)} ms`));
      if (r.wrong) body.append(el("span", "c-wrong", `Out of date. The store had ${money(r.truth?.price)} · ${avail(r.truth?.stock)}`));
      li.append(sw, body);
      els.cards.append(li);
    }
  }

  // ---------- the cache, key by key ----------
  function renderKeys() {
    const stored = new Map(cache.keys().map(k => [k.key, k]));
    const rows = [{ key: PAGE_KEY, title: "Article text", isPage: true }, ...store.products().map(p => ({ key: keyOf(p.id), title: p.title, id: p.id }))];
    els.keys.textContent = "";
    for (const row of rows) {
      const k = stored.get(row.key) || { state: "empty", age: null, ttl: row.isPage ? PAGE_TTL : cache.settings.ttlMs, hits: 0, stale: 0, misses: 0, purges: 0, refreshing: false };
      const li = el("li", "key"); li.dataset.state = k.state;
      const top = el("div", "k-top");
      top.append(el("code", "", short(row.key)), el("span", `kchip ${k.state}`, k.refreshing ? "refreshing" : k.state === "expired" ? "too old" : k.state));
      const bar = el("div", "age"); const fill = el("i");
      fill.style.width = k.age == null ? "0%" : `${Math.min(100, (k.age / k.ttl) * 100)}%`;
      bar.append(fill);
      bar.title = k.age == null ? "No copy stored" : `Stored ${(k.age / 1000).toFixed(1)} s ago, kept for ${Math.round(k.ttl / 1000)} s`;
      const meta = el("div", "k-meta");
      if (row.isPage) meta.append(el("span", "", k.state === "empty" ? "nothing stored" : "kept 5 min: article text rarely changes"));
      else {
        const truth = origin(row.id);
        const v = k.value;
        if (k.state === "empty") meta.append(el("span", "", "nothing stored"));
        else {
          meta.append(el("span", "", `copy: ${money(v?.price)} · ${avail(v?.stock)}`));
          if (!sameForReader(v, truth)) meta.append(el("span", "diff", `store: ${money(truth?.price)} · ${avail(truth?.stock)}`));
        }
      }
      meta.append(el("span", "k-n", `${k.hits + k.stale} from cache · ${k.misses} to store${k.purges ? ` · ${k.purges} purged` : ""}`));
      li.append(top, bar, meta);
      els.keys.append(li);
    }
  }

  function renderStats() {
    const origins = cache.log().filter(r => r.kind === "origin" && r.key !== PAGE_KEY).length;
    els["c-hit"].textContent = totals.reads ? `${Math.round((totals.cached / totals.reads) * 100)}%` : "–";
    els["c-origin"].textContent = String(origins);
    els["c-origin"].title = `${origins} store requests for ${totals.reads} product cards`;
    els["c-wait"].textContent = totals.reads ? `${Math.round(totals.waitMs / totals.reads)} ms` : "–";
    els["c-wrong"].textContent = String(totals.wrong);
    els["c-wrong"].parentElement.classList.toggle("bad", totals.wrong > 0);
  }

  // ---------- change the store (simulated store only) ----------
  function renderAdmin() {
    const canEdit = typeof store.adminSetStock === "function";
    els["admin-note"].textContent = canEdit
      ? "Each change makes the store announce an event. With dropping on, the cache throws away that product's copy at once; without it, readers see the old copy until it's too old."
      : "This store can't be changed from here.";
    els.admin.textContent = "";
    if (!canEdit) return;
    for (const p of store.products()) {
      const li = el("li");
      const list = store.listPrice(p.id), marked = p.price < list;
      li.append(el("span", "name", p.title), el("span", "mono now", `${money(p.price)} · ${p.stock} left`));
      const sell = el("button", "btn ghost small", p.stock > 0 ? "Sell out" : "Restock 5");
      sell.type = "button";
      sell.addEventListener("click", () => store.adminSetStock(p.id, p.stock > 0 ? 0 : 5));
      const price = el("button", "btn ghost small", marked ? "Back to full price" : "Mark down 25%");
      price.type = "button";
      price.addEventListener("click", () => store.adminSetPrice(p.id, marked ? list : Math.round(list * 0.75)));
      li.append(sell, price);
      els.admin.append(li);
    }
  }

  function renderChart() {
    if (els["cache-timeline"].matches(":hover")) return;
    const to = Date.now(), from = to - 30000;
    cache.trim(to - 120000);
    renderCacheTimeline(els["cache-timeline"], { log: cache.log().filter(r => r.key !== PAGE_KEY), from, to });
    const reads = cache.log().filter(r => r.kind === "read" && r.key !== PAGE_KEY && r.end >= from);
    els["ct-meta"].textContent = reads.length ? `${reads.length} card reads · simulated timings` : "";
  }

  let frame = 0;
  function draw() {
    if (!visible || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; renderCards(); renderKeys(); renderStats(); renderAdmin(); renderChart(); hideStaleTip(); });
  }

  // ---------- controls ----------
  const setMode = mode => { cache.configure({ mode }); els.mode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === mode))); };
  setMode(cache.settings.mode);
  els.mode.addEventListener("click", e => { const b = e.target.closest("button[data-mode]"); if (b) { setMode(b.dataset.mode); draw(); } });
  els.ttl.addEventListener("input", () => { cache.configure({ ttlMs: Number(els.ttl.value) * 1000 }); els["ttl-out"].textContent = `${els.ttl.value} s`; draw(); });
  els.purge.addEventListener("change", () => { cache.configure({ purgeOnChange: els.purge.checked }); });
  els["clear-cache"].addEventListener("click", () => { cache.clear(); draw(); });
  els["one-reader"].addEventListener("click", () => reader());
  els.crowd.addEventListener("click", sendCrowd);
  cache.onRecord(() => draw());
  store.onProducts(() => draw());
  setInterval(draw, 250);
  new ResizeObserver(() => draw()).observe(els["cache-timeline"]);

  // The store announcing a change to a product (an order, an admin edit) is what tells the cache to drop its copy.
  store.onEvent(ev => { if (ev.productId && cache.changed(keyOf(ev.productId), `"${W.events[ev.type] || ev.type}"`)) draw(); });
  draw();
}
