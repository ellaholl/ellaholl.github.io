---
title: Track Versioning: see what changed in a song
category: coding
date: 2026-12-23
summary: A browser tool that compares two versions of an Ableton Live song and lists what changed in plain language, without uploading the files.
skills: react-typescript, javascript, html-css, data-visualization
tags: music, ableton-live, diff, typescript, parsing, privacy
role: Designer and engineer (independent project)
tools: TypeScript, Vite, Vitest, fast-xml-parser, SVG, GitHub Actions
cover: linear-gradient(135deg,#1d1e21,#0f7a4f 60%,#4fc78f)
label: what changed?
labelcolor: #F2F2F0
repo: https://github.com/ellaholl/track-versioning
demo: https://ellaholl.com/track-versioning/
---

## What it is

Music producers often keep versions of a song by copying the file: `beat_v3`, `beat_v3_final`, `beat_v3_final_REAL`. A few weeks later it's hard to say what is different between them. Track Versioning takes two saved versions and answers in plain language: "Tempo: 118 BPM → 122 BPM", "Clip “Hook” moved from bar 9 to bar 13", "Reverb added".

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

- **Reading the file.** A Live song is compressed XML with no public documentation. The parser turns it into tracks, clips, notes, devices and settings, and ignores anything it doesn't recognize.
- **Matching things up.** Tracks and devices are matched by the ids Live gives them, so a renamed track shows as renamed instead of removed and added.
- **Leaving out the noise.** Live rewrites details such as the zoom and scroll position on every save. Those never appear in the list.
- **Testing one change at a time.** Each kind of change has a test that makes that one change and expects exactly one line back.

## Your files stay on your computer

The whole comparison runs in the browser. The page's security policy also tells the browser to block it from sending data anywhere.

## What it can't see

Third-party plugins keep their settings in a private format, so the tool can only say that they changed. Some built-in device settings aren't compared yet either.
