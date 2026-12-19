// The shopping workflow the demos show, in plain words. Any store backend runs these same steps
// (Medusa, Shopify and the rest just name and split them differently; the note compares them).

export const WORKFLOW = {
  steps: {
    startBag: "Start a bag",
    add: title => `Add ${title}`,
    fewer: title => `One fewer ${title}`,
    remove: title => `Remove ${title}`,
    checkout: [
      { label: "Enter email and address", ms: [110, 180], event: "Added a test address" },
      { label: "Get shipping options", ms: [60, 110] },
      { label: "Choose shipping", ms: [120, 200], event: "Chose a shipping method" },
      { label: "Start payment", ms: [90, 150] },
      { label: "Authorize test payment", ms: [150, 260] },
      { label: "Place the order", ms: [320, 520] },
    ],
    productRead: title => `${title}: price and stock`,
  },
  // What the store announces after a step finishes. Other systems (emails, the warehouse, search, a cache) listen.
  events: {
    "cart.created": "bag started",
    "cart.updated": "bag changed",
    "order.placed": "order placed",
    "stock.reserved": "stock reserved",
    "inventory.updated": "stock changed",
    "price.updated": "price changed",
  },
  eventDelay: [25, 70],
};
