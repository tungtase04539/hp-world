import test from 'node:test';
import assert from 'node:assert/strict';
import { pickProfile, renderProfile, IOS_T2M_ALLOWED, T2M_SCORE_MIN } from '../js/gfx/profile.js';
import { BUDGET } from '../js/gfx/budget.js';
import { readBenchCache, writeBenchCache, runMicrobench, BENCH_VERSION, BENCH_KEY } from '../js/gfx/microbench.js';

const phone = { tier: 3, isMobile: true, quality: 'auto' };
test('profile decision order: QA, software, recovery, desktop tier', () => {
  assert.equal(pickProfile({ ...phone, qaProfile: 'T3', software: true, bootLite: true }).source, 'qaProfile');
  assert.equal(pickProfile({ ...phone, software: true, bootLite: true }).id, 'T0');
  assert.deepEqual(pickProfile({ ...phone, bootLite: true, quality: 'high' }).id, 'T1');
  for (const tier of [0,1,2,3]) {
    const p = pickProfile({ tier, isMobile: false });
    assert.equal(p.id, `T${tier}`); assert.equal(p.source, 'desktop-tier');
  }
});
test('phone defaults, explicit quality, cached demotion, bench and iOS soak', () => {
  assert.equal(IOS_T2M_ALLOWED, false);
  for (const tier of [0,1,2,3]) assert.equal(pickProfile({ ...phone, tier }).id, 'T1');
  for (const quality of ['high','medium']) {
    const p = pickProfile({ ...phone, isIOS: true, quality, cached: { demoted: true } });
    assert.equal(p.id, 'T2M'); assert.equal(p.source, 'user-quality');
  }
  assert.equal(pickProfile({ ...phone, quality: 'low', bench: { score: 1e9 } }).id, 'T1');
  assert.equal(pickProfile({ ...phone, cached: { demoted: true }, bench: { score: 1e9 } }).source, 'phone-demoted');
  assert.equal(pickProfile({ ...phone, bench: { score: T2M_SCORE_MIN - .01 } }).id, 'T1');
  assert.equal(pickProfile({ ...phone, bench: { score: T2M_SCORE_MIN } }).source, 'phone-bench');
  assert.equal(pickProfile({ ...phone, cached: { score: T2M_SCORE_MIN } }).source, 'phone-cached');
  const ios = pickProfile({ ...phone, isIOS: true, bench: { score: 1e9 } });
  assert.equal(ios.id, 'T1'); assert.equal(ios.blockedBy, 'ios-soak');
  assert.equal(pickProfile({ ...phone, isIOS: true, iosT2MAllowed: true, bench: { score: 1e9 } }).id, 'T2M');
  assert.equal(pickProfile({ ...phone, bench: { score: 1e9, aborted: 'time' } }).id, 'T1');
});
test('render profile uses the owner budget and exact AA/DPR/LUT rows', () => {
  const expected = { T3:['MSAA',4,2,3], T2:['MSAA',4,1.5,3], T2M:['FXAA',0,2,1], T1:['FXAA',0,1.5,1], T0:['none',0,1,1] };
  for (const [id, row] of Object.entries(expected)) {
    const p = renderProfile(id);
    assert.deepEqual([p.aa,p.msaaSamples,p.dprCap,p.lutTaps],row);
    for (const k of ['maxRenderMP','gpuMemMiB','dynresRange']) assert.deepEqual(p[k],BUDGET[id][k]);
  }
});
test('microbench storage is bounded to a matching device/version and tolerates denial', () => {
  const values = new Map();
  const storage = { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v) };
  const row = { v: BENCH_VERSION, gpu: 'test-adapter', screen: '390x844@3', score: 12, at: 123 };
  assert.equal(writeBenchCache(storage, row), true);
  assert.deepEqual(readBenchCache(storage, { gpu: row.gpu }), row);
  assert.equal(readBenchCache(storage, { gpu: 'changed' }), null);
  values.set(BENCH_KEY, JSON.stringify({ ...row, v: BENCH_VERSION+1 }));
  assert.equal(readBenchCache(storage, { gpu: row.gpu }), null);
  values.set(BENCH_KEY, '{bad'); assert.equal(readBenchCache(storage, { gpu: row.gpu }), null);
  const denied = { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } };
  assert.equal(readBenchCache(denied, { gpu: row.gpu }), null); assert.equal(writeBenchCache(denied,row),false);
});

test('microbench abort/cache and fill-plus-city disposal with a synthetic renderer clock', () => {
  let clock=0,target='original',rendered=0;const disposed=new Set(),seen=new Set(),values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const track=o=>{if(!o||seen.has(o))return;seen.add(o);o.addEventListener('dispose',()=>disposed.add(o));};
  const renderer={info:{programs:[],memory:{textures:0,geometries:0}},getRenderTarget:()=>target,
    setRenderTarget:rt=>{target=rt;if(rt?.isRenderTarget)track(rt);},readRenderTargetPixels:()=>{clock+=1;},
    render(scene){rendered++;clock+=10;scene.traverse(o=>{if(o.isMesh){track(o.geometry);track(o.material);if(o.isInstancedMesh)track(o);}});}};
  const result=runMicrobench({renderer,gpu:'fake',screen:'1x1',storage,now:()=>clock,at:()=>123});
  assert.equal(result.aborted,undefined);assert.equal(result.repetitions,8);assert.equal(rendered,16);assert.ok(result.score>0);assert.equal(target,'original');
  assert.equal(disposed.size,seen.size);assert.equal(result.clean,true);
  const cached=runMicrobench({renderer,gpu:'fake',storage,now:()=>clock});assert.equal(cached.cached,true);assert.equal(rendered,16);
  const aborted=runMicrobench({renderer,gpu:'software-fake',software:true,storage,now:()=>clock,at:()=>124});assert.equal(aborted.aborted,'time');assert.equal(aborted.elapsedMs,0);assert.equal(aborted.clean,true);
  assert.equal(JSON.parse(values.get(BENCH_KEY)).gpu,'software-fake');
});
