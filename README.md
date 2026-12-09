# Ella Holl portfolio · ellaholl.github.io

A static site: everything is built from the `content/` folder into plain HTML that GitHub Pages serves.
The collages are edited visually in a local edit mode that only runs on your computer.

## Run it

You need Node 18 or newer (`node -v`). There is nothing to install.

```sh
cd ~/Projects/ellaholl.github.io
git checkout redesign
npm run dev
```

Then open:

| | |
| --- | --- |
| **Live view** | http://localhost:4000 · the site as visitors see it, reloads when you change content |
| **Edit mode** | http://localhost:4000/?edit · drag and drop collages |
| **Production preview** | `npm run preview`, then http://localhost:4001 · exactly the files GitHub Pages will serve, no editor |

Press `Ctrl+C` in the terminal to stop the server.

## Edit mode

1. Open http://localhost:4000/?edit (any page works: add `?edit` to the address).
2. Click **✎ Edit … collage** on the collage you want to change (the cover, a section, or the scrapbook page).
3. Drop photos from Finder straight onto it, or use the panel on the right to add a photo, sticky note, shape, text, tool tile or badge.
4. Drag a piece to move it, the corner dot to resize (hold Shift to keep its proportions), the top dot to rotate (Shift snaps to 15°).
   Click a piece to change its colours, text, caption, link, frame and how fast it drifts when you scroll.
5. To cut something out of a photo, click it and press **✂ Cut out…**. Draw a loop around what you want to keep, tidy the edges with **Erase** and **Restore**, then **Use cutout**. It is saved as a transparent PNG in `images/collage/` and gets the white sticker outline (frame: *Sticker cutout*). Transparent PNGs you drop in become stickers automatically.
6. To give a photo (or any piece) its own page, click it and use the **Page** box in the panel:
   - **+ Make a page for this** opens a page editor (title, section, date, tags, summary, cover, and the page text in markdown). **Save page** writes `content/<section>/<slug>.md`, builds `work/<slug>.html`, and links the piece to it.
   - **Link to an existing page…** points the piece at a page you already have.
   - On a linked piece: **Edit page…**, **View page ↗**, or **Unlink** (the page stays; the piece just stops linking to it).
   Pieces with no page are not clickable. A page in a hidden section, or marked as a draft, is not built.
7. Press **Save** (or Cmd+S). That writes `content/collages/<name>.json`, copies the photo into `images/collage/` and rebuilds the site.

Keys: arrows nudge (Shift = 10px) · Delete removes · Cmd+D duplicates · `[` `]` change layer order · Cmd+Z undo.

On a Mac, dropped photos are shrunk to at most 2000px and HEIC photos are turned into JPEG automatically (with the built-in `sips` tool), so the site stays fast.

Edit mode never ships: GitHub Pages only serves the built HTML, and the save and upload endpoints exist only in `dev.mjs` on your computer.

## Scrapbook timeline

`scrapbook.html` opens with a free collage, then a timeline of chapters (trips, years, anything you want to group).
The rail on the left jumps to each chapter and highlights the one you are looking at.

- Chapters live in `content/timeline.json` (title, date as `2026` or `2026-07`, place, a short note). Set `"order"` to `newest-first` or `oldest-first`.
- Each chapter has its own collage, `content/collages/scrap-<id>.json`.
- In edit mode on the scrapbook page: **+ Add a chapter**, **✎ Edit chapter** (rename, re-date, remove), the order menu, and **Edit chapter collage** to drop photos in.

## Add a project or note

1. Copy `content/_template.md` into a section folder: `coding/`, `research/`, `design/`, `notes/` (work), or `photography/`, `art/`, `personal/` (creative).
2. Fill in the front matter and write the page under it. `summary:` adds a one-line intro under the title.
3. With `npm run dev` running, the site rebuilds on save. Otherwise run `npm run build`.

Work posts appear as cards in their section, in the top bar's dropdowns, and get their own page in `work/`.
Creative posts get a page too: link to it from a collage piece (Link field, e.g. `work/montserrat.html`).

Remove a post by deleting the file, or add `draft: true`.

## Site text

`content/site.json` holds your name, bio, availability line, email and links.
`content/sections.json` holds the section names, colours, tab shapes (`hexagon`, `burst`, `slant`, `diamond`, `arrow`) and one-line blurbs.

## Publish

The redesign lives on the `redesign` branch. GitHub Pages serves `main`, so nothing on `redesign` is live.

```sh
git add -A
git commit -m "Update site"
git push -u origin redesign   # back up the branch on GitHub; this does not publish
```

When you are ready to go live:

```sh
git checkout main
git pull
git merge redesign
git push                      # this publishes ellaholl.github.io
```

The GitHub Action in `.github/workflows/build.yml` also rebuilds the HTML on push, in case you edited content without running the build.

## Files

```
content/            markdown posts, site.json, sections.json
content/collages/   one JSON file per collage (cover, coding, research, design, notes, creative)
images/             post images; images/collage/ holds collage photos
assets/             site.css, site.js, collage-render.js (shared), editor.js + editor.css (local only)
build.mjs           builds index.html, scrapbook.html and work/*.html
dev.mjs             local server: live view, edit mode, production preview
archive/            the older version of the site, kept for reference
```
