/**
 * All movement in the app. Rules: only transform and opacity move, so the phone's GPU does the work;
 * nothing blocks a tap; everything is skipped when the person asked Android for less motion.
 */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(.2,.9,.3,1)', POP = 'cubic-bezier(.3,1.5,.5,1)';
const run = (el, frames, opt) => (el && !calm() ? el.animate(frames, { easing: OUT, fill: 'backwards', ...opt }) : null);

/** Rows arrive one after another. Only those on the first screen; the rest are simply there. */
export function cascade(root, selector, from = 0) {
  if (!root || calm()) return;
  let k = 0;
  for (const el of root.querySelectorAll(selector)) {
    if (k > 7 || el.getBoundingClientRect().top > innerHeight) break;
    run(el, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: from + k++ * 38 });
  }
}
export const slideTab = (el, dir) => run(el, [{ opacity: 0, transform: `translateX(${dir * 30}px)` }, { opacity: 1, transform: 'none' }], { duration: 240 });

/** The picture flies from the list into the sheet. */
let from = null;
export function lift(el) { const p = el?.querySelector?.('.pic') || el; const r = p?.getBoundingClientRect?.(); from = r && r.width ? { r, copy: p.cloneNode(true), t: performance.now() } : null; }
export function land(target) {
  const f = from; from = null;
  if (!f || !target || calm() || performance.now() - f.t > 600) return;
  const box = target.getBoundingClientRect(); if (!box.width) return;
  const clone = f.copy; clone.className = target.className; // the list's picture, which has already loaded
  Object.assign(clone.style, { position: 'fixed', left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px', maxHeight: 'none', aspectRatio: 'auto', margin: 0, zIndex: 40, transformOrigin: '0 0', pointerEvents: 'none', willChange: 'transform' });
  clone.setAttribute('aria-hidden', 'true'); document.body.append(clone); target.style.visibility = 'hidden';
  const end = () => { clone.remove(); target.style.visibility = ''; };
  const a = clone.animate([{ transform: `translate(${f.r.left - box.left}px,${f.r.top - box.top}px) scale(${f.r.width / box.width},${f.r.height / box.height})` }, { transform: 'none' }], { duration: 380, easing: OUT });
  a.onfinish = a.oncancel = end; setTimeout(end, 700);
}

/** Drops thrown from the churn when something is finished. */
export function burst(at, big = false) {
  if (calm()) return;
  const r = at?.getBoundingClientRect?.(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 3, n = big ? 34 : 14, C = ['#ff5c34', '#e9f056', '#d7efff', '#aeb8a0', '#351e28'];
  const box = document.createElement('div'); box.className = 'burst'; box.setAttribute('aria-hidden', 'true');
  let left = n; const done = () => { if (--left <= 0) box.remove(); };
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'), a = (i / n) * 2 * Math.PI + Math.random() * 0.5, far = (big ? 110 : 64) + Math.random() * (big ? 170 : 60), dx = Math.cos(a) * far, dy = Math.sin(a) * far, s = 0.6 + Math.random() * (big ? 1.3 : 0.8), rot = (a * 180) / Math.PI - 45;
    d.style.cssText = `left:${x}px;top:${y}px;background:${C[i % 5]}`; box.append(d);
    d.animate([{ transform: `translate(-50%,-50%) rotate(${rot}deg) scale(0)`, opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(${rot}deg) scale(${s})`, opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: `translate(calc(-50% + ${dx * 1.1}px),calc(-50% + ${dy + (big ? 260 : 90)}px)) rotate(${rot + 40}deg) scale(${s * 0.4})`, opacity: 0 }], { duration: (big ? 1300 : 800) + Math.random() * 300, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' }).onfinish = done;
  }
  document.body.append(box); setTimeout(() => box.remove(), 2200);
}
export const pop = (el) => run(el, [{ transform: 'scale(.5)' }, { transform: 'none' }], { duration: 420, easing: POP });
export const leaveLeft = (el) => (el && !calm() ? el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-60%) rotate(-5deg)', opacity: 0 }], { duration: 190, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }).finished.catch(() => {}) : Promise.resolve());
export const enterRight = (el) => run(el, [{ opacity: 0, transform: 'translateX(70px) rotate(3deg)' }, { opacity: 1, transform: 'none' }], { duration: 380 });
/** Numbers roll to their new value instead of jumping. */
export function roll(el, a, b) {
  if (!el) return; if (calm() || a === b) { el.textContent = b; return; }
  const t0 = performance.now(), id = (el._roll = (el._roll || 0) + 1);
  const step = (t) => { if (el._roll !== id || !el.isConnected) return; const p = Math.min(1, Math.max(0, (t - t0) / 600)) /* a frame can be stamped before the click that caused it */; el.textContent = Math.round(a + (b - a) * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); setTimeout(() => { if (el._roll === id) el.textContent = b; }, 750);
}
