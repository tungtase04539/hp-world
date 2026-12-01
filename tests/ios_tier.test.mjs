// iOS WebKit caps WebGL/GPU memory per tab: TIER 2 assets got the tab killed at the end of loading on an
// iPhone 15 Pro Max (owner 29/10/2026) and Safari reloaded to the landing page. iOS defaults to LITE, an explicit
// graphics choice still wins, and Mac Safari (same "Apple GPU" renderer, no touch) keeps its GPU-based tier.
import test from 'node:test';
import assert from 'node:assert/strict';

let serial = 0;
function stubBrowser({ ua, touch = 0, renderer = 'Apple GPU', graphics = null, search = '' }) {
  globalThis.window = globalThis;
  const store = new Map(graphics ? [['hp3d.graphics.v1', JSON.stringify(graphics)]] : []);
  globalThis.location = { hostname: 'phocang.app', search };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: ua, maxTouchPoints: touch, hardwareConcurrency: 6 } });
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const gl = {
    getExtension: (n) => (n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : n === 'WEBGL_lose_context' ? { loseContext() {} } : null),
    getParameter: () => renderer,
  };
  globalThis.document = { createElement: () => ({ getContext: () => gl }) };
}
async function tierFor(opts) {
  stubBrowser(opts);
  const m = await import(`../js/device.js?iostier=${serial++}`);
  return { tier: m.TIER, ios: m.IS_IOS };
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36';

test('iPhone and iPad default to LITE even with a modern Apple GPU', async () => {
  assert.deepEqual(await tierFor({ ua: IPHONE, touch: 5 }), { tier: 1, ios: true });
  assert.deepEqual(await tierFor({ ua: IPAD_DESKTOP_UA, touch: 5 }), { tier: 1, ios: true });
});

test('hotfix phone-D: a saved Vừa/Cao or full preference on iOS stays LITE; only ?quality=full overrides', async () => {
  assert.equal((await tierFor({ ua: IPHONE, touch: 5, graphics: { quality: 'medium' } })).tier, 1);
  assert.equal((await tierFor({ ua: IPHONE, touch: 5, graphics: { quality: 'high' } })).tier, 1);
  assert.equal((await tierFor({ ua: IPAD_DESKTOP_UA, touch: 5, graphics: { quality: 'high' } })).tier, 1);
  assert.equal((await tierFor({ ua: IPHONE, touch: 5, graphics: { quality: 'low' } })).tier, 1);
  assert.equal((await tierFor({ ua: IPHONE, touch: 5, search: '?quality=full' })).tier, 3);
  assert.equal((await tierFor({ ua: IPHONE, touch: 5, graphics: { quality: 'high' }, search: '?quality=full' })).tier, 3);
});

test('hotfix phone-D: non-iOS saved graphics choices are unchanged (Android, Mac, PC)', async () => {
  assert.equal((await tierFor({ ua: ANDROID, touch: 5, renderer: 'Adreno (TM) 750', graphics: { quality: 'medium' } })).tier, 2);
  assert.equal((await tierFor({ ua: ANDROID, touch: 5, renderer: 'Adreno (TM) 750', graphics: { quality: 'high' } })).tier, 3);
  assert.equal((await tierFor({ ua: IPAD_DESKTOP_UA, touch: 0, graphics: { quality: 'medium' } })).tier, 2);
  assert.equal((await tierFor({ ua: IPAD_DESKTOP_UA, touch: 0, graphics: { quality: 'low' } })).tier, 1);
});

test('Mac Safari Apple GPU gets desktop quality; modern Android defaults to LITE (owner 04/11)', async () => {
  assert.deepEqual(await tierFor({ ua: IPAD_DESKTOP_UA, touch: 0 }), { tier: 3, ios: false });
  assert.deepEqual(await tierFor({ ua: ANDROID, touch: 5, renderer: 'Adreno (TM) 750' }), { tier: 1, ios: false });
});
