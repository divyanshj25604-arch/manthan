/** One podcast at a time. Lives outside the interface so nothing on screen can interrupt it. */
import { native } from './native.js';
import * as store from './store.js';
const el = new Audio(); el.preload = 'metadata';
export const now = { it: null, playing: false, pos: 0, dur: 0, wait: false, error: false, ended: false };
let last = 0, heard = 0, saved = 0; const subs = new Set();
export const onAudio = (f) => { subs.add(f); return () => subs.delete(f); };
const tell = () => subs.forEach((f) => f());
const push = (s) => now.it && native.player(s, now.it.title, now.it.by, now.pos, now.dur);
export function keep() { if (now.it && now.dur && !now.ended) { store.position(now.it, now.pos, now.dur, heard); heard = 0; saved = Date.now(); } }

export function play(it) {
  if (now.it?.id !== it.id) {
    keep(); const r = store.rec(it.id);
    Object.assign(now, { it, pos: r?.st === 'done' ? 0 : r?.pos || 0, dur: r?.dur || it.mins * 60, error: false, ended: false, wait: true });
    heard = 0; store.opened(it); el.src = it.audio;
    const at = now.pos; el.addEventListener('loadedmetadata', () => { if (at > 5 && at < el.duration - 10) el.currentTime = at; }, { once: true });
  }
  if (now.error) { now.error = false; const at = now.pos; el.load(); el.addEventListener('loadedmetadata', () => { el.currentTime = at; }, { once: true }); }
  el.playbackRate = el.defaultPlaybackRate = store.get().prefs.rate || 1;
  el.play().catch((e) => { if (e.name !== 'AbortError') { now.playing = false; now.wait = false; if (e.name !== 'NotAllowedError') now.error = true; tell(); } });
  tell();
}
export const pause = () => el.pause();
export const toggle = () => (now.playing ? pause() : now.it && play(now.it));
export function seek(s) { if (!now.it) return; s = Math.max(0, Math.min(s, (now.dur || 1) - 1)); el.currentTime = s; now.pos = last = s; push(now.playing ? 'play' : 'pause'); tell(); }
export const skip = (d) => seek(now.pos + d);
export function rate(r) { store.setPrefs({ rate: r }); el.playbackRate = el.defaultPlaybackRate = r; tell(); }
export function stop() { keep(); now.it = null; now.playing = false; el.pause(); el.removeAttribute('src'); el.load(); native.player('stop'); tell(); }

el.addEventListener('timeupdate', () => {
  if (!now.it) return; const t = el.currentTime, d = t - last;
  if (now.playing && d > 0 && d < 5) heard += d; last = now.pos = t; now.wait = false;
  if (Date.now() - saved > 10000) keep(); tell();
});
el.addEventListener('durationchange', () => { if (now.it && Number.isFinite(el.duration)) { now.dur = el.duration; if (now.playing) push('play'); tell(); } });
el.addEventListener('playing', () => { if (!now.it) return; last = el.currentTime; now.playing = true; now.wait = false; now.error = false; push('play'); tell(); });
el.addEventListener('waiting', () => { now.wait = true; tell(); });
el.addEventListener('pause', () => { if (!now.it) return; now.playing = false; now.wait = false; keep(); if (!el.ended) push('pause'); tell(); });
el.addEventListener('error', () => { if (now.it && el.getAttribute('src')) { now.error = true; now.playing = false; now.wait = false; push('pause'); tell(); } });
el.addEventListener('ended', () => { const it = now.it; if (!it) return; keep(); now.ended = true; now.playing = false; store.finish(it); native.player('stop'); now.it = null; tell(); globalThis.__finished?.(it); });
globalThis.__player = (c) => { if (c === 'play') { if (now.it) play(now.it); } else if (c === 'pause') pause(); else if (c === 'back') skip(-15); else if (c === 'forward') skip(30); else if (c.startsWith('seek:')) seek(+c.slice(5)); };
