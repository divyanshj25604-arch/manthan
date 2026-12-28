/** The only file that talks to Android. In a plain browser every call is a harmless no-op. */
const N = globalThis.Native, token = document.querySelector('meta[name=token]')?.content || '';
const waiting = new Map(); let n = 0;
export const inApp = !!N;
const call = (name, ...a) => { try { return N?.[name]?.(token, ...a); } catch { return undefined; } };

globalThis.__net = async (id, status, etag, modified) => {
  const done = waiting.get(id); if (!done) return;
  waiting.delete(id);
  if (status === 304) return done({ status, notModified: true });
  try { const text = await (await fetch('/net/' + id)).text(); done({ status, text, etag, modified }); } catch { done({ status: 0, text: '' }); }
};
export function net(url, { etag = '', since = '' } = {}) {
  if (!N) return Promise.resolve({ status: 0, text: '' });
  return new Promise((done) => {
    const id = 'n' + (++n).toString(36);
    waiting.set(id, done);
    setTimeout(() => { if (waiting.delete(id)) done({ status: 0, text: '' }); }, 60000);
    call('get', id, url, etag || '', since || '');
  });
}
export const native = {
  ready: () => call('ready'),
  open: (url, how = '') => { if (N) call('open', url, how); else window.open(url, '_blank', 'noopener'); },
  share: (text) => (N ? call('share', text) : navigator.clipboard?.writeText(text).catch(() => {})),
  tap: (strong = false) => call('tap', strong),
  bars: (top, bottom, dark) => call('bars', top, bottom, dark),
  awake: (on) => call('awake', on),
  player: (state, title = '', by = '', pos = 0, dur = 0) => call('player', state, title, by, pos, Number.isFinite(dur) ? dur : 0),
  reminders: (plan) => call('reminders', JSON.stringify(plan)),
  notifyState: () => (N ? call('notifyState') || 'off' : 'on'),
  allowNotify: () => call('allowNotify'),
  testReminder: () => call('testReminder'),
  notifySettings: () => call('notifySettings'),
  appSettings: () => call('appSettings'),
  saveBackup: (body, name) => call('saveBackup', body, name),
  openBackup: () => call('openBackup'),
};
