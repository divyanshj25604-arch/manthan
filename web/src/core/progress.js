import { DAY, dayKey, shiftDay } from './util.js';
const GAPS = [1, 3, 7, 16, 35, 90]; // days between recalls

export function newNote(id, item, text, now = Date.now()) {
  return { id, item: item.id, title: item.title, by: item.by, topic: item.topics[0], url: item.url, text: text.trim(), t: now, box: 0, due: now + GAPS[0] * DAY };
}
export function review(note, remembered, now = Date.now()) {
  const box = remembered ? Math.min(GAPS.length - 1, note.box + 1) : 0;
  return { ...note, box, due: now + GAPS[box] * DAY, seen: now };
}
/** Compared by day, so yesterday evening's note is ready this morning. */
export function due(notes, now = Date.now()) {
  const today = dayKey(now);
  return notes.filter((n) => dayKey(n.due) <= today).sort((a, b) => a.due - b.due);
}
/**
 * Days in a row, with one free rest day in any seven. Losing a long streak to one bad day makes
 * people quit, so a single gap is bridged rather than punished. Today never breaks it.
 */
export function streak(days, now = Date.now()) {
  let k = dayKey(now), n = 0, sinceRest = 7;
  const did = (x) => (days[x]?.done || 0) > 0;
  if (!did(k)) k = shiftDay(k, -1);
  for (let i = 0; i < 4000; i++) {
    if (did(k)) { n++; sinceRest++; } else {
      if (sinceRest < 6 || !did(shiftDay(k, -1))) break;
      sinceRest = 0;
    }
    k = shiftDay(k, -1);
  }
  return n;
}
