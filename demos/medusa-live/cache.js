// A simulated edge cache (a CDN) in front of the store API, used by the editorial page view.
// No DOM here, so it runs in the browser and in tests (pass a fake `now` and `wait`).
//
// Each key (one API response) is either:
//   empty    - nothing stored: the reader waits while the edge asks the store (a miss)
//   fresh    - stored less than ttlMs ago: served straight from the edge (a hit)
//   expired  - older than ttlMs. What happens next is the policy:
//                "wait": treat it as a miss, the reader waits for the store
//                "swr":  stale-while-revalidate: serve the old copy now, refresh it in the background
// purgeOnChange: when the store says a product changed (a webhook from an event), drop that key at once.
// Readers asking for a key that is already being fetched wait on the same request (request coalescing),
// so a crowd arriving at once sends the store one request, not one each.

export function createEdgeCache({
  ttlMs = 15000, mode = "swr", purgeOnChange = true,
  now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), rand = Math.random,
  latency = { edge: [8, 20], origin: [140, 260] },
  same = (a, b) => JSON.stringify(a) === JSON.stringify(b),
} = {}) {
  const settings = { ttlMs, mode, purgeOnChange };
  const entries = new Map();
  const log = [];                       // reads, origin fetches and purges, oldest first
  const listeners = new Set();
  const fire = rec => listeners.forEach(f => f(rec));
  const between = ([a, b]) => a + rand() * (b - a);
  const record = rec => { log.push(rec); fire(rec); return rec; };

  const entry = key => {
    if (!entries.has(key)) entries.set(key, { key, value: undefined, storedAt: null, ttlMs: null, inflight: null, hits: 0, stale: 0, misses: 0, purges: 0, fetches: 0 });
    return entries.get(key);
  };
  const ttlOf = e => e.ttlMs ?? settings.ttlMs;
  const stateOf = e => e.storedAt == null ? "empty" : now() - e.storedAt < ttlOf(e) ? "fresh" : "expired";

  function fetchOrigin(e, load, why) {
    if (e.inflight) return e.inflight;
    const rec = record({ kind: "origin", key: e.key, why, start: now(), end: null });
    e.fetches++;
    e.inflight = (async () => {
      await wait(between(latency.origin));
      const value = await load();
      e.value = value; e.storedAt = now(); e.inflight = null;
      rec.end = now(); fire(rec);
      return value;
    })();
    return e.inflight;
  }

  // load(): what the store would answer right now. Returns the read record:
  // { outcome: "hit" | "stale" | "miss" | "joined", value (what the reader saw), truth (what the store had), wrong, wait }
  async function read(key, load, { ttlMs: keyTtl, reader = null, label = key } = {}) {
    const e = entry(key);
    if (keyTtl != null) e.ttlMs = keyTtl;
    const start = now(), state = stateOf(e);
    let outcome, value;
    if (state === "fresh") {
      outcome = "hit"; e.hits++;
      await wait(between(latency.edge)); value = e.value;
    } else if (state === "expired" && settings.mode === "swr") {
      outcome = "stale"; e.stale++; value = e.value;
      fetchOrigin(e, load, "refresh");
      await wait(between(latency.edge));
    } else {
      await wait(between(latency.edge));
      outcome = e.inflight ? "joined" : "miss"; e.misses++;
      value = await fetchOrigin(e, load, state === "expired" ? "expired" : "empty");
    }
    const truth = await load();
    return record({ kind: "read", key, label, reader, outcome, value, truth, wrong: !same(value, truth), start, end: now() });
  }

  function purge(key, reason = "changed") {
    const e = entries.get(key);
    if (!e || e.storedAt == null) return false;
    e.value = undefined; e.storedAt = null; e.purges++;
    record({ kind: "purge", key, reason, at: now() });
    return true;
  }

  return {
    settings,
    configure(next) { Object.assign(settings, next); },
    read,
    purge,
    // Called for every store change; only purges when the policy says so.
    changed(key, reason) { return settings.purgeOnChange ? purge(key, reason) : false; },
    clear() { for (const key of entries.keys()) purge(key, "cleared by hand"); },
    keys: () => [...entries.values()].map(e => ({ ...e, state: stateOf(e), age: e.storedAt == null ? null : now() - e.storedAt, ttl: ttlOf(e), refreshing: !!e.inflight })),
    log: () => log,
    trim(before) { while (log.length && (log[0].end ?? log[0].at ?? log[0].start) < before) log.shift(); },
    onRecord(f) { listeners.add(f); return () => listeners.delete(f); },
  };
}
