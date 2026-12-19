---
title: How Kafka works: event-driven systems for commerce
date: 2026-12-19
summary: Kafka explained from the ground up with a store's events: the log, topics, partitions, consumer groups and replay, how it differs from a queue or a router, and how Shopify uses it.
skills: big-data, aws
topic: Platforms
---

In [how an online store works](../notes/medusa-live-commerce/), every click ends with the store announcing what happened: "order placed", "price changed", "stock reserved". Other systems listen. In a small app, "listen" can mean a function in the same server. In a company with dozens of systems (a warehouse, search, email, analytics, a cache, an affiliate tracker), the announcements need somewhere to go that every system can read from, at its own pace, without the store knowing who's listening. Apache Kafka is the most widely used answer.

## The core idea: a log

Kafka stores events in a **log**: a list you can only add to the end of. Each event gets a number, its **offset**, in the order it arrived. Nothing is removed when someone reads it.

```mermaid
flowchart LR
  P["Store<br/>(producer)"] -->|appends| L["orders log<br/>0 · 1 · 2 · 3 · 4 · 5 · 6 ..."]
  L -->|reads at offset 6| W["Warehouse"]
  L -->|reads at offset 4| E["Email"]
  L -->|reads at offset 1| A["Analytics<br/>(catching up)"]
```

That one choice explains most of Kafka:

- **Readers don't get in each other's way.** Each one keeps its own place in the log. The warehouse can be up to date while analytics is an hour behind, and neither slows the store down.
- **A slow or broken reader loses nothing.** Events wait in the log until it catches up.
- **You can replay history.** A new system, or a fixed one, can start from an old offset and process everything again.
- **The store doesn't know who's listening.** Adding a new reader, like a fraud check, needs no change to the store.

## The pieces

**Producers** write events, **consumers** read them, and the servers that store the logs are called **brokers**.

**Topics.** Events are grouped by kind into named topics: `orders`, `inventory`, `prices`, `affiliate-clicks`. A consumer subscribes to the topics it cares about.

**Partitions.** One log on one machine would be a bottleneck, so each topic is split into **partitions**: several logs side by side, spread across brokers. Each event carries a **key**, and events with the same key always go to the same partition. This matters because **order is only guaranteed within a partition**. Key order events by order id and every event for order 1042 (placed, paid, shipped) arrives in order. Events for different orders can interleave, which is fine.

```mermaid
flowchart LR
  S["Store"] -->|"key: order 1042"| P0["orders · partition 0<br/>1042 placed · 1042 paid · 1042 shipped"]
  S -->|"key: order 1043"| P1["orders · partition 1<br/>1043 placed · 1043 cancelled"]
  S -->|"key: order 1044"| P2["orders · partition 2<br/>1044 placed"]
```

**Consumer groups.** A consumer group is one application, run as several copies to share the work. Kafka gives each partition to exactly one member of the group, so three partitions can be handled by up to three copies in parallel. Different groups each get every event: the warehouse group and the email group both see all orders, independently. Partitions are the unit of parallel work, which is why topics are given more of them than they need today.

**Retention.** Events stay for a set time (say, seven days) or up to a set size, whether or not anyone has read them. A **compacted** topic instead keeps the latest event for each key forever, which turns it into a running record of current state, like each product's latest price.

**Replication.** Each partition is copied to several brokers, so losing a machine doesn't lose events.

## What "delivered" means

Kafka's usual promise is **at least once**: every event will be processed, but after a crash a consumer may see some events again, because it restarts from the last offset it had saved. So consumers have to be **idempotent**: handling the same event twice must do no harm. "Set stock of the Linen Blazer to 7" is safe to repeat; "subtract 1 from stock" is not, unless you remember which events you've already applied. Kafka also offers exactly-once processing between Kafka topics, but anything that touches the outside world (a database, an email, a payment) still needs the same care.

This is the same habit as handling Shopify's webhooks safely in the commerce note: assume a message can arrive late, twice or out of order, and make handling it safe to repeat.

## Commerce, as streams of events

<div class="tbl"><table>
<thead><tr><th>Topic</th><th>Key</th><th>Who reads it</th></tr></thead>
<tbody>
<tr><th scope="row"><code>inventory</code></th><td>product or SKU</td><td>marketplace and warehouse sync, the storefront cache, low-stock alerts</td></tr>
<tr><th scope="row"><code>prices</code></th><td>product</td><td>the cache (to drop old copies), search, price-drop emails; often compacted to keep each product's latest price</td></tr>
<tr><th scope="row"><code>orders</code></th><td>order id</td><td>fulfilment, order-status pages, email, finance; keyed so each order's steps stay in order</td></tr>
<tr><th scope="row"><code>affiliate-clicks</code> and <code>conversions</code></th><td>article or click id</td><td>attribution, matching each sale reported by an affiliate network to the article and link that sent the reader</td></tr>
</tbody></table></div>

The last row is how a publisher's commerce team can work out which articles earn money: clicks from its own pages and sale reports from affiliate networks land in the same place, and an attribution job joins them. When the logic changes, replaying the topics rebuilds every report from the raw events.

## Kafka, a queue or a router?

Kafka isn't the only way to move events, and it's often not the simplest. The three common shapes:

- **A log (Kafka):** events kept in order, for days or longer; many independent readers; replay. Best for high volume, many consumers and history.
- **A queue (Amazon SQS):** each message goes to one worker, which deletes it when done. Failures are retried, and messages that keep failing go to a **dead-letter queue** for a person to look at. Best for "do this job once": sync this stock change, send this email.
- **A router (Amazon EventBridge, Google Pub/Sub):** rules send each event to every target that wants it, without you running servers. Best for connecting services and outside systems with little upkeep.

Real systems mix them: events go into Kafka, and a consumer feeds a queue for one fragile job that needs careful retries.

## Example: Shopify

Shopify is a good example because it uses these ideas on both sides of its walls.

**Inside, Shopify runs on Kafka.** Its engineers [adopted Kafka in 2014](https://shopify.engineering/running-apache-kafka-on-kubernetes-at-shopify) as a data bus for collecting events and logs across its systems, and later moved it to the cloud with no downtime. When Shopify rebuilt its merchant analytics, it [captured every change to its sharded database as events written to Kafka](https://shopify.engineering/blogs/engineering/capturing-every-change-shopify-sharded-monolith). That pattern is called **change data capture**: instead of every system querying the main database, the database's changes become a stream that any system can read.

**Outside, apps get events through webhooks, not Kafka.** A Shopify app subscribes to topics like `orders/create` or `inventory_levels/update`, and Shopify can deliver each event in three ways. Its documentation [recommends Google Pub/Sub, also supports Amazon EventBridge, and offers plain HTTPS](https://shopify.dev/docs/apps/build/webhooks/subscribe) for teams that want to run their own receiving servers. With Pub/Sub or EventBridge, the cloud provider absorbs a sudden flood of events, say during a flash sale, so the app reads them at its own pace instead of having to keep up in real time.

Put together, a single order travels like this:

```mermaid
flowchart LR
  O["A shopper places<br/>an order"] --> SK["Shopify's Kafka<br/>(inside Shopify)"]
  SK --> WH["Webhook: orders/create"]
  WH --> EB["Your EventBridge bus<br/>or Pub/Sub topic"]
  EB --> Q["A queue for your<br/>fulfilment worker"]
  EB --> K["Your own Kafka,<br/>with your other sources"]
  K --> AT["Attribution, analytics,<br/>search, the cache"]
```

Shopify's own events never leave as Kafka, but a company that sells on Shopify, runs its own sites and earns affiliate commission will often gather all of those events into a Kafka of its own, so every team reads from one place.

The same rules from the [commerce note](../notes/medusa-live-commerce/) apply at every hop: the store announces, others listen, and every listener has to cope with messages that are late, repeated or out of order.
