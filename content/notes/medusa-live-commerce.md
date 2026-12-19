---
title: How an online store works, click by click
date: 2026-12-18
summary: The workflow behind every add-to-bag and checkout, shown with a simulated shop and a magazine page that reads it through a cache, then how Medusa and Shopify each build it.
skills: javascript, react-typescript, postgresql
topic: Platforms
---

Every online store, whatever it's built on, runs the same workflow behind the page: keep a catalog, hold a bag, take the shopper through checkout, place the order, set the stock aside, and tell everything else that it happened. Shoppers never see any of it. I wanted to watch it work, so I built two small demos that show each step as it runs. They're simulated and not tied to any platform; [at the end](#how-real-platforms-build-it) I compare how two real ones, Medusa and Shopify, build the same thing.

## The workflow

Each click in a store does three things:

1. **The store runs a step**, like "add this item to the bag". Checking out is a chain of six: enter your address, get shipping options, choose one, start payment, authorize it, and place the order.
2. **The step finishes or fails as a whole.** If payment fails, the order isn't half-placed; everything rolls back.
3. **The store announces what happened**, like "bag changed" or "order placed". Other systems listen for these announcements (called *events*): the confirmation email, the warehouse, the search index, a cache. None of them has to ask the store; they're told.

```mermaid
flowchart LR
  C["A click<br/>add to bag, check out"] --> S["The store runs a step<br/>all of it, or none of it"]
  S --> E["The store announces an event<br/>bag changed, order placed, stock reserved"]
  E --> L1["Email"]
  E --> L2["Warehouse"]
  E --> L3["Search, cache"]
  E --> L4["This demo's feed"]
```

## Try it

Add something to your bag, change the quantity or remove it, then check out. Payments are test mode, and nothing happens until you click.

- **Storefront**: add items, change quantities, remove or clear them, and check out.
- **What the store announced**: each event as it reaches the page, newest first, with counts of steps run, events, orders and units reserved.
- **Your last click, step by step**: each step your last click ran, as a bar for how long it took, and a dot for when each event arrived. Check out to see all six checkout steps.
- **Everything in the last 60 seconds**: the same steps and events on one timeline.

<div style="margin:24px 0">
  <iframe
    src="https://ellaholl.com/commerce-workflow-demos/"
    title="Commerce workflow demo: a simulated shop with a feed of the events each click causes"
    loading="lazy"
    style="width:100%;height:1250px;border:1px solid rgba(128,128,128,.25);border-radius:14px"></iframe>
</div>
<script>
  // Each demo reports its height; match the message to its frame so both demos on this page fit without scrolling.
  addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== "medusa-demo-height") return;
    document.querySelectorAll('iframe[src*="commerce-workflow-demos"]').forEach(function (f) {
      if (f.contentWindow === e.source) f.style.height = Math.ceil(e.data.height) + 2 + "px";
    });
  });
</script>

[Open the shop full screen](https://ellaholl.com/commerce-workflow-demos/), which is easier on a phone.

## The bag doesn't hold stock

The detail that surprised me: putting something in your bag doesn't set it aside. Stock is only checked when the order is placed, the last checkout step. Two shoppers can both have the last blazer in their bags; whoever places the order first gets it, and the other's checkout fails.

Placing the order doesn't remove stock either. It **reserves** it, and the stock only really leaves when the order ships. What a shopper can buy is:

> available = stocked − reserved

That's why "Reserved 1 × Linen Blazer" appears right after an order. Reloading the demo resets the stock.

## A second storefront: a shopping article behind a cache

The shop is one storefront. Here's a different kind: a shopping article of the kind a magazine publishes, with product cards showing each piece's price and whether it's in stock. One store can sell through both; that's called **headless commerce**: one back end, as many front ends as you like.

An article like that can get thousands of readers in an hour, far more than a shop gets shoppers. If every card asked the store for its price on every visit, the store would spend its time answering the same question. So an **edge cache** (a CDN) sits in between. It keeps a copy of each answer, serves readers from the copy, and only asks the store when the copy is missing or too old. Send 30 readers and most cards come from the cache in a few milliseconds, while the store gets a handful of requests. When many readers ask for the same missing product at once, the cache asks the store **once** and they all wait on that answer.

The price of that speed is **staleness**. Use "Change the store" to sell something out or mark it down, then send a reader. With dropping off, the card keeps showing the old price or "In stock" until the copy is too old. The demo counts these out-of-date cards. That's the trade-off a commerce team tunes:

- **How long to keep a copy.** Longer means fewer store requests and more out-of-date cards.
- **What to do when a copy is too old.** Make the reader wait for a fresh answer, or show the old copy now and refresh it in the background (called *stale-while-revalidate*). The second keeps pages fast; the first is never older than the limit.
- **Dropping a copy when the store announces a change.** The store already announces "stock changed" and "price changed". The cache can listen and throw that product's copy away at once (called *purging*). Purging plus a long limit gets you both: few requests and cards that are right.

<div style="margin:24px 0">
  <iframe
    src="https://ellaholl.com/commerce-workflow-demos/cache/"
    title="Editorial page demo: a magazine shopping article reading the store through an edge cache"
    loading="lazy"
    style="width:100%;height:1500px;border:1px solid rgba(128,128,128,.25);border-radius:14px"></iframe>
</div>

[Open the editorial page full screen](https://ellaholl.com/commerce-workflow-demos/cache/).

## How real platforms build it

Everything above is platform-neutral on purpose: the workflow is the part that carries over. Real platforms differ in who runs the store, how the storefront talks to it, who builds checkout, and how the announcements reach you. Two worth knowing sit at opposite ends.

## Medusa: open source, you run it

[Medusa](https://medusajs.com) is an open-source commerce engine in Node.js and TypeScript that you host yourself. Every storefront calls its **Store API**, a REST API: adding to the bag is `POST /store/carts/:id/line-items`, and you build every checkout step yourself, finishing with `POST /store/carts/:id/complete`.

- **Steps** are Medusa **workflows**: chains of steps where each one knows how to undo itself, which is how a failed payment rolls back.
- **The store** is built from **modules**, one per business area: products, carts, orders, inventory, payments.
- **Announcements** are events like `cart.updated`, `order.placed` and `reservation-item.created`, delivered to **subscribers**: your own code, running in the same server, a few milliseconds later.
- **Stock** is reserved on the order, exactly as in the demo.

Choose it when you want to change any part of the workflow, and have the team to own every part.

## Shopify: hosted, you rent it

[Shopify](https://www.shopify.com) runs the store for you. Most Shopify stores never touch an API: they use a **theme**, pages Shopify hosts and renders. Bigger brands go headless and build their own storefront on the **Storefront API**, which is GraphQL: `mutation cartCreate`, `mutation cartLinesAdd`.

- **Checkout** is the big difference. You build the cart; for checkout, you send the shopper to the cart's `checkoutUrl`, and Shopify's own pages take the address, shipping and payment. You can't rebuild those steps, but you also don't have to run them.
- **Announcements** are **webhooks**: Shopify sends an HTTP request to your app, like `orders/create` or `inventory_levels/update`. They arrive later than an in-server event, can arrive twice, and don't promise any order, so handling them has to be safe to repeat (skip a delivery you've already seen by its `X-Shopify-Webhook-Id`).
- **Stock** is *committed*: available stock drops as soon as the order is placed.

Choose it when you'd rather not run checkout, payments and fraud checks yourself, and can live inside its rules.

**Dig deeper:** [How Kafka works](../notes/how-kafka-works/), on the event systems behind announcements like these, with Shopify as the example.

## Side by side

<div class="tbl"><table>
<thead><tr><th></th><th>Medusa</th><th>Shopify</th></tr></thead>
<tbody>
<tr><th scope="row">Who runs it</th><td>You: open source, on your own server</td><td>Shopify: hosted, you rent it</td></tr>
<tr><th scope="row">Storefront API</th><td>REST: <code>POST /store/carts/:id/line-items</code></td><td>GraphQL: <code>mutation cartLinesAdd</code></td></tr>
<tr><th scope="row">First item in the bag</th><td>2 requests: create the cart, then add the line</td><td>1 request: <code>cartCreate</code> takes the first line</td></tr>
<tr><th scope="row">Clearing the bag</th><td>One <code>DELETE</code> per line</td><td>One <code>cartLinesRemove</code> with every line</td></tr>
<tr><th scope="row">Checkout</th><td>You build every step against the API</td><td>You send the shopper to <code>cart.checkoutUrl</code>; Shopify's own pages do the rest</td></tr>
<tr><th scope="row">Events</th><td>Subscribers in the same server, a few ms later</td><td>Webhooks: HTTP POSTs to your app, up to a second or more later</td></tr>
<tr><th scope="row">Duplicates</th><td>Each event once</td><td>A webhook can arrive twice; your app skips repeats by <code>X-Shopify-Webhook-Id</code></td></tr>
<tr><th scope="row">Stock on an order</th><td>Reserved (<code>reservation-item.created</code>)</td><td>Committed: available stock drops (<code>inventory_levels/update</code>)</td></tr>
<tr><th scope="row">Purging the cache</th><td>A subscriber on <code>inventory-level.updated</code> or <code>product-variant.updated</code> calls the CDN</td><td>A webhook handler on <code>inventory_levels/update</code> or <code>products/update</code> calls the CDN, a moment after the change</td></tr>
</tbody></table></div>

Others sit in between. [Saleor](https://saleor.io) is open source like Medusa but written in Python, with a GraphQL API like Shopify's; [commercetools](https://commercetools.com) is the enterprise version of the same build-it-from-parts idea. The workflow in the demos is the same for all of them.

## What's next

**[Flash Sale Showdown](../projects/flash-sale-showdown/)** takes these same rules to a crowd. A limited capsule drops, dozens of simulated shoppers arrive at once, and you have 45 seconds to secure as much value as you can. Two things from this note decide who wins:

- **The bag doesn't hold stock.** Stock is only checked when the order is placed, so the shopper who finishes checkout first gets the last one, and everyone else's whole order fails.
- **The store can only do so much at once.** With a crowd, steps wait in a queue, and every one of your checkout steps waits its turn.

Seeds make each crowd replayable, so a seed works like a level you can retry or challenge a friend on.

After that: running the same workflow against a real Medusa store and a Shopify development store, so the timings are measured rather than invented.

The code for the demos on this page is on GitHub: [commerce-workflow-demos](https://github.com/ellaholl/commerce-workflow-demos) and [flash-sale-showdown](https://github.com/ellaholl/flash-sale-showdown).
