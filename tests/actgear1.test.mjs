import test from 'node:test';
import assert from 'node:assert/strict';
import * as life from '../js/shared/life2.js';
test('ACTGEAR1 empty inventories own the three implicit defaults',()=>{
 assert.equal(typeof life.ownsGear,'function');
 for(const id of ['life2_rod','life2_bait_cam','life2_kite_giay'])assert.equal(life.ownsGear(id,0),true,id);
 assert.equal(life.ownsGear('life2_rod_son',0),false);
 assert.equal(life.ownsGear('life2_rod_son',1),true);
 assert.equal(life.KITES[0].id,'life2_kite_giay');
});

test('ACTGEAR1 catalog preserves the legacy contract, prices and every default entitlement',async()=>{
 const {readFileSync}=await import('node:fs'),{createHash}=await import('node:crypto'),source=readFileSync(new URL('../js/shared/life2.js',import.meta.url),'utf8');
 const sha=text=>createHash('sha256').update(text).digest('hex');
 // ACTGEAR3 owner 17/11 moves MARKET to the live kiosk; other slices pin the dispatch-base (811ae2d4) js/shared/life2.js slices — self-contained, no git history needed.
 const BASE={'export const GEAR =':'d30046702f740de63d9efd2e2bc76b00441ecf3e74d93d9aec196fa7fdacf0d2','export const FISH =':'83894357d0ade5cedcd32d4154060a7889b5ee503ad3ae1701f27d2c3e12bd79','export const MARKET =':'f6ef89d3b3994987601ddcf8cbaeda87b9e88ca8cc577e9f0747a60771a71aef','export const KITE_FIELDS =':'2989e168f16931bdccb4ac3ff0a999b509fb9ca471a975ccdf37b9ff6bebc9d9'};
 for(const [start,end]of [['export const GEAR =','export const FISH_DAILY_CAP'],['export const FISH =','export const GEAR ='],['export const MARKET =','import {FISHING_SPOTS}'],['export const KITE_FIELDS =','export const CHECKINS =']]){
  const slice=text=>text.slice(text.indexOf(start),text.indexOf(end,text.indexOf(start))).replace(/export const KITES=[sS]*?export const FISH_DAILY_CAP/, 'export const FISH_DAILY_CAP');
  const got=start.includes('GEAR =')?source.slice(source.indexOf(start),source.indexOf('export const KITES=')):slice(source);
  assert.equal(sha(got),BASE[start],start);
 }
 assert.equal(life.FISH_DAILY_CAP,12000);assert.deepEqual(life.FISH.map(row=>row.price),[1800,1400,2200,1600]);
 const rows=[...life.RODS,...life.BAITS,...life.KITES];assert.equal(new Set(rows.map(row=>row.id)).size,rows.length);
 for(const row of rows){assert.ok(row.vi&&row.en);assert.equal(life.gearKind(row.id),life.RODS.includes(row)?'rod':life.BAITS.includes(row)?'bait':'kite');if(row.default){assert.equal(row.price,0);assert.equal(life.gearOffer(row.id),null);}else{assert.ok(row.price>0);assert.equal(life.gearOffer(row.id).price,row.price);}}
 assert.equal(life.gearKind('fish_ca_doi'),null);assert.equal(life.gearOffer('unknown'),null);
 for(const qty of [undefined,0,-1,NaN]){assert.equal(life.ownsGear('life2_rod_son',qty),false);assert.equal(life.ownsGear('life2_rod',qty),true);}
 for(const qty of [1,'3'])assert.equal(life.ownsGear('life2_rod_son',qty),true);
 assert.equal(life.GEAR_STALLS_LIVE,false);
 assert.equal(life.gearStallsPreview('?gearstall=1',{hostname:'127.0.0.1'}),true);
 assert.equal(life.gearStallsPreview('?gearstall=1',{hostname:'127.0.0.1',publicBuild:true}),false);
 assert.equal(life.gearStallsPreview('?gearstall=1',{hostname:'phocang.app'}),false);
 assert.equal(life.gearShops().length,1);assert.equal(life.nearestGearShops({x:1000,z:1000})[0].id,life.MARKET.id);
});
test('ACTGEAR1 bait weights conserve one RNG draw, all baseline odds and the delay clamp',()=>{
 const base={river:[35,20,15,30],lake:[10,40,35,15],canal:[15,35,20,30]};
 for(const [kind,weights]of Object.entries(base))for(const bait of life.BAITS){
  assert.ok(bait.delay>=.9&&bait.delay<=1);const actual=[0,0,0,0];
  for(let n=0;n<100;n++){let calls=0;const fish=life.pickFish(max=>{calls++;assert.equal(max,100);return n;},kind,bait.id);actual[life.FISH.indexOf(fish)]++;assert.equal(calls,1);}
  assert.equal(actual.reduce((a,b)=>a+b,0),100);assert.deepEqual(actual,life.fishWeights(kind,bait.id));
  if(!Object.keys(bait.bias).length)assert.deepEqual(actual,weights);
  for(const id of Object.keys(bait.bias))assert.ok(actual[life.FISH.findIndex(row=>row.id===id)]>weights[life.FISH.findIndex(row=>row.id===id)]);
  for(let hour=0;hour<24;hour++)for(const n of [0,3000,6000]){let calls=0;const ms=life.biteDelayMs(max=>{calls++;assert.equal(max,6001);return n;},{hour,kind,baitId:bait.id});assert.equal(calls,1);assert.ok(ms>=3000&&ms<=15000);}
 }
 assert.deepEqual(life.fishWeights('unknown','unknown'),base.river);
 assert.equal(life.biteDelayMs(()=>6000,{hour:12,kind:'canal',baitId:'life2_bait_cam'}),13750);
 assert.equal(life.biteDelayMs(()=>0,{hour:6,kind:'lake',baitId:'life2_bait_thinh'}),3000);
});
