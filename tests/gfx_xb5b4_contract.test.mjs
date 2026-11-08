import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker} from 'node:worker_threads';
import * as THREE from 'three';
import {rawInput,normalized,stateFor,run,fakeRenderer} from './fixtures/gfx_xb5b4/input.mjs';
import {measureRealRoads,realRoadState,ROAD_INDICES,HOURS} from './fixtures/gfx_xb5b4/real_roads.mjs';
import {createDressingState,finishDressingPlan} from '../js/gfx/street/context.js';
import {reservePlacement,trimDressing} from '../js/gfx/street/layout.js';
import {STREET_KIT,STREET_RULES} from '../js/gfx/street/street_data.js';
import {BIKE_PAINT,CH,OPT,optWord,kitMaterial,motorbikeGeometry,motorbikeFarGeometry} from '../js/models_kit.js';
import {bikeGeometry} from '../js/vehicles.js';
import {listWarm} from '../js/gfx/warmup.js';
import {poles} from '../js/gfx/street/poles.js';
import {wires} from '../js/gfx/street/wires.js';
import {ROADS_DT} from '../js/mapdata.js';

const root=new URL('../',import.meta.url),hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const available=['js/gfx/street/parked.js','js/gfx/street/parked_render.js'].every(p=>fs.existsSync(new URL(p,root)));
let parked,visual;
if(available){parked=await import('../js/gfx/street/parked.js');visual=await import('../js/gfx/street/parked_render.js');}
const profiles=['T3','T2','T2M','T1','T0'];
function ordered(x){if(Array.isArray(x))return x.map(ordered);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])]));return x;}
function finite(x){if(typeof x==='number')assert.ok(Number.isFinite(x));else if(x&&typeof x==='object'){assert.ok(!(x instanceof Map));for(const v of Object.values(x))finite(v);}else assert.notEqual(typeof x,'function');}
function canonical(plan){return {bikes:plan.bikes,bikeRows:plan.bikeRows,bikeLods:plan.bikeLods};}
function oneBike(type='scooter',extras={}){
 const source=run(parked,rawInput({cells:1,length:15})),b={...source.bikes[0],type,extras:{helmetMirror:false,helmetSeat:false,raincoat:false,cover:false,...extras}};
 const row={...source.bikeRows.find(r=>r.id===b.rowId),members:[b.id],memberFootprints:[{id:b.id,footprint:b.footprint}]};
 return {...source,bikes:[b],bikeRows:[row],bikeLods:{near:[b.id],mid:[b.id]}};
}
const pointDistance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);};
function disjoint(A,B){for(const P of [A,B])for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],nx=b[1]-a[1],nz=a[0]-b[0],pa=A.map(v=>v[0]*nx+v[1]*nz),pb=B.map(v=>v[0]*nx+v[1]*nz);if(Math.max(...pa)<=Math.min(...pb)+1e-7||Math.max(...pb)<=Math.min(...pa)+1e-7)return true;}return false;}
async function workerPlan(cells){return new Promise((resolve,reject)=>{let plan;const w=new Worker(new URL('./fixtures/gfx_xb5b4/worker.mjs',import.meta.url),{execArgv:[],workerData:{cells}});w.once('message',p=>{plan=p;});w.once('error',reject);w.once('exit',c=>{if(c||!plan)reject(Error('worker exit '+c));else resolve(plan);});});}
if(!available){
 test('XB5b4 requires imported parkedPass and buildParkedRows factory on the dispatch base',()=>assert.ok(available,'Missing parkedPass and/or buildParkedRows'));
}else{
 test('Provides are callable, source pins unchanged, source type mix and kit membership truthful',()=>{
  assert.equal(parked.parkedPass.id,6);assert.equal(parked.parkedPass.name,'bikes');assert.equal(typeof parked.parkedPass.run,'function');assert.equal(typeof visual.buildParkedRows,'function');
  for(const [name,pin] of Object.entries({street_kit:'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d',street_rules:'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7',sign_system:'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b'}))assert.equal(hash(fs.readFileSync(new URL('content/gfx/'+name+'.json',root),'utf8')),pin);
  assert.equal(STREET_KIT.items.length,67);assert.deepEqual(STREET_KIT.bike_row.type_mix,{scooter:.52,underbone:.3,manual_sport:.08,ebike:.07,bicycle:.03});
  const p=run(parked,rawInput({cells:8,length:90}));assert.ok(p.bikes.length>150);
  const types=new Set(p.bikes.map(b=>b.type));assert.deepEqual([...types].sort(),Object.keys(STREET_KIT.bike_row.type_mix).sort());
  for(const [type,weight] of Object.entries(STREET_KIT.bike_row.type_mix))assert.ok(Math.abs(p.bikes.filter(b=>b.type===type).length/p.bikes.length-weight)<.08,type+' source mix');
  for(const b of p.bikes){assert.equal(b.pass,6);assert.equal(b.count,1);assert.equal(b.item,undefined);assert.ok(Number.isInteger(b.paintToken)&&b.paintToken>=0&&b.paintToken<0x100000000);assert.equal(b.seq>=0,true);finite(b);}
  for(const row of p.bikeRows){assert.ok(row.members.length>0);assert.equal(row.count,0);assert.deepEqual(row.members,p.bikes.filter(b=>b.rowId===row.id).map(b=>b.id).sort());assert.equal(row.memberFootprints.length,row.members.length);}
 });
 test('two runs, shuffled canonical cells and 1/2/4 worker shards have identical canonical hashes',async()=>{
  const raw=rawInput(),a=run(parked,raw),b=run(parked,raw);assert.equal(hash(a),hash(b));
  const cells=[...new Set(a.input.bays.map(B=>B.cell))],reversed=run(parked,raw,[...cells].reverse());assert.equal(hash(canonical(a)),hash(canonical(reversed)));
  for(const n of [1,2,4]){
   const shards=await Promise.all(Array.from({length:n},(_,i)=>workerPlan(cells.filter((_,k)=>k%n===i).reverse())));
   const merged=stateFor(parked,raw);merged.bikes=shards.flatMap(p=>p.bikes);merged.bikeRows=shards.flatMap(p=>p.bikeRows);
   const stats={...a.stats.parked,densities:shards.flatMap(p=>p.stats.parked.densities).sort((a,b)=>a.bayId.localeCompare(b.bayId)),rejected:{}};
   for(const key of ['evidenceCells','knownZeroCells','fallbackCells','clockUnavailable','requested','placed','rows'])stats[key]=shards.reduce((n,p)=>n+p.stats.parked[key],0);
   for(const p of shards)for(const [k,v] of Object.entries(p.stats.parked.rejected))stats.rejected[k]=(stats.rejected[k]||0)+v;
   merged.stats.parked=stats;const combined=finishDressingPlan(merged,'T3');assert.equal(hash(ordered(combined)),hash(ordered(a)),'full plan workers='+n);
  }
  console.log('XB5b4 canonical full-plan hash='+hash(ordered(a))+' workers=main,1,2,4');
  assert.equal(hash(ordered(a)),'7ba93b1696a5da05e9c72eb19d90a9567ffd4a7e268f1363f32e8d352e8c2b25');
 });
 test('measured evidence, known zero, counted fallback and EV_BIKE_ROW calibration survive normalization without mutation',()=>{
  const raw=rawInput({cells:1,density:.5}),snapshot=JSON.stringify(raw),state=stateFor(parked,raw);parked.parkedPass.run(state);assert.equal(JSON.stringify(raw),snapshot);
  assert.equal(state.stats.parked.evidenceCells,raw.sides[0].n);assert.equal(state.stats.parked.fallbackCells,0);
  const densities=state.stats.parked.densities;assert.ok(densities.length>0);for(const d of densities){assert.equal(d.evidenceFactor,1);assert.equal(d.calibration,.5);assert.ok(d.density<=1.3);}
  const z=stateFor(parked,rawInput({cells:1,density:0}));parked.parkedPass.run(z);assert.equal(z.bikes.length,0);assert.equal(z.bikeRows.length,0);assert.equal(z.stats.parked.knownZeroCells,raw.sides[0].n);
  const f=stateFor(parked,rawInput({cells:1,density:-1}));parked.parkedPass.run(f);assert.equal(f.stats.parked.fallbackCells,raw.sides[0].n);
  const half=stateFor(parked,rawInput({cells:1,density:.25}));parked.parkedPass.run(half);assert.equal(half.stats.parked.densities[0].evidenceFactor,.5);
  const ordinal=rawInput({cells:1});ordinal.sides[0].ev=ordinal.sides[0].ev.map(()=>[0,0,0]);const zs=stateFor(parked,ordinal);parked.parkedPass.run(zs);assert.equal(zs.bikes.length,0);assert.equal(zs.stats.parked.fallbackCells,0);
  const direct=parked.prepareParkedInput({...raw,groundY:()=>2,inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false},{densityAt:()=>-1});assert.ok(direct.sides.every(S=>S.bikeDensity.every(d=>d===.5)));
  const strip=rawInput({cells:1,density:.5});for(let k=20;k<30;k++)strip.sides[0].vb[k]=0;const p=run(parked,strip);for(const b of p.bikes)for(const [x] of b.footprint)assert.ok(x<=strip.sides[0].ax+60||x>=strip.sides[0].ax+90);
 });
 test('authored class/use/family/overlay density product, peak clamp and unavailable facts stay explicit',()=>{
  for(const overlay of ['MARKET','WATERFRONT','PORT','PARK_EDGE','LANDMARK']){
   const state=stateFor(parked,rawInput({cells:1,length:15,density:.5,overlays:[overlay]}));parked.parkedPass.run(state);
   for(const d of state.stats.parked.densities)assert.equal(d.density,Math.min(1.3,d.source*d.use*d.overlayFamily*d.hourFactor*d.nightFactor*d.evidenceFactor));
  }
  for(const roadClass of ['p','s','t','r','h','w']){const state=stateFor(parked,rawInput({cells:1,length:15,roadClass}));parked.parkedPass.run(state);assert.ok(state.stats.parked.densities.every(d=>d.source===STREET_RULES.bikes_per_m[roadClass.toUpperCase()]));}
 });
 test('real road uses canonical RB fronts and view densities; pass 1/2 stream and supplied facts survive pass 6',()=>{
  const road=parked.prepareParkedInput({ROADS_DT,roadIndices:[0],hour:12,panoSpots:[]}),state=createDressingState(road);
  assert.equal(road.completeness.complete,true);assert.ok(state.bays.length>0);const inputHash=hash(road);
  parked.parkedPass.run(state);assert.equal(hash(road),inputHash);assert.ok(state.stats.parked.evidenceCells>0);
  assert.ok(state.stats.parked.densities.some(d=>d.evidencePerM!==null));
  const wide=createDressingState(parked.prepareParkedInput({ROADS_DT,roadIndices:[12],hour:12,panoSpots:[]}));parked.parkedPass.run(wide);
  const real=finishDressingPlan(wide);assert.ok(real.bikes.length>0&&real.bikeRows.length>0);for(const row of real.bikeRows)assert.ok(row.members.every(id=>real.bikes.some(b=>b.id===id)));
  const raw=rawInput({cells:1,length:60}),S=raw.sides[0],legacy=[10,40].map(t=>({x:S.ax+t,y:2,z:S.az-6,heading:0,kind:0,S}));
  const s=stateFor(parked,raw,{poleI:legacy,spans:[legacy]});poles.run(s);wires.run(s);
  assert.ok(s.items.length>0&&s.wires.length>0);const before=hash({items:s.items,wires:s.wires,colliders:s.colliders,seq:s.seq});
  parked.parkedPass.run(s);assert.equal(hash({items:s.items,wires:s.wires,colliders:s.colliders,seq:s.seq}),before);
 });
 test('XB5b4FU real-road census preserves authored half-bay zero and at least two parkable rows',()=>{
  const census=measureRealRoads();assert.equal(new Set(ROAD_INDICES).size,6);assert.equal(new Set(census.rows.map(r=>r.class)).size,4);
  assert.equal(census.rows.length,ROAD_INDICES.length*HOURS.length);
  for(const r of census.rows){assert.equal(r.complete,true);assert.ok(r.bays>0);assert.ok(r.peakDensity<=1.3);assert.ok(r.requested>=r.placedBeforeTrim);assert.equal(r.bikes,r.placedBeforeTrim);}
  for(const hour of HOURS){
   const r=census.rows.find(r=>r.index===0&&r.hour===hour);assert.ok(r.requested>0);assert.equal(r.bikes,0);assert.equal(r.rows,0);
   assert.ok(r.bands.every(b=>b.spillAvailable<parked.PARKED_ENVELOPE.depth));
   assert.ok(r.rejected['open-shop-half']>0);
  }
  // XD3 §7/§8 and street_rules passes[5], zones.walk/kerb: even the
  // narrow-sidewalk kerb fallback is only .7m and cannot straddle the walk lane.
  assert.equal(parked.PARKED_ENVELOPE.depth,1.9);assert.ok(.7<parked.PARKED_ENVELOPE.depth);
  for(const angle of [60,75,90])for(const jitter of [-7,0,7]){
   const a=(angle+jitter)*Math.PI/180,depth=1.9*Math.abs(Math.sin(a))+.66*Math.abs(Math.cos(a));
   assert.ok(depth>=1.9-1e-7,'no authored pose can fit the narrow kerb band');
  }
  const state=realRoadState(12,12),plan=finishDressingPlan(state,'T3');assert.ok(plan.bikeRows.length>=2);assert.ok(plan.bikes.length>=2);
  for(const b of plan.bikes){
   assert.equal(b.openShop,false);const S=plan.input.sides.find(s=>s.id===b.side);
   for(const [x,z] of b.footprint){
    const lat=(x-S.ax)*S.nx+(z-S.az)*S.nz;
    assert.ok(lat>=S.xs.curb+.7+S.walkWidth-1e-7&&lat<=S.xs.fac);
    assert.equal(Math.floor(x/300)+':'+Math.floor(z/300),b.cell);
   }
  }
 });
 test('hour 0/7/12/20/23, inverted residential curve, authored night and always exceptions',()=>{
  const got={};for(const h of [0,7,12,20,23]){const s=stateFor(parked,rawInput({cells:1,hour:h,use:'cafe',shopType:'ca_phe'}));parked.parkedPass.run(s);got[h]=s.stats.parked.densities[0];const d=got[h];assert.equal(d.hourFactor,STREET_RULES.hours.cafe[h]);assert.equal(d.nightFactor,h<5||h>=22?.15:1);}
  for(const h of [0,7,12,20,23]){const s=stateFor(parked,rawInput({cells:1,hour:h,use:'residential',shopType:null}));parked.parkedPass.run(s);const d=s.stats.parked.densities[0];assert.equal(d.hourFactor,h>=7&&h<22?1-STREET_RULES.hours.residential[h]:0);if(h===0||h===23)assert.equal(s.bikes.length,0);}
  for(const [use,shopType] of [['drink_night','bia'],['office','khach_san']]){const s=stateFor(parked,rawInput({cells:1,hour:23,use,shopType}));parked.parkedPass.run(s);assert.equal(s.stats.parked.densities[0].nightFactor,1);assert.ok(s.stats.parked.densities[0].hourFactor>0);}
  const noClock=stateFor(parked,rawInput({cells:1,hour:null}));parked.parkedPass.run(noClock);assert.equal(noClock.bikes.length,0);assert.ok(noClock.stats.parked.clockUnavailable>0);
 });
 test('actual transformed footprints respect spacing, 1.2m doors, shop half-bay, walk/carriage/pano and pole/tree clearances',()=>{
  const raw=rawInput({cells:1,length:240,density:.5}),S=raw.sides[0];raw.facades[0].doors=[{x:S.ax+40,z:S.az-S.xs.fac,isShop:false,width:1.2,normal:[0,0,1]}];
  const poles=[{x:S.ax+65,z:S.az-8,r:.18,kind:'pole'},{x:S.ax+105,z:S.az-8,r:.3,kind:'tree'}];
  const state=stateFor(parked,raw,{poleI:[{...poles[0],S:raw.sides[0]}],obstHit:(x,z,r)=>poles.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+r),nearPano:(x,z,r)=>Math.hypot(x-S.ax-150,z-S.az+8)<r});
  // Canonical tree footprint is an injected fact, never a future producer.
  state.input=Object.freeze({...state.input,trees:[{x:poles[1].x,z:poles[1].z,r:poles[1].r}]});parked.parkedPass.run(state);const p=finishDressingPlan(state);assert.ok(p.bikes.length>20);
  for(const b of p.bikes){
   assert.ok(b.pitch>=.68&&b.pitch<=.95);assert.ok([60,75,90].includes(b.angle));assert.ok(Math.abs(b.yawJitter)<=7*Math.PI/180+1e-9);assert.ok(Math.abs(b.lateralJitter)<=.12+1e-9);
   for(const [x,z] of b.footprint){assert.ok(z<S.az-4.7&&z>=S.az-S.xs.fac-1e-6);assert.ok(Math.hypot(x-S.ax-150,z-S.az+8)>=3-1e-6);assert.ok(Math.abs(x-S.ax-40)>=.6-1e-6);}
   for(const pole of poles){const distance=Math.min(...b.footprint.map((a,i)=>pointDistance([pole.x,pole.z],a,b.footprint[(i+1)%4])));assert.ok(distance>=pole.r+(pole.kind==='tree'?.5:.4)-1e-6);}
   const bay=p.input.bays.find(B=>B.id===b.bayId);if(p.choices[bay.id].hourFactor>0){assert.ok(b.footprint.every(([,z])=>S.az-z<=(S.xs.curb+S.xs.fac)/2+1e-6)||!b.openShop);}
  }
  for(let i=0;i<p.bikes.length;i++)for(let j=i+1;j<p.bikes.length;j++)assert.ok(disjoint(p.bikes[i].footprint,p.bikes[j].footprint));
  for(const row of p.bikeRows){assert.ok(row.gapAfter>=.9&&row.gapAfter<=1.4);assert.ok(row.gapEvery>=6&&row.gapEvery<=14);for(const facing of row.facingRuns)assert.ok(facing.requested>=4&&facing.requested<=12);}
  const plain=run(parked,rawInput({cells:1,length:90,density:.5}));let measuredPitch=0,measuredGap=0;
  for(const row of plain.bikeRows){const members=row.members.map(id=>plain.bikes.find(b=>b.id===id)).sort((a,b)=>a.pose.x-b.pose.x);
   for(let i=1;i<members.length;i++){const a=members[i-1],b=members[i];if(Number(b.id.slice(-4))===Number(a.id.slice(-4))+1){assert.ok(Math.abs(b.pose.x-a.pose.x-a.pitch)<1e-6);measuredPitch++;}}
  }
  const rows=plain.bikeRows.map(row=>({...row,members:row.members.map(id=>plain.bikes.find(b=>b.id===id))})).sort((a,b)=>a.members[0].pose.x-b.members[0].pose.x);
  for(let i=1;i<rows.length;i++){const A=rows[i-1],B=rows[i],gap=Math.min(...B.members.flatMap(b=>b.footprint.map(p=>p[0])))-Math.max(...A.members.flatMap(b=>b.footprint.map(p=>p[0])));assert.ok(Math.abs(gap-A.gapAfter)<1e-6);assert.ok(gap>=.9-1e-6&&gap<=1.4+1e-6);measuredGap++;}
  assert.ok(measuredPitch>10&&measuredGap>2);
 });
 test('shared private occupancy, row metadata does not consume caps, atomic nested profile transforms and exact per-cell boundaries',()=>{
  const state=stateFor(parked,rawInput({cells:1,length:240,density:1}));const B=state.bays[0];reservePlacement(state,{id:'prior/seat',pass:5,kind:'seat',pose:{x:B.pose.x,y:2,z:B.pose.z+1,yaw:0},body:{min:[-1,0,-1],max:[1,1,1]},side:B.side});
  const seq=state.seq;parked.parkedPass.run(state);assert.equal(state.seq,seq);const before=state.privateOccupancy.size,plans=profiles.map(p=>finishDressingPlan(state,p));assert.equal(state.privateOccupancy.size,before);
  for(let i=0;i<plans.length;i++){const p=plans[i],prev=i?new Map(plans[i-1].bikes.map(b=>[b.id,b])):null;for(const b of p.bikes)if(prev)assert.deepEqual(b,prev.get(b.id));assert.ok(p.bikes.length<=STREET_RULES.caps.instances[p.profile].bikes_mid);assert.ok(p.bikeLods.near.filter(id=>p.bikes.some(b=>b.id===id)).length<=STREET_RULES.caps.instances[p.profile].bikes_near);for(const row of p.bikeRows)assert.ok(row.members.every(id=>p.bikes.some(b=>b.id===id)));}
  assert.equal(plans.at(-1).bikeLods.near.length,0);
  // Isolate trimming from physical capacity: 600+1 real member descriptors, zero-cost row metadata.
  const capState=createDressingState(normalized(rawInput({cells:1})));for(let i=0;i<4001;i++){const id='cap/'+String(i).padStart(4,'0');capState.bikes.push({id,groupId:id+'/row',rowId:id+'/row',kind:'bike',pass:6,bucket:'bikes_mid',count:1,cell:'0:0',pose:{x:1,y:2,z:1,yaw:0}});capState.bikeRows.push({id:id+'/row',groupId:id+'/row',kind:'bikeRow',pass:6,bucket:'bikes_mid',count:0,cell:'0:0',members:[id]});}
  for(const profile of profiles){const cap=STREET_RULES.caps.instances[profile],selected=trimDressing(capState,profile);assert.equal(selected.bikes.length,cap.bikes_mid);assert.equal(selected.bikeRows.length,cap.bikes_mid);assert.equal(selected.bikeLods.near.filter(id=>!id.endsWith('/row')).length,cap.bikes_near);}
 });
 test('real riderless variant geometry, finite bounded silhouettes, paint and PARKED attributes; no generic prop substitution',async()=>{
  const p=run(parked,rawInput({cells:4,length:240,wet:true})),renderer=fakeRenderer(),before=listWarm().length,v=visual.buildParkedRows(p,{renderer});await v.ready;
  const stats=v.frameStats();assert.deepEqual(Object.keys(stats.adapters).sort(),Object.keys(STREET_KIT.bike_row.type_mix).sort());assert.match(stats.adapters.manual_sport,/local.*manual/);assert.match(stats.adapters.ebike,/local.*electric/);assert.match(stats.adapters.bicycle,/bikeGeometry/);
  assert.ok(v.meshes.length>0);for(const m of v.meshes){const g=m.geometry;assert.ok(g.boundingBox&&!g.boundingBox.isEmpty());for(const a of Object.values(g.attributes))for(const n of a.array)assert.ok(Number.isFinite(n));const k=g.getAttribute('aKit'),o=g.getAttribute('aOpt');for(let i=0;i<k.count;i++){assert.equal(k.getZ(i),0);assert.equal(Math.floor(o.getX(i)/4096)%2,1);}}
  const planHash=hash(p),source=bikeGeometry(true),sourceHash=hash(Array.from(source.attributes.position.array));let sourceDisposed=0,sharedDisposed=0;
  source.addEventListener('dispose',()=>sourceDisposed++);kitMaterial({name:'parked'}).addEventListener('dispose',()=>sharedDisposed++);
  for(const type of Object.keys(STREET_KIT.bike_row.type_mix)){
   const focus=p.bikes.find(b=>b.type===type);v.update({position:focus.pose});
   for(const m of v.meshes.filter(m=>m.userData.lod===0&&m.visible))for(const r of m.userData.parkedRanges){const b=p.bikes.find(b=>b.id===r.id),pos=m.geometry.attributes.position,color=m.geometry.attributes.color,paint=new THREE.Color(BIKE_PAINT[b.paintToken%BIKE_PAINT.length]),opt=m.geometry.attributes.aOpt;let painted=false;
    for(let i=r.vertexOffset;i<r.vertexOffset+r.vertexCount;i++){painted||=Math.abs(color.getX(i)-paint.r)<1e-6&&Math.abs(color.getY(i)-paint.g)<1e-6&&Math.abs(color.getZ(i)-paint.b)<1e-6;assert.equal(opt.getX(i),optWord([OPT.PARKED,...(b.extras.helmetMirror?[OPT.MIRRORHELM]:[])],b.seed));}assert.ok(painted,'actual kit paint '+b.id);
    for(let i=r.vertexOffset;i<r.vertexOffset+r.vertexCount;i++){const dx=pos.getX(i)-b.pose.x,dz=pos.getZ(i)-b.pose.z,c=Math.cos(b.pose.yaw),s=Math.sin(b.pose.yaw);assert.ok(Math.abs(dx*c-dz*s)<=.33+.006);assert.ok(Math.abs(dx*s+dz*c)<=.95+.006);assert.ok(pos.getY(i)>=b.pose.y-.006&&pos.getY(i)<=b.pose.y+1.5+.006);}
   }
  }
  const geometry=v.frameStats().geometry;for(const type of Object.keys(STREET_KIT.bike_row.type_mix)){assert.ok(geometry[type+':0'].sourceTriangles>0);assert.ok(geometry[type+':1'].sourceTriangles>0);}
  assert.notEqual(geometry['manual_sport:0'].sourceTriangles,geometry['scooter:0'].sourceTriangles);assert.notEqual(geometry['ebike:0'].sourceTriangles,geometry['bicycle:0'].sourceTriangles);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};v.meshes.find(m=>m.userData.lod===1).material.onBeforeCompile(shader);assert.match(shader.vertexShader,/kitBit\(12\.0\).*0\.0/);assert.match(shader.fragmentShader,/texture2D\(uParkedAtlas/);
  assert.ok(renderer.log.some(x=>x[0]==='render'&&x[1]>0&&x[2]===0&&x[3]>0&&x[4]));assert.ok(stats.resources.gpuBytes>0);assert.ok(stats.resources.cpuBytes>0);assert.ok(stats.resources.textures<=1);
  v.dispose();v.dispose();assert.equal(listWarm().length,before);assert.equal(renderer.listenerCount(),0);const after=v.frameStats();assert.equal(after.calls,0);assert.equal(after.resources.gpuBytes,0);assert.equal(after.resources.geometries,0);assert.equal(after.resources.variantGeometries,0);assert.equal(after.resources.textures,0);assert.equal(hash(p),planHash);assert.equal(hash(Array.from(source.attributes.position.array)),sourceHash);assert.equal(sourceDisposed,0);assert.equal(sharedDisposed,0);
 });
 test('XB5b4FU motorbike factories remain fresh and later source geometry survives adapter disposal',async()=>{
  const snapshot=g=>({attributes:Object.fromEntries(Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b)).map(([k,a])=>[k,{count:a.count,itemSize:a.itemSize,normalized:a.normalized,data:hash(Array.from(a.array))}])),indexCount:g.index.count,index:hash(Array.from(g.index.array))});
  const sources=[];let disposed=0;
  try{
   for(const make of [()=>motorbikeGeometry('scooter'),()=>motorbikeFarGeometry({rider:false})]){
    const a=make(),b=make();sources.push(a,b);assert.notEqual(a,b);assert.deepEqual(snapshot(a),snapshot(b));
    for(const key of Object.keys(a.attributes))assert.notEqual(a.attributes[key].array,b.attributes[key].array,'fresh attribute '+key);
    assert.notEqual(a.index.array,b.index.array);a.addEventListener('dispose',()=>disposed++);b.addEventListener('dispose',()=>disposed++);
   }
   const before=snapshot(sources[0]),p=oneBike(),v=visual.buildParkedRows(p,{renderer:fakeRenderer()});
   try{await v.ready;v.update({position:p.bikes[0].pose});}finally{v.dispose();}
   const later=motorbikeGeometry('scooter');sources.push(later);assert.deepEqual(snapshot(later),before);assert.deepEqual(snapshot(sources[0]),before);assert.equal(disposed,0);
  }finally{sources.forEach(g=>g.dispose());}
 });
 test('XB5b4FU uniform fit preserves source proportions and discloses self-made variants awaiting look approval',async()=>{
  const p=oneBike(),v=visual.buildParkedRows(p,{renderer:fakeRenderer()});
  try{
   await v.ready;v.update({position:p.bikes[0].pose});const stats=v.frameStats(),measurement=stats.geometry['scooter:0'];
   assert.equal(typeof measurement.fitScale,'number');assert.ok(measurement.fitScale>0&&measurement.fitScale<=1);
   const b=p.bikes[0],g=v.meshes.find(m=>m.userData.lod===0).geometry.clone();
   try{
    g.translate(-b.pose.x,-b.pose.y,-b.pose.z);g.rotateY(-b.pose.yaw);g.computeBoundingBox();
    const size=g.boundingBox.getSize(new THREE.Vector3()).toArray();
    for(let i=0;i<3;i++)assert.ok(Math.abs(size[i]/measurement.sourceBounds[i]-measurement.fitScale)<.006,'axis '+i+' keeps source proportion');
   }finally{g.dispose();}
   assert.deepEqual(stats.missingSourceVariants.map(v=>[v.type,v.part,v.lods,v.needsLookApproval]),[
    ['manual_sport','body',[0,1],true],['ebike','body',[0,1],true],['bicycle','far',[1],true]]);
   stats.missingSourceVariants[0].needsLookApproval=false;assert.equal(v.frameStats().missingSourceVariants[0].needsLookApproval,true);
  }finally{v.dispose();}
 });
 test('XB5b4FU helmet brim and ridge use the helmet channel only near with at most forty extra triangles',async()=>{
  for(const type of Object.keys(STREET_KIT.bike_row.type_mix)){
   const counts=[];
   for(const extras of [{},{helmetMirror:true},{helmetSeat:true},{helmetMirror:true,helmetSeat:true}]){
    const p=oneBike(type,extras),v=visual.buildParkedRows(p,{renderer:fakeRenderer()});
    try{
     await v.ready;v.update({position:p.bikes[0].pose});const row=[];
     for(const lod of [0,1]){
      const m=v.meshes.find(m=>m.userData.lod===lod),g=m.geometry,k=g.attributes.aKit;
      const range=m.userData.parkedRanges.find(r=>r.kind==='bike'),first=range.vertexOffset,last=first+range.vertexCount;
      let triangles=0,details=0;
      for(let i=0;i<g.index.count;i+=3){const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];if(ids.every(v=>v>=first&&v<last&&k.getX(v)===CH.HELM))triangles++;}
      // The visor and ridge use a darker helmet tint within the same material.
      for(let i=first;i<last;i++)if(k.getX(i)===CH.HELM&&g.attributes.color.getX(i)<.9)details++;
      row.push(triangles);if(lod===0&&(extras.helmetMirror||extras.helmetSeat))assert.ok(details>0,'near brim/ridge '+type);if(lod===1)assert.equal(details,0);
     }
     counts.push(row);
    }finally{v.dispose();}
   }
   const localMirror=['ebike','bicycle'].includes(type),shellNear=48,shellMid=30;
   for(const [i,mirror,seat] of [[1,1,0],[2,0,1],[3,1,1]]){
    const added=counts[i][0]-counts[0][0]-shellNear*(seat+(localMirror?mirror:0));
    assert.ok(added>0&&added<=40);assert.equal(added,20*(mirror+seat));
    assert.equal(counts[i][1]-counts[0][1],shellMid*(mirror+seat),'no mid detail triangles');
   }
  }
 });
 test('mutually exclusive LOD identities, T0 no near, T1 none beyond80m; submitted triangles and <=2 calls/cell with real budgets',async()=>{
  const raw=rawInput({cells:1,length:60,density:1}),state=stateFor(parked,raw);parked.parkedPass.run(state);
  for(const profile of profiles){const p=finishDressingPlan(state,profile),v=visual.buildParkedRows(p,{renderer:fakeRenderer()});await v.ready;const b=p.bikes[0];assert.ok(b);for(const distance of [0,20,25,40,80,80.01,100,120,120.01,150,301]){
   v.update({position:{x:b.pose.x,y:3,z:b.pose.z+distance}});const s=v.frameStats(),ids=[...s.visible.near,...s.visible.mid,...s.visible.far];assert.equal(new Set(ids).size,ids.length);assert.ok(s.cells.every(c=>c.calls<=2));assert.ok(s.submittedTriangles>=s.activeTriangles);assert.equal(s.submittedTriangles,s.cells.reduce((n,c)=>n+c.submittedTriangles,0));assert.equal(s.submittedTriangles,v.meshes.filter(m=>m.visible).reduce((n,m)=>n+m.geometry.drawRange.count/3,0));assert.equal(s.budget.ok,true);if(distance===0)assert.equal(ids.length,p.bikes.length);if(profile==='T0'){assert.equal(s.visible.near.length,0);assert.equal(s.visible.far.length,0);assert.equal(s.budget.limits.trianglesStreetTotal,null);}if(profile==='T1'&&distance>80&&distance<81)assert.ok(!ids.includes(b.id));if(distance>300)assert.equal(s.calls,0);
  }v.dispose();}
 });
 test('nested pitch/roll/scale transform uses measured geometry, preserves caller plan and fails finite/unknown-cost input',async()=>{
  const source=run(parked,rawInput({cells:1,length:15})),b=structuredClone(source.bikes[0]);b.pose={...b.pose,pitch:.07,roll:-.09,yaw:1.2};b.scale=[.9,1.03,.95];
  const row={...source.bikeRows.find(r=>r.id===b.rowId),members:[b.id],memberFootprints:[{id:b.id,footprint:b.footprint}]};
  const p={...source,bikes:[b],bikeRows:[row],bikeLods:{near:[b.id],mid:[b.id]}},before=hash(p),v=visual.buildParkedRows(p,{renderer:fakeRenderer()});await v.ready;v.update({position:b.pose});
  const M=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(b.pose.pitch,b.pose.yaw,b.pose.roll,'YZX')).scale(new THREE.Vector3(...b.scale)).setPosition(b.pose.x,b.pose.y,b.pose.z),bounds=new THREE.Box3();
  for(const x of [-.33,.33])for(const y of [0,1.5])for(const z of [-.95,.95])bounds.expandByPoint(new THREE.Vector3(x,y,z).applyMatrix4(M));
  const g=v.meshes.find(m=>m.userData.lod===0).geometry,pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){const point=new THREE.Vector3().fromBufferAttribute(pos,i);assert.ok(bounds.clone().expandByScalar(.006).containsPoint(point));}
  v.dispose();assert.equal(hash(p),before);
  for(const patch of [{type:'unknown'},{paint:0xff00ff},{pose:{...b.pose,x:NaN}},{opt:0}]){const bad=visual.buildParkedRows({...p,bikes:[{...b,...patch}]},{renderer:fakeRenderer()});await assert.rejects(bad.ready);assert.equal(bad.meshes.length,0);assert.equal(bad.frameStats().resources.gpuBytes,0);}
 });
 test('street and pipeline budget boundaries include submitted geometry, owned memory and preserve null T0 share',async()=>{
  const p=run(parked,rawInput({cells:1,length:15})),v=visual.buildParkedRows(p,{renderer:fakeRenderer(),castShadow:true,shadowPasses:2});await v.ready;
  v.update({position:p.bikes[0].pose});const s=v.frameStats(),limits=s.budget.limits;
  assert.equal(s.shadowCalls,2);assert.ok(s.shadowSubmittedTriangles>=s.shadowTriangles);assert.equal(s.callsTotal,s.calls+s.shadowCalls);
  const usage={callsStreet:limits.callsStreetTotal-s.calls,callsPipeline:limits.callsPipeline-s.calls-s.shadowCalls,trianglesStreet:limits.trianglesStreetTotal-s.submittedTriangles,trianglesPipeline:limits.trianglesPipeline-s.submittedTriangles-s.shadowSubmittedTriangles};
  v.update({position:p.bikes[0].pose},{budgetUsage:usage});assert.equal(v.frameStats().budget.ok,true);
  for(const key of Object.keys(usage)){v.update({position:p.bikes[0].pose},{budgetUsage:{...usage,[key]:usage[key]+1}});assert.equal(v.frameStats().budget.ok,false,key);}
  v.update({position:p.bikes[0].pose},{budgetUsage:{...usage,callsStreet:-1}});assert.equal(v.frameStats().budget.ok,false);v.dispose();
  const small=visual.buildParkedRows(p,{renderer:fakeRenderer(),maxBufferBytes:1});await assert.rejects(small.ready,/buffer budget/);assert.equal(small.frameStats().resources.gpuBytes,0);
  const wide=run(parked,rawInput({cells:1,length:60})),probe=visual.buildParkedRows(wide,{renderer:fakeRenderer()});await probe.ready;
  const initial=probe.frameStats().resources;probe.dispose();const growth=visual.buildParkedRows(wide,{renderer:fakeRenderer(),maxBufferBytes:Math.max(initial.gpuBytes,initial.cpuBytes)});await growth.ready;
  assert.throws(()=>growth.update({position:wide.bikes[0].pose}),/buffer budget/);assert.equal(growth.meshes.length,0);assert.equal(growth.frameStats().resources.gpuBytes,0);growth.dispose();
  const missing=visual.buildParkedRows(p,{renderer:fakeRenderer(),castShadow:true});await assert.rejects(missing.ready,/shadowPasses/);assert.equal(missing.frameStats().resources.gpuBytes,0);
 });
 test('renderer state restored, context restore rebakes, early dispose/failed bake release owned resources without publishing',async()=>{
  const p=run(parked,rawInput({cells:1,length:30})),renderer=fakeRenderer(),original=renderer.snapshot(),before=listWarm().length;
  const v=visual.buildParkedRows(p,{renderer});await v.ready;assert.deepEqual(renderer.snapshot(),original);const calls=renderer.log.filter(x=>x[0]==='render').length;renderer.event('webglcontextlost');assert.equal(v.frameStats().calls,0);renderer.event('webglcontextrestored');await v.ready;assert.ok(renderer.log.filter(x=>x[0]==='render').length>calls);v.dispose();
  const early=visual.buildParkedRows(p,{renderer:fakeRenderer()});early.dispose();await early.ready;assert.equal(early.meshes.length,0);assert.equal(early.frameStats().resources.gpuBytes,0);
  const failing=fakeRenderer();failing.render=()=>{throw Error('bake injected failure');};const snap=failing.snapshot(),bad=visual.buildParkedRows(p,{renderer:failing});await assert.rejects(bad.ready,/bake injected failure/);assert.deepEqual(failing.snapshot(),snap);assert.equal(bad.meshes.length,0);assert.equal(bad.frameStats().resources.gpuBytes,0);assert.equal(listWarm().length,before);
  const noRenderer=visual.buildParkedRows(p,{});await assert.rejects(noRenderer.ready,/renderer/i);assert.equal(noRenderer.meshes.length,0);
 });
}
