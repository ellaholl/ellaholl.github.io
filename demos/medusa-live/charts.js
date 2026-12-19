// Two small SVG charts, drawn by hand (no library):
//   renderWaterfall: one action, step by step: each Store API request as a bar, each event as a dot when it reached the feed
//   renderTimeline:  the last two minutes: your requests and every event, one lane per event name, so bursts show up as clusters
const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs = {}, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
};
const fmtMs = ms => (ms >= 1000 ? `${(ms / 1000).toFixed(ms % 1000 ? 1 : 0)} s` : `${Math.round(ms)} ms`);
const fit = (text, px, charPx = 6.7) => { const max = Math.floor(px / charPx); return text.length > max ? text.slice(0, max - 1) + "…" : text; };
function niceStep(max, maxTicks = 6) {
  for (const s of [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000]) if (max / s <= maxTicks) return s;
  return 20000;
}

// ---------- shared hover tooltip (also on keyboard focus) ----------
let tip = null, tipOwner = null;
function tipEl() {
  if (!tip) { tip = document.createElement("div"); tip.className = "tip"; tip.setAttribute("role", "tooltip"); tip.hidden = true; document.body.append(tip); }
  return tip;
}
function place(x, y) {
  const t = tipEl();
  t.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - t.offsetWidth - 8))}px`;
  t.style.top = `${Math.max(8, y - t.offsetHeight - 12)}px`;
}
function hint(node, text) {
  node.setAttribute("tabindex", "0");
  node.setAttribute("aria-label", text);
  const show = () => { const t = tipEl(); t.textContent = text; t.hidden = false; tipOwner = node; };
  node.addEventListener("pointerenter", e => { show(); place(e.clientX, e.clientY); });
  node.addEventListener("pointermove", e => place(e.clientX, e.clientY));
  node.addEventListener("pointerleave", () => { tipEl().hidden = true; tipOwner = null; });
  node.addEventListener("focus", () => { show(); const r = node.getBoundingClientRect(); place(r.right, r.top); });
  node.addEventListener("blur", () => { tipEl().hidden = true; tipOwner = null; });
}
export function hideStaleTip() { if (tipOwner && !tipOwner.isConnected) { tipEl().hidden = true; tipOwner = null; } }

const empty = (host, text) => { const p = document.createElement("p"); p.className = "chart-empty"; p.textContent = text; host.append(p); };

// ---------- one action, step by step ----------
export function renderWaterfall(host, action, kindOf) {
  host.textContent = "";
  if (!action) { empty(host, "Add something to your bag to see each step it runs and when each event reaches the feed."); return; }
  const now = Date.now();
  const rows = [
    ...action.spans.map(sp => ({ type: "req", hosted: sp.hosted, label: sp.label, start: sp.start - action.t0, begin: (sp.begin ?? sp.end ?? now) - action.t0, end: (sp.end ?? now) - action.t0, done: sp.end != null, ok: sp.ok, queued: sp.begin != null || sp.end == null })),
    ...action.events.map(ev => ({ type: "event", label: kindOf(ev.type).event, start: ev.arrived - action.t0, ev })),
  ].sort((a, b) => a.start - b.start || (a.type === "req" ? -1 : 1));

  const W = Math.max(320, host.clientWidth || 600);
  const labelW = Math.round(Math.min(250, Math.max(140, W * 0.36)));
  const rowH = 22, top = 6, axisH = 24, right = 14;
  const H = top + rows.length * rowH + axisH;
  const maxT = Math.max(200, ...rows.map(r => r.end ?? r.start));
  const step = niceStep(maxT);
  const domain = Math.ceil(maxT / step) * step;
  const plotW = W - labelW - right;
  const x = t => labelW + (Math.max(0, t) / domain) * plotW;

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "chart", role: "group",
    "aria-label": `${action.name}: ${action.spans.length} steps and ${action.events.length} events over ${fmtMs(maxT)}` });
  for (let t = 0; t <= domain; t += step) {
    svg.append(svgEl("line", { x1: x(t), x2: x(t), y1: top, y2: H - axisH + 4, class: "grid" }));
    svg.append(svgEl("text", { x: x(t), y: H - 6, class: "tick", "text-anchor": t === 0 ? "start" : t === domain ? "end" : "middle" }, fmtMs(t)));
  }
  rows.forEach((r, i) => {
    const cy = top + i * rowH + rowH / 2;
    svg.append(svgEl("text", { x: labelW - 10, y: cy + 4, class: r.type === "req" ? "rl" : "rl rl-ev", "text-anchor": "end" }, fit(r.label, labelW - 14)));
    if (r.type === "req") {
      const waitMs = Math.max(0, r.begin - r.start);
      const g = svgEl("g", { class: "req-g" });
      if (waitMs > 1) g.append(svgEl("rect", { x: x(r.start), y: cy - 4, width: Math.max(2, x(r.begin) - x(r.start) - 2), height: 8, rx: 3, class: "queued" }));
      if (r.end > r.begin) g.append(svgEl("rect", { x: x(r.begin), y: cy - 5, width: Math.max(4, x(r.end) - x(r.begin)), height: 10, rx: 4,
        class: `req${r.hosted ? " hosted" : ""}${r.ok === false ? " bad" : ""}${r.done ? "" : " pending"}` }));
      svg.append(g);
      hint(g, `${r.label}${r.hosted ? "" : ""}: ${r.done ? `${fmtMs(r.end - r.start)} total` : "in progress"}${waitMs > 1 ? `, ${fmtMs(waitMs)} waiting in the queue` : ""}${r.ok === false ? " (failed)" : ""}`);
    } else {
      const dup = r.ev.duplicate, c = kindOf(r.ev.type).color;
      const dot = svgEl("circle", { cx: x(r.start), cy, r: 5, class: `evdot${dup ? " other" : ""}`, style: dup ? `stroke:${c}` : `fill:${c}` });
      svg.append(dot);
      hint(dot, `${r.label} reached the feed at ${fmtMs(r.start)}: ${r.ev.title}${r.ev.duplicate ? " (duplicate delivery, ignored)" : ""}`);
    }
  });
  host.append(svg);
}

// ---------- one whole flash sale round ----------
export const LANES = ["cart.created", "cart.updated", "order.placed", "reservation-item.created", "inventory-level.updated"];

// from/to: the window to draw (ms timestamps); zero: the moment the bags dropped (axis reads "seconds since the drop").
export function renderTimeline(host, { spans, events, queue = [], capacity = null, kindOf, from, to, zero = from, zeroLabel = "drop", lanes: eventLanes = LANES, optional = ["inventory-level.updated"] }) {
  host.textContent = "";
  const used = new Set(events.map(e => kindOf(e.type).event));
  const lanes = [
    { key: "you", label: "Your steps" },
    ...(spans.some(sp => sp.who === "shopper") ? [{ key: "shopper", label: "Shoppers' requests" }] : []),
    ...eventLanes.filter(k => used.has(k) || !optional.includes(k)).map(k => ({ key: k, label: k })),
  ];
  const W = Math.max(320, host.clientWidth || 600);
  const labelW = Math.round(Math.min(190, Math.max(130, W * 0.27)));
  const bandH = capacity ? 54 : 0, laneH = 22, top = 6, axisH = 24, right = 14;
  const lanesTop = top + bandH + (bandH ? 8 : 0);
  const H = lanesTop + lanes.length * laneH + axisH;
  const plotW = W - labelW - right;
  const x = t => labelW + ((Math.min(to, Math.max(from, t)) - from) / (to - from)) * plotW;
  const laneY = key => lanesTop + lanes.findIndex(l => l.key === key) * laneH + laneH / 2;

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "chart", role: "group",
    "aria-label": `Requests and events from ${Math.round((from - zero) / 1000)} to ${Math.round((to - zero) / 1000)} seconds` });

  const spanS = (to - from) / 1000;
  const every = [1, 2, 5, 10, 15, 30, 60].find(e => spanS / e <= 8) || 120;
  for (let s = Math.ceil((from - zero) / 1000 / every) * every; zero + s * 1000 <= to; s += every) {
    const t = zero + s * 1000;
    svg.append(svgEl("line", { x1: x(t), x2: x(t), y1: top, y2: H - axisH + 4, class: s === 0 ? "grid zero" : "grid" }));
    svg.append(svgEl("text", { x: x(t), y: H - 6, class: "tick", "text-anchor": "middle" }, s === 0 ? zeroLabel : `${s} s`));
  }

  // Queue depth: requests in the server or waiting for it. Above the dashed line, requests queue.
  if (capacity) {
    const pts = queue.filter(q => q.t >= from - 5000 && q.t <= to);
    const maxD = Math.max(capacity * 2, ...pts.map(q => q.depth));
    const y = d => top + bandH - (d / maxD) * bandH;
    svg.append(svgEl("text", { x: labelW - 10, y: top + bandH / 2 - 2, class: "rl", "text-anchor": "end" }, "Requests in flight"));
    svg.append(svgEl("text", { x: labelW - 10, y: top + bandH / 2 + 12, class: "tick", "text-anchor": "end" }, `peak ${Math.max(0, ...pts.map(q => q.depth))}`));
    svg.append(svgEl("line", { x1: labelW, x2: W - right, y1: top + bandH, y2: top + bandH, class: "lane" }));
    let d = `M${x(from)},${y(0)}`, last = 0;
    for (const q of pts) { const qx = x(q.t); d += ` L${qx},${y(last)} L${qx},${y(q.depth)}`; last = q.depth; }
    d += ` L${x(to)},${y(last)} L${x(to)},${y(0)} Z`;
    svg.append(svgEl("path", { d, class: "qarea" }));
    svg.append(svgEl("line", { x1: labelW, x2: W - right, y1: y(capacity), y2: y(capacity), class: "cap" }));
    svg.append(svgEl("text", { x: labelW + 6, y: y(capacity) - 4, class: "tick" }, `server handles ${capacity} at once; above this, requests wait`));
  }

  lanes.forEach((l, i) => {
    const cy = lanesTop + i * laneH + laneH / 2;
    svg.append(svgEl("line", { x1: labelW, x2: W - right, y1: cy, y2: cy, class: "lane" }));
    svg.append(svgEl("text", { x: labelW - 10, y: cy + 4, class: eventLanes.includes(l.key) ? "rl rl-ev" : "rl", "text-anchor": "end" }, fit(l.label, labelW - 14)));
  });
  for (const sp of spans) {
    const end = sp.end ?? to;
    if (end < from || sp.start > to) continue;
    const y = laneY(sp.who === "shopper" ? "shopper" : "you");
    const x1 = x(sp.start), xb = x(sp.begin ?? end);
    const g = svgEl("g", { class: "req-g" });
    if (xb - x1 > 1) g.append(svgEl("rect", { x: x1, y: y - 3, width: xb - x1, height: 6, rx: 2, class: "queued" }));
    g.append(svgEl("rect", { x: xb, y: y - 5, width: Math.max(2, x(end) - xb), height: 10, rx: 2, class: `req${sp.hosted ? " hosted" : ""}${sp.ok === false ? " bad" : ""}${sp.who === "shopper" ? " other" : ""}` }));
    svg.append(g);
    hint(g, `${sp.who === "shopper" ? `Shopper ${sp.shopper}` : "You"}: ${sp.label}${sp.end ? `, ${fmtMs(sp.end - sp.start)}` : ""}${sp.begin && sp.begin - sp.start > 1 ? ` (${fmtMs(sp.begin - sp.start)} queued)` : ""}${sp.ok === false ? ", failed" : ""}`);
  }
  for (const ev of events) {
    const t = Date.parse(ev.at);
    if (t < from || t > to) continue;
    const k = kindOf(ev.type);
    if (!lanes.some(l => l.key === k.event)) continue;
    const theirs = ev.shopper != null || ev.duplicate;
    const dot = svgEl("circle", { cx: x(t), cy: laneY(k.event), r: 4.5, class: `evdot${theirs ? " other" : ""}`, style: theirs ? `stroke:${k.color}` : `fill:${k.color}` });
    svg.append(dot);
    hint(dot, `${k.event} · ${ev.title}${ev.duplicate ? " (duplicate delivery, ignored)" : ""}${ev.detail ? ` · ${ev.detail}` : ""} · ${zeroLabel === "drop" ? `${((t - zero) / 1000).toFixed(1)} s after the drop` : `${Math.round((zero - t) / 1000)} s ago`}`);
  }
  host.append(svg);
}

// ---------- the editorial page's cache: every product read, by where its answer came from ----------
const CACHE_LANES = [
  { key: "hit", label: "Served from cache", color: "var(--k-reserve)" },
  { key: "stale", label: "Served an old copy", color: "var(--k-restock)" },
  { key: "miss", label: "Waited for the store", color: "var(--k-order)" },
  { key: "origin", label: "Cache asks the store" },
  { key: "purge", label: "Copy dropped: changed", color: "var(--k-cart)" },
];
const WHY = { empty: "no copy stored, a reader waited", expired: "copy too old, a reader waited", refresh: "background refresh, nobody waited" };

export function renderCacheTimeline(host, { log, from, to }) {
  host.textContent = "";
  const reads = log.filter(r => r.kind === "read" && r.end >= from);
  if (!reads.length && !log.some(r => r.kind === "purge" && r.at >= from)) { empty(host, "Send a reader to see where each product card's price and stock came from."); return; }
  const W = Math.max(320, host.clientWidth || 600);
  const labelW = Math.round(Math.min(190, Math.max(130, W * 0.27)));
  const laneH = 26, top = 6, axisH = 24, right = 14;
  const H = top + CACHE_LANES.length * laneH + axisH;
  const plotW = W - labelW - right;
  const x = t => labelW + ((Math.min(to, Math.max(from, t)) - from) / (to - from)) * plotW;
  const laneY = key => top + CACHE_LANES.findIndex(l => l.key === key) * laneH + laneH / 2;
  const ago = t => `${Math.max(0, Math.round((to - t) / 1000))} s ago`;

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "chart", role: "group", "aria-label": `Product reads in the last ${Math.round((to - from) / 1000)} seconds, by outcome` });
  const span = Math.round((to - from) / 1000), every = span <= 30 ? 5 : 10;
  for (let s = -span; s <= 0; s += every) {
    const t = to + s * 1000;
    if (t < from) continue;
    svg.append(svgEl("line", { x1: x(t), x2: x(t), y1: top, y2: H - axisH + 4, class: s === 0 ? "grid zero" : "grid" }));
    svg.append(svgEl("text", { x: x(t), y: H - 6, class: "tick", "text-anchor": s === 0 ? "end" : "middle" }, s === 0 ? "now" : `${s} s`));
  }
  CACHE_LANES.forEach((l, i) => {
    const cy = top + i * laneH + laneH / 2;
    svg.append(svgEl("line", { x1: labelW, x2: W - right, y1: cy, y2: cy, class: "lane" }));
    svg.append(svgEl("text", { x: labelW - 10, y: cy + 4, class: "rl", "text-anchor": "end" }, fit(l.label, labelW - 14)));
  });

  // Store requests: one bar each, solid when a reader was waiting on it.
  for (const o of log.filter(r => r.kind === "origin" && (r.end ?? to) >= from)) {
    const y = laneY("origin"), end = o.end ?? to;
    const g = svgEl("g", { class: "req-g" });
    g.append(svgEl("rect", { x: x(o.start), y: y - 5, width: Math.max(3, x(end) - x(o.start)), height: 10, rx: 2, class: `req${o.why === "refresh" ? " other" : ""}${o.end ? "" : " pending"}` }));
    svg.append(g);
    hint(g, `${o.key}: ${WHY[o.why] || o.why}${o.end ? `, ${fmtMs(o.end - o.start)}` : ", in progress"} · ${ago(o.start)}`);
  }
  // One dot per reader per outcome; a red ring if any card in it showed out-of-date data.
  const groups = new Map();
  for (const r of reads) {
    const lane = r.outcome === "joined" ? "miss" : r.outcome;
    const id = `${r.reader}|${lane}`;
    if (!groups.has(id)) groups.set(id, { lane, reader: r.reader, t: r.end, reads: [] });
    const g = groups.get(id); g.reads.push(r); g.t = Math.max(g.t, r.end);
  }
  for (const g of groups.values()) {
    const lane = CACHE_LANES.find(l => l.key === g.lane);
    const wrong = g.reads.filter(r => r.wrong);
    const dot = svgEl("circle", { cx: x(g.t), cy: laneY(g.lane), r: wrong.length ? 5.5 : 4.5, class: `evdot${wrong.length ? " wrong" : ""}`, style: `fill:${lane.color}` });
    svg.append(dot);
    const names = g.reads.map(r => r.label).join(", ");
    const wrongText = wrong.length ? ` · ${wrong.length} out of date: ${wrong.map(r => r.label).join(", ")}` : "";
    const joined = g.reads.filter(r => r.outcome === "joined").length;
    hint(dot, `Reader ${g.reader} · ${g.reads.length} card${g.reads.length === 1 ? "" : "s"} ${lane.label.toLowerCase()} (${names})${joined ? `; ${joined} shared another reader's request` : ""}${wrongText} · ${ago(g.t)}`);
  }
  for (const p of log.filter(r => r.kind === "purge" && r.at >= from)) {
    const y = laneY("purge");
    const m = svgEl("rect", { x: x(p.at) - 4, y: y - 4, width: 8, height: 8, rx: 1.5, transform: `rotate(45 ${x(p.at)} ${y})`, class: "purge", style: "fill:var(--k-cart)" });
    svg.append(m);
    hint(m, `Dropped the copy of ${p.key} after the store announced ${p.reason} · ${ago(p.at)}`);
  }
  host.append(svg);
}
