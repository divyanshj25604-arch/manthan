import { render } from 'preact';
import { html, Icon, useStore, useEffect, useLayoutEffect, useRef, ui, onUi, go, push, pop, toast, closeToast } from './ui/bits.js';
import { Today } from './ui/today.js';
import { Library, Tracks, Track, Notebook, Settings, Setup } from './ui/rest.js';
import { Detail, HowWas, Takeaway, Watch, Listen, Mini, returned, launch } from './ui/open.js';
import * as store from './store.js';
import * as audio from './audio.js';
import { native } from './native.js';
import { slideTab } from './ui/motion.js';
import { dayKey } from './core/util.js';

const TABS = [['today', 'Today', 'today', Today], ['library', 'Library', 'library', Library], ['tracks', 'Tracks', 'route', Tracks], ['notebook', 'Notebook', 'note', Notebook]];
const LAYERS = { detail: Detail, howwas: HowWas, takeaway: Takeaway, watch: Watch, listen: Listen, settings: Settings, track: Track };
let phoneDark = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);

function paint() {
  const t = store.get().prefs.theme, dark = t === 'auto' ? phoneDark : t === 'dark', top = ui.layers.at(-1)?.kind, page = ['settings', 'track', 'watch', 'listen'];
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const bg = dark ? '#22121A' : '#FFFFFF', field = dark ? '#351E28' : '#E9F056', onPage = ui.layers.some((l) => page.includes(l.kind)) || (store.get().ready && ui.tab !== 'today');
  native.bars(onPage ? bg : field, top && !page.includes(top) ? (dark ? '#351E28' : '#FFFFFF') : bg, dark);
}
function App() {
  useStore(); useStore(onUi); const main = useRef(), s = store.get(), Tab = TABS.find((t) => t[0] === ui.tab)[3];
  useEffect(paint);
  const at = TABS.findIndex((t) => t[0] === ui.tab), was = useRef(at);
  useLayoutEffect(() => { if (main.current) { main.current.scrollTop = 0; if (was.current !== at) slideTab(main.current.firstElementChild, Math.sign(at - was.current)); } was.current = at; }, [at]);
  if (!s.ready) return html`<${Setup} />`;
  const due = store.dueNotes().length;
  return html`<div class="shell"><main ref=${main} inert=${ui.layers.length > 0}><${Tab} key=${ui.tab} /></main><${Mini} />
    <nav aria-label="Main" inert=${ui.layers.length > 0}><i class="pill" style=${{ transform: `translateX(${at * 100}%)` }} />${TABS.map(([k, n, i]) => html`<button key=${k} class=${ui.tab === k ? 'on' : ''} aria-current=${ui.tab === k ? 'page' : null} onClick=${() => { native.tap(); go(k); }}><${Icon} n=${i} size=${23} fill=${k === 'today' && ui.tab === k} /><span>${n}</span></button>`)}</nav>
    ${ui.layers.map((l, i) => { const L = LAYERS[l.kind]; return html`<div class="slot" key=${l.id} inert=${i < ui.layers.length - 1}><${L} ...${l.props} /></div>`; })}
    ${ui.toast ? html`<div class="toast" role="status" key=${ui.toast.id}><span>${ui.toast.text}</span>${ui.toast.action ? html`<button onClick=${() => { ui.toast.action(); closeToast(); }}>${ui.toast.label}</button>` : null}</div>` : null}</div>`;
}

// ---- called by Android
let day = dayKey();
Object.assign(globalThis, {
  __back: () => { if (ui.layers.length) { pop(); return true; } if (store.get().ready && ui.tab !== 'today') { go('today'); return true; } return false; },
  __theme: (d) => { phoneDark = d; paint(); },
  __toast: (t) => toast(t),
  __notify: (ok) => { store.changed(); toast(ok ? 'Reminders are on' : 'Android is blocking reminders. You can allow them in settings.'); },
  /** Opened from a notification. */
  __go: async (where) => {
    if (!store.get().ready) return;
    ui.layers = []; go(where === 'notebook' ? 'notebook' : 'today'); await store.ensureToday();
    if (where === 'start') { const n = store.remaining()[0], it = n && store.item(n.id); if (it) launch(it); } else if (where === 'recall') setTimeout(() => document.querySelector('.recall')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 400);
  },
  __import: (t) => { if (store.restore(t)) { pop(); toast('Backup restored'); } else toast('That isn’t a Manthan backup'); },
  __share: (text, subject) => {
    if (!store.get().ready) return toast('Finish setting up first, then share it again');
    const x = store.keepShared(text, subject);
    toast(x === 'short' ? 'Shorts aren’t kept here. That’s the point.' : x ? 'Saved for a later sitting' : 'There was no link in that');
  },
  __hide: () => { audio.keep(); globalThis.__videoPause?.(); store.flush(); },
  __resume: () => { returned(); store.changed(); if (day !== dayKey()) { day = dayKey(); store.changed(); } store.ensureToday(); },
});
document.addEventListener('visibilitychange', () => (document.hidden ? globalThis.__hide() : globalThis.__resume()));
addEventListener('pagehide', () => store.flush());

render(html`<${App} />`, document.getElementById('app'));
paint(); native.ready(); store.ensureToday();
let idle = 0;
store.subscribe(() => { if (ui.tab === 'library' || idle) return; idle = requestIdleCallback(() => { idle = 0; store.warm(); }, { timeout: 4000 }); });
