---
title: How this site is built
date: 2026-12-14
summary: A static site generator in one file, an editor only I can use, GitHub Pages, and a plan for admin accounts with Keycloak.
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

## Later: editing online with admin accounts (Keycloak)

Editing from any computer, or letting a few trusted people edit, needs the editor online behind a login. Keycloak is a free, open-source sign-in server: it holds the accounts, passwords and two-factor settings, and tells the editor who someone is and what they are allowed to do.

```mermaid
flowchart LR
  U["Editor (browser)"] -->|"1. sign in"| K["Keycloak<br/>auth.mydomain"]
  K -->|"2. token with role: editor"| E["Editor app<br/>admin.mydomain"]
  E -->|"3. commit the change"| G["GitHub repo<br/>redesign branch"]
  G -->|"4. Action builds"| P[("GitHub Pages")]
```

1. **Host Keycloak.** It needs an always-on server with a database (for example a small virtual machine running its Docker image), at `auth.mydomain` with HTTPS. GitHub Pages and Cloudflare's free plan can't run it.
2. **Create a realm** for the site (for example `portfolio`). Turn off self-registration so nobody can sign themselves up, and require two-factor sign-in (an authenticator app or a passkey).
3. **Create a client** for the editor: OpenID Connect, confidential (it has a secret), using the standard sign-in flow, with the redirect address `https://admin.mydomain/callback`.
4. **Create the roles and accounts.** Add an `editor` role, and an `admin` role that can also publish. Create my account with both roles, and accounts with `editor` only for anyone else.
5. **Put the editor online.** Run a version of `dev.mjs` at `admin.mydomain`, either behind a sign-in proxy (oauth2-proxy) or with an OpenID Connect library. It should check the role on every save, keep the session in a secure cookie, and keep today's same-origin checks.
6. **Save to GitHub, not to disk.** The online editor commits each change to the `redesign` branch with a GitHub token that can only write to this one repo, using the editor's name as the author. I still review and merge into `main` to publish, so no account can change the live site on its own.
7. **Store uploads** in the repo through the same commits, or in object storage such as Cloudflare R2.

A lighter option: **Cloudflare Access** (free for up to 50 users) can put a login with email codes or Google/GitHub sign-in in front of `admin.mydomain`. That replaces steps 1 to 4, but the editor app itself still needs somewhere to run.

