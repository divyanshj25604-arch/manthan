/** Synthetic check: does the ranker serve a hidden taste better than simpler orderings? No real users here. */
import { compose, learnFrom } from '../web/src/core/rank.js';
import { SOURCES } from '../web/src/data/sources.js';
import { LIBRARY } from '../web/src/data/library.js';
import { TOPICS } from '../web/src/data/topics.js';
import { rng, DAY } from '../web/src/core/util.js';
const SRC = Object.fromEntries(SOURCES.map((s) => [s.id, s])), T0 = new Date(2026, 0, 5, 9).getTime(), DAYS = 45, USERS = 60, BUDGET = 45;
function run(policy, u) {
  const r = rng(1000 + u), chosen = [...TOPICS].sort(() => r() - 0.5).slice(0, 5).map((t) => t.id);
  const like = Object.fromEntries(TOPICS.map((t) => [t.id, chosen.includes(t.id) ? 0.35 + 0.6 * r() : 0.1])), taste = Object.fromEntries(SOURCES.map((s) => [s.id, 0.5 + 0.5 * r()]));
  const items = [...LIBRARY]; let k = 0;
  for (const s of SOURCES) for (let d = -20; d < DAYS; d += Math.max(1, s.life / 6) * (0.5 + r())) items.push({ id: 'i' + k++, src: s.id, kind: s.kind, title: `t${k} w${k * 7} z${k * 3}`, by: s.name, topics: s.topics, date: T0 + d * DAY, mins: s.mins * (0.6 + 0.8 * r()), exact: true });
  let model = { topics: {}, sources: {} }; const recs = {}, prefs = { topics: chosen, minutes: BUDGET, seed: 'u' + u }, res = { done: 0, shown: 0, topics: new Set(), late: 0, lateShown: 0 }, by = Object.fromEntries(items.map((i) => [i.id, i]));
  for (let d = 0; d < DAYS; d++) {
    const now = T0 + d * DAY, pool = items.filter((i) => (!i.date || i.date <= now)); let ids;
    if (policy === 'manthan') ids = compose({ items: pool, sources: SRC, prefs, model, recs, now }).ids;
    else {
      const c = pool.filter((i) => !recs[i.id] && i.topics.some((t) => chosen.includes(t)));
      c.sort(policy === 'newest' ? (a, b) => (b.date || 0) - (a.date || 0) : () => r() - 0.5);
      ids = []; let left = BUDGET; for (const i of c) { const m = i.kind === 'read' ? i.mins : Math.min(i.mins, 27); if (m <= left) { ids.push(i.id); left -= m; } if (ids.length >= 5 || left < 4) break; }
    }
    for (const id of ids) {
      const i = by[id], p = like[i.topics[0]] * (i.src === 'library' ? 0.95 : taste[i.src] * (0.4 + 0.6 * SRC[i.src].q)) * (i.date ? 0.6 + 0.4 * Math.pow(0.5, (now - i.date) / DAY / SRC[i.src].life) : 1);
      const fin = r() < p; recs[id] = { st: fin ? 'done' : 'skip', t: now }; model = learnFrom(model, i, fin ? 'done' : 'skip', now);
      res.shown++; res.done += fin; if (fin) res.topics.add(i.topics[0]); if (d >= DAYS - 15) { res.lateShown++; res.late += fin; }
    }
  }
  return res;
}
const rows = ['manthan', 'newest', 'random'].map((p) => { const a = Array.from({ length: USERS }, (_, u) => run(p, u)), sum = (f) => a.reduce((s, x) => s + f(x), 0); return { policy: p, 'finished %': +(100 * sum((x) => x.done) / sum((x) => x.shown)).toFixed(1), 'last 15 days %': +(100 * sum((x) => x.late) / sum((x) => x.lateShown)).toFixed(1), 'subjects finished': +(sum((x) => x.topics.size) / USERS).toFixed(1) }; });
console.table(rows);
