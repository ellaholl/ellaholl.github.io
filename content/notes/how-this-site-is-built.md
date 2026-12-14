---
title: How this site is built
date: 2026-12-14
summary: A static site generator in one file, a local-only collage editor, and GitHub Pages.
skills: javascript, html-css, git-github
topic: Web basics
---

This portfolio is a static site: every page is plain HTML that GitHub Pages serves as files. A small Node script turns my markdown and collage files into those pages, and a local server adds an edit mode that only ever runs on my computer.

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
  B --> SK["skills.html + notes/*.html"]
  B --> CR["creative.html + creative/*.html"]
  H & PR & SK & CR --> GH[("GitHub Pages")]
```

- **Markdown** holds the words: one file per project, note or creative work, with a block of details (title, date, skills) at the top.
- **JSON** holds the layouts: each collage is a list of pieces with a position, size and rotation.
- **build.mjs** reads both and writes every page. It has no dependencies beyond Node itself.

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
