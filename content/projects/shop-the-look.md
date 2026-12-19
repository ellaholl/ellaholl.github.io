---
draft: true
title: Shop the Look: shoppable collages with a click tracker
category: coding
date: 2026-12-18
summary: A Node.js and TypeScript backend for shoppable collages: tracked brand links, a click tracker, cookie-free analytics and a cache that never shows a stale price.
skills: javascript, sql, html-css, data-visualization
tags: node-js, typescript, sqlite, cloudflare-workers, caching, affiliate-links, content-commerce
role: Engineer and designer (independent project)
tools: Node.js, TypeScript, SQLite (node:sqlite), Cloudflare Workers and D1, hand-drawn SVG charts
cover: linear-gradient(135deg,#F4EFE8,#E7A9B4 55%,#A8642F)
label: shop the look
labelcolor: #17161A
repo: https://github.com/ellaholl/shop-the-look
---

## What it is

Shop the Look is the system behind a shoppable article: the kind of page a fashion magazine publishes, where every piece has a price and a link to the brand. The collage is the visible part. The project is mostly the backend underneath it:

- **A TypeScript backend that runs in two places:** Node.js with SQLite on my laptop, and Cloudflare Workers with D1 when deployed, from the same code and with no dependencies.
- **Tracked outbound links:** every "Shop" click is counted, then sent on to the brand with tracking tags, the way publishers earn and report on commerce.
- **A cache that can't show a stale price:** collages are cached by version, so an edit never leaves an old copy being served.
- **Analytics without cookies**, a private editor, and automated tests for each of these.

It follows on from my note on [how an online store works](../notes/medusa-live-commerce/), which explains the ideas with simulations in the browser. This project builds them for real.

![The public collage: six pieces, each with a brand, price and Shop link](images/projects/shop-the-look/collage.jpg)

## How it works

- **The editor** runs only on my laptop. I drag pieces into place, resize and tilt them, upload photos, and set each piece's brand, link, price and stock. Every change saves straight away.
- **The public page** shows the published collages. Each "Shop" link goes through the app first: it records the click, then sends the reader to the brand with tracking tags (`utm_source`, `utm_campaign`) so the brand can see where the visit came from.
- **The tracker** sits under the collage: views, link clicks, the share of visitors who clicked, clicks by piece and by brand, clicks by hour, and a log of how each request was served by the cache.

![The tracker: views, clicks, clicks by piece and brand, clicks by hour, and the cache log](images/projects/shop-the-look/tracker.jpg)

![The editor: drag pieces on a grid; the panel on the right edits the selected piece](images/projects/shop-the-look/editor.jpg)

## One backend, two places to run it

The backend is a single TypeScript function that takes a web request and returns a response. On my laptop it runs on Node.js with SQLite; deployed, it runs on Cloudflare Workers with D1, Cloudflare's SQLite database, which is free at this scale. A small adapter gives Node's built-in SQLite the same interface as D1, so the app code doesn't know which one it's using, and it has no dependencies to install.

## Caching that never shows a wrong price

A collage is read far more often than it changes, so it's cached. The usual problem with caching is a stale copy: the price changed, but readers still see the old one. Here each collage is cached under its **version number**, and every edit, including a price or stock change, creates a new version. A cached copy is never wrong; the old one is just never asked for again, so nothing has to be cleared by hand.

The one deliberate tradeoff is that the server trusts its idea of the current version for 5 seconds before checking the database again. That keeps database reads low, and it means a price change takes up to 5 seconds to appear. On top of that, the browser checks whether its copy is still current and gets a short "304 Not Modified" answer when it is. The tracker shows every request as a hit, a miss or a 304.

## Tracking without cookies

Each browser tab gets a random id, kept only for that tab. There are no cookies, and no IP addresses are stored. A quick double-click counts as one click, and repeat views from the same tab within half an hour count once. The public page never sees a brand's raw link: the app only redirects to links saved in the editor, and only to ordinary web addresses.

## Keeping the editor private

The editor's server only listens on my own machine, refuses any request that doesn't come from localhost or that comes from another site, and doesn't exist at all in the deployed version. That's the same rule I use for [this site's own editor](../notes/how-this-site-is-built/).

## What I tested

Automated tests cover a cache miss followed by a hit, an edit appearing once the version is rechecked, 304 answers, click counting and double-click handling, tracking tags on the outbound link, refusing links that aren't ordinary web addresses, and refusing editor requests from the edge, another host or another site.

## What's next

- **Deploy it to Cloudflare** so the tracker collects real visits. Everything's in place; it needs only an account.
- **Keep published articles accurate:** a scheduled job that rechecks each piece's price and stock against a product feed and flags anything that sold out or changed after publishing.
- **"Complete the look":** suggest a matching top, bottom or accessory from the other pieces.
