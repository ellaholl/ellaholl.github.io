# Ella Holl portfolio · ellaholl.github.io

A static site: everything is built from the `content/` folder into plain HTML that GitHub Pages serves.
Collages, pages and diagrams are edited visually in a local edit mode that only runs on your computer.

## The site

| Page | Address | Built from |
| --- | --- | --- |
| Landing: the cover collage, then About me with links to the four sections | `index.html` | `content/site.json`, `content/collages/cover.json` |
| Projects, grouped by category | `projects.html`, `projects/<name>.html` | `content/projects/*.md`, `content/projects/categories.json` |
| Skills: the skill map | `skills.html` | `content/skills.json` |
| Notes: the notes and diagrams library, filterable by topic | `notes.html`, `notes/<name>.html` | `content/notes/*.md` |
| Creative: the art portfolio, by year | `creative.html`, `creative/<name>.html` | `content/creative/*.md` |

The file name of a markdown file becomes its page's address: `content/projects/coffee-rewards-comparison.md`
becomes `projects/coffee-rewards-comparison.html`.

## Run it

You need Node 18 or newer (`node -v`). There is nothing to install.

```sh
cd ~/Projects/ellaholl.github.io
npm run dev
```

| | |
| --- | --- |
| **Live view** | http://localhost:4000 · reloads when you change content |
| **Edit mode** | http://localhost:4000/?edit · drag and drop collages (add `?edit` to any page) |
| **Production preview** | `npm run preview`, then http://localhost:4001 · exactly what GitHub Pages will serve |

## Projects

Copy `content/projects/_template.md` into `content/projects/` and rename it. The fields at the top:

| field | meaning |
| --- | --- |
| `title` | required |
| `category` | `coding`, `research` or `design` (from `content/projects/categories.json`; a category with `"hidden": true` is left off the site) |
| `date` | `YYYY-MM-DD`, newest first |
| `summary` | one line under the title, and on the card |
| `skills` | skill ids from `content/skills.json`; the project then shows up under those skills on the Skills page |
| `cover` | an image path, or a CSS background such as a gradient (`label:` and `labelcolor:` put big text on it) |
| `repo`, `demo` | optional buttons on the project page |
| `role`, `tools`, `tags` | shown on the project page |
| `draft` | `true` hides the page |

Each category's section on `projects.html` has its own collage behind the cards (`content/collages/<category>.json`).

## Skills and notes

**The skill map** is `content/skills.json`: groups (with a colour), each with a list of skills (`id`, `name`, optional `blurb`).
You don't list a skill's projects there: any project, note or creative work that names a skill id in its `skills:` field
is shown under that skill automatically (creative work is not part of the skill map), and the map shows how many things back each skill.

**Notes** have their own page, `notes.html`, filterable by each note's `topic:`. Copy `content/notes/_template.md` into `content/notes/`. Two ways to draw:

- **Diagrams as text** (best for architecture, flows and mind maps): a ```` ```mermaid ```` block is drawn on the page as a
  diagram that matches the site. Flowcharts, sequence diagrams, mind maps, timelines, class and entity diagrams, pie charts
  and more: see https://mermaid.js.org/intro/. Because they are text, they are easy to edit and stay sharp at any size.
- **Hand-drawn diagrams** (Excalidraw, Figma, Procreate, paper): export SVG or PNG into `images/notes/` and add it as an image.

Every diagram and image in a note has an **Open full screen** view where readers can zoom (scroll or pinch) and pan (drag),
so large diagrams stay readable. Mermaid is included in `assets/vendor/` and only loads on pages that have a diagram.

## Creative

Copy `content/creative/_template.md` into `content/creative/`. One file is one work or series:

| field | meaning |
| --- | --- |
| `medium` | `photography`, `art` or `life` (the gallery's filters) |
| `images` | every image in the work, comma separated; the first is the cover unless `cover:` says otherwise |
| `place`, `tools`, `date` | shown with the work; the gallery is grouped by the year of `date` |
| `summary`, text below | optional words on the work's page |

## Edit mode

1. Open http://localhost:4000/?edit (any page).
2. Click **✎ Edit … collage** on the cover, a category on the Projects page, or the Skills header.
3. Drop photos from Finder onto it, or use the panel to add a photo, sticky note, shape, text, tool tile or badge.
4. Drag to move, the corner dot to resize (Shift keeps proportions), the top dot to rotate (Shift snaps to 15°).
5. To cut something out of a photo, click it and press **✂ Cut out…**: draw a loop around what to keep, tidy with
   **Erase** and **Restore**, then **Use cutout**. Cutouts get a white sticker outline.
6. To give a piece its own page, use the **Page** box: **+ Make a page for this** (a project, creative work or note),
   **Link to an existing page…**, or on a linked piece **Edit page…**, **View page ↗** or **Unlink**.
7. Press **Save** (or Cmd+S).

**Pages and diagrams.** On a project, note or creative page, the edit bar has **✎ Edit this page** (title, fields and
markdown text). Each diagram gets **✎ Edit diagram**: write Mermaid on the left and see it drawn on the right as you
type; **Save diagram** writes it back into the page's markdown. **+ Add a diagram** adds one at the end of the page.
On the Notes, Projects and Creative pages, **+ New page** starts a new page there.

Keys: arrows nudge (Shift = 10px) · Delete removes · Cmd+D duplicates · `[` `]` change layer order · Cmd+Z undo.
On a Mac, dropped photos are shrunk to at most 2000px and HEIC photos become JPEG.

## Site text

`content/site.json` holds your name, bio, availability line, email and links, plus `topSkills`: the skill ids shown as
"Top skills" in About me (up to 8; leave it out to show the skills with the most work behind them).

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

## Files

```
content/            site.json, skills.json, projects/, notes/, creative/, collages/
images/             images; images/collage/ holds collage photos, images/notes/ diagram exports
projects/<name>/    extra files a project page embeds (e.g. projects/coffee-rewards/, the dashboard)
assets/             site.css, site.js, collage-render.js (shared), mermaid-init.js (diagram colours), editor.js + editor.css (local only), vendor/mermaid
build.mjs           builds every page
dev.mjs             local server: live view, edit mode, production preview
archive/            the older version of the site, kept for reference
```
