import { SOURCES } from './data/sources.js';
import { LIBRARY, TRACKS } from './data/library.js';
import { compose, learnFrom, browse } from './core/rank.js';
import { newNote, review, due, streak } from './core/progress.js';
import { syncAll, syncSource, identify } from './core/sync.js';
import { classify } from './core/classify.js';
import { dayKey, hash, DAY, clamp } from './core/util.js';
import { schedule, DEFAULTS } from './core/notify.js';
import { net, native } from './native.js';

const KEY = 'm.state', FEED = 'm.feed.';
const blank = () => ({
  v: 1, ready: false,
  prefs: { topics: [], minutes: 30, seed: Math.random().toString(36).slice(2, 8), theme: 'auto', notify: { ...DEFAULTS }, rate: 1 },
  off: [], on: [], mine: [], recs: {}, model: { topics: {}, sources: {} }, notes: [], days: {}, topicMins: {}, plan: null,
});

const disk = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) {
    const s = JSON.stringify(v);
    for (let i = 0; i < 3; i++) {
      try { localStorage.setItem(k, s); return true; } catch {
        // Full. Feeds can be fetched again; what the person did cannot. Drop feeds, never state.
        const old = Object.keys(localStorage).filter((x) => x.startsWith(FEED)).sort((a, b) => (disk.get(a)?.t || 0) - (disk.get(b)?.t || 0));
        if (!old.length) return false;
        old.slice(0, Math.ceil(old.length / 3)).forEach((x) => localStorage.removeItem(x));
      }
    }
    return false;
  },
  drop(k) { try { localStorage.removeItem(k); } catch { /* nothing to drop */ } },
};

export function repair(x) { // accept older or hand-edited data without failing
  const b = blank();
  if (!x || typeof x !== 'object' || x.v !== 1) return b;
  const obj = (o) => o && typeof o === 'object' && !Array.isArray(o), s = { ...b, ...x, prefs: { ...b.prefs, ...(obj(x.prefs) ? x.prefs : {}) } };
  for (const k of ['off', 'on', 'mine', 'notes']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['recs', 'days', 'topicMins', 'model']) if (!obj(s[k])) s[k] = b[k];
  if (!obj(s.model.topics)) s.model = { ...s.model, topics: {} };
  if (!obj(s.model.sources)) s.model = { ...s.model, sources: {} };
  const n = obj(s.prefs.notify) ? s.prefs.notify : {}, t = n.daily ?? s.prefs.remind, okTime = Array.isArray(t) && t[0] >= 0 && t[0] < 24 && t[1] >= 0 && t[1] < 60; // `remind` is version 1.0
  s.prefs.notify = { ...DEFAULTS, ...n, daily: okTime ? [t[0], t[1]] : null, days: Array.isArray(n.days) ? n.days.filter((d) => d >= 0 && d < 7) : DEFAULTS.days };
  delete s.prefs.remind;
  if (!Array.isArray(s.prefs.topics)) s.prefs.topics = [];
  s.prefs.minutes = clamp(+s.prefs.minutes || 30, 10, 120);
  if (!s.prefs.topics.length) s.ready = false;
  s.notes = s.notes.filter((n) => obj(n) && typeof n.text === 'string' && Number.isFinite(n.due));
  s.mine = s.mine.filter((m) => obj(m) && m.id && Array.isArray(m.topics) && ['read', 'audio', 'video'].includes(m.kind));
  if (s.plan && !(Array.isArray(s.plan.picks) && obj(s.plan.done))) s.plan = null;
  return s;
}

let state = repair(disk.get(KEY));
const feeds = {}; // source id -> { items, t, err, … }
let index = new Map();
const subs = new Set();
export const status = { syncing: false, done: 0, total: 0, offline: false, composing: false };

export const sources = () => [...SOURCES, ...state.mine];
export const sourceMap = () => Object.fromEntries(sources().map((s) => [s.id, s]));
export const isOn = (s) => (state.off.includes(s.id) ? false : s.on === false ? state.on.includes(s.id) : true);
export const wanted = (s) => isOn(s) && (s.mine || s.topics.some((t) => state.prefs.topics.includes(t)));
export const feedOf = (id) => (feeds[id] ??= disk.get(FEED + id) || {});
export const get = () => state;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

let queued = false, saveTimer = 0, version = 0, lastTell = 0;
/** Tell the interface. While sources stream in, redraws are limited to about eight a second. */
export function changed() {
  version++;
  if (queued) return; queued = true;
  const tell = () => { queued = false; lastTell = Date.now(); subs.forEach((f) => f()); };
  if (status.syncing && Date.now() - lastTell < 120) setTimeout(tell, 120); else queueMicrotask(tell);
}
export function flush() { clearTimeout(saveTimer); saveTimer = 0; disk.set(KEY, state); remindSoon(); }
function set(patch) { state = { ...state, ...patch }; if (!saveTimer) saveTimer = setTimeout(flush, 250); changed(); }
let sent = '';
/** Keep Android's copy of the reminders in step with what is true now. */
export function reminderPlan(now = Date.now()) {
  const p = plan(); // null when today has no list yet
  return schedule({ prefs: state.prefs, planned: !!p?.picks.length, left: remaining().map((x) => { const i = item(x.id); return { title: i?.title || 'Your next piece', by: i?.by || 'Manthan', cost: x.cost }; }), streak: streak(state.days, now), notes: state.notes, days: state.days, now });
}
function remindSoon() { if (!state.ready) return; const p = reminderPlan(), k = JSON.stringify([p.alarms, Object.values(p.say).map((l) => l.map((m) => m.title + m.text)), dayKey()]); if (k !== sent) { sent = k; native.reminders(p); } }
export const setNotify = (p) => setPrefs({ notify: { ...state.prefs.notify, ...p } });
export const setPrefs = (p) => set({ prefs: { ...state.prefs, ...p } });

// ---- items
function reindex() {
  index = new Map(LIBRARY.map((i) => [i.id, i]));
  for (const s of sources()) if (wanted(s)) for (const i of feedOf(s.id).items || []) index.set(i.id, i);
  for (const r of Object.values(state.recs)) if (r.it && !index.has(r.it.id)) index.set(r.it.id, r.it);
}
export const item = (id) => index.get(id) || state.recs[id]?.it || null;
export const rec = (id) => state.recs[id] || null;
const slim = ({ id, src, kind, title, by, url, yt, audio, date, mins, exact, img, topics, evergreen, why, text }) => ({ id, src, kind, title, by, url, yt, audio, date, mins, exact, img, topics, evergreen, why, text });

function setRec(it, patch) {
  const old = state.recs[it.id] || {}, r = { st: 'new', ...old, ...patch, t: Date.now(), it: slim(it) };
  if (r.st === 'done' || r.st === 'skip') { r.it = { ...r.it, text: '' }; }
  const recs = { ...state.recs, [it.id]: r }, keys = Object.keys(recs);
  if (keys.length > 2500) keys.filter((k) => !recs[k].saved && recs[k].st !== 'open').sort((a, b) => recs[a].t - recs[b].t).slice(0, 300).forEach((k) => delete recs[k]);
  set({ recs }); if (!index.has(it.id)) index.set(it.id, it);
}
const teach = (it, kind) => set({ model: learnFrom(state.model, it, kind) });
function credit(it, mins, done = 0) {
  const k = dayKey(), d = state.days[k] || { mins: 0, done: 0 }, t = it.topics[0];
  set({ days: { ...state.days, [k]: { mins: d.mins + mins, done: d.done + done } }, topicMins: { ...state.topicMins, [t]: (state.topicMins[t] || 0) + mins } });
}

// ---- today
export function trackSteps() { // next unfinished step of every track that was started
  const out = [];
  for (const t of TRACKS) {
    if (!t.steps.some((s) => state.recs[s]?.st === 'done')) continue;
    const next = t.steps.find((s) => !['done', 'skip'].includes(state.recs[s]?.st));
    if (next) out.push([next, t.name]);
  }
  return out;
}
function build(opt = {}) {
  reindex();
  return compose({ items: [...index.values()], sources: sourceMap(), prefs: state.prefs, model: state.model, recs: state.recs, tracks: trackSteps(), ...opt });
}
export function plan() { return state.plan?.day === dayKey() ? state.plan : null; }
function remember(picks) { // keep the pieces themselves: a feed may drop them by tomorrow
  const recs = { ...state.recs };
  for (const p of picks) { const it = item(p.id); if (it && !recs[p.id]?.it) recs[p.id] = { st: 'new', t: Date.now(), ...recs[p.id], it: slim(it) }; }
  return recs;
}
export function makePlan({ salt = '' } = {}) {
  const p = build({ salt });
  set({ plan: { day: dayKey(), picks: p.picks.map(({ parts, ...x }) => x), done: {}, round: 1, salt }, recs: remember(p.picks) });
}
export function rebuild() { if (!Object.keys(plan()?.done || {}).length) makePlan({ salt: (state.plan?.salt || '') + 'x' }); }
export function more() { // one extra helping, then the day is over
  const p = plan(); if (!p || p.round > 1) return false;
  const x = build({ budget: Math.min(20, state.prefs.minutes), salt: 'more', exclude: new Set(p.picks.map((q) => q.id)) });
  if (!x.picks.length) return false;
  set({ plan: { ...p, round: 2, picks: [...p.picks, ...x.picks.map(({ parts, ...q }) => q)] }, recs: remember(x.picks) });
  return true;
}
function mark(id, how) { const p = plan(); if (p && p.picks.some((x) => x.id === id) && p.done[id] !== 'done') set({ plan: { ...p, done: { ...p.done, [id]: how } } }); }
export const remaining = () => { const p = plan(); return p ? p.picks.filter((x) => !p.done[x.id]) : []; };

/** Make sure today has a list. Waits a little for new pieces, never long. */
let composing = null;
export function ensureToday(wait = 7000) {
  if (!state.ready || plan()) { if (state.ready) refresh(); return Promise.resolve(); }
  return (composing ??= (async () => {
    status.composing = true; changed();
    try { await Promise.race([refresh(), new Promise((r) => setTimeout(r, wait))]); } finally {
      if (!plan()) makePlan();
      status.composing = false; composing = null; changed();
    }
  })());
}
let syncing = null;
export function refresh(force = false) {
  if (syncing) return syncing;
  return (syncing = (async () => {
    await null; // so `syncing` is set before anything below can clear it
    try {
    const now = Date.now(), list = sources().filter(wanted).sort((a, b) => b.q - a.q).filter((s) => force || !feedOf(s.id).t || now - feedOf(s.id).t > (feedOf(s.id).err ? 30 * 6e4 : 3 * 36e5));
    if (!list.length) return;
    Object.assign(status, { syncing: true, done: 0, total: list.length }); changed();
      const r = await syncAll(list, feedOf, net, (s, c) => { feeds[s.id] = c; disk.set(FEED + s.id, c); status.done++; changed(); }, { force });
      status.offline = r.offline;
    } finally { status.syncing = false; reindex(); changed(); syncing = null; }
  })());
}
export async function retry(s) { const c = await syncSource(s, feedOf(s.id), net, { force: true }); feeds[s.id] = c; disk.set(FEED + s.id, c); reindex(); changed(); return c; }

// ---- actions
export function finishSetup(topics, minutes, daily = null) { set({ ready: true, prefs: { ...state.prefs, topics, minutes, notify: { ...DEFAULTS, daily, ...(daily ? {} : { recall: false, weekly: false }) } }, plan: null }); return ensureToday(14000); }
export function opened(it) { const r = rec(it.id); if (r?.st !== 'done') setRec(it, { st: 'open', opens: (r?.opens || 0) + 1 }); }
export function finish(it) {
  const r = rec(it.id);
  if (r?.st !== 'done') {
    teach(it, 'done');
    credit(it, it.kind === 'audio' || it.kind === 'video' ? 0 : it.mins * (1 - (r?.pct || 0)), 1);
    setRec(it, { st: 'done', saved: false, at: Date.now(), pct: 1 });
  }
  mark(it.id, 'done');
}
export function part(it) { // enough for today; it will come back tomorrow
  if (it.kind === 'course') { credit(it, 15, 1); setRec(it, { st: 'open', sessions: (rec(it.id)?.sessions || 0) + 1 }); } else { credit(it, 0, 1); setRec(it, { st: 'open' }); }
  mark(it.id, 'part');
}
export function skip(it) {
  if (rec(it.id)?.st === 'done') return;
  teach(it, 'skip'); setRec(it, { st: 'skip', saved: false });
  const p = plan(), i = p ? p.picks.findIndex((x) => x.id === it.id) : -1;
  if (i < 0 || p.done[it.id]) return;
  const x = build({ budget: Math.max(8, p.picks[i].cost + 3), salt: 'swap' + it.id, exclude: new Set(p.picks.map((q) => q.id)) }).picks.sort((a, b) => b.cost - a.cost)[0];
  const picks = [...p.picks]; if (x) { const { parts, ...q } = x; picks[i] = q; } else picks.splice(i, 1);
  set({ plan: { ...p, picks }, recs: remember(x ? [x] : []) });
  return !!x;
}
export function unskip(it) { setRec(it, { st: 'new' }); }
export function toggleSave(it) { const on = !rec(it.id)?.saved; setRec(it, { saved: on }); if (on) teach(it, 'save'); return on; }
export function position(it, pos, dur, heard) {
  const r = rec(it.id); if (r?.st === 'done' || !(dur > 0)) return;
  setRec(it, { st: 'open', pos, dur, pct: clamp(pos / dur, 0, 0.99) });
  if (heard > 0) credit(it, heard / 60);
}
export function addNote(it, text) {
  if (!text.trim()) return;
  set({ notes: [newNote(hash(it.id + Date.now() + text).toString(36), it, text), ...state.notes] }); teach(it, 'note');
}
export function dropNote(id) { set({ notes: state.notes.filter((n) => n.id !== id) }); }
export function editNote(id, text) { set({ notes: text.trim() ? state.notes.map((n) => (n.id === id ? { ...n, text: text.trim() } : n)) : state.notes.filter((n) => n.id !== id) }); }
export function reviewed(n, ok) {
  set({ notes: state.notes.map((x) => (x.id === n.id ? review(x, ok) : x)) });
  const it = item(n.item); if (ok && it) teach(it, 'recall');
}
export const dueNotes = () => due(state.notes);
export const streakNow = () => streak(state.days);

export function toggleSource(s) {
  const on = isOn(s), without = (a) => a.filter((x) => x !== s.id);
  set({ off: on ? [...without(state.off), s.id] : without(state.off), on: on ? without(state.on) : [...without(state.on), s.id] });
  reindex(); if (!on) refresh();
}
export function setTopics(topics) { if (!topics.length) return; setPrefs({ topics }); reindex(); refresh(); }
export async function addSource(text, topic) {
  const s = await identify(text, net); s.topics = [topic];
  if (sources().some((x) => (s.feed && x.feed === s.feed) || (s.yt && x.yt === s.yt) || (s.apple && x.apple === s.apple))) throw Object.assign(new Error('have'), { code: 'have' });
  set({ mine: [...state.mine, s] }); await retry(s); return s;
}
export function removeSource(id) { set({ mine: state.mine.filter((s) => s.id !== id) }); delete feeds[id]; disk.drop(FEED + id); reindex(); }

/** Something shared from another app: keep it for a sitting instead of falling into it now. */
export function keepShared(text, subject) {
  const m = text.match(/https?:\/\/[^\s<>"]+/); if (!m) return null;
  let u; try { u = new URL(m[0].replace(/[).,]+$/, '')); } catch { return null; }
  u.protocol = 'https:';
  const h = u.hostname.replace(/^(www|m)\./, ''), v = h === 'youtu.be' ? u.pathname.slice(1, 12) : h === 'youtube.com' ? u.searchParams.get('v') || (u.pathname.match(/^\/live\/([\w-]{11})/) || [])[1] : null;
  if (h === 'youtube.com' && u.pathname.startsWith('/shorts/')) return 'short';
  const yt = /^[\w-]{11}$/.test(v || '') ? v : null;
  const words = (subject || text.replace(m[0], '')).replace(/^(watch|check out|listen to)\s+/i, '').replace(/\s+/g, ' ').replace(/^["“]|["”:]$/g, '').trim();
  const title = (words || `Saved from ${h}`).slice(0, 200), first = state.prefs.topics[0] || 'self';
  const it = { id: 's' + hash(yt || u.href).toString(36), src: 'shared', kind: yt ? 'video' : 'read', title, by: yt ? 'YouTube' : h, url: yt ? 'https://www.youtube.com/watch?v=' + yt : u.href, yt, audio: null, date: Date.now(), mins: yt ? 15 : 8, exact: false, img: yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null, topics: classify(title, '', [first]) };
  setRec(it, { st: 'new', saved: true }); return it;
}

// ---- library
/** Rank the library while the phone is idle, so opening it costs nothing. */
export const warm = () => { if (state.ready && !status.syncing) shelf({ view: 'for' }); };
let shelved = { key: '', list: [] };
export function shelf(f) {
  const key = version + [f.q || '', f.topic || '', f.kind || '', f.view].join('|');
  if (shelved.key !== key) shelved = { key, list: arrange(f) };
  return shelved.list;
}
function arrange({ q = '', topic = '', kind = '', view = 'for' }) {
  let list = [...index.values()];
  if (view === 'saved') list = list.filter((i) => state.recs[i.id]?.saved);
  else if (view === 'done') list = list.filter((i) => state.recs[i.id]?.st === 'done').sort((a, b) => state.recs[b.id].t - state.recs[a.id].t);
  else list = list.filter((i) => !['skip', ...(q ? [] : ['done'])].includes(state.recs[i.id]?.st));
  if (topic) list = list.filter((i) => i.topics.slice(0, 2).includes(topic)); else if (view === 'for' && !q) list = list.filter((i) => i.topics.some((t) => state.prefs.topics.includes(t)));
  if (kind) list = list.filter((i) => i.kind === kind);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) list = list.filter((i) => { const h = (i.title + ' ' + i.by + ' ' + (i.why || '') + ' ' + (i.text || '')).toLowerCase(); return words.every((w) => h.includes(w)); });
  if (view === 'new') return list.filter((i) => i.date).sort((a, b) => b.date - a.date);
  if (view === 'done') return list;
  if (view === 'classic') list = list.filter((i) => i.evergreen);
  const ranked = browse(list, { sources: sourceMap(), prefs: state.prefs, model: state.model, recs: state.recs });
  return ranked;
}

// ---- backup
export const backup = () => JSON.stringify({ app: 'manthan', saved: new Date().toISOString(), state });
export function restore(text) {
  let j; try { j = JSON.parse(text); } catch { return false; }
  if (j?.app !== 'manthan' || j.state?.v !== 1) return false;
  state = repair(j.state); flush(); reindex(); changed(); ensureToday(); return true;
}
export function forget() { set({ model: { topics: {}, sources: {} } }); }
export function eraseAll() { try { Object.keys(localStorage).filter((k) => k.startsWith('m.')).forEach((k) => localStorage.removeItem(k)); } catch { /* private storage */ } for (const k in feeds) delete feeds[k]; state = blank(); native.reminders({ v: 1, alarms: [], say: {}, finished: true }); sent = ''; flush(); reindex(); changed(); }
export const weekAgo = () => Date.now() - 7 * DAY;
reindex();
