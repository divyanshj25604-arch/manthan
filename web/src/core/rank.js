/**
 * The Manthan ranker.
 *
 * A social feed predicts what will hold you and never ends. This predicts what you will FINISH AND
 * USE, then stops when your time is up. Three stages:
 *
 *   1. score    a weighted geometric mean of interest, trust, freshness, depth and time fit.
 *               Geometric, so one bad factor cannot be hidden by a good one.
 *               Interest and trust are Beta distributions, sampled once a day (Thompson sampling),
 *               which explores uncertain subjects without a fixed exploration rate.
 *   2. compose  greedy maximal-marginal-relevance fill of a time budget, with hard rules on variety.
 *   3. order    short win first, hardest in the middle, strongest last (goal gradient, peak-end).
 *
 * Opening something is never a reward. Neither is time spent.
 */
import { DAY, clamp, hash, rng, dayKey } from './util.js';

export const REWARD = {
  done: [1, 0],      // finished it
  note: [1.5, 0],    // wrote down what it taught
  save: [0.3, 0],
  recall: [0.4, 0],  // still remembered it days later
  skip: [0, 1.2],    // "not for me"
  drop: [0, 0.35],   // opened, then gave up
};
const EVIDENCE_HALF_LIFE = 45 * DAY;
const W = { interest: 0.36, trust: 0.24, fresh: 0.18, depth: 0.08, fit: 0.14 };

const decay = (s, now) => (s ? Math.pow(0.5, Math.max(0, now - s.t) / EVIDENCE_HALF_LIFE) : 0);
export function learn(stats, key, kind, weight, now) {
  const r = REWARD[kind];
  if (!r) return stats;
  const s = stats[key], d = decay(s, now);
  return { ...stats, [key]: { a: (s ? s.a * d : 0) + r[0] * weight, b: (s ? s.b * d : 0) + r[1] * weight, t: now } };
}
/** Apply one event to both the topic and the source model. */
export function learnFrom(model, item, kind, now = Date.now()) {
  let topics = model.topics;
  item.topics.forEach((t, i) => { topics = learn(topics, t, kind, i ? 0.4 : 1, now); });
  const sources = item.src === 'library' ? model.sources : learn(model.sources, item.src, kind, 1, now);
  return { topics, sources };
}

function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
function gamma(k, r) { // Marsaglia–Tsang
  if (k < 1) return gamma(k + 1, r) * Math.pow(1 - r(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = gauss(r), v = (1 + c * x) ** 3;
    if (v > 0 && Math.log(1 - r()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}
export function beta(a, b, r) { const x = gamma(a, r); return x / (x + gamma(b, r)); }

const posterior = (prior, s, now) => { const d = decay(s, now); return [prior[0] + (s ? s.a * d : 0), prior[1] + (s ? s.b * d : 0)]; };
export function topicPosterior(t, prefs, model, now) { return posterior(prefs.topics.includes(t) ? [4, 1.6] : [1, 5], model.topics[t], now); }
export function sourcePosterior(src, model, now) { const q = src ? src.q : 0.94; return posterior([q * 7, (1 - q) * 7], src ? model.sources[src.id] : null, now); }

const BAIT = /\b(shocking|insane|mind-?blowing|you won.t believe|gone wrong|destroy(s|ed)|exposed|secret trick|must watch|get rich|10x your|multibagger|jackpot|100% (sure|guaranteed))\b/i;
const baited = new Map();
/** 0 (plain) to 0.75 (shouting). Remembered per title: this runs for every piece on every ranking. */
export function bait(title) {
  let b = baited.get(title);
  if (b === undefined) { if (baited.size > 4000) baited.clear(); baited.set(title, (b = measureBait(title))); }
  return b;
}
function measureBait(title) {
  let p = BAIT.test(title) ? 0.45 : 0;
  const words = title.match(/[A-Za-z]{4,}/g) || [];
  if (words.length > 3 && words.filter((w) => w === w.toUpperCase()).length / words.length > 0.5) p += 0.25;
  if (/[!?]{2,}|[\u{1F525}\u{1F631}\u{1F92F}\u{1F6A8}]/u.test(title)) p += 0.2;
  return Math.min(0.75, p);
}
/** Minutes this would take today. Long audio and video is split across days; reading is not. */
export function sitting(item, rec, budget) {
  const left = rec?.dur ? Math.max(1, (rec.dur - (rec.pos || 0)) / 60) : item.mins * (1 - (rec?.pct || 0));
  if (item.kind === 'read') return Math.max(1, left);
  return Math.max(1, Math.min(left, item.kind === 'course' ? 15 : Math.max(Math.min(15, budget * 0.6), budget * 0.45)));
}

export function score(item, ctx) {
  const { prefs, model, sources, now, draws, budget, recs } = ctx;
  const src = sources[item.src];
  let ws = 0, wt = 0;
  item.topics.forEach((t, i) => { const w = i ? 0.35 : 1; ws += w * draws.topic(t); wt += w; });
  const interest = wt ? ws / wt : 0.1;
  const trust = draws.source(item.src);
  const fresh = item.evergreen ? 0.6 : clamp(Math.pow(0.5, (now - item.date) / DAY / (src?.life || 30)), 0.02, 1);
  const depth = clamp(0.35 + 0.65 * Math.min(1, item.mins / 8), 0, 1) * (1 - bait(item.title));
  const cost = sitting(item, recs[item.id], budget);
  // A split piece is a little less attractive than one that can be finished in a sitting.
  const fit = cost > budget ? 0.1 : clamp(1 - 0.35 * (1 - Math.min(1, cost / Math.max(1, item.mins))) - (item.exact === false && item.kind === 'read' ? 0.03 : 0), 0.1, 1);
  const parts = { interest, trust, fresh, depth, fit };
  let s = 0;
  for (const k in W) s += W[k] * Math.log(clamp(parts[k], 0.01, 1));
  s = Math.exp(s);
  const r = recs[item.id];
  if (r?.st === 'open' && now - r.t < 14 * DAY && (r.pct || 0) > 0.03) s = Math.min(1, s * 1.35); // unfinished: finish it
  if (r?.saved) s = Math.min(1, s * 1.2);
  return { s, parts, cost };
}

const STOP = new Set('the and for with from that this what why how are was you your its his her has have will can not but who into about more than out all new one of to in on is a an at as by it we ft vs episode ep part'.split(' '));
export function tokens(s) { return new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter((w) => !STOP.has(w))); }
export function overlap(a, b) { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.min(a.size, b.size); }
function similar(a, b) {
  let s = 0;
  if (a.item.src === b.item.src && a.item.src !== 'library') s += 0.6;
  if (a.item.topics[0] === b.item.topics[0]) s += 0.4; else if (a.item.topics.some((t) => b.item.topics.includes(t))) s += 0.12;
  if (a.item.kind === b.item.kind) s += 0.12;
  return Math.min(1, s + 0.8 * overlap(a.tok, b.tok));
}

function reasons(c, ctx) {
  const { prefs, model, now, recs, trackNext } = ctx, { item, parts } = c, r = recs[item.id], src = ctx.sources[item.src];
  if (r?.st === 'open' && (r.pct || 0) > 0.03) return `You are ${Math.round(r.pct * 100)}% through this`;
  if (r?.saved) return 'You saved this for later';
  if (trackNext.has(item.id)) return `Next step in ${trackNext.get(item.id)}`;
  if (c.role === 'stretch') return 'A subject you chose but haven’t touched lately';
  if (src) { const m = model.sources[src.id]; if (m && m.a * decay(m, now) > 1.8) return `You usually finish ${src.name}`; }
  if (item.evergreen) return item.why;
  if (now - item.date < 2 * DAY && parts.fresh > 0.6) return `New from ${src?.name || item.by}`;
  if (src?.q >= 0.92) return `${src.note}`;
  return prefs.topics.includes(item.topics[0]) ? src?.note || item.by : 'A little outside your usual subjects';
}

/**
 * Today's sitting.
 * @returns {{ids:string[], picks:{id:string, why:string, cost:number, role:string}[], minutes:number}}
 */
export function compose({ items, sources, prefs, model, recs = {}, tracks = [], now = Date.now(), budget = prefs.minutes, exclude = new Set(), salt = '' }) {
  const r = rng(hash(dayKey(now) + salt + (prefs.seed || '')));
  const td = {}, sd = {};
  const draws = { // one draw per day for each topic and source, so the list is stable
    topic: (t) => (td[t] ??= beta(...topicPosterior(t, prefs, model, now), rng(hash('t' + t + dayKey(now) + salt + (prefs.seed || ''))))),
    source: (s) => (sd[s] ??= beta(...sourcePosterior(sources[s], model, now), rng(hash('s' + s + dayKey(now) + salt + (prefs.seed || ''))))),
  };
  const trackNext = new Map(tracks);
  const ctx = { prefs, model, sources, now, draws, budget, recs, trackNext };
  let pool = [];
  for (const item of items) {
    const rec = recs[item.id];
    if (exclude.has(item.id) || rec?.st === 'done' || rec?.st === 'skip') continue;
    if (!item.topics.some((t) => prefs.topics.includes(t))) continue; // strict: no subject you did not choose
    const c = { item, ...score(item, ctx) };
    if (c.cost > budget * 1.15 && budget >= 10) continue;
    if (trackNext.has(item.id)) c.s = Math.min(1, c.s * 1.5);
    c.s *= 0.97 + 0.06 * r(); // break ties
    pool.push(c);
  }
  pool.sort((a, b) => b.s - a.s);
  pool = pool.slice(0, 400);
  for (const c of pool) c.tok = tokens(c.item.title);

  const picks = []; let left = budget;
  const max = budget <= 15 ? 3 : budget <= 30 ? 4 : budget <= 45 ? 5 : 6;
  const target = budget <= 12 ? 1 : budget <= 20 ? 2 : budget <= 40 ? 3 : budget <= 75 ? 4 : 5; // fewest pieces that feel like a set
  const count = (f) => picks.filter(f).length;
  // Keep room for the pieces still to come; relax only when nothing else would fit.
  const take = (filter, role) => pick(filter, role, Math.max(6, (left / Math.max(1, target - picks.length)) * 1.4)) || pick(filter, role, Infinity);
  function pick(filter, role, cap) {
    let best = null, bestV = 0;
    for (const c of pool) {
      if (c.used || !filter(c) || c.cost > cap || c.cost > left + Math.max(2, budget * 0.1)) continue;
      if (picks.some((p) => (p.item.src === c.item.src && c.item.src !== 'library') || overlap(p.tok, c.tok) > 0.7)) continue;
      if (count((p) => p.item.topics[0] === c.item.topics[0]) >= Math.max(1, Math.ceil(max / 2) - (prefs.topics.length > 2 ? 1 : 0)) && prefs.topics.length > 1) continue;
      const sim = picks.reduce((m, p) => Math.max(m, similar(p, c)), 0);
      const v = c.s * (1 - 0.55 * sim);
      if (v > bestV) { best = c; bestV = v; }
    }
    if (!best) return false;
    best.used = true; best.role = role; picks.push(best); left -= best.cost;
    return true;
  }
  // Unfinished work comes first, once.
  pick((c) => recs[c.item.id]?.st === 'open' && (recs[c.item.id].pct || 0) > 0.03, 'resume', Infinity);
  // One fresh piece, one timeless piece.
  take((c) => !c.item.evergreen, 'fresh');
  if (budget >= 15) take((c) => c.item.evergreen && c.cost <= Math.max(12, left * 0.8), 'timeless');
  // One subject you chose and have neglected longest.
  if (budget >= 30 && prefs.topics.length > 2) {
    const have = new Set(picks.map((p) => p.item.topics[0]));
    const cold = prefs.topics.filter((t) => !have.has(t)).sort((a, b) => (model.topics[a]?.t || 0) - (model.topics[b]?.t || 0))[0];
    if (cold) take((c) => c.item.topics[0] === cold, Object.keys(model.topics).length > 2 ? 'stretch' : 'pick');
  }
  while (picks.length < max && left >= 3 && take(() => true, 'pick'));

  const total = picks.reduce((s, c) => s + c.cost, 0);
  // Order: quick win, then the long ones, then the strongest of the rest to close on.
  const rest = [...picks].sort((a, b) => a.cost - b.cost);
  const order = [];
  if (rest.length) order.push(rest.shift());
  if (rest.length > 1) {
    const last = rest.reduce((m, c) => (c.s > m.s ? c : m)); rest.splice(rest.indexOf(last), 1);
    order.push(...rest.sort((a, b) => b.cost - a.cost), last);
  } else order.push(...rest);
  return { ids: order.map((c) => c.item.id), minutes: Math.round(total), picks: order.map((c) => ({ id: c.item.id, why: reasons(c, ctx), cost: Math.max(1, Math.round(c.cost)), role: c.role, parts: c.parts })) };
}

/** Library ordering: the same scores without the budget, and without sampling noise. */
export function browse(items, { sources, prefs, model, recs = {}, now = Date.now() }) {
  const mean = ([a, b]) => a / (a + b);
  const draws = { topic: (t) => mean(topicPosterior(t, { topics: [...prefs.topics] }, model, now)), source: (s) => mean(sourcePosterior(sources[s], model, now)) };
  const ctx = { prefs, model, sources, now, draws, budget: 1e4, recs };
  const run = {};
  return items.map((item) => ({ item, s: score(item, ctx).s })).sort((a, b) => b.s - a.s)
    .map((x) => { const n = (run[x.item.src] = (run[x.item.src] || 0) + 1); return { item: x.item, s: x.item.src === 'library' ? x.s * Math.pow(0.99, n) : x.s * Math.pow(0.86, n - 1) }; })
    .sort((a, b) => b.s - a.s).map((x) => x.item);
}
