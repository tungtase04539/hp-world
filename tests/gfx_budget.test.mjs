import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, BUDGET, SHARES, SUBSYS_GROUP, budgetFor, provisionalProfileFromTier } from '../js/gfx/budget.js';
const expected = {
  T3: [60,9,4,12,650,380,6000000,1536,3.7,[.75,1],384,12,[90,450],1024,2048],
  T2: [60,10,4.5,12,500,320,4000000,1024,2.1,[.67,1],256,12,[70,400],1024,1024],
  T2M:[60,10,4,12,260,180,1800000,450,1.6,[.5,1],96,8,[40,300],512,1024],
  T1: [60,12,5,13,180,140,1000000,300,.9,[.5,1],48,6,[25,250],512,null],
  T0: [null,null,null,null,120,null,400000,200,.5,null,16,4,[null,180],256,null],
};
const keys = ['targetFps','cpuFrameMs','cpuRenderMs','gpuMs','callsTotal','callsMain','trisTotal','gpuMemMiB','maxRenderMP','dynresRange','gfx2TexMiB','programsOverBase','kitLodRadiusM','tilingTexRes','heroTexRes'];
function frozen(o) { if(o && typeof o==='object') { assert.ok(Object.isFrozen(o)); for(const v of Object.values(o)) frozen(v); } }
test('X0b budget pins every owner number and deeply freezes data',()=>{
  assert.deepEqual(PROFILES,Object.keys(expected));
  for(const p of PROFILES){assert.deepEqual(keys.map(k=>BUDGET[p][k]),expected[p],p);assert.equal(BUDGET[p].fallback30,'battery-only');}
  frozen(BUDGET);frozen(SHARES);frozen(SUBSYS_GROUP);
});
test('X0b provisional shares sum to one for every allocated metric',()=>{
  for(const p of ['T3','T2','T2M','T1']) for(const metric of ['callsTotal','trisTotal','cpuRenderMs']){
    assert.equal(SHARES[p].provisional,true);
    assert.equal(Object.values(SHARES[p][metric]).reduce((a,b)=>a+b,0),1);
    assert.deepEqual(Object.values(SHARES[p][metric]),[.35,.15,.10,.10,.15,.10,.05]);
  }
  assert.equal(SUBSYS_GROUP.ground,'street');assert.equal(SUBSYS_GROUP.other,null);
});
test('X0b 120 fps only on PC, tier assignment never produces T2M',()=>{
  for(const p of ['T3','T2'])assert.equal(budgetFor(p,{targetFps:120}).frameMs,1000/120);
  for(const p of ['T2M','T1','T0'])assert.throws(()=>budgetFor(p,{targetFps:120}),/120/);
  assert.deepEqual([0,1,2,3].map(provisionalProfileFromTier),['T0','T1','T2','T3']);
});
