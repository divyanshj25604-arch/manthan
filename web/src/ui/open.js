import { html, Icon, useLayoutEffect, useStore, Sheet, Page, Pic, Meta, push, pop, toast, VERB, useState, useEffect, useRef, animate, calm, ui, Dial } from './bits.js';
import * as store from '../store.js';
import * as audio from '../audio.js';
import { native } from '../native.js';
import { clock, minutes } from '../core/util.js';
import { land, burst } from './motion.js';

/** Start a piece in the right place. */
export function launch(it) {
  native.tap();
  if (it.audio) { audio.play(it); pop('detail'); push('listen'); return; }
  if (it.yt) { audio.pause(); store.opened(it); pop('detail'); push('watch', { id: it.id }); return; }
  store.opened(it); away = { id: it.id, t: Date.now() }; pop('detail'); native.open(it.url, 'tab');
}
let away = null;
/** Back from a browser tab: ask once how it went, if there was time to read anything. */
export function returned() {
  if (!away) return; const a = away; if (Date.now() - a.t < 1500) return; away = null;
  const it = store.item(a.id); if (it && store.rec(a.id)?.st !== 'done') push('howwas', { id: a.id, secs: (Date.now() - a.t) / 1000 });
}
export function complete(it) { store.finish(it); native.tap(true); push('takeaway', { id: it.id }); }
globalThis.__finished = (it) => { pop('listen'); native.tap(true); push('takeaway', { id: it.id }); };

function Hero({ it }) { const el = useRef(); useLayoutEffect(() => land(el.current.firstElementChild), []); return html`<div ref=${el}><${Pic} it=${it} cls="big" /></div>`; } // runs before the sheet starts to move, so it measures the resting place
export function Detail({ id }) {
  useStore(); const it = store.item(id); if (!it) return null;
  const r = store.rec(id), src = store.sourceMap()[it.src], p = store.plan()?.picks.find((x) => x.id === id);
  return html`<${Sheet} label=${it.title} onClose=${() => pop('detail')}>${(close) => html`
    <${Hero} it=${it} /><div class="by">${it.by}</div><h2 class="sheet-title">${it.title}</h2><${Meta} it=${it} />
    ${it.why || p?.why ? html`<p class="why">${it.why || p.why}</p>` : null}${it.text ? html`<p class="blurb">${it.text}${it.text.length > 255 ? '…' : ''}</p>` : null}
    <div class="acts"><button class="btn big" onClick=${() => launch(it)}>${r?.pos > 20 && r.st !== 'done' ? `Continue from ${clock(r.pos)}` : r?.st === 'done' ? `${VERB[it.kind]} again` : VERB[it.kind]}</button>
      <button class=${'btn quiet sq' + (r?.saved ? ' on' : '')} aria-pressed=${!!r?.saved} aria-label="Save for later" onClick=${() => { native.tap(); toast(store.toggleSave(it) ? 'Saved' : 'Removed from saved'); }}><${Icon} n="bookmark" size=${20} fill=${r?.saved} /></button>
      <button class="btn quiet sq" aria-label="Share" onClick=${() => native.share(`${it.title}\n${it.url}`)}><${Icon} n="share" size=${20} /></button></div>
    <div class="links">
      ${r?.st !== 'done' ? html`<button onClick=${() => { close(); setTimeout(() => complete(it), 230); }}><${Icon} n="check" size=${20} />I’ve already finished this</button>` : null}
      ${it.audio ? html`<button onClick=${() => { store.opened(it); native.open('https://open.spotify.com/search/' + encodeURIComponent(it.title + ' ' + it.by), 'com.spotify.music'); }}><${Icon} n="out" size=${20} />Find it on Spotify</button>` : null}
      ${it.yt ? html`<button onClick=${() => { store.opened(it); native.open(it.url); }}><${Icon} n="out" size=${20} />Open in YouTube</button>` : null}
      ${r?.st !== 'done' ? html`<button onClick=${() => { store.skip(it); close(); toast('You’ll see less like that', () => store.unskip(it)); }}><${Icon} n="x" size=${20} />Not for me</button>` : null}
    </div>${src?.note && src.note !== (it.why || p?.why) ? html`<p class="small">${src.name}: ${src.note}.</p>` : null}`}<//>`;
}

export function HowWas({ id, secs }) {
  const it = store.item(id), bail = secs < 25;
  return html`<${Sheet} label="How did it go?" onClose=${() => pop('howwas')}>${(close) => html`<h2 class="sheet-title">${bail ? 'Not the right time?' : 'How did it go?'}</h2><p class="blurb">${it.title}</p>
    <div class="stack"><button class="btn big" onClick=${() => { close(); setTimeout(() => complete(it), 230); }}>I finished it</button>
    <button class="btn quiet big" onClick=${() => { if (it.kind === 'course' && !bail) { store.part(it); toast('Today’s part counted'); } else toast('It will wait for you'); close(); }}>${it.kind === 'course' && !bail ? 'Done for today, more later' : 'Not yet, keep it'}</button>
    <button class="btn plain big" onClick=${() => { store.skip(it); close(); toast('You’ll see less like that', () => store.unskip(it)); }}>Not for me</button></div>`}<//>`;
}

export function Takeaway({ id }) {
  const it = store.item(id), [t, setT] = useState(''), el = useRef(), p = store.plan();
  useEffect(() => { if (!calm() && el.current) animate(el.current, { transform: ['scale(.7) rotate(-90deg)', 'scale(1) rotate(0deg)'] }, { duration: 0.6, ease: [0.2, 1.3, 0.4, 1] }); const t = setTimeout(() => burst(el.current), 260); return () => clearTimeout(t); }, []);
  const keep = (close) => { store.addNote(it, t); native.tap(true); close(); toast('Kept. You’ll be asked about it tomorrow.'); };
  return html`<${Sheet} label="What will you keep?" onClose=${() => pop('takeaway')}>${(close) => html`<div class="give"><div class="spin" ref=${el}>${p ? html`<${Dial} picks=${p.picks} done=${p.done} size=${92} center=${html`<${Icon} n="check" size=${30} />`} />` : null}</div>
    <h2 class="sheet-title">What’s one thing you’ll keep?</h2></div><p class="blurb">From “${it.title}”</p>
    <textarea rows="3" maxlength="600" placeholder="In your own words. One line is enough." aria-label="Your takeaway" value=${t} onInput=${(e) => setT(e.target.value)}></textarea>
    <div class="stack"><button class="btn big" disabled=${!t.trim()} onClick=${() => keep(close)}>Keep it</button><button class="btn plain big" onClick=${close}>Nothing this time</button></div>`}<//>`;
}

const YT = 'https://www.youtube-nocookie.com';
export function Watch({ id }) {
  const it = store.item(id), frame = useRef(), [bad, setBad] = useState(false), [go, setGo] = useState(true), v = useRef({ pos: 0, dur: 0, last: 0, heard: 0, saved: Date.now(), state: -1 });
  const start = useRef(Math.floor(store.rec(id)?.st === 'done' ? 0 : store.rec(id)?.pos || 0)), text = useRef(''), [t, setT] = useState('');
  const save = () => { const x = v.current; if (x.dur) { store.position(it, x.pos, x.dur, x.heard); x.heard = 0; x.saved = Date.now(); } };
  const note = () => { if (text.current.trim()) { store.addNote(it, text.current); text.current = ''; setT(''); return true; } };
  const leave = () => { save(); note(); pop('watch'); };
  const send = (func, args = []) => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
  const finish = () => { save(); setGo(false); store.finish(it); native.tap(true); const had = note(); pop('watch'); if (had) toast('Finished, and your note is kept'); else push('takeaway', { id }); };
  useEffect(() => {
    native.awake(true); let got = false, tries = 0;
    const hello = setInterval(() => { if (got || ++tries > 40) return clearInterval(hello); frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); }, 500);
    const on = (e) => {
      if (e.origin !== YT || e.source !== frame.current?.contentWindow) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
      got = true; const x = v.current, i = m.info;
      if (m.event === 'onError') return setBad(true);
      if (m.event === 'infoDelivery' && i) {
        if (i.duration > 0) x.dur = i.duration;
        if (Number.isFinite(i.currentTime)) { const d = i.currentTime - x.last; if (d > 0 && d < 5 && x.state === 1) x.heard += d; x.last = x.pos = i.currentTime; }
        if (Number.isFinite(i.playerState)) x.state = i.playerState;
        if (Date.now() - x.saved > 10000) save();
      }
      // Close at the end, before the wall of suggestions.
      if ((m.event === 'onStateChange' && (i === 0 || i?.playerState === 0)) || (m.event === 'infoDelivery' && i?.playerState === 0)) if (x.dur && x.pos > x.dur * 0.9) finish();
    };
    addEventListener('message', on);
    globalThis.__videoPause = () => { save(); send('pauseVideo'); };
    return () => { clearInterval(hello); removeEventListener('message', on); globalThis.__videoPause = null; native.awake(false); save(); if (text.current.trim()) store.addNote(it, text.current); };
  }, []);
  const src = `${YT}/embed/${it.yt}?enablejsapi=1&playsinline=1&rel=0&iv_load_policy=3&autoplay=1&start=${start.current}&origin=${encodeURIComponent(location.origin)}`;
  const long = it.mins > store.get().prefs.minutes * 0.7;
  return html`<${Page} title=${it.by} onClose=${leave}><div class="video">${go && !bad ? html`<iframe ref=${frame} src=${src} title=${it.title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" />` : html`<div class="nov"><p>The owner allows this one only on YouTube.</p><button class="btn" onClick=${() => native.open(it.url)}>Open in YouTube</button></div>`}</div>
    <div class="wrap"><h2>${it.title}</h2><${Meta} it=${it} /><label class="lab" for="wnote">Note while you watch</label><textarea id="wnote" rows="4" maxlength="600" placeholder="What is worth remembering?" value=${t} onInput=${(e) => { setT(e.target.value); text.current = e.target.value; }}></textarea>
    <div class="stack"><button class="btn big" onClick=${finish}>I finished this</button>${long ? html`<button class="btn quiet big" onClick=${() => { save(); store.part(it); leave(); toast('Today’s part counted. The rest will wait.'); }}>That’s enough for today</button>` : null}
    ${!bad ? html`<button class="btn plain big" onClick=${() => { send('pauseVideo'); native.open(it.url); }}>Video not playing? Open in YouTube</button>` : null}</div></div><//>`;
}

export function Mini() {
  useStore(audio.onAudio); const a = audio.now; if (!a.it || ui.layers.some((l) => l.kind === 'listen')) return null;
  return html`<div class="mini"><i class="prog" style=${{ width: (a.dur ? (a.pos / a.dur) * 100 : 0) + '%' }} /><button class="what" onClick=${() => push('listen')}><${Pic} it=${a.it} /><span><b>${a.it.title}</b><small>${a.error ? 'Lost the connection' : a.it.by}</small></span></button>
    <button class="icon" aria-label=${a.playing ? 'Pause' : 'Play'} onClick=${audio.toggle}><${Icon} n=${a.playing ? 'pause' : 'play'} fill /></button><button class="icon" aria-label="Close player" onClick=${audio.stop}><${Icon} n="x" /></button></div>`;
}
const RATES = [1, 1.25, 1.5, 1.75, 2];
export function Listen() {
  useStore(audio.onAudio); useStore(); const a = audio.now, it = a.it, [t, setT] = useState(''), text = useRef(''), [drag, setDrag] = useState(null), rate = store.get().prefs.rate || 1;
  useEffect(() => () => { if (text.current.trim() && last.current) store.addNote(last.current, text.current); }, []);
  const last = useRef(it); if (it) last.current = it;
  if (!it) return null;
  const pos = drag ?? a.pos, note = () => { if (text.current.trim()) { store.addNote(it, text.current); text.current = ''; setT(''); return true; } };
  return html`<${Page} title=${it.by} onClose=${() => pop('listen')}><div class="wrap listen"><div class=${'art' + (a.playing ? ' live' : '')}><${Pic} it=${it} cls="cover-art" /></div><h2>${it.title}</h2>
    <input class="scrub" type="range" min="0" max=${Math.max(1, Math.floor(a.dur))} value=${Math.floor(pos)} aria-label="Position" aria-valuetext=${clock(pos)} style=${{ '--p': (a.dur ? (pos / a.dur) * 100 : 0) + '%' }} onInput=${(e) => setDrag(+e.target.value)} onChange=${(e) => { audio.seek(+e.target.value); setDrag(null); }} />
    <div class="times"><span>${clock(pos)}</span><span>${a.error ? 'Lost the connection. Press play to retry.' : a.wait ? 'Loading' : ''}</span><span>${clock(a.dur - pos)} left</span></div>
    <div class="keys"><button class="icon" aria-label="Back 15 seconds" onClick=${() => audio.skip(-15)}><${Icon} n="rew" size=${30} /><small>15</small></button><button class="playbig" aria-label=${a.playing ? 'Pause' : 'Play'} onClick=${() => { native.tap(); audio.toggle(); }}><${Icon} n=${a.playing ? 'pause' : 'play'} size=${32} fill /></button><button class="icon" aria-label="Forward 30 seconds" onClick=${() => audio.skip(30)}><${Icon} n="fwd" size=${30} /><small>30</small></button></div>
    <div class="rates" role="group" aria-label="Speed">${RATES.map((r) => html`<button class=${r === rate ? 'on' : ''} aria-pressed=${r === rate} onClick=${() => audio.rate(r)}>${r}×</button>`)}</div>
    <label class="lab" for="lnote">Note while you listen</label><textarea id="lnote" rows="3" maxlength="600" placeholder="What is worth remembering?" value=${t} onInput=${(e) => { setT(e.target.value); text.current = e.target.value; }}></textarea>
    <div class="stack"><button class="btn quiet big" onClick=${() => { note(); audio.stop(); store.part(it); pop('listen'); toast('Today’s part counted. The rest will wait.'); }}>That’s enough for today</button><button class="btn plain big" onClick=${() => { const had = note(); audio.stop(); store.finish(it); pop('listen'); if (had) toast('Finished, and your note is kept'); else push('takeaway', { id: it.id }); }}>I finished this</button></div></div><//>`;
}
