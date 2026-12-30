---
title: Coffee rewards, compared
skills: python, data-visualization, market-comparison, html-css
repo: https://github.com/ellaholl/coffee-rewards-comparison
demo: https://ellaholl.com/coffee-rewards-comparison/
date: 2026-10-26
tags: python, data-analysis, dashboard, svg, loyalty-programs
tools: Python, YAML, HTML/SVG dashboard
category: research
role: Independent project
ai: AI tools wrote most of the code
cover: images/projects/coffee-rewards/dashboard.jpg
summary: Which coffee rewards program gives you the most back per dollar: Starbucks, Dunkin' or Cafe Nero?
---

## What I found

*As of December 29, 2026.*

- **Cafe Nero gives the most back.** For every dollar you spend, you get about 11 cents back in free drinks (11.2%).
- **Dunkin' is second, at 6.9%.** Its best deals are the cheapest rewards: hash browns and Munchkins return the most.
- **Starbucks returns the least, at 3.6%.** Higher status helps, but even its top level only reaches 6.0%.

Those are the typical (median) returns for a basic member at each one. Cafe Nero came first however I weighted the score. Dunkin' and Starbucks only switched places when I weighted consistency most.

[Open the dashboard](https://ellaholl.com/coffee-rewards-comparison/) to compare every reward and see how the ranking changes.

## How I compared them

Each reward gets one number: what it would cost to buy, divided by what you have to spend to earn it. A $5 drink that takes $100 of spending is a 5% return.

Cafe Nero uses stamps instead of points. You get one per handmade drink, and nine earn a free one, so I turned stamps into dollars using the price of a regular latte.

The overall score also counts the best single reward, how consistent the rewards are, how quickly you reach a free drink, and how soon points expire.

## What to keep in mind

- Menu prices vary by store. Cafe Nero's come from its Boston stores, and the Starbucks and Dunkin' prices are ranges from published US price lists.
- Cafe Nero only rewards drinks, so it matters less if you mostly buy food.
- I left out Blank Street because it's a subscription, not a points program.
