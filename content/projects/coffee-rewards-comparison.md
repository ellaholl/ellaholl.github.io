---
title: Coffee rewards, compared
category: coding
skills: python, data-visualization, market-comparison, html-css
demo: projects/coffee-rewards/index.html
date: 2026-10-26
tags: python, data-analysis, dashboard, svg, loyalty-programs
role: Researcher and engineer (independent project)
tools: Python, YAML, HTML/SVG dashboard
summary: Which New England coffee rewards program gives back the most per dollar: Starbucks, Dunkin' or Cafe Nero?
cover: repeating-linear-gradient(90deg,#A9A46C 0 38px,#C6D8E6 38px 52px)
label: coffee rewards
labelcolor: #0E0E10
---

## Summary

I compared the rewards programs of Starbucks, Dunkin' and Cafe Nero on one metric: how much free stuff you get back for every dollar you spend. Cafe Nero comes out on top with a median return of **10.8%**, Dunkin' returns **7.1%**, and Starbucks **3.6%**. Menu prices are estimates, so treat the exact numbers as provisional.

- **Question:** which coffee rewards program returns the most per dollar, and does the answer hold up under different ways of weighing "best"?
- **Metric:** effective return % = retail value of the reward ÷ spend needed to earn it × 100
- **Programs:** Starbucks and Dunkin' (points) and Cafe Nero (stamps, treated as a form of points)
- **Dashboard:** [Open it full screen](projects/coffee-rewards/index.html)

## Interactive dashboard

The dashboard below ranks the programs, charts the return of every reward, and shows how the ranking changes under different weightings.

<div style="margin:24px 0">
  <iframe
    src="../projects/coffee-rewards/index.html"
    title="Coffee rewards comparison dashboard"
    loading="lazy"
    style="width:100%;height:1600px;border:1px solid rgba(128,128,128,.25);border-radius:14px"></iframe>
</div>

## Method

- **Data:** one YAML file per company with its known point table and a price range for each reward.
- **One script per company:** each program has its own quirks (Cafe Nero counts stamps, the others count points), so each gets its own script that writes a standard result file.
- **Score:** a weighted composite of five 0–100 scores: median return (35%), like-for-like basket (20%), best single redemption (15%), consistency across items (15%) and spend to a first free drink (15%), minus a small penalty when points expire quickly.
- **Robustness:** the ranking is recomputed under four other weightings (equal, return-focused, accessibility-first, consistency-first) to show how stable each position is.
- **Dashboard:** Python writes one static HTML page with every table and chart drawn as inline SVG, so it needs no JavaScript.

## Caveats

- All menu prices are estimates until validated.
- Cafe Nero's US rules are unconfirmed; the UK rule (9 stamps) is used, and converting stamps to dollars depends on an assumed average drink price.
- Blank Street was left out because it is a subscription, not a points system.
