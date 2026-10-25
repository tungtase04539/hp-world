import test from 'node:test';
import assert from 'node:assert/strict';
import {horizonTiles,horizonAssetURL,horizonBudget} from '../js/horizon_policy.js';
const tiles=Array.from({length:2000},(_,i)=>({x:i%50-10,z:Math.floor(i/50)-10,file:`${i}.bin.gz`}));
test('every tier bounds HLOD draw calls while retaining nearest cells',()=>{
  for(const tier of [0,1,2,3])for(const [x,z,h]of [[0,0,2],[1200,-700,600],[48000,24800,600],[-6900,-6800,150]]){
    const out=horizonTiles(tiles,x,z,h,tier);assert.ok(out.length<=(tier<=1?24:64));
    assert.equal(new Set(out.map(t=>t.key)).size,out.length);
    for(let i=1;i<out.length;i++)assert.ok(out[i].d>=out[i-1].d);
    const nearest=tiles.map(t=>Math.hypot(t.x*1000+500-x,t.z*1000+500-z)).sort((a,b)=>a-b)[0];
    if(nearest<3200)assert.equal(out[0].d,nearest);
  }
});
test('negative coordinates retain unique ownership and tie ordering is reproducible',()=>{
  const a=horizonTiles(tiles,0,0,600,3),b=horizonTiles([...tiles].reverse(),0,0,600,3);
  assert.deepEqual(a,b);assert.ok(a.some(t=>t.x<0&&t.z<0));
});
test('empty or remote terrain needs no resident building cell',()=>{
  assert.deepEqual(horizonTiles([],0,0,0,1),[]);
  assert.deepEqual(horizonTiles(tiles,100000,100000,600,3),[]);
});
test('worker payload URLs stay relative to the game page, including a Pages subdirectory',()=>{
  for(const base of ['http://127.0.0.1:9794/index.html','https://example.test/hp-world/index.html']){
    const expected=new URL('assets_lite/horizon/0_1.bin.gz?v=abcdef',base).href;
    assert.equal(horizonAssetURL('assets_lite/horizon/0_1.bin.gz','local','abcdef',base),expected);
    assert.equal(horizonAssetURL('assets_lite/horizon/0_1.bin.gz','pages','abcdef',base),expected);
  }
  assert.equal(horizonAssetURL('assets/horizon/land.png','cdn','abcdef','https://example.test/index.html'),'https://cdn.jsdelivr.net/gh/tungtase04539/hp-world@abcdef/assets/horizon/land.png');
});

test('software tier uses the same lite resources, terrain density and radius as tier 1',()=>{
  assert.deepEqual(horizonBudget(0),{limit:24,radius:3200,step:400,variant:'assets_lite'});
  assert.deepEqual(horizonBudget(0),horizonBudget(1));
  for(const h of [0,150,600])assert.deepEqual(horizonTiles(tiles,0,0,h,0),horizonTiles(tiles,0,0,h,1));
});
