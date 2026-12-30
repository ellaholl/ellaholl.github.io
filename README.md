# Ella Holl portfolio · ellaholl.github.io

A static website. You write content as small text files in `content/`, and `build.mjs` turns them into the
plain HTML pages that GitHub Pages serves. You never edit the `.html` files by hand: they are rebuilt every time.
Every page has a clean address with no `.html`: `/projects/`, `/notes/how-this-site-is-built/` and so on.

```
content/  ──►  build.mjs  ──►  index.html, projects/index.html, notes/<name>/index.html, …  ──►  GitHub Pages
 (you edit)     (Node script)     (generated; the GitHub Action builds them again to publish)
```

## How the folders fit together

```
ellaholl.github.io/
│
├── content/                    ← EVERYTHING YOU WRITE LIVES HERE
│   ├── site.json               name, bio, email, links, top skills, career, hobbies
│   ├── skills.json             the skill map: groups of skills, each with an id
│   ├── projects/
│   │   ├── _template.md        copy this to start a project
│   │   └── *.md                one file = one project page
│   ├── notes/
│   │   ├── _template.md        copy this to start a note
│   │   └── *.md                one file = one note page (with diagrams)
│   ├── creative/
│   │   ├── _template.md        copy this to start a creative work
│   │   └── *.md                one file = one work or photo series
│   └── collages/
│       └── *.json              collage layouts (made in edit mode, not by hand)
│
├── images/                     every picture the site uses
│   └── collage/                photos dropped into collages in edit mode land here
├── projects/<name>/            extra files a project embeds (projects/coffee-rewards/ only forwards to the dashboard, which has its own repo)
│
├── assets/                     the site's design and code (rarely needs touching)
│   ├── site.css, site.js       look and behaviour of the live site
│   ├── collage-render.js       draws collages (used by the build and the editor)
│   ├── mermaid-init.js         diagram colours
│   ├── editor.js, editor.css   edit mode (only loaded on your computer)
│   └── vendor/mermaid.min.js   the diagram library
│
├── build.mjs                   builds every page from content/
├── dev.mjs                     local server: live view, edit mode, preview
├── package.json                the npm run commands
│
└── index.html, 404.html, projects/index.html, skills/index.html, notes/index.html, creative/index.html,
    projects/<name>/index.html, notes/<name>/index.html, creative/<name>/index.html   ← GENERATED, don't edit
    (projects.html, notes/<name>.html and the other old .html addresses forward to the clean ones)
```

## The pages and where each comes from

| Page | Address | Edit these files |
| --- | --- | --- |
| **Landing**: cover collage, then About me, Career and Hobbies (each on its own collage), then a preview of each page | `/` | `content/site.json`, `content/collages/cover.json`, `about.json`, `career.json`, `hobbies.json` |
| **Skills**: the skill map, each skill listing the work behind it | `/skills/` | `content/skills.json` |
| **Notes**: notes and diagrams, filterable by topic | `/notes/`, `/notes/<name>/` | `content/notes/*.md` |
| **Projects**: projects in two groups, Research and Tools and demos, with a collage behind them | `/projects/`, `/projects/<name>/` | `content/projects/*.md`, `content/collages/projects.json` |
| **Creative**: art portfolio gallery, grouped by year | `/creative/`, `/creative/<name>/` | `content/creative/*.md` |

**The file name becomes the address.** `content/notes/coffee-rewards-pipeline.md` becomes
`/notes/coffee-rewards-pipeline/`. Use lowercase words joined by hyphens. In markdown and collages you can link to
pages either way (`projects/x.html` or `/projects/x/`): the build turns every link into the clean address.

## Run it on your computer

You need Node 18 or newer (`node -v`). There is nothing to install.

```sh
cd ~/Projects/ellaholl.github.io
npm run dev
```

| | |
| --- | --- |
| **Live view** | http://localhost:4000 (reloads when you save a file in `content/`) |
| **Edit mode** | add `?edit` to any page, e.g. http://localhost:4000/?edit |
| **Production preview** | `npm run preview`, then http://localhost:4001 (exactly what GitHub Pages will serve) |
| **Just build** | `npm run build` |

## How a content file works

Every page file in `content/projects/`, `content/notes/` and `content/creative/` is a Markdown file with a
settings block at the top between two `---` lines, then the page text:

```markdown
---
title: The coffee rewards pipeline
date: 2026-12-14
summary: One line shown under the title and on cards.
skills: python, data-visualization
---

The page text, in Markdown: **bold**, *italic*, [a link](https://example.com), lists, `code`.

## A heading (h2 headings make the "On this page" menu)

![Describe the image](images/my-photo.jpg)
```

Rules that apply everywhere:

- **Images** go in `images/` and are written as `images/…` paths (no leading slash, no `../`).
- **`skills:`** takes ids from `content/skills.json`. Naming a skill links the page to it on the Skills page automatically.
- **`draft: true`** hides a page from the site until you remove it.
- Files starting with `_` (the templates) are never published.

## Adding content, section by section

### About me (landing page)

Edit `content/site.json`:

| field | what it does |
| --- | --- |
| `name`, `bio` | the About me text |
| `email`, `links` | contact link and the list of profile links (`label` + `href`) |
| `topSkills` | skill ids shown first in the Skills preview (the first 3 appear as links) |
| `career` | the Work experience timeline: a list of `{ org, place, roles: [{ title, from, to }] }`, newest first. Dates are `YYYY-MM` or `YYYY`; leave `to` empty for "Present" |
| `extracurricular` | same shape as `career`, shown beside it as Leadership &amp; volunteering |
| `education` | a list of `{ org, title, to }`, shown under your bio in About me |
| `projectsIntro` | the line under the Projects heading |
| `hobbies` | a list of `{ name, text }`; the names show under Hobbies as one horizontal list. The hobby photos below them are the collage `content/collages/hobby-photos.json` (edit mode: “Edit hobby photos collage”); with no photos there, each hobby shows its name and text. `hobbiesIntro` is the line under "Off the clock" |

The Skills, Projects and Notes previews beside Career, and the Creative preview beside Hobbies, fill themselves in from your content. The cover
collage and the collages behind About me, Career and Hobbies are changed in edit mode.

**Light and dark mode.** The round button at the right of the top bar switches every page between light and dark,
and the browser remembers the choice. Without a choice, work pages are dark and the Creative pages are warm paper.
Colours live as variables at the top of `assets/site.css` (`:root` for dark, `[data-theme="light"]` for light);
diagram colours for both modes are in `assets/mermaid-init.js`.

### Skills

Edit `content/skills.json`. Its `sections` split the page in two (`tools`: Tools & technologies, `methods`: Methods & practices).
It holds `groups`, and each group (`id`, `section`, `label`, `color`) has a list of `skills`:

```json
{ "id": "python", "name": "Python", "blurb": "Optional sentence shown on the skill's card.", "work": ["MORSE Corp."] }
```

`work` (optional) lists the jobs from the career timeline where you used the skill; they show on the skill's card
and link to Career on the landing page.

To say how you used the skill at a job, write that entry as an object with a one-sentence `note`. It shows
under the company name on the skill's card; entries without a note look the same as before:

```json
"work": [{ "org": "MORSE Corp.", "note": "Led sprint planning for a team of six." }, "Suffolk Construction"]
```

You never list a skill's projects here. Any project or note with that id in its `skills:` line shows up under
the skill by itself. If you rename an `id`, update the `skills:` lines that use it (the build warns about unknown ids).

### Notes and diagrams

1. Copy `content/notes/_template.md` to `content/notes/<new-name>.md`.
2. Fill in `title`, `date`, `summary`, `topic` (the filter on the Notes page, e.g. `Data`) and `skills`.
3. Write the note. For a diagram, add a Mermaid block. It is drawn in the site's colours, and readers can open it full screen:

   ````markdown
   ```mermaid
   flowchart LR
     A[Browser] -->|request| B(Server)
     B --> C[(Database)]
   ```
   ````

   Flowcharts, mind maps, sequence diagrams, timelines, pie charts and more: https://mermaid.js.org/intro/.
   In node labels, write `#lt;` and `#gt;` for `<` and `>`.
   Hand-drawn diagrams work too: export an SVG or PNG to `images/notes/` and add it as an image.

### Projects

1. Copy `content/projects/_template.md` to `content/projects/<new-name>.md`.
2. Fill in the settings:

| field | what it does |
| --- | --- |
| `title` | required |
| `date` | `YYYY-MM-DD`; newest first |
| `summary` | one line under the title and on the card |
| `skills` | skill ids, see above |
| `cover` | a screenshot or photo (image path), shown in the projects list |
| `category` | `research` or `tools`: the group it's listed under. `pin: true` puts it first in its group |
| `ai` | optional, shown on the page as "How AI was used" |
| `repo`, `demo` | optional "Code on GitHub" and "Open the live version" buttons |
| `role`, `tools` | the facts row on the project page |

**A project with its own files** (a dashboard, a demo): put them in `projects/<name>/` and point `demo:` at
`/projects/<name>/`. Don't give it the same name as a project's markdown file.

### Creative

1. Copy `content/creative/_template.md` to `content/creative/<new-name>.md`. One file = one work or one series.
2. Put the photos in `images/` (e.g. `images/creative/`) and fill in the settings:

| field | what it does |
| --- | --- |
| `medium` | `photography`, `art` or `life` (the gallery filters) |
| `images` | every image, comma separated; the first is the cover unless `cover:` says otherwise |
| `date` | the gallery is grouped by its year |
| `place`, `tools` | shown with the work (e.g. `35mm film`) |
| `summary`, page text | optional words on the work's page |

## Edit mode (on your computer only)

> **Only you can edit.** The live site has no editor. The local server listens on your Mac only (`127.0.0.1`),
> answers only to `localhost`, and refuses saves that don't come from its own editor page, so nobody on your
> Wi-Fi and no other website can change your files. The note "How this site is built" explains it with a diagram,
> plus the steps for putting edit mode online later behind Cloudflare Access.

Edit mode is a visual editor that saves into the same `content/` files, so you can use it instead of
editing the files by hand. Open any page with `?edit`:

- **Collages** (cover, About me sections, hobby photos, Projects page): click **✎ Edit … collage**. Drop photos from Finder,
  add stickies, shapes, text, tool tiles or badges, then drag, resize and rotate. **✂ Cut out…** turns part of a photo
  into a sticker. The **Page** box links a piece to a page or makes a new one. Press **Save** (Cmd+S).
- **Pages**: on a project, note or creative page, **✎ Edit this page** opens its settings and text.
  On the Notes, Projects and Creative pages, **+ New page** starts a new one.
- **Diagrams**: **✎ Edit diagram** shows the Mermaid text on the left and the drawing on the right as you type.
  **+ Add a diagram** adds one to the end of the page.

Keys in the collage editor: arrows nudge (Shift = 10px) · Delete removes · Cmd+D duplicates · `[` `]` layer order · Cmd+Z undo.
On a Mac, dropped photos are shrunk to at most 2000px and HEIC photos become JPEG.

## Publish

Work on `main` and push. Every push to `main` publishes the site at https://ellaholl.com:

```sh
git add -A
git commit -m "Update site"
git push
```

`.github/workflows/build.yml` then runs `build.mjs` on GitHub and hands the pages straight to GitHub Pages
(watch it under the repo's **Actions** tab; it takes about a minute). It doesn't commit anything back, so
there's nothing to pull afterwards.

- **Settings → Pages → Source** must be **GitHub Actions**, and **Custom domain** is `ellaholl.com`.
- **Visitor stats** use Cloudflare Web Analytics. Its token is the repository secret `CF_ANALYTICS_TOKEN`
  (Settings → Secrets and variables → Actions), which only the Action can read, so it never appears in the
  repo. Pages you build on your Mac leave the analytics script out; the live site has it. To stop tracking,
  delete the secret and push.
- The `.html` files in the repo are what `npm run dev` and `npm run preview` show you; the live site is
  built fresh from `content/` on every push. The old version of the site stays in the history of `main`.
