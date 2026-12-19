import { createSimStore } from "./sim.js";
import { renderWaterfall, renderTimeline, hideStaleTip } from "./charts.js";
import { WORKFLOW } from "./workflow.js";
import { initEmbed } from "./embed.js";

const $ = id => document.getElementById(id);
const els = Object.fromEntries([
  "status", "notice", "products", "bag-items", "bag-count", "bag-total", "checkout", "clear", "msg", "feed", "feed-meta",
  "s-requests", "s-events", "s-orders", "s-reserved", "waterfall", "wf-meta", "timeline",
].map(id => [id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), $(id)]));

// Every feed line is one event the store announced; its plain name comes from workflow.js.
const COLORS = { "cart.created": "var(--k-cart)", "cart.updated": "var(--k-cart)", "order.placed": "var(--k-order)", "stock.reserved": "var(--k-reserve)", "inventory.updated": "var(--k-restock)", "price.updated": "var(--k-restock)" };
const kindOf = t => ({ color: COLORS[t] || "var(--dim)", event: WORKFLOW.events[t] || t });
const LANES = ["cart.created", "cart.updated", "order.placed", "stock.reserved", "inventory.updated"].map(t => WORKFLOW.events[t]);

let store = null;
const events = [];            // everything that reached the feed, newest first
const spans = new Map();      // request spans by id
const stats = { requests: 0, events: 0, orders: 0, reserved: 0 };
const KEEP_MS = 300000;

// ---------- formatting ----------
const money = (n, cur = "usd") => {
  if (n == null || !Number.isFinite(Number(n))) return "";
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur.toUpperCase() }).format(Number(n)); }
  catch { return Number(n).toFixed(2); }
};
const secs = ms => `${(ms / 1000).toFixed(1)} s`;
const ago = iso => {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso)) / 1000));
  return s < 10 ? "just now" : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`;
};
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const setStatus = (state, text) => { els.status.dataset.state = state; els.status.lastElementChild.textContent = text; };
const say = (text, tone = "") => { els.msg.textContent = text; els.msg.className = `msg ${tone}`; };
const showStats = () => { els.sRequests.textContent = stats.requests; els.sEvents.textContent = stats.events; els.sOrders.textContent = stats.orders; els.sReserved.textContent = stats.reserved; };

// ---------- redraws, batched to one per frame ----------
const dirty = new Set();
let frame = 0;
function redraw(...what) {
  what.forEach(w => dirty.add(w));
  if (!frame) frame = requestAnimationFrame(() => {
    frame = 0;
    if (dirty.has("products")) renderProducts();
    if (dirty.has("bag")) renderBag();
    if (dirty.has("feed")) renderFeed();
    if (dirty.has("charts")) renderCharts();
    dirty.clear();
    hideStaleTip();
  });
}

// ---------- storefront ----------
const lastStock = new Map();
function renderProducts() {
  const list = store.products();
  els.products.textContent = "";
  if (!list.length) { els.products.append(el("li", "msg", "No products in the store yet.")); return; }
  const bag = store.bag();
  for (const p of list) {
    const li = el("li", "product");
    const sw = el("span", "swatch");
    if (p.image) { const img = el("img"); img.src = p.image; img.alt = ""; img.loading = "lazy"; sw.append(img); }
    else sw.style.background = p.swatch || "var(--panel3)";
    const body = el("div", "p-body");
    body.append(el("span", "p-title", p.title));
    if (p.subtitle) body.append(el("span", "p-sub", p.subtitle));
    const row = el("div", "p-row");
    row.append(el("span", "", money(p.price, p.currency)));
    const inBag = bag?.items.find(i => i.productId === p.id)?.quantity ?? 0;
    const left = p.stock == null ? null : p.stock - inBag;
    const stock = el("span", "stock", left == null ? "in stock" : left <= 0 ? "sold out" : `${left} left`);
    if (left != null && left <= 0) stock.classList.add("out"); else if (left != null && left <= 2) stock.classList.add("low");
    if (lastStock.has(p.id) && lastStock.get(p.id) !== p.stock) stock.classList.add("bump");
    lastStock.set(p.id, p.stock);
    row.append(stock);
    const add = el("button", "btn ghost add", left != null && left <= 0 ? "Sold out" : "Add to bag");
    add.type = "button";
    add.disabled = left != null && left <= 0;
    add.setAttribute("aria-label", `Add ${p.title} to bag`);
    add.addEventListener("click", () => act(`Add ${p.title}`, () => store.addToBag(p.id), `${p.title} added`));
    body.append(row, add);
    li.append(sw, body);
    els.products.append(li);
  }
}

function renderBag() {
  const bag = store.bag();
  els.bagItems.textContent = "";
  const empty = !bag || !bag.count;
  els.checkout.disabled = empty || busy;
  els.clear.disabled = empty || busy;
  if (empty) { els.bagCount.textContent = "empty"; els.bagTotal.textContent = ""; return; }
  for (const i of bag.items) {
    const li = el("li");
    const qty = el("span", "qty");
    const minus = el("button", "", "−"); minus.type = "button"; minus.setAttribute("aria-label", `One fewer ${i.title}`);
    minus.addEventListener("click", () => act(`One fewer ${i.title}`, () => store.removeFromBag(i.productId), `One fewer ${i.title}`));
    const plus = el("button", "", "+"); plus.type = "button"; plus.setAttribute("aria-label", `One more ${i.title}`);
    plus.addEventListener("click", () => act(`Add ${i.title}`, () => store.addToBag(i.productId), `${i.title} added`));
    const x = el("button", "", "×"); x.type = "button"; x.setAttribute("aria-label", `Remove ${i.title}`);
    x.addEventListener("click", () => act(`Remove ${i.title}`, () => store.removeFromBag(i.productId, { all: true }), `${i.title} removed`));
    [minus, plus, x].forEach(b => { b.disabled = busy; });
    qty.append(minus, el("span", "n", String(i.quantity)), plus);
    li.append(qty, el("span", "name", i.title), el("span", "", money(i.unit_price * i.quantity, bag.currency)), x);
    els.bagItems.append(li);
  }
  els.bagCount.textContent = `${bag.count} item${bag.count === 1 ? "" : "s"}`;
  els.bagTotal.textContent = money(bag.total, bag.currency);
}

// Every button press is an "action": its requests and the events after it make up the request-by-request chart.
let busy = false, action = null;
async function act(name, fn, okText) {
  if (busy) return;
  busy = true;
  action = { name, t0: Date.now(), spans: [], events: [], lastActivity: Date.now() };
  say("Working…");
  redraw("bag", "products", "charts");
  try {
    const out = await fn();
    say(typeof okText === "function" ? okText(out) : okText, "ok");
  } catch (e) {
    say(e.message || "Something went wrong", "err");
  } finally {
    busy = false;
    action.lastActivity = Date.now();
    redraw("bag", "products", "charts");
  }
}
const actionOpen = () => action && (busy || Date.now() - action.lastActivity < 2500);

// ---------- the event feed ----------
function renderFeed() {
  els.feed.textContent = "";
  if (!events.length) { els.feed.append(el("li", "empty", "Nothing yet. Add something to your bag to see the events it fires.")); return; }
  for (const ev of events.slice(0, 60)) {
    const k = kindOf(ev.type);
    const li = el("li", ev.mine ? "mine" : "");
    const dot = el("span", "dot"); dot.style.setProperty("--c", k.color);
    const text = el("div");
    text.append(el("div", "t", ev.title));
    if (ev.detail) text.append(el("div", "d", ev.detail));
    text.append(el("code", "k", k.event));
    const time = el("time", "", ago(ev.at)); time.dateTime = ev.at;
    li.append(dot, text, time);
    els.feed.append(li);
  }
}

function onEvent(ev) {
  if (events.some(e => e.id === ev.id)) return;
  ev.arrived = Date.now();
  events.unshift(ev);
  events.sort((a, b) => new Date(b.at) - new Date(a.at));
  const cutoff = Date.now() - KEEP_MS;
  while (events.length && new Date(events[events.length - 1].at) < cutoff) events.pop();
  stats.events++;
  if (ev.type === "order.placed") stats.orders++;
  if (ev.type === "stock.reserved") stats.reserved += ev.units ?? 1;
  showStats();
  if (action && ev.mine) { action.events.push(ev); action.lastActivity = Date.now(); }
  redraw("feed", "charts");
}

function onTrace(span) {
  if (!spans.has(span.id)) { stats.requests++; showStats(); }
  spans.set(span.id, span);
  if (action && actionOpen() && !action.spans.includes(span)) action.spans.push(span);
  if (action?.spans.includes(span)) action.lastActivity = Date.now();
  const cutoff = Date.now() - KEEP_MS;
  for (const [id, sp] of spans) if ((sp.end ?? Date.now()) < cutoff) spans.delete(id);
  redraw("charts");
}

// ---------- charts: your last click, and the last 60 seconds ----------
function renderCharts() {
  renderWaterfall(els.waterfall, action, kindOf);
  if (action) {
    const ends = [...action.spans.map(s => s.end ?? Date.now()), ...action.events.map(e => e.arrived)];
    els.wfMeta.textContent = `${action.name} · ${action.spans.length} step${action.spans.length === 1 ? "" : "s"} · ${secs(Math.max(0, ...ends) - action.t0)} · simulated timings`;
  } else els.wfMeta.textContent = "";
  if (els.timeline.matches(":hover")) return; // don't redraw under the pointer
  const to = Date.now(), from = to - 60000;
  renderTimeline(els.timeline, {
    spans: [...spans.values()].filter(sp => (sp.end ?? to) >= from),
    events: events.filter(e => Date.parse(e.at) >= from),
    kindOf, from, to, zero: to, zeroLabel: "now",
    lanes: LANES, optional: [WORKFLOW.events["inventory.updated"]],
  });
}
setInterval(() => redraw("charts"), 1000);
setInterval(() => document.querySelectorAll(".feed time").forEach(t => { t.textContent = ago(t.dateTime); }), 10000);
new ResizeObserver(() => redraw("charts")).observe(els.waterfall);

// ---------- boot ----------
function boot() {
  store = createSimStore();
  setStatus("demo", "Simulated");
  els.notice.hidden = false;
  els.notice.textContent = "A simulated store in your browser: every click runs the same steps a real online store runs, with simulated timings. Nothing happens until you click.";
  els.feedMeta.textContent = "newest first";
  store.onEvent(onEvent);
  store.onProducts(() => redraw("products", "bag"));
  store.onTrace(onTrace);
  els.checkout.addEventListener("click", () => act("Check out", () => store.checkout(), o => `Order #${o.display_id} placed in test mode. Watch the feed →`));
  els.clear.addEventListener("click", () => act("Clear bag", () => store.clearBag(), "Bag cleared"));
  redraw("products", "bag", "feed", "charts");
}

initEmbed();

boot();
