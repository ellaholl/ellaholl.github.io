---
title: A map of Cloudflare's developer platform
date: 2026-12-15
summary: Every major Cloudflare feature, the skills each one teaches, and how I could use it on this site or a future web app.
skills: javascript, html-css, git-github
topic: Platforms
---

Cloudflare runs one of the largest networks on the internet, and on top of it sits a developer platform: code, storage, AI and security that run close to every visitor. Most of it has a free tier, which makes it a good place to learn backend skills without running a server. This note maps the main features, what working with each one would teach me, and what I could build with it.

> **Free or paid?** "Free" means the free plan includes a daily or monthly allowance; going over it makes requests fail rather than billing you. "Paid" needs the Workers Paid plan (from $5 a month). Allowances change, so check cloudflare.com/plans before building. Status as of December 2026.

## The whole platform at a glance

```mermaid
mindmap
  root((Cloudflare))
    Compute
      Workers
      Static assets
      Durable Objects
      Workflows
      Cron Triggers
      Containers
      Browser Rendering
    Storage
      KV
      D1
      R2
      Queues
      Hyperdrive
    AI
      Workers AI
      Vectorize
      AI Search
      AI Gateway
      Agents SDK
    Media
      Images
      Stream
      Realtime
    Security and access
      Turnstile
      Access
      Tunnel
      WAF and DDoS
    Network and domain
      DNS
      CDN cache
      Email Routing
      Web Analytics
```

## Compute: running code

- **Workers** (free) · small programs that run on Cloudflare's network when a request arrives, with no server to manage. *Skills:* JavaScript/TypeScript, HTTP requests and responses, building APIs, serverless thinking, the `wrangler` command-line tool. *Use it for:* the backend of everything below, such as a contact form, a "paste a review" sentiment API, or redirects.
- **Static assets / Pages** (free) · hosting for plain sites like this one, deployed from GitHub. *Skills:* deploys from git, preview links for each branch, custom domains, caching. *Use it for:* hosting this portfolio with a Worker beside it, on one domain.
- **Durable Objects** (free) · one small program with its own storage per room, user or document, that many visitors can talk to at once. *Skills:* state and concurrency, WebSockets, real-time design. *Use it for:* live cursors on the cover collage, a shared guestbook board, multiplayer drawing.
- **Workflows** (free) · multi-step jobs that retry failed steps and can pause for hours or days. *Skills:* durable execution, retries, idempotency (safe to run twice), orchestration. *Use it for:* a "collect reviews → score → store → notify me" pipeline that survives failures.
- **Cron Triggers** (free) · run a Worker on a schedule. *Skills:* scheduling, background jobs, time zones (it runs in UTC). *Use it for:* a nightly refresh of the coffee price table or a weekly "new reviews" check.
- **Containers** (paid) · run any language, including Python, in a container started by a Worker. *Skills:* Docker, packaging apps, heavier compute. *Use it for:* running my existing Python analysis (pandas, VADER, bootstrap tests) on Cloudflare instead of GitHub Actions.
- **Browser Rendering** (free, small allowance) · a headless Chrome you control from a Worker. *Skills:* browser automation (Puppeteer/Playwright), screenshots, PDFs. *Use it for:* auto-generating link-preview images for each project, or a PDF of my résumé page.

## Storage: keeping data

- **KV** (free) · a key-value store that is very fast to read and slower to update. *Skills:* caching, data that is read far more than it is written, eventual consistency. *Use it for:* short links (`/resume` → PDF), feature switches, cached API results.
- **D1** (free) · a SQL database (SQLite) with no server to run. *Skills:* SQL, schema design, migrations, indexes, prepared statements. *Use it for:* storing collected reviews, guestbook notes, view counts or reactions on notes.
- **R2** (free up to about 10 GB; needs a card on file) · file storage like Amazon S3, with no fees for downloads. *Skills:* object storage, S3 APIs, signed upload links. *Use it for:* creative photos uploaded from my phone instead of kept in git, dataset downloads for my research.
- **Queues** (check the current plan) · send work to be done later, one message at a time. *Skills:* producers and consumers, batching, retries, dead-letter queues. *Use it for:* scoring new reviews in the background, sending email without making the visitor wait.
- **Hyperdrive** (free) · makes an existing Postgres or MySQL database fast to reach from Workers. *Skills:* connection pooling, working with external databases. *Use it for:* a future app that keeps its data in a regular Postgres database.

## AI: models, search and agents

- **Workers AI** (free daily allowance) · run open AI models (text, embeddings, image, speech) from a Worker. *Skills:* using AI models through an API, prompt design, comparing models, sentiment and classification. *Use it for:* a live "paste a review" sentiment demo next to my VADER results, auto-written alt text for photos.
- **Vectorize** (free) · a database for embeddings, so search matches meaning instead of exact words. *Skills:* embeddings, similarity search, retrieval-augmented generation (RAG). *Use it for:* "ask my portfolio": answers about my work drawn from my notes and projects.
- **AI Search** (check the current plan) · ready-made RAG: point it at files in R2 and it handles chunking, embedding and search. *Skills:* RAG pipelines, chunking, evaluating answer quality. *Use it for:* a quick version of "ask my portfolio" before building one by hand.
- **AI Gateway** (free) · sits between my app and any AI provider to log, cache and rate-limit requests. *Skills:* observability, cost control, rate limiting. *Use it for:* making sure one visitor can't use up the daily AI allowance.
- **Agents SDK** (free, uses Workers and Durable Objects) · a toolkit for AI agents that remember state and call tools, including MCP servers. *Skills:* agent design, tool calling, MCP (Model Context Protocol). *Use it for:* a research assistant that collects reviews, runs the analysis and writes a summary.

## Media: images, video and calls

- **Images** (free monthly allowance) · resize and convert images on the fly. *Skills:* responsive images, modern formats (AVIF, WebP), performance. *Use it for:* fast thumbnails for the Creative gallery from one full-size photo.
- **Stream** (paid) · video hosting and live streaming. *Skills:* video formats, adaptive streaming. *Use it for:* a process video or a design walkthrough for a project.
- **Realtime** (check the current plan) · audio and video calls in the browser (WebRTC). *Skills:* WebRTC, real-time media. *Use it for:* a future app with live calls, such as a user interview tool for UX research.

## Security and access

- **Turnstile** (free) · a CAPTCHA that usually doesn't ask visitors to solve a puzzle. *Skills:* bot protection, verifying tokens on the server. *Use it for:* keeping spam off a contact form or guestbook.
- **Access** (free for up to 50 users) · a login screen in front of any address, using email codes or Google/GitHub sign-in. *Skills:* zero trust security, single sign-on, identity providers. *Use it for:* putting my edit mode online at `admin.mydomain`, only for me.
- **Tunnel** (free) · publish a program running on my laptop at a real address without opening my network. *Skills:* networking, reverse proxies. *Use it for:* showing a work-in-progress to someone, behind Access.
- **WAF, DDoS protection and rate limiting** (basic rules free) · filters attacks and abuse before they reach my code. *Skills:* web security basics, OWASP risks, rate limits. *Use it for:* protecting the API endpoints of any project.

## Network and domain

- **DNS** (free) · where my domain's records live. *Skills:* A, CNAME, TXT and MX records, domain verification, how the web finds a site. *Use it for:* pointing my domain at GitHub Pages or Cloudflare.
- **CDN and caching** (free) · copies of my files kept near every visitor. *Skills:* cache headers, cache invalidation, performance testing. *Use it for:* making the photo-heavy pages load fast everywhere.
- **Email Routing and Email Workers** (free) · `hello@mydomain` forwarded to my inbox, or handled by code. *Skills:* how email works (MX, SPF, DKIM), parsing incoming mail. *Use it for:* a real email address on About me, or "email a link to a note and it gets saved".
- **Web Analytics** (free) · visitor stats without cookies. *Skills:* privacy-friendly analytics, reading traffic data. *Use it for:* seeing which projects recruiters open.

## How it could fit together

A future version of this site, still mostly static, with small backend pieces where they add something:

```mermaid
flowchart LR
  V["Visitor"] --> CDN["Cloudflare network<br/>DNS · cache · WAF"]
  CDN --> S["Static site<br/>this portfolio"]
  CDN --> W["Worker API"]
  W --> TS["Turnstile<br/>spam check"]
  W --> D1[("D1<br/>guestbook · reviews · reactions")]
  W --> AI["Workers AI<br/>sentiment · answers"]
  AI --> VZ[("Vectorize<br/>my notes as embeddings")]
  W --> R2[("R2<br/>photos")]
  CR["Cron Trigger<br/>nightly"] --> WF["Workflow<br/>collect → score → store"]
  WF --> D1
  Me["Me"] --> AC["Access login"] --> AD["Online edit mode"]
```

## Where I'd start

1. **DNS + Email Routing.** Connect my domain and get a real email address. Small, useful, and teaches how domains work.
2. **A first Worker + Turnstile + D1.** A contact form or guestbook: one API endpoint, one table, spam protection. Covers the core of backend work.
3. **Workers AI + AI Gateway.** The live sentiment demo for my rental-brands research, with rate limits.
4. **Cron Triggers + Workflows.** Collect new reviews daily and store them in D1.
5. **Vectorize.** "Ask my portfolio", once there are enough notes to search.
6. **Access.** Put edit mode online for me only.

Each step adds one or two new skills, and each one ends with something visible on the site that I can explain in a project write-up.
