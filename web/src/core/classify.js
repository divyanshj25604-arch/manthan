import { TOPICS } from '../data/topics.js';
const RX = TOPICS.map((t) => [t.id, new RegExp(`(?<![\\w-])(?:${t.words})(?![\\w-])`, 'gi')]);
/**
 * Topics for one piece, strongest first. The source's own topics are the prior;
 * words in the title move it, words in the summary move it a little.
 */
export function classify(title, text, prior) {
  const s = {};
  prior.forEach((t, i) => { s[t] = 1.5 - i * 0.45; });
  for (const [id, rx] of RX) {
    const uniq = (x) => new Set((x.match(rx) || []).map((w) => w.toLowerCase())).size;
    const n = Math.min(2, uniq(title)) * 0.85 + Math.min(3, uniq(text.slice(0, 400))) * 0.2;
    if (n) s[id] = (s[id] || 0) + n;
  }
  return Object.entries(s).filter(([, x]) => x >= 0.8).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
}
