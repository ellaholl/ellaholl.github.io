---
title: The coffee rewards pipeline
date: 2026-12-14
summary: How the coffee rewards comparison goes from YAML price tables to a ranked dashboard.
skills: python, data-visualization, market-comparison
topic: Data
---

The [coffee rewards comparison](projects/coffee-rewards-comparison.html) ranks Starbucks, Dunkin' and Cafe Nero on how much each returns per dollar. This note maps how the pieces fit together.

## The pipeline

```mermaid
flowchart TD
  Y["data/*.yaml<br/>point tables and price ranges"] --> S["companies/#lt;name#gt;.py<br/>one script per program"]
  B["companies/base.py<br/>shared math and result format"] --> S
  S --> M["output/#lt;name#gt;_metrics.json"]
  M --> C["compare.py<br/>ranks the programs"]
  W["weights.yaml<br/>weights, expiry penalty, presets"] --> C
  C --> J["output/comparison.json"]
  J --> D["dashboard/build.py<br/>tables and SVG charts"]
  D --> H["dashboard/index.html"]
```

## The one metric

Every reward is scored the same way:

> effective return % = retail value of the reward ÷ spend needed to earn it × 100

Cafe Nero counts stamps rather than points, so its stamps are converted to a points-style unit using an assumed average drink price.

## How the composite score is weighted

```mermaid
pie showData
  title Composite score weights
  "Median return" : 35
  "Like-for-like basket" : 20
  "Best single redemption" : 15
  "Consistency" : 15
  "Spend to first free drink" : 15
```

A short expiry window subtracts points from the composite (4 points if points last 6 months or less, 1 point if 12 months or less). The ranking is then recomputed under four other weightings to check how stable it is.
