import { h, Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';
import { animate } from 'motion/mini';
import { native } from '../native.js';
import { TOPIC } from '../data/topics.js';
import { minutes, ago, hash, rng } from '../core/util.js';
import * as store from '../store.js';
import { calm, roll } from './motion.js';
export { calm };

import brain from 'lucide-static/icons/brain.svg'; import network from 'lucide-static/icons/network.svg'; import box from 'lucide-static/icons/package.svg';
import pen from 'lucide-static/icons/pen-tool.svg'; import chess from 'lucide-static/icons/waypoints.svg'; import store_ from 'lucide-static/icons/store.svg';
import coins from 'lucide-static/icons/indian-rupee.svg'; import news from 'lucide-static/icons/newspaper.svg'; import sprout from 'lucide-static/icons/sprout.svg';
import play from 'lucide-static/icons/play.svg'; import pause from 'lucide-static/icons/pause.svg'; import headphones from 'lucide-static/icons/headphones.svg';
import book from 'lucide-static/icons/book-open.svg'; import course from 'lucide-static/icons/graduation-cap.svg'; import bookmark from 'lucide-static/icons/bookmark.svg';
import check from 'lucide-static/icons/check.svg'; import x from 'lucide-static/icons/x.svg'; import share from 'lucide-static/icons/share-2.svg'; import out from 'lucide-static/icons/external-link.svg';
import search from 'lucide-static/icons/search.svg'; import gear from 'lucide-static/icons/settings.svg'; import today from 'lucide-static/icons/droplet.svg'; import library from 'lucide-static/icons/library.svg';
import route from 'lucide-static/icons/route.svg'; import note from 'lucide-static/icons/notebook-pen.svg'; import back from 'lucide-static/icons/arrow-left.svg'; import down from 'lucide-static/icons/chevron-down.svg';
import rew from 'lucide-static/icons/rotate-ccw.svg'; import fwd from 'lucide-static/icons/rotate-cw.svg'; import trash from 'lucide-static/icons/trash-2.svg'; import plus from 'lucide-static/icons/plus.svg'; import swap from 'lucide-static/icons/refresh-cw.svg'; import lock from 'lucide-static/icons/lock.svg';

const ICONS = { brain, network, box, pen, chess, store: store_, coins, news, sprout, play, pause, headphones, book, course, bookmark, check, x, share, out, search, gear, today, library, route, note, back, down, rew, fwd, trash, plus, swap, lock };
export const html = htm.bind(h);
export { Fragment, useEffect, useLayoutEffect, useRef, useState, animate };
export const Icon = ({ n, size = 22, fill }) => html`<span class=${'ic' + (fill ? ' fill' : '')} style=${{ width: size + 'px', height: size + 'px' }} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n].replace(/<!--[\s\S]*?-->/g, '') }} />`;

export function useStore(subscribe = store.subscribe) { const [, f] = useState(0); useLayoutEffect(() => { const off = subscribe(() => f((n) => n + 1)); f((n) => n + 1); return off; }, []); } // draws once more on subscribing, so a change made in between is not missed

// ---- what is on screen
export const ui = { tab: 'today', layers: [], toast: null };
const subs = new Set(); const tell = () => subs.forEach((f) => f());
export const onUi = (f) => { subs.add(f); return () => subs.delete(f); };
export function go(tab) { if (ui.tab === tab) document.querySelector('main')?.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); ui.tab = tab; ui.layers = []; tell(); }
let uid = 0;
export function push(kind, props = {}) { ui.layers = [...ui.layers.filter((l) => l.kind !== kind || kind === 'topic'), { kind, props, id: ++uid }]; tell(); }
export function pop(kind) { ui.layers = kind ? ui.layers.filter((l) => l.kind !== kind) : ui.layers.slice(0, -1); tell(); }
let tt = 0;
export function toast(text, action, label = 'Undo') { clearTimeout(tt); ui.toast = { text, action, label, id: ++uid }; tt = setTimeout(() => { ui.toast = null; tell(); }, action ? 6000 : 3000); tell(); }
export const closeToast = () => { ui.toast = null; tell(); };

// ---- pieces
export const VERB = { video: 'Watch', audio: 'Listen', read: 'Read', course: 'Study' };
export const KIND = { video: 'Video', audio: 'Podcast', read: 'Article', course: 'Course' };
export const KICON = { video: 'play', audio: 'headphones', read: 'book', course: 'course' };

/** A drawn cover for pieces without a photo: the churn motif, different for every piece, in its subject's colours. */
export function Cover({ it }) {
  const [bg, fg] = TOPIC[it.topics[0]]?.tone || TOPIC.self.tone, r = rng(hash(it.id + it.title)), cx = 30 + r() * 100, cy = 20 + r() * 65, rings = [];
  for (let k = 0; k < 7; k++) { const R = 9 + k * 15, C = 2 * Math.PI * R, on = C * (0.35 + r() * 0.5); rings.push(html`<circle cx=${cx} cy=${cy} r=${R} stroke=${fg} stroke-width="6.5" stroke-linecap="round" fill="none" opacity=${k % 3 === 1 ? 0.38 : 1} stroke-dasharray=${`${on} ${C - on}`} transform=${`rotate(${Math.floor(r() * 360)} ${cx} ${cy})`} />`); }
  return html`<svg class="drawn" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" style=${{ background: bg }} aria-hidden="true">${rings}</svg>`;
}
const broken = new Set(); // addresses that failed, so they are not tried and flashed again
export function Pic({ it, cls = '' }) {
  const [, again] = useState(0), bad = broken.has(it.img);
  return html`<span class=${`pic ${cls} k-${it.kind}${it.img && !bad ? '' : ' nopic'}`}>${it.img && !bad
    ? html`<img src=${it.img} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onLoad=${(e) => e.currentTarget.classList.add("in")} onError=${() => { broken.add(it.img); again((n) => n + 1); }} />`
    : html`<${Cover} it=${it} />`}</span>`;
}
export const length = (it) => (it.kind === 'course' ? 'Self-paced' : (it.exact || it.evergreen ? '' : 'About ') + minutes(it.mins));
export function Meta({ it }) {
  const paid = store.sourceMap()[it.src]?.paid;
  return html`<span class="meta"><${Icon} n=${KICON[it.kind]} size=${15} /><span>${KIND[it.kind]}, ${length(it).toLowerCase()}</span>${it.date && !it.evergreen ? html`<span>${ago(it.date)}</span>` : null}${paid ? html`<span class="paid"><${Icon} n="lock" size=${13} />May need a subscription</span>` : null}</span>`;
}
export function Row({ it, onOpen, why, state, cost }) {
  const r = store.rec(it.id), pct = r?.st === 'open' && r.pct > 0.02 ? r.pct : 0, done = state === 'done' || state === 'part' || (!state && r?.st === 'done');
  return html`<button class=${'row' + (done ? ' done' : '')} onClick=${(e) => onOpen(it, e.currentTarget)}>
    <${Pic} it=${it} />
    <span class="body"><span class="by">${it.by}${cost && it.mins > cost * 1.25 && it.kind !== 'course' ? html`<b> ${cost} min today</b>` : null}</span><span class="title">${it.title}</span>
    ${why ? html`<span class="why">${why}</span>` : html`<${Meta} it=${it} />`}
    ${pct ? html`<span class="bar" role="img" aria-label=${Math.round(pct * 100) + '% done'}><i style=${{ width: pct * 100 + '%' }} /></span>` : null}</span>
    ${done ? html`<span class="tick"><${Icon} n="check" size=${18} /></span>` : r?.saved ? html`<span class="flag"><${Icon} n="bookmark" size=${18} fill /></span>` : null}
  </button>`;
}
export const Chip = ({ on, onClick, children, icon }) => html`<button class=${'chip' + (on ? ' on' : '')} aria-pressed=${!!on} onClick=${() => { native.tap(); onClick(); }}>${icon ? html`<${Icon} n=${icon} size=${18} />` : null}${children}</button>`;
export function Switch({ on, onChange, label }) { return html`<button class=${'switch' + (on ? ' on' : '')} role="switch" aria-checked=${on} aria-label=${label} onClick=${() => { native.tap(); onChange(!on); }}><i /></button>`; }

export function Sheet({ children, onClose, label, tall }) {
  const box = useRef(), veil = useRef(), y0 = useRef(null), gone = useRef(false), dy = useRef(0);
  const close = () => {
    if (gone.current) return; gone.current = true;
    if (calm()) return onClose();
    animate(veil.current, { opacity: 0 }, { duration: 0.18 }); animate(box.current, { transform: 'translateY(100%)' }, { duration: 0.2, ease: [0.4, 0, 1, 1] }).then(onClose, onClose);
  };
  useLayoutEffect(() => { if (!calm()) { animate(veil.current, { opacity: [0, 1] }, { duration: 0.2 }); animate(box.current, { transform: ['translateY(100%)', 'translateY(0)'] }, { duration: 0.34, ease: [0.2, 0.9, 0.3, 1] }); } box.current.focus({ preventScroll: true }); }, []);
  const drag = {
    onPointerDown: (e) => { y0.current = e.clientY; e.currentTarget.setPointerCapture?.(e.pointerId); },
    onPointerMove: (e) => { if (y0.current == null) return; dy.current = Math.max(0, e.clientY - y0.current); box.current.style.transform = `translateY(${dy.current}px)`; },
    onPointerUp: () => { if (y0.current == null) return; y0.current = null; const d = dy.current; dy.current = 0; if (d > 90) close(); else animate(box.current, { transform: 'translateY(0)' }, { duration: 0.2 }); },
  };
  drag.onPointerCancel = drag.onPointerUp;
  return html`<div class="layer"><div class="veil" ref=${veil} onClick=${close} /><section class=${'sheet' + (tall ? ' tall' : '')} ref=${box} role="dialog" aria-modal="true" aria-label=${label} tabindex="-1">
    <div class="grip" ...${drag}><i /></div><div class="scroll">${typeof children === 'function' ? children(close) : children}</div></section></div>`;
}
export function Page({ title, onClose, children, action }) {
  const el = useRef();
  useLayoutEffect(() => { if (!calm()) animate(el.current, { opacity: [0, 1], transform: ['translateX(28px)', 'translateX(0)'] }, { duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }); }, []);
  return html`<div class="layer page" ref=${el} role="dialog" aria-modal="true" aria-label=${title}><header class="bar-top"><button class="icon" aria-label="Back" onClick=${onClose}><${Icon} n="back" /></button><h1>${title}</h1>${action || html`<span class="icon" />`}</header><div class="scroll">${children}</div></div>`;
}

/** A number that rolls when it changes. */
export function Roll({ n }) { const el = useRef(), was = useRef(null); useLayoutEffect(() => { roll(el.current, was.current ?? 0, n); was.current = n; }, [n]); return html`<strong ref=${el} />`; }

/** Signature: the day as a churn. One arc per piece, sized by its minutes, filled as it is finished. */
export function Dial({ picks, done, size = 148, busy, center }) {
  const R = 60, C = 2 * Math.PI * R, gap = picks.length > 1 ? 13 : 0, total = picks.reduce((s, p) => s + Math.max(p.cost, 3), 0) || 1, el = useRef();
  let at = 0;
  const arcs = picks.map((p) => { const len = (Math.max(p.cost, 3) / total) * C, a = { id: p.id, len: Math.max(1, len - gap), at: at + gap / 2, on: !!done[p.id] }; at += len; return a; });
  return html`<div class=${'dial' + (busy ? ' busy' : '')} style=${{ width: size + 'px', height: size + 'px' }} ref=${el}>
    <svg viewBox="0 0 148 148" aria-hidden="true"><g transform="rotate(-90 74 74)">
      ${(busy ? [0, 1, 2].map((i) => ({ id: i, len: C / 3 - 26, at: (i * C) / 3 + 13, on: i === 0 })) : arcs).map((a, i) => html`<${Fragment} key=${a.id}>
        <circle class="track" style=${{ animationDelay: i * 70 + "ms" }} cx="74" cy="74" r=${R} stroke-dasharray=${`${a.len} ${C}`} stroke-dashoffset=${-a.at} />
        <circle class="fillarc" cx="74" cy="74" r=${R} stroke-dasharray=${`${a.on ? a.len : 0} ${C}`} stroke-dashoffset=${-a.at} style=${{ opacity: a.on ? 1 : 0 }} /><//>`)}
    </g></svg><div class="center">${center}</div></div>`;
}
