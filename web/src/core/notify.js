/**
 * What Android should say, and when. Worked out here, where it can be tested, and handed over as
 * plain data: times to wake, and for each kind of notification the messages with the window of time
 * in which each is true. If no message is true when the phone wakes, it stays silent.
 */
import { DAY, dayKey, minutes } from './util.js';
export const EVERY = [0, 1, 2, 3, 4, 5, 6];
export const DEFAULTS = { daily: null, days: EVERY, follow: true, recall: true, weekly: true };
const HOUR = 36e5, QUIET_AFTER = 14 * DAY;

/** Next 4 am: the moment today's list stops being today's. */
export function dayEnds(now) { const d = new Date(now); if (d.getHours() >= 4) d.setDate(d.getDate() + 1); d.setHours(4, 0, 0, 0); return d.getTime(); }
export const add = ([h, m], mins) => { const t = (h * 60 + m + mins) % 1440; return [Math.floor(t / 60), t % 60]; };
const cut = (s, n = 70) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

export function schedule({ prefs, left = [], planned = false, streak = 0, notes = [], days = {}, now = Date.now() }) {
  const p = { ...DEFAULTS, ...prefs.notify }, end = dayEnds(now), alarms = [], say = {};
  const at = (kind, [h, m], on) => alarms.push({ kind, h, m, days: on });
  if (p.daily && p.days.length) {
    const quiet = now + QUIET_AFTER, mins = left.reduce((a, x) => a + x.cost, 0), n = left[0];
    at('daily', p.daily, p.days);
    say.daily = [
      ...(planned && !left.length ? [] : [{ from: 0, to: end, title: n ? cut(n.title) : 'Today’s set is ready', text: n ? `${n.by}, ${n.cost} min. ${left.length > 1 ? `${left.length} pieces today, ${minutes(mins)}, then it ends.` : 'The last one, then it ends.'}` : `${minutes(prefs.minutes)} of good things, then it ends.` }]),
      { from: end, to: quiet, title: 'Today’s set is ready', text: `${minutes(prefs.minutes)} of good things, then it ends.` },
    ];
    if (p.follow) {
      const f = add(p.daily, 60);
      at('follow', f, f[0] < p.daily[0] ? p.days.map((d) => (d + 1) % 7) : p.days);
      say.follow = planned && !left.length ? [] : [{ from: 0, to: end, title: n && left.length === 1 ? 'One piece left today' : 'Still time for today’s set', text: `${n ? `${cut(n.title, 50)}, ${n.cost} min. ` : 'Even the short one counts. '}${streak > 1 ? `It keeps your ${streak} days going.` : 'One is enough to count the day.'}` }];
    }
  }
  if (p.recall && notes.length) {
    const next = [...notes].sort((a, b) => a.due - b.due)[0], waiting = notes.filter((x) => x.due <= now + 12 * HOUR).length;
    at('recall', [9, 0], EVERY);
    say.recall = [{ from: Math.max(0, dayStart(next.due)), to: Math.max(now, next.due) + QUIET_AFTER, title: 'What did you take from this?', text: `${cut(next.title)}${waiting > 1 ? `, and ${waiting - 1} more to recall` : ''}` }];
  }
  if (p.weekly) {
    let done = 0, mins = 0; const to = nextSunday(now);
    for (let k = 0; k < 7; k++) { const d = days[dayKey(now - k * DAY)]; if (d && now - k * DAY > to - 7 * DAY) { done += d.done; mins += d.mins; } }
    at('weekly', [18, 0], [0]);
    say.weekly = done ? [{ from: 0, to: to + 5 * HOUR, title: `${done} ${done === 1 ? 'piece' : 'pieces'} finished this week`, text: `${mins >= 1 ? `${minutes(mins)} on things you chose. ` : ''}See what you kept.` }] : [];
  }
  return { v: 1, alarms, say, finished: planned && !left.length };
}
function dayStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
/** This coming Sunday at 6 pm. */
export function nextSunday(now) { const d = new Date(now); d.setHours(18, 0, 0, 0); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); if (d.getTime() < now) d.setDate(d.getDate() + 7); return d.getTime(); }
/** Mirrors the choice Android makes, for tests and for the preview in settings. */
export const messageAt = (s, kind, t) => (s.say[kind] || []).find((m) => t >= m.from && t < m.to) || null;
