import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Worker} from 'node:worker_threads';
import * as actual from '../js/gfx/kits/variant.js';
import * as ref from './fixtures/gfx_xb1/variant_ref.mjs';
const names=['tube_old','tube_90s','tube_new','fr_shop','fr_villa'];
const read=n=>JSON.parse(fs.readFileSync(new URL(`../content/gfx/kits/${n}.json`,import.meta.url)));
for(const name of names) test(`XB1 golden ${name}: 2000 seeds × ctx × neighbours`,()=>{
 const source=read(name), kit=read('variant/'+name);
 for(let seed=0;seed<2000;seed++) for(const ctx of [{},{floors:3,paint:source.params.paint.values[0],groundUse:'shop'}]) {
  assert.deepEqual(actual.sampleOnce(kit,seed,ctx),ref.sampleOnce(source,seed,ctx));
  const P=ref.sampleOnce(source,seed,ctx); assert.equal(actual.signature(kit,P),ref.signature(source,P));
  const adj=[ref.sampleOnce(source,seed+3),ref.sampleOnce(source,seed+8)];
  for(const near of [{sigs:new Set(),adj:[]},{sigs:new Set([ref.signature(source,adj[0]),ref.signature(source,adj[1]),ref.signature(source,P)]),adj}])
   assert.deepEqual(actual.sample(kit,seed,ctx,near),ref.sample(source,seed,ctx,near));
 }
});
test('XB1 extensions, salted streams, variantOf and forced pins',()=>{
 const kit={family:'fixture',rngMode:'salted',params:{a:{type:'int',min:2,max:7},n:{type:'normal',mu:5,sd:1,min:2,max:8,q:.1},b:{type:'beta',a:2,b:2,min:0,max:1,q:.01},flag:{type:'bool',pExpr:{base:0,coef:{b:1}}},mode:{type:'choice',values:['x','y'],weights:[1,1]},v:{type:'switch',key:'mode',cases:{x:{type:'int',min:0,max:0},y:{type:'int',min:1,max:1}}}},neighbour:{keys:['mode'],minDistance:1,tries:2,force:['mode']}};
 for(let seed=0;seed<1000;seed++){
  const p=actual.sampleOnce(kit,seed);assert.ok(p.a>=2&&p.a<=7&&Number.isInteger(p.a));assert.ok(p.n>=2&&p.n<=8);assert.ok(p.b>=0&&p.b<=1);assert.equal(p.v,p.mode==='x'?0:1);
  const added={...kit,params:{extra:{type:'bool',p:.5},...kit.params}};
  const {extra,...same}=actual.sampleOnce(added,seed);assert.deepEqual(p,same);
  assert.deepEqual(actual.variantOf(kit,seed,4,{}),actual.sampleOnce(kit,actual.hash32(seed+':4'),{}));
 }
 const pinned=actual.sample(kit,5,{mode:'x'},{sigs:new Set(),adj:[{mode:'x'}]});assert.equal(pinned.params.mode,'x');assert.equal(pinned.forced,true);
 const src=fs.readFileSync(new URL('../js/gfx/kits/variant.js',import.meta.url),'utf8');assert.doesNotMatch(src,/\bimport\s|Math\.random|\bDate\b|\bdocument\b/);
});
test('XB1 two module workers match main sampler',async()=>{
 for(const {family}of read('index').kits){
  const kit=read('variant/'+family),ctx={floors:3,groundUse:'shop'},adj=[actual.sampleOnce(kit,11,ctx),actual.sampleOnce(kit,27,ctx)],near={sigs:new Set(adj.map(p=>actual.signature(kit,p))),adj};
  const expected=Array.from({length:100},(_,seed)=>actual.sample(kit,seed,ctx,near));
  const run=()=>new Promise((resolve,reject)=>{const w=new Worker(new URL('./fixtures/gfx_xb1/worker.mjs',import.meta.url),{workerData:{mode:'sample',kit,ctx,near}});w.once('message',resolve);w.once('error',reject);});
  const results=await Promise.all([run(),run()]);for(const r of results)assert.deepEqual(r,expected,family);
 }
});
test('XB1 f4 grid, f11 minimum deviations and force exhaustion are replayable',()=>{
 const collective=read('variant/collective_old'),estate=read('variant/f11_estate');
 for(let i=0;i<100;i++){const p=actual.sampleOnce(collective,i,{floors:4,flats_top:3,commercial:.9});assert.equal(p.flatStates.length,12);assert.ok(p.flatStates.slice(0,3).every(x=>x.startsWith('GF_')));assert.ok(p.flatStates.slice(3).every(x=>!x.startsWith('GF_')));assert.ok(actual.sampleOnce(estate,i).deviations.length>=2);}
 const kit={family:'force',params:{paint:{type:'choice',values:['a','b','c'],weights:[1,1,1]},detail:{type:'int',min:0,max:100}},sigKeys:['paint','detail'],neighbour:{keys:['paint'],minDistance:2,tries:1,force:['paint']}};
 const first=actual.variantOf(kit,1,0,{}),out=actual.sample(kit,1,{}, {sigs:new Set(),adj:[first]});assert.equal(out.forced,true);assert.notEqual(out.params.paint,first.paint);
});
test('XB1 warehouse signature grids follow doors and stack distributions',()=>{
 const kit=read('variant/port_warehouse');for(let seed=0;seed<200;seed++){
  const p=actual.sampleOnce(kit,seed,{subtype:'portal_shed',bayCount:8,yard:true,yardRows:3,dock:true});assert.equal(p.doorPattern.length,8);assert.equal(p.doorPattern.filter(x=>x==='D').length,Math.max(1,Math.min(7,Math.round(8*p.doorRatio))));assert.equal(p.yardLayout.length,3);
  for(const row of p.yardLayout){const [kind,height,...colours]=row.split('/');assert.ok(['40ft','20ft','40hc'].includes(kind));assert.equal(colours.length,+height);assert.ok(+height>=1&&+height<=4);}
  const open=actual.sampleOnce(kit,seed,{subtype:'open_shed',bayCount:5});assert.deepEqual(open.doorPattern,Array(5).fill('O'));
 }
});
test('XB1 estate streets and construction heights use declared probability branches',()=>{
 const estate=read('variant/f11_estate'),site=read('variant/f12_roadside');
 for(const kit of [estate,site,read('variant/f10_suburban')])assert.equal(kit.rngMode,'salted');
 for(const [streetContext,expected]of [['avenue',.7],['estate',.35],['lane',.12]]){
  let count=0;for(let seed=0;seed<20000;seed++)count+=+actual.sampleOnce(estate,actual.hash32('street-prob:'+seed),{archetype:'LK_townhouse',streetContext}).shopSlot;
  assert.ok(Math.abs(count/20000-expected)<.02,streetContext);
 }
 for(const tallSite of [false,true]){let count=0;for(let seed=0;seed<20000;seed++)count+=+actual.sampleOnce(site,actual.hash32('site-prob:'+seed),{subkit:'site',tallSite}).crane;assert.ok(Math.abs(count/20000-(tallSite?.7:.1))<.02);}
});
