---
date: 2026-12-19
skills: javascript, html-css, data-visualization
tags: game, e-commerce, inventory, queues, simulation, seeded-randomness
repo: https://github.com/ellaholl/flash-sale-showdown
demo: https://ellaholl.com/flash-sale-showdown/
title: Flash Sale Showdown
category: tools
role: Independent project
ai: AI tools wrote most of the code
cover: images/projects/flash-sale-showdown/play.jpg
tools: JavaScript, HTML/CSS, SVG charts, Node's test runner
summary: A game where you race other shoppers to check out before a fashion drop sells out. It shows why online stores oversell and slow down.
---

## What it is

A six-piece fashion drop goes live with limited stock, a crowd of shoppers arrives, and you have 45 seconds to secure as much value as you can. You score the value of everything you check out, plus a bonus for each complete look: a top, a bottom and a bag or accessory.

The rules are based on how online stores behave during a big sale.

## Play it

Pick a crowd size and press start. A round takes under a minute.

<div style="margin:24px 0">
  <iframe
    src="https://ellaholl.com/flash-sale-showdown/"
    title="Flash Sale Showdown: race a crowd of shoppers through checkout before the drop sells out"
    loading="lazy"
    style="width:100%;height:1100px;border:1px solid rgba(128,128,128,.25);border-radius:14px"></iframe>
</div>
<script>
  // The game reports its height (it grows when the results appear), so the frame fits without scrolling.
  addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== "flash-sale-height") return;
    document.querySelectorAll('iframe[src*="flash-sale-showdown"]').forEach(function (f) {
      if (f.contentWindow === e.source) f.style.height = Math.ceil(e.data.height) + 2 + "px";
    });
  });
</script>

[Open the game full screen](https://ellaholl.com/flash-sale-showdown/), which is easier on a phone. The game is published from [its own repository](https://github.com/ellaholl/flash-sale-showdown): every push runs its tests and, if they pass, deploys it.

![Mid-round: the drop on the left, your bag as a checkout on the right, with the progress bar at step 7 of 7](images/projects/flash-sale-showdown/play.jpg)

## The two rules that decide who wins

**Your bag doesn't hold stock.** The game only checks and reserves stock at the last of the seven checkout steps, when the order is placed. Two shoppers can both have the last blazer in their bags; whoever places the order first gets it, and the other's whole order fails. The game shows this live: a piece in your bag that sells out turns red, and a failed checkout says exactly which step it stopped at.

**The server can only do so much at once.** It handles four requests at a time and queues the rest. With a big crowd, every one of your seven checkout steps waits its turn, and the progress bar tells you when a step is "waiting for the server".

So small, quick orders usually beat one big one. If you try to buy a full look at once, a scarce piece can sell out while you're paying.

## After each round

The results screen explains what happened in plain language ("A checkout failed at the last step because the Silk Scarf sold out while you were paying"), then shows your last checkout step by step, the whole round on one timeline with how many requests were waiting for the server, and the final standings.

![Results: score and rank, what happened and why, your last checkout request by request, and the whole round](images/projects/flash-sale-showdown/results.jpg)

## Seeds are levels

A seed decides everything random: which six pieces drop (always two tops, two bottoms and two accessories, from a pool of 20 styles and 14 colours), their prices, and every shopper's strategy and timing. The same seed and crowd size replay the same round exactly, so "Copy challenge link" lets a friend play your round, and your best score per crowd size is saved in your browser.

![Setup: crowd size from a quiet morning to Black Friday, and the seed](images/projects/flash-sale-showdown/setup.jpg)

## How it's built

It's plain JavaScript, HTML and CSS, with no framework. The rules live in one file that doesn't know anything about the screen, so the tests can play a full round in milliseconds and get the same result every time. The tests check things like stock never going below zero and a sold-out item failing the whole order.

It grew out of my note on [how an online store works, click by click](../notes/medusa-live-commerce/), which explains the same rules with one shopper. The game adds the crowd.
