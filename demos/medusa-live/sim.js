// A small in-browser store. It runs the shopping workflow in workflow.js: each click runs one or more steps,
// and finished steps announce events. Timings are simulated. Nothing happens on its own: only clicks run steps.
import { WORKFLOW as W } from "./workflow.js";

const CATALOG = [
  { id: "leather-mini-bag", title: "Leather Mini Bag", subtitle: "Cognac", price: 184, stock: 4, swatch: "#A8642F" },
  { id: "linen-blazer", title: "Linen Blazer", subtitle: "Oat", price: 148, stock: 8, swatch: "#D9CBB0" },
  { id: "silk-slip-skirt", title: "Silk Slip Skirt", subtitle: "Champagne", price: 96, stock: 6, swatch: "#E8D3B4" },
  { id: "ribbed-knit-tank", title: "Ribbed Knit Tank", subtitle: "Rose", price: 42, stock: 10, swatch: "#E7A9B4" },
  { id: "wide-leg-trouser", title: "Wide-Leg Trouser", subtitle: "Charcoal", price: 118, stock: 5, swatch: "#4A4A52" },
  { id: "cat-eye-sunglasses", title: "Cat-Eye Sunglasses", subtitle: "Tortoise", price: 64, stock: 7, swatch: "#6B4A2E" },
];
const wait = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const usd = n => `$${n.toFixed(2)}`;

export function createSimStore() {
  const products = CATALOG.map(p => ({ ...p, variantId: p.id, currency: "usd" }));
  const L = { event: new Set(), products: new Set(), trace: new Set() };
  const fire = (set, x) => set.forEach(f => f(x));
  let bag = null; // Map<productId, qty>
  let orderNo = 1041;
  const byId = id => products.find(p => p.id === id);
  const count = () => [...bag.values()].reduce((s, q) => s + q, 0);
  const items = n => `${n} item${n === 1 ? "" : "s"} in the bag`;

  const emit = e => fire(L.event, { id: uid(), at: new Date().toISOString(), mine: true, ...e });
  // A finished step announces an event; listeners see it a moment later.
  const emitSoon = (e, extra = 0) => setTimeout(() => emit(e), rand(...W.eventDelay) + extra);

  async function call(label, [min, max]) {
    const span = { id: uid(), label, who: "you", start: Date.now(), begin: Date.now(), end: null, ok: true, simulated: true };
    fire(L.trace, span);
    await wait(rand(min, max));
    span.end = Date.now();
    fire(L.trace, span);
  }

  async function remove(id, all) {
    const q = bag?.get(id) ?? 0;
    if (!q) throw new Error("That item isn't in your bag");
    const whole = all || q === 1;
    await call(whole ? W.steps.remove(byId(id).title) : W.steps.fewer(byId(id).title), [100, 180]);
    if (whole) bag.delete(id); else bag.set(id, q - 1);
    emitSoon({ type: "cart.updated", title: `${whole ? "Removed" : "One fewer"} ${byId(id).title}`, detail: items(count()) });
  }

  return {
    mode: "demo",
    products: () => products,
    bag: () => (bag ? {
      items: [...bag].map(([id, quantity]) => ({ productId: id, lineId: id, title: byId(id).title, quantity, unit_price: byId(id).price })),
      count: count(),
      total: [...bag].reduce((s, [id, q]) => s + byId(id).price * q, 0),
      currency: "usd",
    } : null),
    async addToBag(id) {
      const p = byId(id), inBag = bag?.get(id) ?? 0;
      if (!p || p.stock - inBag <= 0) throw new Error(`${p ? p.title : "That item"} is sold out`);
      if (!bag) {
        await call(W.steps.startBag, [90, 160]);
        bag = new Map();
        emitSoon({ type: "cart.created", title: "You opened a bag" });
      }
      await call(W.steps.add(p.title), [120, 220]);
      bag.set(id, inBag + 1);
      emitSoon({ type: "cart.updated", title: `Added ${p.title}`, detail: items(count()) }, 5);
    },
    removeFromBag: (id, { all = false } = {}) => remove(id, all),
    async clearBag() {
      if (!bag || !bag.size) throw new Error("Your bag is already empty");
      for (const id of [...bag.keys()]) await remove(id, true); // one remove step per item
    },
    async checkout() {
      if (!bag || !bag.size) throw new Error("Your bag is empty");
      for (const step of W.steps.checkout.slice(0, -1)) {
        await call(step.label, step.ms);
        if (step.event) emitSoon({ type: "cart.updated", title: step.event });
      }
      const last = W.steps.checkout[W.steps.checkout.length - 1];
      await call(last.label, last.ms);
      // Stock is checked now, not when the item went in the bag.
      const lines = [...bag].map(([id, q]) => [byId(id), q]);
      const short = lines.find(([p, q]) => p.stock < q);
      if (short) throw new Error(`Checkout failed: ${short[0].title} sold out`);
      bag = null;
      const units = lines.reduce((s, [, q]) => s + q, 0), total = lines.reduce((s, [p, q]) => s + p.price * q, 0);
      const display_id = orderNo++;
      lines.forEach(([p, q]) => { p.stock -= q; });
      fire(L.products, products);
      emitSoon({ type: "order.placed", title: `Order #${display_id} placed`, detail: `${units} item${units === 1 ? "" : "s"} · ${usd(total)} (test mode)` }, 15);
      lines.forEach(([p, q], i) => emitSoon({ type: "stock.reserved", productId: p.id, units: q, title: `Reserved ${q} × ${p.title}`, detail: "Held for your order until it ships" }, 60 + i * 25));
      return { display_id, total };
    },
    // Changes made behind the scenes (an admin, an import, a pricing job). The editorial page uses these.
    adminSetStock(id, stock) {
      const p = byId(id); p.stock = Math.max(0, stock);
      fire(L.products, products);
      emitSoon({ type: "inventory.updated", productId: id, title: `${p.title}: stock set to ${p.stock}`, detail: "Changed in the admin" });
    },
    adminSetPrice(id, price) {
      const p = byId(id); p.price = price;
      fire(L.products, products);
      emitSoon({ type: "price.updated", productId: id, title: `${p.title} now ${usd(price)}`, detail: "Changed in the admin" });
    },
    listPrice: id => CATALOG.find(c => c.id === id)?.price,
    onEvent(f) { L.event.add(f); return () => L.event.delete(f); },
    onProducts(f) { L.products.add(f); return () => L.products.delete(f); },
    onTrace(f) { L.trace.add(f); return () => L.trace.delete(f); },
    stop() {},
  };
}
