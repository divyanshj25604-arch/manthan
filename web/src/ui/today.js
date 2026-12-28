import { html, Icon, useStore, Dial, Row, Pic, Meta, push, toast, VERB, Roll, useEffect, useState, useRef, useLayoutEffect, animate, calm, go } from './bits.js';
import * as store from '../store.js';
import { native } from '../native.js';
import { minutes, dayKey, shiftDay } from '../core/util.js';
import { launch } from './open.js';
import { lift, burst, leaveLeft, enterRight, cascade, pop as bounce } from './motion.js';

function Recall() {
  const [shown, setShown] = useState(false), notes = store.dueNotes(), n = notes[0], left = useRef(3), el = useRef();
  if (!n || left.current <= 0) return null;
  const answer = (ok) => { native.tap(ok); left.current--; setShown(false); store.reviewed(n, ok); if (el.current && !calm()) animate(el.current, { opacity: [0, 1] }, { duration: 0.25 }); };
  return html`<section class="recall" ref=${el}>
    <p class="ask">What did you take from <b>${n.title}</b>?</p>
    ${shown ? html`<blockquote>${n.text}</blockquote><div class="two"><button class="btn quiet" onClick=${() => answer(false)}>I’d forgotten</button><button class="btn" onClick=${() => answer(true)}>I remembered</button></div>`
      : html`<button class="btn quiet" onClick=${() => setShown(true)}>Think, then show my note</button>`}
  </section>`;
}
export function Week() {
  const { days } = store.get(), t = dayKey(), names = 'SMTWTFS';
  return html`<div class="week" role="img" aria-label="Days you finished something this week">${[6, 5, 4, 3, 2, 1, 0].map((n) => { const k = shiftDay(t, -n), [y, m, d] = k.split('-').map(Number), on = days[k]?.done > 0; return html`<span class=${(on ? 'on' : '') + (n ? '' : ' now')}><${Icon} n="today" size=${24} fill=${on} /><small>${names[new Date(y, m - 1, d).getDay()]}</small></span>`; })}</div>`;
}
let partied = '', entered = '';
function Finished({ p }) {
  const el = useRef(), s = store.streakNow(), d = store.get().days[dayKey()] || { mins: 0 }, notes = store.get().notes.filter((n) => dayKey(n.t) === dayKey());
  useLayoutEffect(() => { cascade(el.current, ':scope > *', 120); if (partied !== dayKey() + p.round) { partied = dayKey() + p.round; setTimeout(() => { burst(document.querySelector('.hero-top .dial'), true); native.tap(true); }, 350); } }, []);
  return html`<section class="finished" ref=${el}><h2>That’s everything for today</h2>
    <p>${d.mins >= 1 ? `You spent ${minutes(d.mins)} on things you chose. ` : ''}${s > 1 ? `That makes ${s} days in a row.` : 'Come back tomorrow for a new set.'}</p><${Week} />
    ${notes.length ? html`<div class="kept"><h3>What you kept</h3>${notes.slice(0, 4).map((n) => html`<p key=${n.id}>${n.text}</p>`)}</div>` : null}
    ${p.round === 1 ? html`<button class="btn quiet" onClick=${() => { if (!store.more()) toast('Nothing else fits today. The library is open.'); }}>One more helping, then stop</button>` : html`<p class="small">You’ve had your extra helping. The app has nothing more to push at you today.</p>`}
  </section>`;
}
export function Today() {
  useStore(); const p = store.plan(), st = store.status;
  if (!p) return html`<div class="field first"><div class="hero-top wait"><${Dial} picks=${[]} done=${{}} busy center=${html`<${Icon} n="today" size=${34} fill />`} /><div><h1>Choosing today’s pieces</h1><p>${st.total ? `Read ${st.done} of ${st.total} sources` : 'Opening your library'}</p></div></div></div>`;
  return html`<${Day} p=${p} />`;
}
function Day({ p }) {
  const st = store.status;
  const left = store.remaining(), mins = left.reduce((a, x) => a + x.cost, 0), started = Object.keys(p.done).length, over = p.picks.length > 0 && !left.length, streak = store.streakNow();
  const next = left[0], nextIt = next && store.item(next.id), r = next && store.rec(next.id);
  const root = useRef(), card = useRef(), last = useRef(null), open = (it, el) => { lift(el); push('detail', { id: it.id }); };
  // First arrival cascades; after that only a changed card moves.
  useLayoutEffect(() => { const a = card.current?.getAnimations?.() || []; a.forEach((x) => x.cancel()); if (last.current === null) { if (entered !== p.day + p.salt) { entered = p.day + p.salt; cascade(root.current, '.next > *, .recall, .list > .row', 60); } } else if (next?.id && last.current !== next.id) enterRight(card.current); last.current = next?.id || ''; }, [next?.id]);
  const seen = useRef(streak); useEffect(() => { if (streak > seen.current) bounce(document.querySelector('.streak .ic')); seen.current = streak; }, [streak]);
  return html`<div>
    <div class="field"><div class="top"><span class="logo">Manthan</span><span class="grow" />${streak > 0 ? html`<button class="streak" onClick=${() => go('notebook')} aria-label=${streak + ' days in a row'}><${Icon} n="today" size=${18} fill />${streak}</button>` : null}<button class="icon" aria-label="Settings" onClick=${() => push('settings')}><${Icon} n="gear" /></button></div>
      <div class="hero-top"><${Dial} picks=${p.picks} done=${p.done} center=${over ? html`<${Icon} n="check" size=${44} />` : html`<${Roll} n=${mins} /><small>min left</small>`} />
        <div><h1>${over ? 'Done for today' : started ? `${p.picks.length - left.length} finished, ${left.length} to go` : p.picks.length === 1 ? 'One good thing, then it ends' : `${p.picks.length} good things, then it ends`}</h1>
        ${st.offline ? html`<p>You’re offline. Articles and videos need a connection.</p>` : !over ? html`<p>${started ? 'Pick up where you left off.' : 'Start with the short one.'}</p>` : null}</div></div>
    </div>
    <div class="wrap" ref=${root}>
      ${over ? html`<${Finished} p=${p} />` : null}
      ${nextIt ? html`<article class="next" ref=${card}><button class="cover" onClick=${(e) => open(nextIt, e.currentTarget)} aria-label=${'Details of ' + nextIt.title}><${Pic} it=${nextIt} cls="big" /></button>
        <div class="by">${nextIt.by}</div><h2>${nextIt.title}</h2><p class="why">${next.why}</p><${Meta} it=${nextIt} />
        <div class="acts"><button class="btn big" onClick=${() => launch(nextIt)}><${Icon} n=${nextIt.kind === 'read' ? 'book' : nextIt.kind === 'course' ? 'course' : 'play'} size=${20} />${r?.pos > 20 ? 'Continue' : VERB[nextIt.kind]}${nextIt.kind === 'course' ? '' : `, ${next.cost} min`}</button>
        <button class="btn quiet sq" aria-label="Not for me, swap it" onClick=${async (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; await leaveLeft(card.current); const got = store.skip(nextIt); b.disabled = false; toast(got ? 'Swapped. You’ll see less like that.' : 'Removed. You’ll see less like that.'); }}><${Icon} n="swap" size=${20} /></button></div></article>` : null}
      ${!over ? html`<${Recall} />` : null}
      ${p.picks.length > (nextIt ? 1 : 0) ? html`<div class="list">${left.slice(1).map((x) => { const it = store.item(x.id); return it && html`<${Row} key=${x.id} it=${it} why=${x.why} cost=${x.cost} onOpen=${open} />`; })}
        ${p.picks.filter((x) => p.done[x.id]).map((x) => { const it = store.item(x.id); return it && html`<${Row} key=${x.id} it=${it} state=${p.done[x.id]} why=${p.done[x.id] === 'part' ? 'Today’s part done' : 'Finished'} onOpen=${open} />`; })}</div>` : null}
      ${!p.picks.length ? html`<section class="empty"><h2>Nothing fits today</h2><p>Your subjects and time leave no match. Add a subject or a few minutes in settings.</p><button class="btn" onClick=${() => push('settings')}>Open settings</button></section>` : null}
      ${!started && p.picks.length ? html`<button class="textbtn" onClick=${() => { native.tap(); store.rebuild(); }}>Choose a different set</button>` : null}
    </div></div>`;
}
