import test from 'node:test';
import assert from 'node:assert/strict';
import {createBootSession, BOOTING_KEY} from '../js/boot_session.js';
import {RELOAD_LOOP, NAV_INTENT_KEY} from '../js/reloadloop.js';
import {releaseEntryArt} from '../js/entry_art.js';

function fixture(ios=false) {
  let at=1700000000000;
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  return {values,storage,tick(ms){at+=ms;},now:()=>at,page:()=>createBootSession({storage,ios,now:()=>at})};
}
test('iOS recovers after one kill; other devices after two; third kill blocks before import',()=>{
  for(const ios of [false,true]) {
    const f=fixture(ios);let p=f.page();assert.equal(p.recover().killed,false);
    for(let n=1;n<=3;n++) {
      p.begin(true);assert.equal(JSON.parse(f.values.get(BOOTING_KEY)).identity,true);
      f.tick(1000);p=f.page();const r=p.recover();
      assert.equal(r.kills,n);assert.equal(r.lite,n>=(ios?1:2));assert.equal(r.loop,n>=3);assert.equal(r.identity,true);
      assert.equal(p.recover(),r,'consume only once in one document');
    }
  }
});
test('a boot marker survives loading for longer than STABLE_MS and until actual stable game frames',()=>{
  const f=fixture(),p=f.page();p.begin();f.tick(RELOAD_LOOP.STABLE_MS+100);p.pulse();
  assert.ok(f.values.has(BOOTING_KEY),'elapsed import time is not a stable game');
  p.frame();for(let t=0;t<RELOAD_LOOP.STABLE_MS-1000;t+=1000){f.tick(1000);p.frame();}
  assert.ok(f.values.has(BOOTING_KEY));f.tick(1000);p.frame();
  assert.equal(f.values.has(BOOTING_KEY),false);assert.equal(f.values.has(RELOAD_LOOP.KEY),false);
  f.tick(1000);assert.equal(f.page().recover().killed,false);
});
test('context loss, hidden tab and stalled rendering cannot clear the marker',()=>{
  const f=fixture(),p=f.page();p.begin();p.frame();
  for(let t=0;t<119000;t+=1000){f.tick(1000);p.frame();}
  f.tick(2000);p.frame();assert.ok(p.active,'render gap resets stable period');
  f.tick(RELOAD_LOOP.STABLE_MS);p.frame(false);assert.ok(p.active);
  f.tick(1000);p.frame();assert.ok(p.active);
});
test('expired, future, malformed markers and intentional navigation do not count as kills',()=>{
  for(const value of ['null','bad','{}',JSON.stringify({at:1700000000000-180000}),JSON.stringify({at:1700000000001})]) {
    const f=fixture();f.values.set(BOOTING_KEY,value);assert.equal(f.page().recover().killed,false);
  }
  const f=fixture(),p=f.page();p.begin();f.values.set(NAV_INTENT_KEY,String(f.now()));
  assert.equal(f.page().recover().killed,false);assert.equal(f.values.has(NAV_INTENT_KEY),false);
});
test('handled errors and explicit retries are not OS kills; blocked/private storage is harmless',()=>{
  const f=fixture(),p=f.page();p.begin();p.fail();assert.equal(f.page().recover().killed,false);
  f.values.set(RELOAD_LOOP.KEY,'[1,2,3]');p.retry();assert.equal(f.values.has(RELOAD_LOOP.KEY),false);
  const denied=new Proxy({},{get(){throw Error('private');}}),q=createBootSession({storage:denied});
  assert.doesNotThrow(()=>{q.recover();q.begin();q.frame();q.pulse();q.fail();q.retry();});
});
test('entry art removes src/srcset and nodes, is idempotent, and tolerates absent roots',()=>{
  const sources=[{attrs:{srcset:'large.webp 2x'},removeAttribute(k){delete this.attrs[k];}}];
  const images=[{attrs:{src:'hero.webp',srcset:'hero2.webp 2x'},removeAttribute(k){delete this.attrs[k];},remove(){this.removed=true;}}];
  const backgrounds={};
  const root={style:{setProperty:(k,v)=>backgrounds[k]=v},querySelectorAll:s=>s==='source'?sources:images};
  releaseEntryArt(root);releaseEntryArt(root);releaseEntryArt(null);
  assert.deepEqual(images[0].attrs,{});assert.equal(images[0].removed,true);assert.deepEqual(sources[0].attrs,{});
  assert.deepEqual(backgrounds,{'--out-hero':'none','--out-wall':'none'});
});

// E8: quyết định chủ dự án 04/11, tách mặc định Android khỏi lựa chọn rõ ràng.
let tierSerial = 0;
function stubBrowser({ ua, touch = 0, renderer = 'Apple GPU', graphics = null, search = '' }) {
  const store = new Map(graphics ? [['hp3d.graphics.v1', JSON.stringify(graphics)]] : []);
  globalThis.window = globalThis;
  globalThis.location = { hostname: 'phocang.app', search };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: ua, maxTouchPoints: touch, hardwareConcurrency: 8, deviceMemory: 8 } });
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const gl = {
    getExtension: n => n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : n === 'WEBGL_lose_context' ? { loseContext() {} } : null,
    getParameter: () => renderer,
  };
  globalThis.document = { createElement: () => ({ getContext: () => gl }) };
}
async function mobileTier(opts) {
  stubBrowser(opts);
  return (await import(`../js/device.js?e8tier=${tierSerial++}`)).TIER;
}
const ANDROID_E8 = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36';
const MAC_E8 = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15';
const WINDOWS_E8 = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
test('E8 Android modern and unknown GPUs default to TIER 1 (owner 04/11)', async t => {
  for (const renderer of ['Adreno (TM) 750', 'Adreno (TM) 650', 'Mali-G78 MP14', 'Mali-G715 Immortalis MC11', 'ANGLE (Samsung Xclipse 940)', '']) {
    await t.test(renderer || 'empty renderer', async () => assert.equal(await mobileTier({ ua: ANDROID_E8, touch: 5, renderer }), 1));
  }
});
test('E8 tier controls preserve software, weak, desktop, iOS and explicit choices', async () => {
  for (const [opts, tier] of [
    [{ ua: ANDROID_E8, touch: 5, renderer: 'SwiftShader' }, 0],
    [{ ua: ANDROID_E8, touch: 5, renderer: 'Mali-G52' }, 1],
    [{ ua: MAC_E8, touch: 0, renderer: 'Apple GPU' }, 3],
    [{ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', touch: 5 }, 1],
    [{ ua: WINDOWS_E8, renderer: 'Unknown GPU' }, 2],
    [{ ua: WINDOWS_E8, renderer: 'NVIDIA GeForce RTX 4060' }, 3],
    [{ ua: ANDROID_E8, touch: 5, renderer: 'Adreno (TM) 750', graphics: { quality: 'medium' } }, 2],
    [{ ua: ANDROID_E8, touch: 5, renderer: 'Adreno (TM) 750', search: '?quality=full' }, 3],
    // A synthetic Android UA must not lower an Apple desktop GPU's quality.
    [{ ua: ANDROID_E8, touch: 5, renderer: 'Apple GPU' }, 3],
    [{ ua: ANDROID_E8, touch: 0, renderer: 'Adreno (TM) 750', graphics: { quality: 'medium' } }, 2],
  ]) assert.equal(await mobileTier(opts), tier, JSON.stringify(opts));
});
