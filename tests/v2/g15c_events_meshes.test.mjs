import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { activeEvents, zoneEventsForDay } from '../../js/shared/v2/events.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as E } from '../../js/shared/v2/clock.js';
import { setBenchesV2, BENCHES, BENCHES_V2 } from '../../js/shared/benches.js';
const read=n=>JSON.parse(fs.readFileSync(new URL(`../../content/v2/${n}.json`,import.meta.url)));
const tables=Object.fromEntries(['transit','transit_geo','world_v2','objects','events','economy','needs','world_copy'].map(n=>[n,read(n)]));
const eventModule=()=>import('../../js/v2/street_events.js');
const meshModule=()=>import('../../js/v2/world_meshes.js');
const atHour=(day,h)=>Math.floor(E+(day*24+h)*GAME_DAY_S/24*1000);
function fakeMap(){const layers=new Map();return {layers,registerLayer:(id,l)=>layers.set(id,l),setDestination(){}};}

test('G15c street schedules are exact G0/G23 occurrences with overlay copy and source positions',async()=>{
  const {activeStreetEvents,eventPresentation}=await eventModule();
  for(let day=-1;day<3;day++)for(let h=0;h<24;h++){
    const now=atHour(day,h),expected=tables.transit_geo.zones.flatMap(z=>activeEvents(tables.events,z.id,now,'v2-street-events'));
    assert.deepEqual(activeStreetEvents(tables,now),expected);
    for(const event of expected){const p=eventPresentation({...tables,events:{...tables.events,variants:[]}},event,now),source=tables.events.positions.find(r=>r.typeId===event.type&&r.zone===event.zone);assert.deepEqual({x:p.position.x,z:p.position.z},{x:source.x,z:source.z});assert.ok(p.lead);assert.doesNotMatch(p.tail,/\{(?:hours|zone)\}/);assert.ok(tables.world_copy.variants.some(v=>v.typeId===event.type&&v.lead.vi===p.lead));}
  }
});

test('G15c deterministic seed Voronoi adjacency respects separated zones and shared seed order',async()=>{
  const {zoneAdjacency}=await eventModule();
  const t={transit_geo:{playRadiusM:100,zones:[{id:'K1',seeds:[[-10,0]]},{id:'K2',seeds:[[0,0]]},{id:'K3',seeds:[[10,0]]}]}};
  assert.deepEqual(zoneAdjacency(t),{K1:['K2'],K2:['K1','K3'],K3:['K2']});
  const actual=zoneAdjacency(tables);assert.deepEqual(actual,zoneAdjacency(structuredClone(tables)));for(const [z,near]of Object.entries(actual)){assert.ok(!near.includes(z));for(const n of near)assert.ok(actual[n].includes(z));}
});

test('G15c relevant toasts throttle 120 real seconds, last 6s, queue minigame AND dialogue, silent end',async()=>{
  const {createStreetEventController}=await eventModule();
  let real=0,now=atHour(0,10),ui={minigame:true,dialogue:false,currentJob:null},pos={x:-20,z:0};const shown=[],hidden=[],notices=[];
  const t=structuredClone(tables);t.transit_geo={...t.transit_geo,playRadiusM:200,zones:[{id:'K1',name:{vi:'K1'},seeds:[[-20,0]]},{id:'K2',name:{vi:'K2'},seeds:[[0,0]]},{id:'K3',name:{vi:'K3'},seeds:[[20,0]]}]};
  // Use a real seed day/hour with a K1 occurrence; no scheduler fake.
  t.transit_geo.zones=t.transit_geo.zones.filter(z=>z.id==='K1');
  const event=zoneEventsForDay(t.events,'K1',0,'v2-street-events')[0];now=atHour(0,event.startHour+.25);
  const ctx={tables:t,tier:1,nowMs:()=>now,player:{pos:()=>pos},uiState:()=>ui,notify:n=>notices.push(n),map:fakeMap()};
  const c=createStreetEventController(ctx,{realNow:()=>real,show:p=>shown.push(p),hide:()=>hidden.push(real)});c.tick();assert.equal(shown.length,0);assert.ok(c.status().queued.length>0);
  ui={...ui,minigame:false,dialogue:true};real=1000;c.tick();assert.equal(shown.length,0);
  ui.dialogue=false;real=2000;c.tick();assert.equal(shown.length,1);assert.equal(shown[0].zone,'K1');const first=shown[0];
  real=7999;c.tick();assert.equal(c.status().shown,first.id);real=8000;c.tick();assert.equal(c.status().shown,null);assert.equal(hidden.at(-1),8000);
  // Visit another day's actual active occurrence, under the same real throttle.
  const next=zoneEventsForDay(t.events,'K1',1,'v2-street-events')[0];now=atHour(1,next.startHour+.25);real=121999;c.tick();assert.equal(shown.length,1);real=122000;c.tick();assert.equal(shown.length,2);
  ui.dialogue=true;real=123000;c.tick();assert.equal(c.status().shown,null);assert.ok(c.status().queued.includes(shown[1].id));ui.dialogue=false;real=130000;c.tick();assert.equal(shown.length,2);
  now=Math.ceil(E+(24+next.endHour)*GAME_DAY_S/24*1000);real=242000;c.tick();assert.ok(!c.status().queued.includes(next.id));assert.equal(shown.length,2,'no end toast');c.dispose();
});

test('G15c remote events notify quietly; current-job relevance allows distant toast and unavailable state suppresses it',async()=>{
  const {createStreetEventController}=await eventModule();const t=structuredClone(tables);t.transit_geo={...t.transit_geo,playRadiusM:200,zones:[{id:'K1',seeds:[[-20,0]]},{id:'K2',seeds:[[0,0]]},{id:'K3',seeds:[[20,0]]}]};
  let day=0,event,now;
  for(;day<200;day++){event=zoneEventsForDay(t.events,'K3',day,'v2-street-events').find(e=>t.events.rows.find(r=>r.id===e.type).jobModifiers.length);if(event){now=atHour(day,event.startHour+.25);break;}}
  const job=t.events.rows.find(r=>r.id===event.type).jobModifiers[0].jobId,notices=[],shown=[];
  const ctx={tables:t,nowMs:()=>now,player:{pos:()=>({x:-20,z:0})},uiState:()=>({minigame:false,dialogue:false,currentJob:null}),notify:n=>notices.push(n),map:fakeMap()};
  const c=createStreetEventController(ctx,{realNow:()=>0,show:p=>shown.push(p)});c.tick();assert.ok(notices.some(n=>n.title));assert.ok(!shown.some(p=>p.id===event.id));c.dispose();
  const active=t.transit_geo.zones.flatMap(z=>activeEvents(t.events,z.id,now,'v2-street-events'));
  // Order the job's distant zone first to test its relevance independently of a
  // concurrent local toast. Adjacency still derives from the same seed coordinates.
  t.transit_geo.zones.reverse();const relevant=[];ctx.uiState=()=>({minigame:false,dialogue:false,currentJob:job});const r=createStreetEventController(ctx,{realNow:()=>0,show:p=>relevant.push(p)});r.tick();assert.equal(relevant[0].zone,'K3');r.dispose();
  ctx.uiState=()=>({unavailable:true});const unavailable=[];const u=createStreetEventController(ctx,{realNow:()=>0,show:p=>unavailable.push(p)});u.tick();assert.equal(unavailable.length,0);u.dispose();
});

test('G15c map layers cluster >6 within48px and combined LITE marker quota keeps 25 transit slots, no pulse',async()=>{
  const {clusterMarkers,markerQuota,drawWorldMarkers,startStreetEvents}=await eventModule();const rows=Array.from({length:80},(_,i)=>({id:'p'+String(i).padStart(3,'0'),x:i<8?10+i:100+i*10,z:i<8?20:100,labelRef:{table:'objects',key:['rows',0,'name']}}));
  const draw={ctx:new Proxy({},{get:(_,k)=>()=>{}}),width:1600,height:400,project:(x,z)=>[x,z],large:true};
  const clustered=clusterMarkers(rows,draw);assert.equal(clustered.find(p=>p.id==='p000').count,8);const quota=markerQuota(tables,8,1);assert.deepEqual(quota,{transit:25,events:8,objects:27});const marks=drawWorldMarkers(rows,draw,{limit:quota.objects});assert.equal(marks.length,27);assert.equal(marks.reduce((n,m)=>n+m.count,0),80);
  const map=fakeMap(),listeners=new Set(),hooks={on(name,fn){listeners.add(fn);return ()=>listeners.delete(fn);}},removed=[];const occurrence=zoneEventsForDay(tables.events,'K1',0,'v2-street-events')[0],now=atHour(0,occurrence.startHour+.25),ctx={tables,tier:1,nowMs:()=>now,player:{pos:()=>({x:0,z:0})},uiState:()=>({minigame:false,dialogue:false}),map,icons:{},notify(){}};
  const events=startStreetEvents(ctx,{hooks,document:null,unregisterLayer:id=>removed.push(id)});assert.equal(map.layers.get('v2events').enabled,true);let arcs=[];draw.ctx=new Proxy({},{get:(_,key)=>key==='arc'?(...a)=>arcs.push(a):()=>{}});const drawn=map.layers.get('v2events').draw({...draw,project:()=>[100,100]});assert.ok(drawn.length>0&&drawn.length<=quota.events);assert.ok(arcs.every(a=>a[2]===16),'no LITE pulsing rings');
  const previousMotion=Object.getOwnPropertyDescriptor(globalThis,'matchMedia');let reduced=false,projection=0;
  try{
    ctx.tier=3;Object.defineProperty(globalThis,'matchMedia',{configurable:true,value:()=>({matches:reduced})});
    const separated={...draw,project:()=>[80+(projection++)*80,200]};arcs=[];map.layers.get('v2events').draw(separated);assert.ok(arcs.some(a=>a[2]>=20),'full profile normally pulses active diamonds');
    reduced=true;projection=0;arcs=[];assert.ok(map.layers.get('v2events').draw(separated).length>0);assert.ok(arcs.every(a=>a[2]<20),'reduced motion suppresses full-profile pulse');
  }finally{if(previousMotion)Object.defineProperty(globalThis,'matchMedia',previousMotion);else delete globalThis.matchMedia;}
  events.dispose();assert.deepEqual(removed,['v2events']);assert.equal(listeners.size,0);
});

test('G15c D7 geometry uses profiles/radii/caps, keeps 16 legacy sites and adds seller only at eight legacy tea sites',async()=>{
  const {streetPlacementPlan,streetModelParts,partsTriangles,streetProfile,startWorldMeshes}=await meshModule();assert.equal(streetProfile(0),'T1');assert.equal(streetProfile(1),'T1');assert.equal(streetProfile(2),'T3');assert.equal(streetProfile(3),'T3');
  const plan=streetPlacementPlan(tables);assert.equal(plan.filter(p=>p.sellerOnly).length,8);assert.equal(plan.filter(p=>p.modelId==='bench_stone').length,44);assert.equal(plan.filter(p=>p.modelId==='tea_stall'&&!p.sellerOnly).length,22);assert.equal(plan.filter(p=>p.modelId==='bus_stop_shelter'||p.modelId==='bus_stop_pole').length,23);assert.equal(plan.filter(p=>p.modelId==='footpath_decal').length,1);assert.equal(plan.filter(p=>p.modelId==='pole_round_10_lamp').length,2);
  for(const tier of [0,1,2,3])for(const p of plan){const parts=streetModelParts(tables,p,tier),budget=tables.transit_geo.kit.models[p.modelId]?.budget;if(budget)assert.ok(partsTriangles(parts)<=budget.tris[tier>=2?'T3':'T1'],`${p.id} tier${tier}`);if(p.sellerOnly)assert.ok(parts.every(p=>!/^seat\d|^table/.test(p.id)),'legacy public furniture must not duplicate');}
  for(const [modelId,partId]of [['vending','display'],['fuel_station','price_pylon']])for(const tier of [1,3])assert.equal(streetModelParts(tables,plan.find(p=>p.modelId===modelId),tier).find(p=>p.id===partId).m,'emit','only authored night lightbox parts glow');
  for(const tier of [1,3]){
    const parts=streetModelParts(tables,plan.find(p=>p.modelId==='ward_board'),tier),board=parts.find(p=>p.id==='case'),notices=parts.find(p=>p.id==='notices'),glass=parts.find(p=>p.id==='glass');
    assert.ok(notices.p[2]>board.p[2]+board.s[2]/2,'paper atlas must be in front of the opaque board case');
    if(glass)assert.ok(notices.p[2]<glass.p[2]+glass.s[2]/2,'paper remains under the glass');
  }
  const scene=new THREE.Scene(),pos={x:-858.64,z:152.66};setBenchesV2(true);
  try{for(const tier of [1,3]){const meshes=startWorldMeshes({tables,tier,scene,player:{pos:()=>pos},nowMs:()=>atHour(0,21)},{surfaceY:()=>2,pState:{pos:{y:2}}},{document:null});const stats=meshes.stats();assert.ok(stats.calls>0);assert.ok(stats.cells.every(c=>c.calls<=6));assert.ok(stats.geometryBytes>0);assert.ok(stats.objects.every(o=>o.ceiling===null||o.triangles<=o.ceiling));assert.equal(stats.objects.find(o=>o.modelId==='bench_stone').radiusM,tier===1?60:120);meshes.root.traverse(m=>assert.equal(m.userData.gfxSys,'street'));Object.assign(pos,{x:-262,z:-1199.5});meshes.update(true);assert.ok(meshes.stats().cells.every(c=>c.calls<=6));meshes.dispose();assert.equal(scene.children.length,0);Object.assign(pos,{x:-858.64,z:152.66});}}
  finally{setBenchesV2(false);}assert.equal(BENCHES.length,16);assert.equal(BENCHES_V2.length,82);
  let hour=21;const night=startWorldMeshes({tables,tier:1,scene,player:{pos:()=>({x:-858.64,z:152.66})},nowMs:()=>atHour(0,hour)},{surfaceY:()=>2,pState:{pos:{y:2}}},{document:null});
  let glow;night.root.traverse(m=>{if(m.isMesh&&m.material.name==='g15.street.emit')glow=m.material;else if(m.isMesh)assert.equal(m.material.emissive.getHex(),0,'unlisted parts never glow');});assert.equal(glow.emissiveIntensity,1);hour=10;night.update();assert.equal(glow.emissiveIntensity,0);night.dispose();
  const broken=structuredClone(tables);broken.transit_geo.objects.find(p=>!p.render.existingGeometry).render.modelId='missing_authored_model';
  assert.throws(()=>startWorldMeshes({tables:broken,tier:1,scene,player:{pos:()=>pos},nowMs:()=>atHour(0,21)},{surfaceY:()=>2,pState:{pos:{y:2}}},{document:null}),/unknown_street_model/);assert.equal(scene.children.length,0,'failed recipe construction releases the owned root');
});
