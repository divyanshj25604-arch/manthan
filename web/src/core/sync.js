import { parseFeed, channelId, discoverFeed, safeUrl } from './parse.js';

const FRESH_FOR = 3 * 36e5;
export class SyncError extends Error { constructor(code) { super(code); this.code = code; } }

async function get(net, url, opt) {
  const r = await net(url, opt);
  if (r.notModified) return r;
  if (r.status < 200 || r.status > 299) throw new SyncError(r.status === 0 ? 'offline' : 'http-' + r.status);
  return r;
}
/** Addresses to try, in order. The first that gives a readable feed is remembered. */
async function* addresses(src, cache, net) {
  if (cache.good) yield cache.good;
  if (src.yt) {
    let id = src.yt.startsWith('UC') ? src.yt : cache.channel;
    if (!id) {
      id = channelId((await get(net, 'https://www.youtube.com/' + src.yt, {})).text);
      if (!id) throw new SyncError('no-channel');
      cache.channel = id;
    }
    // The UULF playlist is the channel's uploads without Shorts.
    yield 'https://www.youtube.com/feeds/videos.xml?playlist_id=UULF' + id.slice(2);
    yield 'https://www.youtube.com/feeds/videos.xml?channel_id=' + id;
  }
  if (src.feed) yield src.feed;
  if (src.apple) {
    const j = JSON.parse((await get(net, 'https://itunes.apple.com/lookup?id=' + src.apple, {})).text);
    const f = safeUrl(j.results?.[0]?.feedUrl || '');
    if (f) yield f;
  }
}
/** Refresh one source. Always resolves; old items are kept when anything fails. */
export async function syncSource(src, old, net, { now = Date.now(), force = false } = {}) {
  const c = { items: [], ...old };
  if (!force && c.t && now - c.t < (c.err ? FRESH_FOR / 6 : FRESH_FOR)) return c;
  let err = null; const tried = new Set();
  try {
    for await (const url of addresses(src, c, net)) {
      if (tried.has(url)) continue;
      tried.add(url);
      try {
        const same = url === c.good && c.items.length;
        const r = await get(net, url, same ? { etag: c.etag, since: c.mod } : {});
        if (r.notModified) return { ...c, t: now, err: null };
        const items = parseFeed(r.text, { ...src, feed: src.feed || url }, { now });
        if (!items.length) { err = err || 'empty'; continue; }
        return { ...c, items, good: url, etag: r.etag || null, mod: r.modified || null, t: now, ok: now, err: null };
      } catch (e) {
        if (e.code === 'offline') throw e;
        err = err || e.code || e.message;
      }
    }
  } catch (e) { err = e.code || e.message || 'failed'; }
  return { ...c, t: now, err: err || 'no-address' };
}
export async function syncAll(list, cacheOf, net, onOne, { force = false, width = 6, now } = {}) {
  const queue = [...list]; let offline = 0, reached = 0;
  await Promise.all(Array.from({ length: width }, async () => {
    while (queue.length) {
      const s = queue.shift();
      if (offline >= 4) return; // no connection: stop asking
      const c = await syncSource(s, cacheOf(s.id), net, { force, now });
      if (c.err === 'offline') offline++; else { offline = 0; reached++; }
      onOne(s, c);
    }
  }));
  return { offline: !reached && list.length > 0 };
}
/** Turn whatever the person pasted into a source. */
export async function identify(input, net) {
  let t = input.trim();
  if (/^@[\w.-]+$/.test(t)) t = 'https://www.youtube.com/' + t;
  if (!/^https?:/i.test(t)) t = 'https://' + t;
  const url = safeUrl(t);
  if (!url || !new URL(url).hostname.includes('.')) throw new SyncError('bad-address');
  const u = new URL(url), id = 'my-' + Date.now().toString(36);
  const base = { id, topics: ['self'], q: 0.85, life: 30, mine: true, note: 'Added by you' };
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) {
    const cid = (u.pathname.match(/^\/channel\/(UC[\w-]{22})/) || [])[1] || channelId((await get(net, url, {})).text);
    if (!cid) throw new SyncError('no-channel');
    const xml = (await get(net, 'https://www.youtube.com/feeds/videos.xml?channel_id=' + cid, {})).text;
    return { ...base, kind: 'video', mins: 20, yt: cid, name: name(xml) };
  }
  const ap = /podcasts\.apple\.com$/.test(u.hostname) && u.pathname.match(/id(\d+)/);
  if (ap) {
    const j = JSON.parse((await get(net, 'https://itunes.apple.com/lookup?id=' + ap[1], {})).text).results?.[0];
    if (!j?.feedUrl) throw new SyncError('not-a-feed');
    return { ...base, kind: 'audio', mins: 45, apple: +ap[1], feed: safeUrl(j.feedUrl), name: j.collectionName };
  }
  if (/spotify\.com$/.test(u.hostname)) throw new SyncError('spotify');
  let feed = url, body = (await get(net, url, {})).text;
  if (!/<(rss|feed|rdf:RDF)\b/i.test(body.slice(0, 5000))) {
    feed = discoverFeed(body, url) || (/substack\.com$/.test(u.hostname) ? u.origin + '/feed' : '');
    if (!feed) throw new SyncError('not-a-feed');
    body = (await get(net, feed, {})).text;
  }
  const kind = (body.match(/<enclosure\b[^>]*audio\//gi) || []).length > 1 ? 'audio' : 'read';
  const s = { ...base, kind, mins: kind === 'audio' ? 45 : 8, feed, name: name(body) || u.hostname };
  if (!parseFeed(body, s).length) throw new SyncError('empty');
  return s;
}
function name(xml) {
  const head = xml.split(/<(?:item|entry)\b/i)[0];
  const m = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/<[^>]*>/g, '').trim().slice(0, 60) : '';
}
