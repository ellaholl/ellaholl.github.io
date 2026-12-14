---
title: Note title
date: 2026-01-31
summary: One line about what this note explains.
skills: python, data-visualization
topic: Platforms
draft: true
---

Notes are for learning in public: explanations with big diagrams. Copy this file into content/notes/
and rename it; the file name becomes the page's address (notes/<file-name>.html).

## Diagrams

Write a diagram as text in a ```mermaid block. It is drawn on the page, and readers can open it full
screen to zoom and pan. Flowcharts, mind maps, sequence diagrams, timelines, pie charts and more:
see https://mermaid.js.org/intro/ for the syntax.

```mermaid
flowchart LR
  A[Browser] -->|request| B(Server)
  B --> C[(Database)]
```

Hand-drawn diagrams work too: export an SVG or PNG (for example from Excalidraw, Figma or Procreate),
put it in images/notes/ and add it as an image. Every diagram and image in a note can be opened full screen.

![Describe the diagram](images/notes/my-diagram.svg)
