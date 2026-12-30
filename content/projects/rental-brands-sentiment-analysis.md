---
skills: python, pandas, nlp-sentiment, statistics, data-visualization, review-analysis
repo: https://github.com/ellaholl/rental-brand-comparison
date: 2026-10-03
tags: nlp, sentiment-analysis, python, data-science, marketplace, fashion-rental
draft: false
title: Rental reviews, compared
category: research
pin: true
role: Independent project
ai: AI tools wrote most of the code
cover: images/projects/rental-reviews/dashboard.jpg
demo: https://ellaholl.com/rental-brand-comparison/
tools: Python, pandas, VADER, GitHub Actions
summary: What 1,000+ App Store reviews say about Nuuly, BNTO and Rent the Runway.
---

## What I found

*As of December 28, 2026. The dashboard updates every week, so its numbers may have moved since.*

- **Rent the Runway trails the other two.** On a scale from -1 (negative) to +1 (positive), its reviews average +0.16. BNTO averages +0.67 and Nuuly +0.64.
- **BNTO and Nuuly are too close to call.** The gap between them is small enough to be chance, and BNTO only has 63 reviews.
- **Nuuly and Rent the Runway share the same weak spots.** Clothing condition, delivery and managing the subscription are among the lowest-scoring topics for both.
- **Fit is the strongest topic for both of them.**

[Open the dashboard](https://ellaholl.com/rental-brand-comparison/) to filter by date, compare topics and read example sentences.

## Why these three

All three rent clothes by subscription and compete for similar customers. Nuuly and Rent the Runway are established, and BNTO is newer and smaller.

## Where the reviews come from

There are 1,077 reviews from the Apple App Store: 509 for Nuuly, 505 for Rent the Runway and 63 for BNTO. They come from Apple's public review feed. A script adds new ones every Monday and rebuilds the dashboard. I don't store names.

## How it works

- Each review gets a score from VADER, a standard tool for rating how positive or negative text is.
- Sentences are sorted into eight topics, such as fit, condition and delivery, by looking for keywords.
- A brand needs at least 30 reviews before the dashboard compares it. Differences are only called out when a statistical test says they're unlikely to be chance.

## What to keep in mind

- App Store reviews aren't a random sample. People with strong feelings are more likely to write one, and Android users aren't included.
- Scores mostly line up with star ratings (a correlation of 0.65), but I haven't checked them against reviews I've labeled by hand.
- VADER can misread sarcasm, and keywords miss anything worded indirectly.
