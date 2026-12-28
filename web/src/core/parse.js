/**
 * Tolerant RSS/Atom reader.
 *
 * Podcast feeds can be tens of megabytes, so the app downloads only the first part of a feed and the
 * XML is usually cut off mid-item. A strict XML parser rejects that. This one reads complete
 * <item>/<entry> blocks and ignores whatever follows the last one.
 */
import { hash, clamp } from './util.js';
import { classify } from './classify.js';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', ndash: '–', mdash: '—', rupee: '₹' };
export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}
const uncdata = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (m, x) => x.replace(/&/g, '&amp;'));
export function plain(s) {
  if (!s) return '';
  // Twice, because feeds often carry escaped HTML that itself holds entities.
  let t = decode(uncdata(s));
  t = t.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ');
  return decode(t).replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}
function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
}
function attr(el, name) {
  const m = el.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? decode(m[1] ?? m[2]).trim() : '';
}
const els = (block, name) => block.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || [];

export function safeUrl(u, base) {
  try {
    const x = new URL(u, base);
    if (x.protocol === 'http:') x.protocol = 'https:';
    return x.protocol === 'https:' ? x.href : '';
  } catch { return ''; }
}
export function seconds(s) {
  s = (s || '').trim();
  if (/^\d+$/.test(s)) return +s;
  if (!/^\d+(:\d{1,2}){1,2}$/.test(s)) return 0;
  return s.split(':').reduce((a, b) => a * 60 + +b, 0);
}
function link(block, base) {
  const atom = els(block, 'link').filter((e) => attr(e, 'href'));
  const alt = atom.find((e) => !attr(e, 'rel') || attr(e, 'rel') === 'alternate');
  if (alt) return safeUrl(attr(alt, 'href'), base);
  const rss = plain(tag(block, 'link'));
  if (rss) return safeUrl(rss, base);
  const guid = plain(tag(block, 'guid'));
  return /^https?:/.test(guid) ? safeUrl(guid, base) : '';
}
/** Drop tracking parameters so the same piece is recognised twice. */
export function canonical(u) {
  try {
    const x = new URL(u);
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$|source$|mc_)/i.test(k)) x.searchParams.delete(k);
    x.hash = '';
    return x.href.replace(/\/$/, '');
  } catch { return u; }
}

const JUNK = /#shorts?\b|\btrailer\b|\bteaser\b|\bpromo\b|\bgiveaway\b|\b(live ?stream|going live)\b|\bcoupon\b|\bsponsored\b|\bpresented by\b.*\bsale\b|\bblack friday\b|\bwe(’|')?re hiring\b|\bopen thread\b/i;
export const isJunk = (title) => JUNK.test(title);

export function parseFeed(xml, source, { now = Date.now(), limit = 25 } = {}) {
  if (!/<(rss|feed|rdf:RDF)\b/i.test(xml.slice(0, 5000))) throw new Error('not-a-feed');
  const blocks = xml.match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) || [];
  const base = source.feed || 'https://www.youtube.com/';
  const channelImg = safeUrl(attr((xml.slice(0, 20000).match(/<itunes:image\b[^>]*>/i) || [''])[0], 'href'), base);
  const out = [], seen = new Set();
  for (const b of blocks) {
    if (out.length >= limit) break;
    const title = plain(tag(b, 'title'));
    if (!title || isJunk(title)) continue;
    const ytId = plain(tag(b, 'yt:videoId'));
    const yt = /^[\w-]{11}$/.test(ytId) ? ytId : null;
    let url = link(b, base);
    if (yt && /\/shorts\//.test(url)) continue;

    const enc = els(b, 'enclosure').find((e) => /^audio\//i.test(attr(e, 'type')) || /\.(mp3|m4a|aac)(\?|$)/i.test(attr(e, 'url')));
    const audio = source.kind === 'audio' && enc ? safeUrl(attr(enc, 'url'), base) : '';
    if (source.kind === 'audio' && !audio) continue;
    if (source.kind === 'video' && !yt) continue;
    if (!url) url = audio;
    if (!url) continue;

    const raw = plain(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date'));
    let date = Date.parse(raw);
    if (!Number.isFinite(date)) date = now - 30 * 864e5; // undated: treat as neither new nor old
    if (date > now + 2 * 864e5) continue; // scheduled or wrong
    date = Math.min(date, now);

    const long = plain(tag(b, 'content:encoded') || tag(b, 'content'));
    const text = plain(tag(b, 'description') || tag(b, 'summary') || tag(b, 'media:description') || tag(b, 'itunes:summary')) || long;
    let mins = source.mins, exact = false;
    const dur = seconds(plain(tag(b, 'itunes:duration')));
    if (source.kind === 'audio' && dur) { mins = dur / 60; exact = true; if (mins < 2.5) continue; }
    if (source.kind === 'read' && long.length > 1500) { mins = clamp(long.split(' ').length / 220, 2, 90); exact = !/subscribe to (read|continue)|read more$/i.test(long.slice(-200)); }

    const key = yt || canonical(url === audio ? audio.split('?')[0] : url);
    // Some podcast feeds give every episode the show's own page as its link.
    const id = hash(source.kind === 'audio' ? audio.split('?')[0] : key).toString(36);
    if (seen.has(id)) continue;
    seen.add(id);
    const thumb = attr(els(b, 'media:thumbnail')[0] || '', 'url') || attr(els(b, 'itunes:image')[0] || '', 'href')
      || attr(els(b, 'media:content').find((e) => /image/i.test(e) || /\.(jpe?g|png|webp)/i.test(e)) || '', 'url')
      || attr(els(b, 'enclosure').find((e) => /image/i.test(attr(e, 'type'))) || '', 'url');
    out.push({
      id, src: source.id, kind: source.kind, title: title.slice(0, 220), by: source.name,
      url, yt, audio: audio || null, date, mins: Math.round(mins * 10) / 10, exact,
      img: yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : thumb ? safeUrl(thumb, base) || null : channelImg || null,
      text: text.slice(0, 260), topics: classify(title, text, source.topics),
    });
  }
  return out;
}
/** Find a channel id in a YouTube page. */
export function channelId(html) {
  const m = html.match(/feeds\/videos\.xml\?channel_id=(UC[\w-]{22})/) || html.match(/"externalId":"(UC[\w-]{22})"/) || html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/);
  return m ? m[1] : null;
}
/** Find the feed a web page announces. */
export function discoverFeed(html, base) {
  for (const e of els(html, 'link')) if (/application\/(rss|atom)\+xml/i.test(attr(e, 'type')) && attr(e, 'href') && !/comments/i.test(attr(e, 'href'))) return safeUrl(attr(e, 'href'), base);
  return '';
}
