await import('./register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { createNet } = await import('../../js/net/net.js');
const { createNoticeCenter } = await import('../../js/ui/notice-center.js');
const { t, tf, onLangChange } = await import('../../js/i18n.js');
const { makeDocument, makeStorage, El } = await import('./dom_stub.mjs');

test('SESS1 failed initial HTTP join queues one solo notice and retries with backoff', async context => {
  const keys = ['document', 'window', 'localStorage', 'sessionStorage', 'Worker', 'fetch', 'setTimeout', 'clearTimeout'];
  const originals = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const nativeLater = setTimeout, nativeCancel = clearTimeout, timers = new Set(), delays = [];
  const set = (key, value) => Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const doc = makeDocument(), storage = makeStorage(), origin = 'http://sess1.local';
  set('document', doc); set('window', { addEventListener() {}, removeEventListener() {} });
  set('localStorage', storage); set('sessionStorage', makeStorage());
  storage.setItem('hp3d.mp.v1', JSON.stringify({ [origin]: { refreshToken: 'fabricated-initial', account: { id: 'resident', displayName: 'Resident', ageBand: '18+' } } }));
  set('Worker', class { postMessage() {} terminate() {} });
  set('setTimeout', (fn, ms, ...args) => {
    delays.push(ms); const timer = nativeLater(() => { timers.delete(timer); fn(...args); }, ms >= 1000 ? 20 : ms); timers.add(timer); return timer;
  });
  set('clearTimeout', timer => { timers.delete(timer); nativeCancel(timer); });
  let joins = 0;
  set('fetch', async url => {
    if (url.endsWith('/refresh')) return Response.json({ accessToken: 'fabricated-access', refreshToken: 'fabricated-next', accessExpiresIn: 900, account: { id: 'resident', displayName: 'Resident', ageBand: '18+' } });
    if (url.endsWith('/join')) { joins++; return Response.json({ error: 'unavailable' }, { status: 503 }); }
    return Response.json({ error: 'not_found' }, { status: 404 });
  });
  const toast = new El(); toast.id = 'toast'; doc.body.append(toast);
  const shown = [];
  const center = createNoticeCenter({ doc, win: window, blocked: () => false, renderIcon: () => new El(), onShow: row => shown.push(row.message) });
  const ui = { toast(message, ms) { center.enqueue('toast', message, ms, 'info', {}, (node, row) => { node.textContent = row.msg; }); },
    notice() {}, registerModal() {}, isAnyModalOpen: () => false };
  const net = createNet({ cfg: { http: origin, origin, ws: 'ws://sess1.local/play', label: 'local' }, ui, tier: 0,
    i18n: { t, tf, onLangChange }, input: { input: {}, releaseKeys() {}, onChatKey() {} }, audioGesture() {} });
  context.after(() => {
    doc.getElementById('mpSolo')?.click(); center.dispose();
    for (const timer of timers) nativeCancel(timer);
    for (const [key, descriptor] of originals) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  });
  assert.ok(net);
  const button = doc.getElementById('startBtn');
  for (const fn of doc.getElementById('titleScreen')._listeners.get('click') || []) fn({ target: button, currentTarget: button, stopPropagation() {}, preventDefault() {} });
  for (let i = 0; i < 50 && joins < 3; i++) await new Promise(resolve => nativeLater(resolve, 10));
  assert.ok(joins >= 3, 'transient admission failure must retry');
  assert.equal(shown.filter(message => message === t('mpLost')).length, 1, 'initial HTTP failure must be visible once through the shared queue');
  assert.ok(delays.some(ms => ms >= 2000 && ms < 2250));
  assert.ok(delays.some(ms => ms >= 4000 && ms < 4250));
  assert.equal(net.qa.status().conn, 'lost');
});
