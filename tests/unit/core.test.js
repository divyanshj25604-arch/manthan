import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, seconds, plain, canonical, channelId, discoverFeed, safeUrl } from '../../web/src/core/parse.js';
import { classify } from '../../web/src/core/classify.js';
import { compose, learnFrom, bait, beta, browse } from '../../web/src/core/rank.js';
import { newNote, review, due, streak } from '../../web/src/core/progress.js';
import { syncSource, syncAll, identify } from '../../web/src/core/sync.js';
import { dayKey, shiftDay, rng, minutes, clock, DAY } from '../../web/src/core/util.js';
import { SOURCES } from '../../web/src/data/sources.js';
import { LIBRARY, TRACKS } from '../../web/src/data/library.js';
import { TOPICS } from '../../web/src/data/topics.js';

const NOW = new Date(2026, 11, 29, 9).getTime();
const read = { id: 'x', name: 'X', kind: 'read', topics: ['business'], q: 0.9, life: 10, mins: 8, feed: 'https://x.com/feed' };
const pod = { ...read, kind: 'audio' }, vid = { ...read, kind: 'video', feed: undefined, yt: 'UC' + 'a'.repeat(22) };
const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>X</title>${items}</channel></rss>`;

test('rss: titles, entities, CDATA, tracking links, repeated guids', () => {
  const out = parseFeed(rss(`
    <item><title><![CDATA[R&D at Tata &#8217;s <b>best</b>]]></title><link>https://x.com/a?utm_source=rss</link><guid>https://x.com//</guid><pubDate>Mon, 28 Dec 2026 01:00:00 GMT</pubDate><description>&lt;p&gt;Hello &amp;amp; hi&lt;/p&gt;</description></item>
    <item><title>Two</title><link>https://x.com/b</link><guid>https://x.com//</guid><pubDate>Sun, 27 Dec 2026 01:00:00 GMT</pubDate></item>`), read, { now: NOW });
  assert.equal(out.length, 2);
  assert.equal(out[0].title, 'R&D at Tata ’s best');
  assert.equal(out[0].text, 'Hello & hi');
  assert.notEqual(out[0].id, out[1].id);
});
test('a feed cut off halfway still gives its complete items', () => {
  const full = rss('<item><title>One</title><link>https://x.com/1</link></item><item><title>Two</title><link>https://x.com/2</li');
  assert.deepEqual(parseFeed(full.slice(0, full.indexOf('/2</li')), read, { now: NOW }).map((i) => i.title), ['One']);
});
test('atom: picks the alternate link', () => {
  const x = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">T &amp;lt;3</title><link rel="self" href="https://x.com/self"/><link rel="alternate" href="/post"/><updated>2026-12-20T00:00:00Z</updated></entry></feed>`;
  const [i] = parseFeed(x, read, { now: NOW });
  assert.equal(i.url, 'https://x.com/post'); assert.equal(i.title, 'T <3');
});
test('podcast: needs audio, reads duration, drops trailers and shorts', () => {
  const ep = (t, d, u) => `<item><title>${t}</title><link>https://show.com</link><enclosure url="${u}" type="audio/mpeg" length="1"/><itunes:duration>${d}</itunes:duration></item>`;
  const out = parseFeed(rss(ep('Real', '1:02:30', 'http://a.com/1.mp3?x=1') + ep('Also real', '1800', 'https://a.com/2.mp3') + ep('Season 2 trailer', '90', 'https://a.com/3.mp3') + ep('Tiny', '01:10', 'https://a.com/4.mp3') + '<item><title>No audio</title><link>https://show.com/z</link></item>'), pod, { now: NOW });
  assert.deepEqual(out.map((i) => i.title), ['Real', 'Also real']);
  assert.equal(out[0].mins, 62.5); assert.ok(out[0].audio.startsWith('https://'));
});
test('youtube: keeps videos, rejects Shorts', () => {
  const e = (id, t, l) => `<entry><yt:videoId>${id}</yt:videoId><title>${t}</title><link rel="alternate" href="${l}"/><published>2026-12-20T00:00:00+00:00</published></entry>`;
  const out = parseFeed(`<feed xmlns:yt="x">${e('aircAruvnKk', 'Good', 'https://www.youtube.com/watch?v=aircAruvnKk')}${e('aircAruvnKl', 'Bad', 'https://www.youtube.com/shorts/aircAruvnKl')}${e('aircAruvnKm', 'Bad #shorts', 'https://www.youtube.com/watch?v=aircAruvnKm')}</feed>`, vid, { now: NOW });
  assert.deepEqual(out.map((i) => i.yt), ['aircAruvnKk']);
});
test('html error pages are not feeds; unsafe links are dropped', () => {
  assert.throws(() => parseFeed('<!doctype html><html><body>Blocked</body></html>', read));
  assert.equal(safeUrl('javascript:alert(1)'), ''); assert.equal(safeUrl('http://a.com/x'), 'https://a.com/x');
  assert.equal(parseFeed(rss('<item><title>x</title><link>javascript:alert(1)</link></item>'), read, { now: NOW }).length, 0);
});
test('small helpers', () => {
  assert.equal(seconds('01:02:03'), 3723); assert.equal(seconds('45'), 45); assert.equal(seconds('soon'), 0);
  assert.equal(plain('a&#0;b &#x1F600;'), 'ab 😀'); assert.equal(canonical('https://a.com/p/?utm_x=1#top'), 'https://a.com/p');
  assert.equal(channelId('x "externalId":"UCnC8SAZzQiBGYVSKZ_S3y4Q" y'), 'UCnC8SAZzQiBGYVSKZ_S3y4Q'); assert.equal(channelId('none'), null);
  assert.equal(discoverFeed('<link rel="alternate" type="application/rss+xml" href="/feed.xml">', 'https://a.com/b'), 'https://a.com/feed.xml');
  assert.equal(minutes(125), '2 h 5 min'); assert.equal(clock(3725), '1:02:05');
});
test('the day turns over at 4 am', () => {
  assert.equal(dayKey(new Date(2026, 11, 29, 3, 59).getTime()), '2026-12-28');
  assert.equal(dayKey(new Date(2026, 11, 29, 4, 1).getTime()), '2026-12-29');
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28'); assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
});
test('classifier moves off the source prior when the title is clear', () => {
  assert.equal(classify('How RBI sets interest rates and inflation', '', ['business'])[0], 'finance');
  assert.equal(classify('A quiet week', '', ['business', 'india'])[0], 'business');
  assert.ok(classify('Building RAG agents with LLMs', '', ['systems']).includes('ai'));
  assert.ok(!classify('Email said rain', '', ['india']).includes('ai'));
});

// ---- ranking
const SRC = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
export function world(now, seed = 1) {
  const r = rng(seed), out = [];
  for (const s of SOURCES) for (let k = 0; k < 12; k++) out.push({
    id: `${s.id}-${k}`, src: s.id, kind: s.kind, title: `${s.id} number${k} subject${Math.floor(r() * 400)} theme${Math.floor(r() * 400)}`, by: s.name, url: 'https://x', topics: s.topics,
    date: now - r() * Math.min(200, s.life * 3) * DAY, mins: Math.max(3, s.mins * (0.6 + r() * 0.8)), exact: true,
  });
  return [...out, ...LIBRARY];
}
const prefs = { topics: ['ai', 'product', 'finance', 'self'], minutes: 30, seed: 'a' }, model = { topics: {}, sources: {} };
const base = { items: world(NOW), sources: SRC, prefs, model, now: NOW };
const byId = Object.fromEntries(base.items.map((i) => [i.id, i]));

test('sitting: stable within a day, changes across days', () => {
  assert.deepEqual(compose(base).ids, compose(base).ids);
  assert.notDeepEqual(compose(base).ids, compose({ ...base, now: NOW + DAY }).ids);
});
test('sitting: never empty, within time, chosen subjects only, no source twice, across many people', () => {
  for (const budget of [10, 15, 20, 30, 45, 60, 90]) for (let u = 0; u < 60; u++) {
    const r = rng(u * 97 + budget), topics = TOPICS.map((t) => t.id).filter(() => r() < 0.45); if (!topics.length) topics.push('ai');
    const p = compose({ ...base, prefs: { topics, minutes: budget, seed: 'u' + u }, now: NOW + u * DAY });
    assert.ok(p.ids.length >= 1, `empty for ${topics} at ${budget}`);
    assert.ok(p.minutes <= budget * 1.1 + 3, `${p.minutes} > ${budget}`);
    assert.equal(new Set(p.ids).size, p.ids.length);
    const srcs = p.ids.map((i) => byId[i].src).filter((s) => s !== 'library'); assert.equal(new Set(srcs).size, srcs.length);
    for (const i of p.ids) assert.ok(byId[i].topics.some((t) => topics.includes(t)));
    for (const x of p.picks) assert.ok(x.why && !/undefined|NaN/.test(x.why));
  }
});
test('works from the built-in library alone, before any sync', () => {
  for (const t of TOPICS.filter((t) => t.id !== 'india')) assert.ok(compose({ ...base, items: LIBRARY, prefs: { ...prefs, topics: [t.id] } }).ids.length, t.id);
});
test('finished and rejected pieces never come back', () => {
  const first = compose(base).ids, recs = Object.fromEntries(first.map((i, n) => [i, { st: n % 2 ? 'done' : 'skip', t: NOW }]));
  const next = compose({ ...base, recs }).ids; assert.ok(!next.some((i) => first.includes(i)));
});
test('unfinished work returns with its reason', () => {
  const it = base.items.find((i) => i.src === 'lennyread');
  const p = compose({ ...base, recs: { [it.id]: { st: 'open', t: NOW - DAY, pct: 0.5 } } });
  assert.ok(p.ids.includes(it.id)); assert.match(p.picks.find((x) => x.id === it.id).why, /50% through/);
});
test('learning: rejecting a source sinks it, finishing lifts it', () => {
  const it = base.items.find((i) => i.src === 'mollick'); let bad = model, good = model;
  for (let k = 0; k < 6; k++) { bad = learnFrom(bad, it, 'skip', NOW); good = learnFrom(good, it, 'done', NOW); }
  const freq = (m) => { let n = 0; for (let u = 0; u < 150; u++) if (compose({ ...base, model: m, prefs: { ...prefs, topics: ['ai'], seed: 's' + u } }).ids.some((i) => byId[i].src === 'mollick')) n++; return n; };
  const b = freq(bad), n = freq(model), g = freq(good); assert.ok(b < n && n < g, `${b} ${n} ${g}`);
});
test('opening something teaches nothing', () => { assert.deepEqual(learnFrom(model, base.items[0], 'open', NOW).topics, model.topics); });
test('clickbait is marked down; plain titles are not', () => {
  assert.ok(bait('SHOCKING TRUTH ABOUT STOCKS EXPOSED!!') > 0.5); assert.equal(bait('How UPI settles a payment'), 0); assert.equal(bait('RBI and SEBI: who does what?'), 0);
});
test('beta sampler has the right mean', () => { const r = rng(5); let s = 0; for (let i = 0; i < 20000; i++) s += beta(4, 1.6, r); assert.ok(Math.abs(s / 20000 - 4 / 5.6) < 0.01); });
test('browse keeps everything and does not let one source flood the top', () => {
  const b = browse(base.items, base); assert.equal(b.length, base.items.length);
  assert.ok(new Set(b.slice(0, 20).filter((i) => i.src !== 'library').map((i) => i.src)).size >= 6);
});

// ---- progress
test('recall: gaps grow, forgetting starts again', () => {
  let n = newNote('n', LIBRARY[0], ' hi ', NOW); assert.equal(n.text, 'hi'); assert.equal(due([n], NOW).length, 0); assert.equal(due([n], NOW + DAY).length, 1);
  n = review(n, true, NOW + DAY); assert.equal(Math.round((n.due - NOW) / DAY), 4); n = review(n, false, NOW + 5 * DAY); assert.equal(n.box, 0);
});
test('streak: today never breaks it, one rest day a week is free, two are not', () => {
  const T = dayKey(NOW), d = (...a) => Object.fromEntries(a.map((n) => [shiftDay(T, -n), { done: 1 }]));
  assert.equal(streak({}, NOW), 0); assert.equal(streak(d(0), NOW), 1); assert.equal(streak(d(1, 2), NOW), 2);
  assert.equal(streak(d(0, 1, 3, 4), NOW), 4); assert.equal(streak(d(0, 1, 4), NOW), 2); assert.equal(streak(d(0, 2, 4, 5), NOW), 2);
});

// ---- sync
const ok = (text, x) => ({ status: 200, text, ...x });
const FEED = rss('<item><title>One</title><link>https://x.com/1</link></item>');
test('sync: YouTube asks for the no-Shorts list first, then falls back', async () => {
  const asked = []; const yt = `<feed><entry><yt:videoId>aircAruvnKk</yt:videoId><title>T</title><link href="https://www.youtube.com/watch?v=aircAruvnKk"/></entry></feed>`;
  const c = await syncSource(vid, null, async (u) => { asked.push(u); return /playlist_id/.test(u) ? { status: 404, text: '' } : ok(yt); }, { now: NOW });
  assert.match(asked[0], /playlist_id=UULF/); assert.match(c.good, /channel_id=/); assert.equal(c.items.length, 1); assert.equal(c.err, null);
});
test('sync: resolves a handle once', async () => {
  const asked = []; const net = async (u) => { asked.push(u); return u.includes('/@') ? ok(`"externalId":"UC${'b'.repeat(22)}"`) : ok(`<feed><entry><yt:videoId>aircAruvnKk</yt:videoId><title>T</title><link href="https://www.youtube.com/watch?v=aircAruvnKk"/></entry></feed>`); };
  const c = await syncSource({ ...vid, yt: '@h' }, null, net, { now: NOW }); await syncSource({ ...vid, yt: '@h' }, c, net, { now: NOW, force: true });
  assert.equal(asked.filter((u) => u.includes('/@')).length, 1);
});
test('sync: moved podcast is found through Apple; failure keeps old items', async () => {
  const s = { ...pod, feed: 'https://old.com/f', apple: 1 }, f = rss('<item><title>E</title><enclosure url="https://a.com/1.mp3" type="audio/mpeg"/></item>');
  const c = await syncSource(s, null, async (u) => (u.includes('old') ? { status: 410, text: '' } : u.includes('itunes') ? ok('{"results":[{"feedUrl":"https://new.com/f"}]}') : ok(f)), { now: NOW });
  assert.equal(c.good, 'https://new.com/f');
  const d = await syncSource(s, c, async () => ({ status: 500, text: '' }), { now: NOW + DAY }); assert.equal(d.items.length, 1); assert.equal(d.err, 'http-500');
  assert.equal(d.ok, NOW);
});
test('sync: not-modified and fresh caches cost nothing', async () => {
  const c = await syncSource(read, null, async () => ok(FEED, { etag: 'z' }), { now: NOW }); let n = 0;
  assert.equal((await syncSource(read, { ...c, tag: 1 }, async () => { n++; }, { now: NOW + 1000 })).tag, 1);
  const d = await syncSource(read, c, async (u, o) => { assert.equal(o.etag, 'z'); return { notModified: true }; }, { now: NOW + DAY }); assert.equal(d.items.length, 1); assert.equal(n, 0);
});
test('sync: stops asking when offline', async () => { let n = 0; const r = await syncAll(SOURCES, () => null, async () => { n++; return { status: 0, text: '' }; }, () => {}, { now: NOW }); assert.ok(r.offline); assert.ok(n < 20); });
test('add a source: feed page, Substack, Spotify, nonsense', async () => {
  const s = await identify('blog.com', async (u) => ok(u.endsWith('/feed') ? FEED : '<link type="application/rss+xml" href="/feed">')); assert.equal(s.feed, 'https://blog.com/feed'); assert.equal(s.name, 'X');
  await assert.rejects(identify('https://open.spotify.com/show/1', async () => ok('')), { code: 'spotify' }); await assert.rejects(identify('hello', async () => ok('')), { code: 'bad-address' });
});

test('catalogue is well formed', () => {
  const ids = new Set(LIBRARY.map((i) => i.id)), tp = new Set(TOPICS.map((t) => t.id));
  assert.equal(ids.size, LIBRARY.length); assert.equal(new Set(SOURCES.map((s) => s.id)).size, SOURCES.length);
  for (const t of TRACKS) { assert.ok(tp.has(t.topic)); for (const s of t.steps) assert.ok(ids.has(s), s); }
  for (const s of SOURCES) { assert.ok(s.feed || s.yt || s.apple, s.id); assert.ok(!s.feed || s.feed.startsWith('https://')); assert.ok(s.q > 0 && s.q < 1); }
  for (const i of LIBRARY) { assert.ok(i.url.startsWith('https://')); if (i.yt) assert.match(i.yt, /^[\w-]{11}$/); }
});

// ---- reminders
import { schedule, messageAt, dayEnds, nextSunday, add, DEFAULTS } from '../../web/src/core/notify.js';
const T = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(); // 29 Dec 2026 is a Tuesday
const P = { minutes: 30, notify: { ...DEFAULTS, daily: [21, 30] } }, LEFT = [{ title: 'Caching strategies', by: 'AlgoMaster', cost: 9 }, { title: 'B', by: 'C', cost: 20 }];
test('reminder names the next piece, and is silent once the set is finished', () => {
  const s = schedule({ prefs: P, left: LEFT, planned: true, streak: 4, now: T(29, 9) });
  assert.equal(messageAt(s, 'daily', T(29, 21, 30)).title, 'Caching strategies'); assert.match(messageAt(s, 'daily', T(29, 21, 30)).text, /2 pieces today, 29 min/);
  assert.match(messageAt(s, 'follow', T(29, 22, 30)).text, /4 days/);
  const f = schedule({ prefs: P, left: [], planned: true, now: T(29, 20) });
  assert.equal(messageAt(f, 'daily', T(29, 21, 30)), null); assert.equal(messageAt(f, 'follow', T(29, 22, 30)), null); assert.equal(f.finished, true);
  assert.equal(messageAt(f, 'daily', T(30, 21, 30)).title, 'Today’s set is ready'); // tomorrow, app never opened
});
test('reminder goes quiet after two weeks away', () => { const s = schedule({ prefs: P, left: LEFT, planned: true, now: T(1, 9) }); assert.ok(messageAt(s, 'daily', T(14, 21, 30))); assert.equal(messageAt(s, 'daily', T(16, 21, 30)), null); });
test('follow-up past midnight lands on the next weekday', () => { const s = schedule({ prefs: { ...P, notify: { ...P.notify, daily: [23, 30], days: [6] } }, now: T(29, 9) }); const a = s.alarms.find((x) => x.kind === 'follow'); assert.deepEqual([a.h, a.m, a.days], [0, 30, [0]]); assert.deepEqual(add([23, 30], 60), [0, 30]); });
test('recall speaks only from the day a note is due', () => { const n = { title: 'X', due: T(31, 20) }, s = schedule({ prefs: P, notes: [n], now: T(29, 9) }); assert.equal(messageAt(s, 'recall', T(30, 9)), null); assert.ok(messageAt(s, 'recall', T(31, 9))); });
test('weekly summary counts this week only and is silent for an empty one', () => {
  const now = T(29, 12), days = { [dayKey(now)]: { done: 2, mins: 30 }, [dayKey(now - 6 * DAY)]: { done: 9, mins: 99 } }; assert.match(messageAt(schedule({ prefs: P, days, now }), 'weekly', nextSunday(now)).title, /^2 pieces/);
  assert.equal(messageAt(schedule({ prefs: P, days: {}, now }), 'weekly', nextSunday(now)), null);
});
test('everything off sets no alarms', () => assert.equal(schedule({ prefs: { minutes: 30, notify: { daily: null, recall: false, weekly: false } }, now: NOW }).alarms.length, 0));
test('day boundary', () => { assert.equal(dayEnds(T(29, 2)), T(29, 4)); assert.equal(dayEnds(T(29, 9)), T(30, 4)); });
