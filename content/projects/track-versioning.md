---
date: 2026-12-23
skills: react-typescript, javascript, html-css, data-visualization
tags: music, ableton-live, diff, typescript, parsing, privacy
tools: TypeScript, Vite, Vitest, fast-xml-parser, SVG, GitHub Actions
repo: https://github.com/ellaholl/track-versioning
demo: https://ellaholl.com/track-versioning/
title: Track Versioning
category: tools
role: Independent project
ai: AI tools wrote most of the code
cover: images/projects/track-versioning/changes.jpg
summary: Compares two saved versions of an Ableton Live song and tells you what changed, in plain language.
---

## What it is

If you make music in Ableton Live, you probably save versions by copying the file: `beat_v3`, `beat_v3_final`, `beat_v3_final_REAL`. A few weeks later you can't remember what's different. This tool compares two of them and tells you: "Tempo: 118 BPM → 122 BPM", "Clip “Hook” moved from bar 9 to bar 13", "Reverb added".

## Try it

Press "Try an example song" to see it work without owning Ableton Live.

<div style="margin:24px 0">
  <iframe
    src="https://ellaholl.com/track-versioning/"
    title="Track Versioning: compare two versions of an Ableton Live song"
    loading="lazy"
    style="width:100%;height:760px;border:1px solid rgba(128,128,128,.25);border-radius:14px"></iframe>
</div>
<script>
  // The tool reports its height (it grows when results appear), so the frame fits without scrolling.
  addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== "track-versioning-height") return;
    document.querySelectorAll('iframe[src*="track-versioning"]').forEach(function (f) {
      if (f.contentWindow === e.source) f.style.height = Math.ceil(e.data.height) + 2 + "px";
    });
  });
</script>

[Open it full screen](https://ellaholl.com/track-versioning/), which is easier on a phone.

![The changes to two tracks: clips before and after on a timeline, with a list of what changed](images/projects/track-versioning/changes.jpg)

## How it works

- A Live song is compressed XML with no public documentation. The parser turns it into tracks, clips, notes, devices and settings, and ignores anything it doesn't recognize.
- Tracks and devices are matched by the ids Live gives them, so a renamed track shows as renamed instead of removed and added.
- Live rewrites details such as the zoom and scroll position on every save. Those never appear in the list.
- Each kind of change has a test that makes that one change and expects exactly one line back.

## Your files stay on your computer

The whole comparison runs in the browser. The page's security policy also tells the browser to block it from sending data anywhere.

## What it can't see

Third-party plugins keep their settings in a private format, so the tool can only say that they changed. Some built-in device settings aren't compared yet either.
