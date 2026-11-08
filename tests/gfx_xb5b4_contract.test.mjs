import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import * as THREE from 'three';
import {createDressingState, finishDressingPlan} from '../js/gfx/street/context.js';
import {STREET_KIT, STREET_RULES} from '../js/gfx/street/street_data.js';
import {reservePlacement,trimDressing} from '../js/gfx/street/layout.js';
import {sceneInput,emptyFootprints,visualPlan} from './fixtures/gfx_xb5b4/scene.mjs';
import {BIKE_PAINT,OPT,kitMaterial} from '../js/models_kit.js';
import {bikeGeometry} from '../js/vehicles.js';
import {listWarm} from '../js/gfx/warmup.js';

const root=new URL('../',import.meta.url);
const available=['parked.js','parked_render.js'].every(name=>fs.existsSync(new URL('js/gfx/street/'+name,root)));
let parkedPass, prepareParkedInput, buildParkedRows;
if(available){({parkedPass,prepareParkedInput}=await import('../js/gfx/street/parked.js'));({buildParkedRows}=await import('../js/gfx/street/parked_render.js'));}
const need=()=>assert.ok(available,'XB5b4 requires callable parkedPass and buildParkedRows, missing on dispatch base');
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const proof={};
function evidence(name,value){proof[name]=value;if(process.env.XB5B4_EVIDENCE){fs.mkdirSync(process.env.XB5B4_EVIDENCE,{recursive:true});fs.writeFileSync(process.env.XB5B4_EVIDENCE+'/measurements.json',JSON.stringify(proof,null,2));}}
function rendererStub(){
 let target=null,viewport=new THREE.Vector4(2,3,4,5),scissor=new THREE.Vector4(6,7,8,9),scissorTest=false,color=new THREE.Color(0x123456),alpha=.4;
 const listeners=new Map(),renders=[];
 return {renders,listeners,autoClear:true,xr:{enabled:true},domElement:{addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:(k,f)=>{if(listeners.get(k)===f)listeners.delete(k);}},
  getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getViewport:v=>v.copy(viewport),setViewport:(x,y,z,w)=>{viewport=x?.isVector4?x.clone():new THREE.Vector4(x,y,z,w);},
  getScissor:v=>v.copy(scissor),setScissor:(x,y,z,w)=>{scissor=x?.isVector4?x.clone():new THREE.Vector4(x,y,z,w);},getScissorTest:()=>scissorTest,setScissorTest:v=>{scissorTest=v;},
  getClearColor:v=>v.copy(color),getClearAlpha:()=>alpha,setClearColor:(v,a)=>{color.set(v);alpha=a;},clear(){},
  render(scene,camera){renders.push({target:target?.uuid,viewport:viewport.toArray(),camera:camera.type,members:scene.children.filter(m=>m.isMesh).flatMap(m=>m.geometry.userData.members??[])});},
 };
}
function input(options={}){need();return prepareParkedInput(sceneInput(options),{footprints:emptyFootprints()});}
function run(options={},cells){
 const s=createDressingState(input(options));
 if(cells){
  s.parkedCells=cells;const visit=new Map(cells.map((cell,i)=>[cell,i]));
  // Reorder the actual bay visits as well as the shard filter; choices stay canonical.
  s.bays=[...s.bays].sort((a,b)=>(visit.get(a.cell)??cells.length)-(visit.get(b.cell)??cells.length)||b.along-a.along);
 }
 parkedPass.run(s);return s;
}
const identities=p=>p;
if(!isMainThread){const s=run(workerData.options,workerData.cells);parentPort.postMessage({bikes:s.bikes,bikeRows:s.bikeRows,parked:s.stats.parked,rejections:s.rejections,rejectionCounts:s.rejectionCounts});}
else {
 test('XB5b4 Provides are imported callable producers and visual factory',async()=>{
  need();assert.equal(parkedPass.id,6);assert.equal(parkedPass.name,'bikes');assert.equal(typeof parkedPass.run,'function');assert.equal(typeof buildParkedRows,'function');
  const s=run(),p=finishDressingPlan(s,'T3');assert.ok(p.bikes.length>0);assert.ok(p.bikeRows.length>0);
  const v=buildParkedRows(p,{renderer:rendererStub()});assert.ok(Array.isArray(v.meshes));assert.equal(typeof v.ready.then,'function');for(const k of ['update','frameStats','dispose'])assert.equal(typeof v[k],'function');
  await v.ready;v.update({position:{x:60,y:4,z:50}});assert.ok(v.frameStats().submittedTriangles>0);v.dispose();
 });
 test('known-zero evidence never becomes fallback; measured density retains EV calibration',()=>{
  need();const z=run({density:0});assert.equal(z.bikes.length,0);assert.equal(z.bikeRows.length,0);assert.equal(z.stats.parked.fallbackCells,0);
  const s=run({density:.5});assert.ok(s.bikes.length>0);assert.equal(s.stats.parked.fallbackCells,0);
  assert.ok(s.stats.parked.densities.every(d=>d.evidencePerM===.5&&d.coverage===1));
  assert.ok(run().stats.parked.fallbackCells>0);
 });
 test('two runs, shuffled cells, and 1/2/4 worker shards retain canonical identities',async()=>{
  need();for(const options of [{},{count:1,width:300,density:1,sharedSlot:true}]){
  const s=run(options),p=finishDressingPlan(s,'T3'),hash=sha(identities(p));
  assert.equal(sha(identities(finishDressingPlan(run(options),'T3'))),hash);
  const cells=[...new Set(s.input.bays.map(b=>b.cell))].reverse();
  assert.equal(sha(identities(finishDressingPlan(run(options,cells),'T3'))),hash);
  for(const n of [1,2,4]){
   const pieces=await Promise.all(Array.from({length:n},(_,i)=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{options,cells:cells.filter((_,k)=>k%n===i)}});w.once('message',resolve);w.once('error',reject);w.once('exit',c=>{if(c)reject(Error('worker exit '+c));});
   })));
   const merged=createDressingState(input(options)),stats={...pieces[0].parked,densities:[],rejected:{}};
   for(const key of ['fallbackCells','evidenceCells','zeroCells','candidates','placed','rows'])stats[key]=0;
   for(const part of pieces){merged.bikes.push(...part.bikes);merged.bikeRows.push(...part.bikeRows);merged.rejections.push(...part.rejections);
    for(const [k,v] of Object.entries(part.rejectionCounts))merged.rejectionCounts[k]=(merged.rejectionCounts[k]??0)+v;
    for(const key of ['fallbackCells','evidenceCells','zeroCells','candidates','placed','rows'])stats[key]+=part.parked[key];stats.densities.push(...part.parked.densities);
    for(const [k,v] of Object.entries(part.parked.rejected))stats.rejected[k]=(stats.rejected[k]??0)+v;
   }
   stats.densities.sort((a,b)=>a.bayId<b.bayId?-1:1);merged.rejections.sort((a,b)=>a.id<b.id?-1:1);merged.stats.parked=stats;
   assert.equal(sha(identities(finishDressingPlan(merged,'T3'))),hash,`${n} workers`);
  }
  evidence(options.sharedSlot?'sharedSlotDeterminism':'determinism',{main:hash,repeat:hash,shuffled:hash,workers:{1:hash,2:hash,4:hash},bikes:p.bikes.length,rows:p.bikeRows.length,
   evidenceCells:s.stats.parked.evidenceCells});
  }
 });
}

if(isMainThread){
 test('family rules keep villa bikes at authored gates and preserve civic/pagoda access',()=>{
  need();const counts={};
  for(const family of ['french_villa','civic','pagoda','warehouse']){
   const raw=sceneInput({count:1,width:60,density:1,use:'gated',shop:null});raw.facades[0].family=family;
   const gate=raw.facades[0].bays[9];raw.facades[0].gate={bayId:gate.id};
   raw.facades[0].doors=[{id:'gate-door',x:gate.x,z:gate.z,width:1.2,depth:10,isShop:false,normal:[0,0,-1]}];
   const s=createDressingState(prepareParkedInput(raw,{footprints:emptyFootprints()}));parkedPass.run(s);
   assert.ok(s.bikes.length>0,family);counts[family]=s.bikes.length;
   for(const b of s.bikes){
    assert.ok(b.footprint.every(([x])=>x<=gate.x-.6+1e-6||x>=gate.x+.6-1e-6),'gate access');
    if(family==='french_villa'){assert.equal(b.bayId,gate.id);assert.ok(b.footprint.every(([x])=>x>=gate.x-1.5-1e-6&&x<=gate.x+1.5+1e-6),'full villa footprint stays at gate');}
   }
   if(family==='french_villa'){
    assert.ok(s.stats.parked.rejected['villa-gate-only']>0);
    delete raw.facades[0].gate;const missing=createDressingState(prepareParkedInput(raw,{footprints:emptyFootprints()}));parkedPass.run(missing);
    assert.equal(missing.bikes.length,0);assert.ok(missing.stats.parked.rejected['villa-gate-only']>0);
   }
  }
  // The source restricts civic signs/seating and pagoda wires; it does not delete their bike rows.
  assert.match(STREET_RULES.families.civic.rule,/gate sign/);assert.match(STREET_RULES.families.pagoda.rule,/no wires across the gate axis/);
  evidence('families',counts);
 });
 test('rendered vertices obey nested scale/pitch/roll/yaw order and shared transformed clearance',async()=>{
  need();const a=visualPlan('T3',['scooter']),b=visualPlan('T3',['scooter']);a.bikes[0].pose={x:0,y:0,z:0,yaw:0};a.bikeRows[0].pose={...a.bikes[0].pose};
  const pose={x:50,y:2,z:52,yaw:.63,pitch:.12,roll:-.17},scale=[1.1,.95,.9];b.bikes[0].pose=pose;b.bikes[0].scale=scale;b.bikeRows[0].pose={...pose};
  const v0=buildParkedRows(a,{renderer:rendererStub(),camera:{position:{x:0,z:0}}}),v1=buildParkedRows(b,{renderer:rendererStub(),camera:{position:{x:50,z:52}}});await Promise.all([v0.ready,v1.ready]);
  const p=v0.meshes.find(m=>m.visible).geometry.attributes.position,q=v1.meshes.find(m=>m.visible).geometry.attributes.position;
  const matrix=new THREE.Matrix4().makeTranslation(pose.x,pose.y,pose.z).multiply(new THREE.Matrix4().makeRotationY(pose.yaw)).multiply(new THREE.Matrix4().makeRotationZ(pose.roll)).multiply(new THREE.Matrix4().makeRotationX(pose.pitch)).scale(new THREE.Vector3(...scale));
  const expected=new THREE.Vector3();let maxError=0;for(let i=0;i<p.count;i++){expected.fromBufferAttribute(p,i).applyMatrix4(matrix);maxError=Math.max(maxError,expected.distanceTo(new THREE.Vector3().fromBufferAttribute(q,i)));}assert.ok(maxError<1e-5);
  const n=input({count:1,width:60,onCarriage:()=>false,nearPano:()=>false}),state=createDressingState(n);
  const candidate={id:'nested',pass:6,kind:'bike',pose,scale,body:{min:[-.3,0,-.95],max:[.3,1.5,.95]}};assert.equal(reservePlacement(state,candidate),true);
  const bounds=state.occupancy.find(o=>o.id==='nested').bounds[0];for(let i=0;i<q.count;i++)assert.ok(q.getX(i)>=bounds[0]-1e-5&&q.getY(i)>=bounds[1]-1e-5&&q.getZ(i)>=bounds[2]-1e-5&&q.getX(i)<=bounds[3]+1e-5&&q.getY(i)<=bounds[4]+1e-5&&q.getZ(i)<=bounds[5]+1e-5);
  const blocked=createDressingState(input({count:1,width:60,onCarriage:(x,z)=>x<bounds[0]+.05}));assert.equal(reservePlacement(blocked,candidate),false);assert.ok(blocked.rejectionCounts.carriageway>0);
  v0.dispose();v1.dispose();evidence('nestedTransforms',{maxVertexError:maxError,bounds});
 });
 test('delayed/failed bakes never publish stale meshes; capacity and total budgets fail closed',async()=>{
  need();let deliver;const rendererReady=new Promise(resolve=>{deliver=resolve;}),p=visualPlan(),warmBefore=listWarm().length;
  const early=buildParkedRows(p,{rendererReady,camera:{position:{x:36,z:-150}}});let settled=false;early.ready.then(()=>{settled=true;},()=>{});await Promise.resolve();assert.equal(settled,false);assert.equal(early.frameStats().pendingCards,5);assert.equal(early.frameStats().visibleIds.length,0);assert.equal(early.frameStats().calls,0);assert.equal(early.frameStats().planned,5);
  early.dispose();deliver(rendererStub());await assert.rejects(early.ready,/disposed/);await Promise.resolve();assert.equal(early.frameStats().resources.geometries,0);assert.ok(early.meshes.every(m=>!m.visible&&Object.keys(m.geometry.attributes).length===0));
  const late=buildParkedRows(p,{rendererReady:Promise.resolve(rendererStub()),camera:{position:{x:36,z:-150}}});await late.ready;assert.equal(late.frameStats().counts.far,5);late.dispose();assert.deepEqual(late.frameStats().perCell,[]);
  const badRenderer=rendererStub();badRenderer.render=()=>{throw Error('intentional bake failure');};const failed=buildParkedRows(p,{renderer:badRenderer});await assert.rejects(failed.ready,/intentional bake failure/);assert.equal(failed.frameStats().resources.textures,0);assert.equal(badRenderer.getRenderTarget(),null);assert.equal(badRenderer.listeners.size,0);
  const tooMany=visualPlan('T3',Array(5).fill('scooter')),capacity=buildParkedRows(tooMany,{renderer:rendererStub(),atlasSize:256,camera:{position:{x:36,z:-150}}});await assert.rejects(capacity.ready,/capacity/);assert.equal(capacity.frameStats().resources.geometries,0);
  const exact=buildParkedRows(p,{renderer:rendererStub(),otherStreet:{calls:56,submittedTriangles:894996},otherWorld:{submittedTriangles:5994996,shadowTriangles:0},camera:{position:{x:36,z:30}}});await exact.ready;
  assert.equal(exact.frameStats().budget.streetCalls,57);assert.equal(exact.frameStats().budget.streetTriangles,900000);assert.equal(exact.frameStats().budget.fullPipelineTriangles,6000000);assert.equal(exact.frameStats().budget.totalStreetVerified,true);exact.dispose();
  for(const options of [{otherStreet:{calls:57,submittedTriangles:0}},{otherStreet:{calls:0,submittedTriangles:894997}},{otherWorld:{submittedTriangles:5994997,shadowTriangles:0}}]){
   const v=buildParkedRows(p,{...options,renderer:rendererStub(),camera:{position:{x:36,z:30}}});await assert.rejects(v.ready,/budget/);assert.equal(v.frameStats().resources.buffers,0);
  }
  const zero=buildParkedRows(visualPlan('T0'),{camera:{position:{x:36,z:30}}});await zero.ready;assert.equal(zero.frameStats().budget.limits.triangles,null);assert.equal(zero.frameStats().budget.limits.trianglesStreetTotal,null);assert.equal(zero.frameStats().budget.wholeWorldVerified,false);zero.dispose();
  const malformed=visualPlan();malformed.bikeRows[0].memberIds=[];assert.throws(()=>buildParkedRows(malformed),/row/);assert.equal(listWarm().length,warmBefore);
  const unknownCost=buildParkedRows(p,{renderer:rendererStub(),otherStreet:{calls:NaN,submittedTriangles:0}});await assert.rejects(unknownCost.ready,/Invalid parked otherStreet.calls/);assert.equal(unknownCost.frameStats().resources.geometries,0);
 });
 test('cross-cell canonical evidence forbids zero-neighbour footprints; rotated slopes retain transforms',()=>{
  need();const raw=sceneInput({count:1,width:660,density:1});
  raw.sides[0].ev=Array(220).fill(null);for(let k=20;k<30;k++)raw.sides[0].ev[k]={bikesPerM:0};
  const n=prepareParkedInput(raw,{footprints:emptyFootprints()}),s=createDressingState(n);parkedPass.run(s);
  for(const b of s.bikes)assert.ok(b.footprint.every(([x])=>x<=100+1e-7||x>=130-1e-7));
  const clone=createDressingState(n);clone.parkedCells=[...new Set(n.bays.map(b=>b.cell))].reverse();parkedPass.run(clone);assert.equal(sha(finishDressingPlan(s)),sha(finishDressingPlan(clone)));
  const rotated=sceneInput({count:1,width:60}),angle=.73,c=Math.cos(angle),sn=Math.sin(angle),point=(x,z)=>[x*c+z*sn,-x*sn+z*c];
  for(const S of rotated.sides){[S.ax,S.az]=point(S.ax,S.az);[S.ux,S.uz]=point(S.ux,S.uz);[S.nx,S.nz]=point(S.nx,S.nz);}
  for(const F of rotated.facades){F.A=point(...F.A);F.B=point(...F.B);F.normal=[-sn,0,-c];for(const B of F.bays)[B.x,B.z]=point(B.x,B.z);}
  rotated.onCarriage=()=>false;rotated.groundY=(x,z)=>2+x*.003+z*.002;
  const rs=createDressingState(prepareParkedInput(rotated,{footprints:emptyFootprints()}));parkedPass.run(rs);assert.ok(rs.bikes.length>0);
  for(const b of rs.bikes)assert.equal(b.pose.y,rotated.groundY(b.pose.x,b.pose.z));
  const high=finishDressingPlan(rs,'T3'),low=finishDressingPlan(rs,'T0'),map=new Map(high.bikes.map(b=>[b.id,b]));for(const b of low.bikes)assert.deepEqual(b,map.get(b.id));
 });
 test('truthful riderless variants, measured bounds, paint whitelist and PARKED bits',async()=>{
  need();const plan=visualPlan(),before=sha(plan),source=bikeGeometry(),sourceHash=sha(source.attributes.position.array),r=rendererStub();
  let sharedDisposed=0;const mat=kitMaterial({name:'parked',std:true}),onDispose=()=>sharedDisposed++;mat.addEventListener('dispose',onDispose);source.addEventListener('dispose',onDispose);
  const v=buildParkedRows(plan,{renderer:r,camera:{position:{x:36,y:3,z:30}}});await v.ready;
  const near=v.frameStats(),m=near.perCell.flatMap(c=>c.members);assert.equal(near.calls,1);assert.equal(m.length,5);assert.equal(near.counts.near,5);
  assert.match(m[0].adapterPath,/motorbikeGeometry:scooter:none/);assert.match(m[1].adapterPath,/motorbikeGeometry:underbone:none/);assert.match(m[2].adapterPath,/local-manual_sport/);assert.match(m[3].adapterPath,/local-ebike/);assert.match(m[4].adapterPath,/vehicles\.bikeGeometry/);
  const hashes=[];
  for(const cell of v.meshes.filter(x=>x.visible)){
   assert.equal(cell.geometry.groups.length,0);const g=cell.geometry,p=g.attributes.position,a=g.attributes.aKit;
   for(let i=0;i<p.count;i++){assert.ok([p.getX(i),p.getY(i),p.getZ(i)].every(Number.isFinite));assert.equal(a.getZ(i),0);assert.ok(![2,4,7,8,9,10,11,12,13,14].includes(a.getX(i)),'no rider channels');}
   for(const member of g.userData.members){assert.ok(BIKE_PAINT.includes(member.paint));assert.ok((member.opt&(1<<OPT.PARKED))!==0);assert.equal(member.riderless,true);assert.ok(member.bounds[1]>=2-1e-5&&member.bounds[4]<=3.5+1e-5);assert.ok(member.bounds[3]-member.bounds[0]<=.601&&member.bounds[5]-member.bounds[2]<=1.901);assert.ok(member.activeTriangles<=member.triangles);hashes.push(sha(Array.from(g.index.array.slice(member.start,member.start+member.count)).map(i=>[p.getX(i),p.getY(i),p.getZ(i)])));}
  }
  assert.equal(new Set(hashes).size,5);assert.ok(near.activeTriangles<near.submittedTriangles,'collapsed helmet gates still submitted');
  v.update({position:{x:36,y:3,z:-30}});const mid=v.frameStats();assert.equal(mid.counts.mid,5);assert.ok(mid.submittedTriangles<near.submittedTriangles);
  assert.match(mid.perCell[0].members[0].adapterPath,/motorbikeFarGeometry:false/);assert.match(mid.perCell[0].members[1].adapterPath,/underbone-spine/);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};mat.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/vKitLamp = kitBit\(12\.0\) > 0\.5 \? 0\.0/);
  v.dispose();assert.equal(sharedDisposed,0);assert.equal(sha(source.attributes.position.array),sourceHash);assert.equal(sha(plan),before);mat.removeEventListener('dispose',onDispose);source.removeEventListener('dispose',onDispose);
  evidence('geometry',{near:near.perCell[0].members,mid:mid.perCell[0].members,nearSubmitted:near.submittedTriangles,midSubmitted:mid.submittedTriangles});
 });
 test('source extras change submitted geometry and seeded mix covers every semantic type',async()=>{
  need();const base=visualPlan('T3',['scooter']),extra=visualPlan('T3',['scooter'],{helmetOnMirror:true,helmetOnSeat:true,raincoat:true,cover:true});
  const a=buildParkedRows(base,{renderer:rendererStub(),camera:{position:{x:30,z:30}}}),b=buildParkedRows(extra,{renderer:rendererStub(),camera:{position:{x:30,z:30}}});await Promise.all([a.ready,b.ready]);
  assert.ok(b.frameStats().submittedTriangles>a.frameStats().submittedTriangles);assert.ok(b.frameStats().perCell[0].members[0].opt&(1<<OPT.MIRRORHELM));a.dispose();b.dispose();
  const s=run({count:12,width:180,density:3,hour:20,weather:{rain:1}}),counts=Object.fromEntries(Object.keys(STREET_KIT.bike_row.type_mix).map(k=>[k,0]));
  for(const bike of s.bikes)counts[bike.type]++;for(const [type,expected] of Object.entries(STREET_KIT.bike_row.type_mix)){assert.ok(counts[type]>0,type);assert.ok(Math.abs(counts[type]/s.bikes.length-expected)<.055,type);}
  assert.ok(s.bikes.some(b=>b.appearance.raincoat));assert.ok(s.bikes.some(b=>b.appearance.helmetOnSeat));evidence('semanticMix',{members:s.bikes.length,counts});
 });
 test('mutually exclusive LODs, source radii, T0 no near, T1 visibility and two-call cell ceiling',async()=>{
  need();const table=[];
  for(const profile of ['T3','T2','T2M','T1','T0']){
   const plan=visualPlan(profile,['scooter']),v=buildParkedRows(plan,{renderer:rendererStub()});await v.ready;
   for(const distance of [0,19.99,20.01,24.99,25.01,39.99,40.01,49.99,50.01,79.99,80.01,119.99,120.01,199.99,200.01,259.99,260.01,299.99,300.01]){
    v.update({position:{x:30,y:3,z:30-distance}});const f=v.frameStats();assert.equal(new Set(f.visibleIds).size,f.visibleIds.length);assert.ok(f.perCell.every(c=>c.calls<=2));
    const nearRadius={T3:40,T2:40,T2M:25,T1:20,T0:0}[profile],cull={T3:300,T2:260,T2M:200,T1:80,T0:50}[profile];
    const expected=distance>cull?'none':profile!=='T0'&&distance<=nearRadius?'near':!['T1','T0'].includes(profile)&&distance>120?'far':'mid';
    assert.equal(f.visibleIds.length,expected==='none'?0:1,profile+' '+distance);for(const lod of ['near','mid','far'])assert.equal(f.counts[lod],expected===lod?1:0,profile+' '+distance+' '+lod);
    table.push({profile,distance,expected,calls:f.calls,submittedTriangles:f.submittedTriangles});
   }
   v.dispose();
  }
  const mixed=visualPlan('T3',['scooter','underbone','bicycle']);mixed.bikes[1].pose.z=90;mixed.bikes[2].pose.z=180;
  for(let i=0;i<3;i++)mixed.bikeRows[i].pose={...mixed.bikes[i].pose};const v=buildParkedRows(mixed,{renderer:rendererStub(),camera:{position:{x:30,z:30}}});await v.ready;
  const f=v.frameStats();assert.deepEqual(f.counts,{near:1,mid:1,far:1});assert.equal(f.calls,2);assert.equal(f.visibleIds.length,3);v.dispose();evidence('lods',table);
 });
 test('actual far-geometry bakes restore renderer state, context loss and owned resource lifecycle',async()=>{
  need();const r=rendererStub(),baseWarm=listWarm().length,plan=visualPlan(),v=buildParkedRows(plan,{renderer:r,camera:{position:{x:36,y:3,z:-150}}});await v.ready;
  const f=v.frameStats();assert.equal(f.cardRows,5);assert.ok(r.renders.length>=20);assert.ok(r.renders.every(call=>call.members.length>0&&call.members.every(m=>m.riderless&&m.lod===1&&m.triangles>0)));
  assert.equal(r.getRenderTarget(),null);assert.deepEqual(r.getViewport(new THREE.Vector4()).toArray(),[2,3,4,5]);assert.deepEqual(r.getScissor(new THREE.Vector4()).toArray(),[6,7,8,9]);assert.equal(r.getScissorTest(),false);assert.equal(r.getClearColor(new THREE.Color()).getHex(),0x123456);assert.equal(r.getClearAlpha(),.4);assert.equal(r.autoClear,true);assert.equal(r.xr.enabled,true);
  const oldBakes=f.resources.bakes;r.listeners.get('webglcontextlost')();assert.ok(v.meshes.every(m=>!m.visible));assert.equal(v.frameStats().lost,true);
  r.listeners.get('webglcontextrestored')();assert.ok(v.frameStats().resources.bakes>oldBakes);assert.equal(v.frameStats().resources.restores,1);
  const active=v.frameStats();v.dispose();v.dispose();const end=v.frameStats().resources;
  for(const k of ['geometries','buffers','geometryBytes','renderTargets','textures','textureBytes','renderTargetBytes','cpuBackingBytes','canvases','ownedMaterials','warmRegistrations','contextListeners'])assert.equal(end[k],0,k);
  assert.equal(end.geometriesCreated,end.geometriesDisposed);assert.equal(end.targetsCreated,end.targetsDisposed);assert.equal(end.materialsCreated,end.materialsDisposed);assert.equal(r.listeners.size,0);assert.equal(listWarm().length,baseWarm);evidence('lifecycle',{active:active.resources,disposed:end});
 });
 test('input bridge honors explicit zero, vb, view density, immutable caller and source pins',()=>{
  need();const raw=sceneInput({count:1,width:18});raw.sides[0].ev=Array(6).fill(null);raw.sides[0].ev[0]={bikesPerM:0};raw.sides[0].vb=[.9,.4,-1,-1,-1,-1];raw.bikeDensity=()=>.8;
  const before=sha(raw),n=prepareParkedInput(raw,{footprints:emptyFootprints()});assert.equal(sha(raw),before);
  assert.deepEqual(n.sides[0].ev.slice(0,3).map(e=>e.bikesPerM),[0,.4,.8]);assert.ok(n.bays.every(b=>b.evidence.bikesPerM===n.sides[0].ev[b.streetSlot].bikesPerM));
  assert.ok(Object.isFrozen(n.bays)&&Object.isFrozen(n.bays[0].evidence));
  const pins={street_kit:'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d',street_rules:'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7',sign_system:'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b'};
  for(const [name,pin] of Object.entries(pins))assert.equal(createHash('sha256').update(fs.readFileSync(new URL('content/gfx/'+name+'.json',root))).digest('hex'),pin);
  const props=fs.readFileSync(new URL('js/props.js',root),'utf8');assert.match(props,/export const EV_BIKE_ROW = 0\.5/);assert.match(props,/const f = vb \/ EV_BIKE_ROW/);
  assert.deepEqual(STREET_KIT.bike_row.type_mix,{scooter:.52,underbone:.3,manual_sport:.08,ebike:.07,bicycle:.03});
 });
 test('source density, hour 0/7/12/20/23, residential and night/always exceptions',()=>{
  need();const table=[];
  for(const [use,shop] of [['cafe','ca_phe'],['food','hai_san'],['residential',null],['drink_night','bia'],['office','khach_san']])for(const hour of [0,7,12,20,23]){
   const s=run({use,shop,hour,count:1,width:60}),d=s.stats.parked.densities[0],B=s.bays[0];
   const curve=STREET_RULES.hours[B.choice.hourCurve],activity=use==='residential'?(hour>=7&&hour<22?1-curve[hour]:0):curve[hour];
   const night=(hour>=22||hour<5)&&use!=='drink_night'&&B.choice.hourCurve!=='always'?.15:1;
   assert.equal(d.activity,activity);assert.equal(d.nightFactor,night);
   assert.equal(d.perM,Math.min(1.3,STREET_RULES.bikes_per_m.T*STREET_RULES.ground_uses[use].bikes*(B.choice.multipliers.bikes??1)*activity*night));
   if(!d.perM)assert.equal(s.bikes.filter(b=>b.bayId===B.id).length,0);table.push({use,shop,hour,density:d.perM,bikes:s.bikes.length});
  }
  for(const cls of ['p','s','t','r','h','w']){const s=run({cls,count:1,width:30,density:20,overlays:['MARKET'],hour:7});assert.ok(s.stats.parked.densities.every(d=>d.perM<=1.3));}
  const missing=run({hour:null,count:1});assert.equal(missing.bikes.length,0);assert.equal(missing.stats.parked.clockMissing,1);
  evidence('hours',table);
 });
 test('geometry footprints preserve lanes, half-bay, gaps, doors, pole/tree and canonical prior reservations',()=>{
  need();const raw=sceneInput({count:1,width:150,density:2,cls:'t'});
  raw.parkedObstacles=[{id:'tree',kind:'tree',x:67,z:46,radius:.3},{id:'pole',kind:'pole',x:85,z:46,radius:.18}];
  raw.facades[0].doors=[{id:'home-door',x:100,z:53,width:1.2,depth:10,isShop:false,normal:[0,0,-1]}];
  const n=prepareParkedInput(raw,{footprints:emptyFootprints()}),before=sha(n),s=createDressingState(n);
  reservePlacement(s,{id:'prior-seat',pass:5,kind:'seat',pose:{x:120,y:2,z:47,yaw:0},body:{min:[-1,0,-1],max:[1,1,1]}});
  parkedPass.run(s);assert.equal(sha(n),before);assert.ok(s.bikes.length>12);assert.ok(s.bikes.every(b=>b.seq===undefined));assert.ok(s.items.every(b=>b.pass!==6));
  let minPole=Infinity,minTree=Infinity,minGap=Infinity;
  const distance=(x,z,P)=>Math.min(...P.map((a,i)=>{const b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}));
  for(const b of s.bikes){
   assert.ok(b.footprint.every(([x,z])=>z>=44.7&&z<=48));assert.ok(b.footprint.every(([x])=>x<=99.4||x>=100.6));
   assert.ok(!(b.footprint.some(([x,z])=>x>119&&x<121&&z>46&&z<48)));
   minPole=Math.min(minPole,distance(85,46,b.footprint)-.18);minTree=Math.min(minTree,distance(67,46,b.footprint)-.3);
   assert.ok(b.pitch>=.68&&b.pitch<=.95);assert.ok([90,75,60].includes(b.angle));assert.ok(Math.abs(b.yawJitter)<=7*Math.PI/180);assert.ok(Math.abs(b.lateralJitter)<=.12);
  }
  assert.ok(minPole>=.4-1e-6);assert.ok(minTree>=.5-1e-6);
  for(const row of s.bikeRows){
   assert.ok(row.memberCount>0);assert.equal(row.count,0);assert.equal(row.memberIds.length,row.memberFootprints.length);assert.ok(row.gapEvery>=6&&row.gapEvery<=14);assert.ok(row.gapAfter>=.9&&row.gapAfter<=1.4);
   for(const id of row.memberIds)assert.ok(s.bikes.some(b=>b.id===id));
  }
  const sorted=s.bikeRows.toSorted((a,b)=>a.bounds[0]-b.bounds[0]);for(let i=1;i<sorted.length;i++)minGap=Math.min(minGap,sorted[i].bounds[0]-sorted[i-1].bounds[3]);assert.ok(minGap>=.9-1e-6);
  const r=run({count:1,cls:'r',use:'residential',shop:null,hour:12,width:90});for(const b of r.bikes)for(const [x] of b.footprint)assert.ok(((x-40)%10+10)%10>=.8-1e-6);
  evidence('clearance',{members:s.bikes.length,rows:s.bikeRows.length,minPole,minTree,minGap,rejections:s.rejectionCounts,producerRejections:s.stats.parked.rejected});
 });
 test('shared nested trim uses actual members once, atomic rows, cap boundaries and stable seq',()=>{
  need();const s=createDressingState(input({count:1,width:6}));
  for(let i=0;i<4004;i++){
   const id='cap-'+String(i).padStart(5,'0'),row='row-'+String(Math.floor(i/7)).padStart(4,'0');
   s.bikes.push({id,pass:6,kind:'bike',bucket:'bikes_mid',count:1,groupId:row,rowId:row,cell:'0:0',pose:{x:i%290,y:2,z:70+Math.floor(i/290),yaw:i*.001},scale:[1,1,1]});
  }
  for(let i=0;i<572;i++){const id='row-'+String(i).padStart(4,'0'),members=s.bikes.slice(i*7,i*7+7);s.bikeRows.push({id,pass:6,kind:'bikeRow',bucket:'bikes_mid',count:0,groupId:id,cell:'0:0',memberCount:7,memberIds:members.map(b=>b.id)});}
  let previous=null;const measured=[];
  for(const profile of ['T3','T2','T2M','T1','T0']){
   const plan=finishDressingPlan(s,profile),cap=STREET_RULES.caps.instances[profile],selected=trimDressing(s,profile);
   assert.equal(plan.bikes.length,Math.floor(cap.bikes_mid/7)*7);assert.equal(selected.bikes.length,plan.bikes.length);
   const ids=new Set(plan.bikes.map(b=>b.id)),near=plan.bikeLods.near.filter(id=>ids.has(id));assert.equal(near.length,Math.min(cap.bikes_near,plan.bikes.length));
   assert.equal(plan.bikeRows.length*7,plan.bikes.length);assert.ok(plan.bikeRows.every(r=>r.memberIds.every(id=>ids.has(id))));
   if(previous){const map=new Map(previous.bikes.map(b=>[b.id,b]));for(const b of plan.bikes)assert.deepEqual(b,map.get(b.id));}
   measured.push({profile,mid:plan.bikes.length,near:near.length,rows:plan.bikeRows.length});previous=plan;
  }
  evidence('caps',measured);
 });
}
