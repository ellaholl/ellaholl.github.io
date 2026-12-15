---
title: How this site is built
date: 2026-12-14
summary: A static site generator in one file, an editor only I can use, GitHub Pages, and a plan for editing online behind Cloudflare Access.
skills: javascript, html-css, git-github
topic: Web basics
---

This portfolio is a static site: every page is plain HTML that GitHub Pages serves as files. A small Node script turns my markdown and collage files into those pages, and a local server adds an edit mode that only ever runs on my computer.

> **Only I can edit this site.** The live site has no editor, no login and nothing that saves: it is files. Edit mode runs on my laptop, and its server refuses every request that does not come from my own browser tab on my own machine. Changes go live only when I push them to GitHub.

## From content to pages

```mermaid
flowchart LR
  subgraph content["content/"]
    P["projects/*.md"]
    N["notes/*.md"]
    C["creative/*.md"]
    S["skills.json"]
    J["collages/*.json"]
  end
  B(["build.mjs"])
  P --> B
  N --> B
  C --> B
  S --> B
  J --> B
  B --> H["index.html"]
  B --> PR["projects.html + projects/*.html"]
  B --> SK["skills.html"]
  B --> NO["notes.html + notes/*.html"]
  B --> CR["creative.html + creative/*.html"]
  H & PR & SK & NO & CR --> GH[("GitHub Pages")]
```

- **Markdown** holds the words: one file per project, note or creative work, with a block of details (title, date, skills) at the top.
- **JSON** holds the layouts: each collage is a list of pieces with a position, size and rotation.
- **build.mjs** reads both and writes every page. It has no dependencies beyond Node itself.

## Who can edit: only me

The editor's server (`dev.mjs`) checks three things before it does anything:

```mermaid
flowchart LR
  R["A request to the editor"] --> A{"From this computer?<br/>(it listens on 127.0.0.1 only)"}
  A -- "no: someone on the same Wi-Fi" --> X1["can't connect"]
  A -- yes --> B{"Addressed to localhost?"}
  B -- "no: a site pointing its own name at my laptop" --> X2["refused (403)"]
  B -- yes --> C{"A save from my own editor page?<br/>(Origin header, JSON only)"}
  C -- "no: a website open in another tab" --> X3["refused (403 / 415)"]
  C -- yes --> OK["saved to content/, site rebuilt"]
```

- **Same network:** the server listens on `127.0.0.1`, so other devices on the Wi-Fi can't reach it at all.
- **DNS rebinding:** it answers only to `localhost:4000`, so a website can't trick my browser into talking to it under another name.
- **Cross-site requests:** a save has to come from the editor's own page and be sent as JSON. A page open in another tab can't fake either, so it can't make my browser save anything.
- **Publishing** still needs my GitHub account, which is protected with two-factor sign-in.

## Saving a collage in edit mode

Edit mode exists only when the local server runs (`npm run dev`, then `?edit` in the address).

```mermaid
sequenceDiagram
  actor Me
  participant E as Editor (browser)
  participant D as dev.mjs (local server)
  participant F as content/collages/*.json
  Me->>E: drag, resize, rotate pieces
  Me->>E: drop a photo
  E->>D: POST /__edit/upload
  D-->>E: images/collage/photo.jpg
  Me->>E: Save
  E->>D: POST /__edit/save
  D->>F: write the collage file
  D->>D: run build.mjs
  D-->>E: saved
```

## Publishing

```mermaid
flowchart LR
  A["git push"] --> B["GitHub Action runs build.mjs"]
  B --> C["commits the rebuilt pages"]
  C --> D["GitHub Pages serves them"]
```

## Later: editing online behind Cloudflare Access

Editing from any computer, or letting a few trusted people edit, needs the editor online behind a login. Cloudflare can do all of it without a server of my own: **Access** puts a login in front of the editor's address, a **Worker** runs the editor, and the Worker saves changes to GitHub. The Access free plan covers up to 50 people, far more than this site needs.

```mermaid
flowchart LR
  U["Editor"] -->|"sign in"| A["Cloudflare Access"]
  A -->|"token"| W["Editor Worker"]
  W -->|"commit"| G["drafts branch"]
  G -->|"I merge"| P[("GitHub Pages")]
```

1. **Put the domain on Cloudflare.** Move `ellaholl.com`'s DNS to Cloudflare so it can serve `admin.ellaholl.com`. The public site stays on GitHub Pages; only the DNS moves.
2. **Turn on Zero Trust** (free plan) and pick a team name. Add the sign-in methods: one-time codes by email to start with, and GitHub as a login so my account's two-factor sign-in protects it.
3. **Create an Access application** for `admin.ellaholl.com` (self-hosted). Its policy allows only listed email addresses: mine, plus anyone I invite. Nobody can sign themselves up, and anyone not on the list never reaches the editor. Keep sessions short (for example 24 hours).
4. **Run the editor as a Worker** at `admin.ellaholl.com`. It serves the same editor page as `dev.mjs` and answers its save and upload requests. Workers can't write files, so it saves through GitHub instead (step 6).
5. **Check the login in the Worker too.** Access adds a signed token to every request it lets through (the `Cf-Access-Jwt-Assertion` header). The Worker verifies it against my team's public keys and the application's ID, refuses any request without a valid one, and reads the email inside to record who made each change. It also keeps today's same-origin checks on saves.
6. **Save to GitHub, not to disk.** The Worker commits each change to a `drafts` branch with a GitHub token that can only write to this one repo, kept as a Worker secret, with the editor's email as the author. I still review and merge into `main` to publish, so no login can change the live site on its own.
7. **Store uploads** in the repo through the same commits, or in Cloudflare R2 for large photos.

A quicker first step: **Cloudflare Tunnel** can publish `npm run dev` from my laptop at `admin.ellaholl.com`, behind the same Access login. That needs only steps 1 to 3, and nothing in the editor changes, but it works only while my laptop is on and running the server.
