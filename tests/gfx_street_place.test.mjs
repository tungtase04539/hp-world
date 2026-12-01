import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {isMainThread,parentPort} from 'node:worker_threads';
import {runPlacementWorker} from './fixtures/nx292/worker_result.mjs';
import {placeStreet,PASSES} from '../js/gfx/street/place.js';
import {STREET_RULES} from '../js/gfx/street/street_data.js';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_street_scene.json',import.meta.url)));
export function sceneInput(){
 const sides=structuredClone(fixture.sides),ps=fixture.poles.map(p=>({...p,S:sides[p.S]}));
 const inRect=(x,z,r)=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3];
 const onCarriage=(x,z)=>sides.some(S=>Math.abs(x)<100&&Math.abs(z-S.az)<S.w/2);
 const inBuilding=(x,z)=>!inRect(x,z,fixture.park)&&sides.some(S=>Math.abs(x)<100&&(z-S.az)*S.side>=S.w/2+S.sw&&(z-S.az)*S.side<25);
 return {sides,poleI:ps.filter(p=>p.kind===0),poleLampI:ps.filter(p=>p.kind===1),trafoI:ps.filter(p=>p.kind===2),spans:fixture.spans.map(a=>a.map(i=>ps[i])),groundY:()=>0,inBuilding,onCarriage,
  openReal:(x,z)=>inRect(x,z,fixture.park),featured:(x,z)=>inRect(x,z,fixture.landmark),wideAt:()=>false,
  nearPano:(x,z)=>Math.hypot(x-fixture.pano[0],z-fixture.pano[1])<3,
  clearDisc:(x,z,r)=>!onCarriage(x,z)&&Math.hypot(x-fixture.pano[0],z-fixture.pano[1])>=3+r,
  obstHit:(x,z,r)=>Math.hypot(x-fixture.obstacle[0],z-fixture.obstacle[1])<r+fixture.obstacle[2]};
}
const sha=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
if(!isMainThread)parentPort.postMessage(sha(placeStreet(sceneInput(),{profile:'T3'})));
else {
 test('placement deterministic across runs and worker threads',async t=>{
  const a=sha(placeStreet(sceneInput(),{profile:'T3'}));assert.equal(a,sha(placeStreet(sceneInput(),{profile:'T3'})));
  const b=await runPlacementWorker(new URL(import.meta.url),{signal:t.signal});assert.equal(a,b);
 });
 test('profile sets only trim; every kept item has identical transform and order',()=>{
  const plans=['T3','T2','T2M','T1','T0'].map(profile=>placeStreet(sceneInput(),{profile}));
  for(let i=1;i<plans.length;i++){
   const upper=new Map(plans[i-1].items.map(p=>[p.id,p]));for(const p of plans[i].items)assert.deepEqual(p,upper.get(p.id));
   const wires=new Set(plans[i-1].wires.map(w=>w.id));for(const w of plans[i].wires)assert.ok(wires.has(w.id),w.id);
  }
  assert.deepEqual(PASSES.map(p=>p.id),[1,2,3,4,5,6,7,8]);
 });
 test('evidence poles retain positions, allowed types, and reject blocked twin shafts',()=>{
  const input=sceneInput(),plan=placeStreet(input,{profile:'T3'}),ps=plan.items.filter(p=>p.kind==='pole');
  assert.equal(ps.length,fixture.poles.length);assert.ok(plan.stats.twinDowngrades>0);
  for(const p of ps){const original=fixture.poles.find(o=>Math.hypot(p.x-o.x,p.z-o.z)<.01);assert.ok(original);const S=fixture.sides[original.S];
   if(original.kind!==2)assert.ok(STREET_RULES.classes[S.c.toUpperCase()].poles.types[p.item]);
   assert.ok(!input.onCarriage(p.x,p.z));assert.ok(!input.nearPano(p.x,p.z));assert.ok(Math.hypot(p.x-fixture.door[0],p.z-fixture.door[1])>fixture.door[2]);
  }
 });
 test('wire ranges, strand caps, MV, crossings, facade depth and body clearance',()=>{
  const input=sceneInput();
  for(const profile of ['T3','T2','T2M','T1','T0']){
   const plan=placeStreet(input,{profile});
   for(const s of plan.stats.spans){
    const range=s.range.map(n=>Math.round(n*(s.landmark?.3:1)));assert.ok(s.n>=range[0]&&s.n<=range[1],JSON.stringify(s));
    const ws=plan.wires.filter(w=>w.span===s.id);assert.equal(ws.filter(w=>w.mv).length,3);assert.ok(ws.filter(w=>w.strand!==undefined).length<=STREET_RULES.caps.instances[profile].wire_strands_near);
   }
   for(const w of plan.wires){
    for(let i=0;i<w.pts.length;i+=3){const [x,y,z]=w.pts.slice(i,i+3);assert.ok(y>2.6,w.id);if(w.cross)assert.ok(y>=(input.onCarriage(x,z)?6:5.5)-1e-5,w.id);}
    if(w.drop){const [x,y,z]=w.pts.slice(-3);assert.ok(y>=3&&y<=5.5);const p=plan.items.find(p=>p.id===w.pole),S=input.sides.find(s=>`${s.ri}:${s.si}:${s.side}`===p.side);assert.ok(Math.abs((z-S.az)*S.side-(S.w/2+S.sw))<.3);assert.ok(!input.inBuilding(x-S.nx*.31,z-S.nz*.31));}
   }
  }
 });
}
if(isMainThread)test('pure per-profile cost stays in session call and triangle budgets at five views',async()=>{
 const {buildKitMeshes}=await import('../js/gfx/street/meshes.js');const {countCost,SESSION_LIMITS,planCosts}=await import('../js/gfx/street/cull.js');
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const p=placeStreet(sceneInput(),{profile}),{costs,batches}=buildKitMeshes(p);
  try{
   assert.deepEqual(planCosts(p),costs);
   for(const [x,z]of [[0,0],[0,100],[0,200],[150,100],[-150,100]]){const c=countCost(p,{x,z},profile);assert.ok(c.calls<=SESSION_LIMITS[profile].calls,profile+JSON.stringify(c));assert.ok(c.triangles<=SESSION_LIMITS[profile].triangles,profile+JSON.stringify(c));}
  }finally{
   for(const geometry of new Set(batches.map(b=>b.mesh.geometry)))geometry.dispose();
  }
 }
});
if(isMainThread)test('crossing rejection, twin collider placement, and profile sampling are exercised',()=>{
 const input=sceneInput(),p=placeStreet(input,{profile:'T3'});
 assert.ok(p.stats.crossPlaced>0);assert.ok(p.stats.drops>0);assert.ok(p.stats.coils>0);assert.ok(p.stats.tangles>0);
 assert.ok(p.colliders.length>0);
 const reject=placeStreet({...input,wideAt:()=>true},{profile:'T3'});assert.equal(reject.stats.crossPlaced,0);assert.ok(reject.stats.crossDropped>p.stats.crossDropped);
 const weak=placeStreet(input,{profile:'T1'});assert.ok(weak.wires.every(w=>!w.droop&&!w.tangle));
 for(const w of weak.wires)if(w.span&&!w.far)assert.equal(w.pts.length,27);
 for(const w of p.wires)if(w.span&&!w.far)assert.equal(w.pts.length,51);
});

if(isMainThread)test('dense tangles retain three separated far cores without losing class caps',()=>{
 const p=placeStreet(sceneInput(),{profile:'T3'});
 for(const span of p.stats.spans){
  const far=p.wires.filter(w=>w.span===span.id&&w.far);
  assert.equal(far.length,span.tangle===2?3:span.tangle===1?2:1);
  assert.ok(far.every(w=>w.d>=.18));
  assert.equal(new Set(far.map(w=>w.pts[1])).size,far.length);
 }
});
