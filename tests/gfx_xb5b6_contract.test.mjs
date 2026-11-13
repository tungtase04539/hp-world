import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {STREET_KIT,STREET_RULES} from '../js/gfx/street/street_data.js';
import {buildItemGeometry,triangleCount,MATERIAL_CLASSES} from '../js/gfx/street/parts.js';
import * as meshAPI from '../js/gfx/street/meshes.js';
import * as materialAPI from '../js/gfx/street/materials.js';
import {warmAll,listWarm,registerWarm} from '../js/gfx/warmup.js';
import {sharedMaterialLibrary} from '../js/gfx/materials/shared.js';
import {empty,item,sign,mixed,decal,producerState,producerPlan,rendererDouble,libraryDouble,catalog,manifest,freeze} from './fixtures/gfx_xb5b6/scene.mjs';
import {recording,deferred} from './fixtures/gfx_xb5b7/recording.mjs';
import {piece,shape} from '../js/gfx/street/stalls.js';

const root = new URL('../', import.meta.url);
const render = fs.existsSync(new URL('js/gfx/street/render.js', root))
  ? await import('../js/gfx/street/render.js') : {};
const cull = await import('../js/gfx/street/cull.js');
const {buildDressingGeometry,buildDressingMeshes,buildWireMeshes,dressingItems}=meshAPI;
const {streetMaterials,dressingMaterials}=materialAPI;

test('XB5b6 Provides: the composed visual factory is imported and callable', () => {
  assert.equal(typeof render.buildStreetVisuals, 'function', 'missing buildStreetVisuals');
});

test('XB5b6 Provides: frozen literal session-2 and whole-street allocations', () => {
  assert.ok(cull.DRESSING_LIMITS, 'missing DRESSING_LIMITS');
  const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0'];
  assert.ok(Object.isFrozen(cull.DRESSING_LIMITS));
  for (const [i, profile] of profiles.entries()) {
    assert.deepEqual(cull.DRESSING_LIMITS[profile], {
      calls: [29, 24, 14, 11, 6][i], callsStreetTotal: [57, 48, 27, 21, 12][i],
      triangles: [420000, 280000, 126000, 70000, null][i],
      trianglesStreetTotal: [900000, 600000, 270000, 150000, null][i],
    });
    assert.ok(Object.isFrozen(cull.DRESSING_LIMITS[profile]));
  }
});

test('XB5b6 Provides: the honest submitted cost function is imported and callable', () => {
  assert.equal(typeof cull.dressingCosts, 'function', 'missing dressingCosts');
});


function legacyPlan(plan){
 const items=plan.items.filter(r=>(r.pass??1)<=2),stats={};
 for(const key of ['twinDowngrades','polesByTypeClass','spans','crossPlaced','crossDropped','drops','coils','tangles','meters','bodyRejected','restored'])stats[key]=plan.stats[key];
 stats.items=items.length;stats.wires=plan.wires.length;
 return {version:1,profile:plan.profile,items,wires:plan.wires,colliders:plan.colliders,stats};
}
const sha=value=>createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex');
const camera=(x=24,z=24,more={})=>({position:{x,y:4,z},...more});
const measurementKeys=['calls','triangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles'];
const subset=(a,keys=measurementKeys)=>Object.fromEntries(keys.map(k=>[k,a[k]]));
function need(){assert.equal(typeof render.buildStreetVisuals,'function');assert.equal(typeof cull.dressingCosts,'function');}
function env(profile='T3',extra={}){
 const renderer=rendererDouble(),library=libraryDouble(profile),record=recording(),owned=[];
 const options={renderer,...library,texManifest:manifest,signs:{...record.options,autoSchedule:true},shadowPasses:1,castShadow:true,
  registerWarm(entry){assert.equal(entry.factory,undefined,'no asynchronous factory in synchronous warm slot');const off=registerWarm(entry);owned.push(entry);return off;},...extra};
 return {renderer,...library,record,owned,options};
}
async function visual(plan,environment=env(plan.profile)){
 need();const api=render.buildStreetVisuals(plan,environment.options);try{await api.ready;}catch(error){api.dispose();throw error;}
 return {api,...environment};
}

test('COMMON behavior: composed real meshes, per-pass contribution, submitted/shadow equality and no caller mutation',async t=>{
 const p=mixed(),before=sha(p),r=await visual(p),scene=new THREE.Scene();
 try{
  scene.add(...r.api.meshes);r.api.update(camera(),{night:1,shadowPasses:1});
  const s=r.api.frameStats(),cost=cull.dressingCosts(p,{camera:camera(),shadowPasses:1}),actual=r.renderer.render(scene);
  for(const mesh of r.api.meshes){
   assert.equal(mesh.userData.gfxSys,'street');assert.equal(mesh.userData.gfx2,true);assert.equal(mesh.userData.dyn,true);assert.equal(mesh.userData.noCull,true);
   assert.equal(mesh.frustumCulled,false);assert.equal(mesh.receiveShadow,false);assert.equal(mesh.castShadow,mesh.userData.streetCast);
   if(mesh.castShadow){assert.ok(mesh.customDepthMaterial?.isMaterial);assert.ok(mesh.customDistanceMaterial?.isMeshDistanceMaterial);}
  }
  assert.deepEqual(subset(cost),subset(s));assert.equal(s.street.calls,actual.calls);assert.equal(s.street.submittedTriangles,actual.triangles);
  assert.equal(s.street.shadowSubmittedTriangles,actual.shadowTriangles);assert.equal(s.street.shadowCalls,actual.shadowCalls);
  for(const pass of [3,4,5,6,7,8])assert.ok(s.perPass[pass].submittedTriangles>0,'pass '+pass);
  assert.ok(s.submittedTriangles>=s.triangles);assert.ok(s.trianglesPipeline>=s.submittedTriangles);assert.ok(s.budget.ok);
  assert.equal(s.budget.complete,false);assert.ok(s.resources.textureBytes>0&&s.resources.cpuBackingBytes>0&&s.resources.canvases>0);
  assert.ok(s.resources.fits);assert.equal(r.api.library,r.library);assert.equal(sha(p),before);
  assert.ok(s.perPass[3].textureBytes>0&&s.perPass[3].canvases>0);assert.ok(s.perPass[6].textureBytes>0);
  assert.equal(s.perPass[8].textureBytes,0);assert.equal(s.perPass[8].leaseSlots,1);
  const evidence=process.env.XB5B6_EVIDENCE;if(evidence)fs.writeFileSync(evidence+'/mixed-costs.json',JSON.stringify({stats:s,rendererInfo:r.renderer.info.render,actual},null,2));
  t.diagnostic(JSON.stringify({calls:s.calls,active:s.triangles,submitted:s.submittedTriangles,shadow:s.shadowSubmittedTriangles,resources:s.resources}));
 }finally{r.api.dispose();}
 assert.equal(r.refs.disposed,0);assert.equal(r.leases.size,0);assert.equal(r.record.warm.size,0);
 assert.equal(r.api.frameStats().resources.gpuBytes,0);assert.equal(sha(p),before);
});

test('every admitted source item has real finite geometry at every LOD; complete KIT_COSTS has no zero fallback',async()=>{
 need();assert.equal(Object.keys(cull.KIT_COSTS).length,67);const evidence=[];
 for(const source of STREET_KIT.items)for(const lod of [0,1,2]){
  let measured=0;const row={id:source.id,cat:source.cat,lod,parts:{}};
  for(const key of ['opaque','emit']){
   const base=buildItemGeometry(source,lod,{materialKey:key});
   try{row.parts[key]={sourceTriangles:triangleCount(base)};assert.equal(cull.KIT_COSTS[source.id][lod][key],triangleCount(base),source.id+':'+lod+':'+key);}finally{base.dispose();}
   if(source.cat==='pole')continue;
   const g=buildDressingGeometry(item(source.id),lod,'T3',key);
   try{
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite),source.id);measured+=triangleCount(g);
    g.computeBoundingBox();row.parts[key].composedTriangles=triangleCount(g);row.parts[key].bounds=g.boundingBox.isEmpty()?null:{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()};
   }finally{g.dispose();}
  }
  if(source.cat!=='pole'&&(lod<2||!source.lod.lod2.includes('none')))assert.ok(measured>0,source.id+' LOD '+lod);
  evidence.push(row);
 }
 assert.throws(()=>cull.planCosts({items:[{item:'unknown'}]}),/Missing cost/);
 assert.throws(()=>buildDressingGeometry({item:'unknown'},0),/Missing dressing/);
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/source-geometry.json',JSON.stringify(evidence,null,2));
});

test('all source geometries use bounded cell ranges, never global variant expansion; offline costs equal construction',async()=>{
 need();const p=empty();
 p.items=STREET_KIT.items.filter(i=>i.cat!=='pole').map((i,n)=>item(i.id,n));freeze(p);
 const r=await visual(p,env('T3',{camera:camera()})),scene=new THREE.Scene();scene.add(...r.api.meshes);
 try{
  for(const distance of [0,75,175,310]){
   const C=camera(24,24+distance),pure=cull.dressingCosts({...p},{camera:C,shadowPasses:1});r.api.update(C,{shadowPasses:1});
   const s=r.api.frameStats(),real=r.renderer.render(scene);
   assert.deepEqual(subset(s),subset(pure));assert.equal(real.calls,s.calls);assert.equal(real.triangles,s.submittedTriangles);
   assert.equal(real.shadowTriangles,s.shadowSubmittedTriangles);assert.equal(s.triangles,s.submittedTriangles);
   assert.ok(s.cells.every(c=>c.kitCalls<=13));
   for(const m of r.api.meshes)if(m.userData.streetSession===2){assert.equal(m.geometry.attributes.aVar,undefined);assert.equal(m.geometry.attributes.aVariant,undefined);}
  }
 }finally{r.api.dispose();}
});

test('render roles partition bikes, row metadata, sign glyphs, clearance and decals away from kit geometry',async()=>{
 need();const p=structuredClone(mixed());
 p.items.push({...p.bikes[0],id:'metadata-bike',item:'not-a-kit'});
 p.facades.push({id:'clearance',renderRole:'clearance'},{id:'face',renderRole:'sign-face'},{id:'row',kind:'bikeRow'});
 const roles=dressingItems(p);assert.ok(roles.every(r=>!['metadata-bike','clearance','face','row'].includes(r.row.id)));
 assert.ok(!roles.some(r=>r.row.item==='not-a-kit'));
 const r=await visual(freeze(p));try{r.api.update(camera());assert.ok(r.api.frameStats().perPass[6].visible>0);}finally{r.api.dispose();}
});

test('nine real sign layouts keep descriptor face size and actual blade yaw without kit geometry',async()=>{
 need();const p=empty();p.signs=['band','blade','lightbox','banner','standee','cube','cart','kiosk','plate'].map((frame,i)=>sign(frame,20+i*5,5,24));
 p.facades=p.signs.map(s=>({id:s.id,renderRole:'sign-face',pose:s.pose,scale:[...s.size,.08]}));
 const r=await visual(freeze(p));
 try{
  r.api.update(camera());const vertices=r.api.meshes.filter(m=>m.visible).flatMap(m=>{
   const a=m.geometry.attributes.position;return Array.from({length:m.geometry.drawRange.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(a,i));
  });
  assert.equal(r.api.frameStats().perPass[3].visible,9);assert.ok(r.api.meshes.every(m=>!m.userData.streetSession));
  for(const s of p.signs)for(const [x,y]of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
   const point=new THREE.Vector3(x*s.size[0],y*s.size[1],.002).applyAxisAngle(new THREE.Vector3(0,1,0),s.pose.yaw).add(new THREE.Vector3(s.pose.x,s.pose.y,s.pose.z));
   assert.ok(vertices.some(v=>v.distanceTo(point)<1e-5),s.id+' exact world face corner');
  }
 }finally{r.api.dispose();}
});

test('scale, placement height, yaw and full bounds survive batching; extent culling retains intersecting props',async()=>{
 need();const p=empty(),row=item('inox_tank',0,{pass:3,kind:'facade_clutter',pose:{x:15,y:7,z:24,yaw:Math.PI/2},scale:[2,1.5,.8]});p.facades=[row];
 const model=buildDressingMeshes(p),record=model.records[0],g=buildDressingGeometry(row,0,'T3','opaque');
 try{
  const expected=g.clone().scale(2,1.5,.8).rotateY(Math.PI/2).translate(15,7,24);expected.computeBoundingBox();
  assert.ok(record.bounds.containsBox(expected.boundingBox));expected.dispose();
  const r=await visual(freeze(p));try{
   const C=camera(15,24+300+(record.bounds.max.z-24)*.5);r.api.update(C);
   assert.ok(r.api.frameStats().visible[row.id]!==undefined,'full transformed extent intersects cull radius');
   const F=new THREE.PerspectiveCamera(50,1,.1,800);F.position.set(15,12,40);
   for(const targetZ of [24,100]){
    F.lookAt(15,8,targetZ);F.updateMatrixWorld(true);
    const offline=cull.dressingCosts({...p},{camera:F,shadowPasses:1});r.api.update(F,{shadowPasses:1});
    assert.deepEqual(subset(offline),subset(r.api.frameStats()),'offline and live direction/frustum agree');
    assert.equal(offline.perPass[3].visible,targetZ===24?1:0);
   }
  }finally{r.api.dispose();}
  const far=empty();far.seats=[item('bench_wood',0,{pass:5})];const distant=await visual(freeze(far));
  try{distant.api.update(camera(24,224));assert.equal(distant.api.frameStats().perPass[5].visible,0);assert.equal(distant.api.frameStats().calls,0);}finally{distant.api.dispose();}
 }finally{g.dispose();for(const b of model.batches)b.mesh.geometry.dispose();}
});

test('offline whole-street costs retain legacy submitted variants and every shadow face',async()=>{
 need();const p=empty();p.items=[
  {id:'pole/a',pass:1,kind:'pole',item:'pole_round_10',x:297,y:2,z:24,yaw:0},
  {id:'pole/b',pass:1,kind:'pole',item:'pole_square_85',x:303,y:2,z:24,yaw:.3},
  item('bin_240',0,{pass:4,cell:'1:0',pose:{x:300,y:2,z:24,yaw:0}})];
 p.wires=[{id:'wire',cell:'0:0',kind:'wire',pts:[297,10,24,300,9,24,303,10,24],d:.01,far:false}];
 const C=camera(300,24),pure=cull.dressingCosts(p,{camera:C,shadowPasses:6}),r=await visual(freeze(p)),scene=new THREE.Scene();scene.add(...r.api.meshes);
 try{
  r.api.update(C,{shadowPasses:6});const actual=r.api.frameStats();
  assert.deepEqual(subset(pure.street),subset(actual.street));assert.ok(pure.street.shadowSubmittedTriangles>pure.shadowSubmittedTriangles);
  assert.equal(actual.cells.reduce((n,c)=>n+c.submittedTriangles,0),actual.street.submittedTriangles);
  assert.equal(actual.cells.reduce((n,c)=>n+c.shadowSubmittedTriangles,0),actual.street.shadowSubmittedTriangles);
  assert.equal(actual.cells.length,2);assert.deepEqual(pure.cells,actual.cells);
  for(const pass of [1,2])assert.deepEqual(subset(pure.perPass[pass]),subset(actual.perPass[pass]));
  assert.ok(pure.street.submittedTriangles>pure.street.triangles,'legacy collapsed variants stay submitted');assert.equal(pure.complete,true);
  const worldSample={n:1,callsP95:{total:actual.street.calls+actual.street.shadowCalls,main:actual.street.calls},trisP95:{total:actual.street.submittedTriangles+actual.street.shadowSubmittedTriangles},gfx2TexMiB:0,programs:1,programsBase:0};
  assert.equal(cull.dressingAdmission('T3',actual,actual.street,{worldSample}).complete,true);
  delete worldSample.callsP95.main;assert.equal(cull.dressingAdmission('T3',actual,actual.street,{worldSample}).complete,false);worldSample.callsP95.main=actual.street.calls;
  worldSample.trisP95.total=6000001;assert.equal(cull.dressingAdmission('T3',actual,actual.street,{worldSample}).ok,false);
 }finally{r.api.dispose();}
});

test('shared atlas page accounts for each cell and bike shadow costs match actual cell batches',async()=>{
 need();const p=structuredClone(mixed());p.signs=[{...sign('band',297),id:'sign/west'},
  {...sign('band',303),id:'sign/east',cell:'1:0'}];
 const r=await visual(freeze(p)),scene=new THREE.Scene();scene.add(...r.api.meshes);
 try{
  r.api.update(camera(300,24),{shadowPasses:2});const s=r.api.frameStats(),west=s.cells.find(c=>c.cell==='0:0'),east=s.cells.find(c=>c.cell==='1:0');
  assert.ok(west.kitCalls>0&&east.kitCalls>0);assert.equal(east.submittedTriangles,2);
  assert.equal(s.cells.reduce((n,c)=>n+c.submittedTriangles,0),s.submittedTriangles);
  assert.equal(s.cells.reduce((n,c)=>n+c.shadowSubmittedTriangles,0),s.shadowSubmittedTriangles);
  assert.ok(s.cells.reduce((n,c)=>n+c.calls,0)>s.calls,'shared page touches both cells, actual street call counted once');
  assert.equal(r.renderer.render(scene).calls,s.calls);
  r.api.update(camera(),{shadowPasses:2});const near=r.api.frameStats();assert.ok(near.perPass[6].shadowSubmittedTriangles>0);
  assert.equal(near.cells.reduce((n,c)=>n+c.shadowSubmittedTriangles,0),near.shadowSubmittedTriangles);
  r.api.update(camera(300,24,{intersectsBox:()=>false}));assert.equal(r.api.frameStats().perPass[3].submittedTriangles,0);
  assert.equal(r.api.frameStats().perPass[8].submittedTriangles,0);
 }finally{r.api.dispose();}
});

test('real part transforms honor split stall ownership, tilted post feet, canopy >=2.6m and cloth shape',()=>{
 need();const source=STREET_KIT.items.find(i=>i.id==='stall_table_umb'),G=shape(source.id),base=item(source.id,0,{partTransforms:G.partTransforms});
 const body={...base,partIndices:[0,1,2,3,4,5,6]},umbrella={...base,partIndices:[7,8]},rows=[body,umbrella];
 let total=0;
 for(const row of rows){const g=buildDressingGeometry(row,0,'T3','opaque');total+=triangleCount(g);g.dispose();}
 const full=buildDressingGeometry(base,0,'T3','opaque');assert.equal(total,triangleCount(full));full.dispose();
 for(const id of ['umb_round_20_tilt','umb_round_24','umb_square_25','stall_table_umb']){
  const G=shape(id),row=item(id,0,{partTransforms:G.partTransforms}),g=buildDressingGeometry(row,0,'T3','opaque'),p=g.attributes.position,m=g.attributes.aMat;
  try{
   let min=Infinity;
   for(let i=0;i<p.count;i++)if(['umbrella','fabric','tarp'].includes(MATERIAL_CLASSES[m.getX(i)]))min=Math.min(min,p.getY(i));
   assert.ok(min>=2.6-1e-5,id+' '+min);g.computeBoundingBox();assert.ok(Math.abs(g.boundingBox.min.y)<.001,id+' grounded support');
  }finally{g.dispose();}
 }
 const cloth=item('awn_canvas_fixed'),curved=buildDressingGeometry(cloth,0,'T3','opaque'),sourceCloth=buildItemGeometry('awn_canvas_fixed',0);
 assert.ok(triangleCount(curved)>triangleCount(sourceCloth),'scalloped valance contains interior samples');curved.dispose();sourceCloth.dispose();
 const disc=buildDressingGeometry(item('umb_round_24'),2);assert.ok(triangleCount(disc)>0,'cross card none; far = coloured disc still has far geometry');disc.dispose();
});

test('T1/T0 awnings are literal planes; sign cards remain nonzero, T0 zero categories and nested finished profiles',async()=>{
 need();const evidence=[];for(const profile of ['T3','T2','T2M','T1','T0']){
  const p=mixed(profile),r=await visual(p,env(profile));
  try{
   r.api.update(camera());const s=r.api.frameStats();assert.ok(s.perPass[3].submittedTriangles>0);
   if(profile==='T0'){
    for(const pass of [5,7,8])assert.equal(s.perPass[pass].submittedTriangles,0);
    assert.equal(s.diagnostics.bikes.visible.near.length,0);assert.equal(s.budget.limits.triangles,null);assert.equal(s.budget.wholeWorldTriangleLimit,400000);
   }
   if(['T0','T1'].includes(profile)){
    const g=buildDressingGeometry(item('awn_dome_french'),0,profile);assert.equal(triangleCount(g),2);g.dispose();
    assert.equal(s.diagnostics.signs.near,0);assert.ok(s.diagnostics.signs.cards>0);
    if(profile==='T1')assert.equal(s.diagnostics.decals.policyDisabled,p.decals.length);
   }
   const scene=new THREE.Scene();scene.add(...r.api.meshes);
   for(const distance of [0,80,160,310]){
    const C=camera(24,24+distance);r.api.update(C,{shadowPasses:6,night:distance?0:1});const stats=r.api.frameStats(),actual=r.renderer.render(scene);
    assert.equal(actual.calls,stats.street.calls);assert.equal(actual.triangles,stats.street.submittedTriangles);
    assert.equal(actual.shadowTriangles*6,stats.street.shadowSubmittedTriangles);assert.ok(stats.budget.ok);
    evidence.push({profile,distance,stats,actual:{...actual,shadowCalls:actual.shadowCalls*6,shadowTriangles:actual.shadowTriangles*6}});
   }
  }finally{r.api.dispose();}
 }
 const state=producerState();let previous=null;
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const p=producerPlan(state,profile),ids=new Map(['items','facades','seats','bikes','bikeRows','decals','signs'].flatMap(k=>p[k]).map(r=>[r.id,r]));
  if(previous)for(const [id,row]of ids){assert.ok(previous.has(id));assert.deepEqual(row,previous.get(id));}previous=ids;
 }
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/profile-costs.json',JSON.stringify(evidence,null,2));
});

test('over-cap admission rejects deterministically without omitting categories; submitted triangle and street call gates',async()=>{
 need();const p=empty('T1');p.items=Array.from({length:121},(_,i)=>item('water_jugs',i,{cell:'0:0'}));
 for(const rows of [p.items,[...p.items].reverse()])assert.throws(()=>render.buildStreetVisuals({...p,items:rows}),/cell cap exceeded/);
 const bad=structuredClone(mixed('T0'));bad.seats=[item('stool_low_red')];assert.throws(()=>render.buildStreetVisuals(bad),/cell cap/);
 const bounded=empty();bounded.items=[item('bin_240')];assert.throws(()=>buildDressingMeshes(bounded,{maxBufferBytes:1}),/owned buffer budget/);
 assert.throws(()=>render.buildStreetVisuals({...bounded,items:[{...bounded.items[0],count:0}]}),/count must be one/);
 assert.throws(()=>cull.dressingCosts(mixed(),camera()),/Await buildStreetVisuals/);
 const limits=cull.DRESSING_LIMITS.T3;
 const result=cull.dressingAdmission('T3',{calls:1,submittedTriangles:limits.triangles+1},{calls:limits.callsStreetTotal+1,submittedTriangles:1,shadowSubmittedTriangles:0});
 assert.equal(result.ok,false);assert.equal(result.checks.find(r=>r.key==='triangles').ok,false);assert.equal(result.checks.find(r=>r.key==='callsStreetTotal').ok,false);
});

test('real producer composition refuses absent XD3 decal art, preserves all required categories and inert registry',async t=>{
 need();const state=producerState(),p=producerPlan(state),before=sha(p),environment=env();
 for(const pass of [3,4,5,6,7,8])assert.ok(p.passCounts[pass]>0,'planned pass '+pass);
 const missing=[...new Set(p.decals.map(d=>d.materialRow))].filter(id=>!catalog.decals.some(r=>r.uid===id||r.id===id));
 // Exercise the actual missing dispatch art. Once it is published, inject an
 // unavailable manifest instead of pinning the test to today's missing rows.
 const injectedMissingManifest=missing.length===0;
 const api=render.buildStreetVisuals(p,injectedMissingManifest?{...environment.options,texManifest:{rows:[],files:[]}}:environment.options);
 await assert.rejects(api.ready,/decal art unavailable/);api.dispose();assert.equal(sha(p),before);
 assert.equal(api.meshes.length,0);assert.equal(environment.leases.size,0);
 t.diagnostic('unavailable source rows='+JSON.stringify(missing));
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/source-art-blocker.json',JSON.stringify({passCounts:p.passCounts,decals:p.decals.length,missing,injectedMissingManifest},null,2));
 const {PASSES}=await import('../js/gfx/street/place.js');assert.deepEqual(PASSES.map(p=>p.id),[1,2,3,4,5,6,7,8]);
});

test('synchronous warm objects cover lit/depth/point-shadow/LOD/night and stable program keys',async()=>{
 need();const base=listWarm().length,r=await visual(mixed()),scene=new THREE.Scene();scene.add(...r.api.meshes);
 try{
  r.api.update(camera(),{night:0});const warm=listWarm();assert.ok(warm.length>base);
  assert.ok(r.owned.some(e=>e.id.includes('.depth.'))&&r.owned.some(e=>e.id.includes('.distance.')));
  assert.ok(r.owned.every(e=>e.object?.isMesh&&!e.factory));
  const keys=()=>r.api.meshes.map(m=>m.material.customProgramCacheKey());const before=keys();
  await warmAll(r.renderer,new THREE.PerspectiveCamera(),{profile:'T3',lightingScene:scene});const programs=r.renderer.info.programs.length;
  for(const [distance,night]of [[0,1],[80,0],[150,1]]){r.api.update(camera(24,24+distance),{night});assert.deepEqual(keys(),before);}
  await warmAll(r.renderer,new THREE.PerspectiveCamera(),{profile:'T3',lightingScene:scene});assert.equal(r.renderer.info.programs.length,programs);
 }finally{r.api.dispose();}
 assert.equal(listWarm().length,base);
});

test('dispose/restore/failure release owned resources and warm entries while preserving sibling library/materials',async()=>{
 need();const base=listWarm().length,environment=env(),p=structuredClone(mixed());p.facades.push(item('sign_lightbox',15));freeze(p);
 const a=await visual(p,environment),b=await visual(p,environment),scene=new THREE.Scene();
 scene.add(...a.api.meshes,...b.api.meshes);const globalMaterials=streetMaterials(),ownedShared=dressingMaterials();let disposals=0;
 const listener=()=>disposals++;for(const m of [...Object.values(globalMaterials),...Object.values(ownedShared),...environment.materials.values()])m.addEventListener('dispose',listener);
 try{
  a.api.update(camera(),{night:0});b.api.update(camera(),{night:1});const expected=b.api.frameStats().submittedTriangles;
  const emitting=api=>api.meshes.filter(m=>m.material.emissive?.getHex()===0xffffff&&m.name.includes('dressing_'));
  assert.ok(emitting(a.api).length>0);assert.ok(emitting(a.api).every(m=>m.material.emissiveIntensity===0));assert.ok(emitting(b.api).every(m=>m.material.emissiveIntensity===1));
  assert.notEqual(emitting(a.api)[0].material,emitting(b.api)[0].material);
  a.api.dispose();assert.equal(environment.refs.disposed,0);assert.ok(environment.leases.size>0);assert.equal(disposals,0);
  b.api.contextLost();assert.equal(b.api.meshes.length,0);await b.api.restore();scene.add(...b.api.meshes);b.api.update(camera());
  assert.equal(b.api.frameStats().submittedTriangles,expected);assert.equal(disposals,0);assert.equal(b.api.library,environment.library);
 }finally{a.api.dispose();b.api.dispose();}
 assert.equal(environment.leases.size,0);assert.equal(listWarm().length,base);assert.equal(environment.record.fontSet.owned.size,0);
 const gate=deferred(),e=env('T3'),pending=libraryDouble('T3',gate.promise),api=render.buildStreetVisuals(mixed(),{...e.options,...pending});
 const ready=api.ready;api.dispose();await assert.rejects(ready,/disposed/);gate.resolve();await new Promise(r=>setTimeout(r,0));assert.equal(api.meshes.length,0);assert.equal(pending.refs.disposed,0);
 const listeners=new Map(),contextTarget={addEventListener(type,fn){listeners.set(type,fn);},removeEventListener(type,fn){if(listeners.get(type)===fn)listeners.delete(type);}};
 const fail=env(),bad=render.buildStreetVisuals(mixed(),{...fail.options,contextTarget,texManifest:{rows:[],files:[]}});
 assert.equal(listeners.size,2);
 await assert.rejects(bad.ready,/art unavailable/);assert.equal(listeners.size,0);assert.equal(bad.frameStats().failure.phase,'ready');
 const failedRestore=bad.restore();assert.equal(listeners.size,2);await assert.rejects(failedRestore,/art unavailable/);assert.equal(listeners.size,0);
 bad.dispose();assert.equal(fail.leases.size,0);assert.equal(fail.record.warm.size,0);assert.equal(listWarm().length,base);
 const recoverable=render.buildStreetVisuals(empty(),{contextTarget});await recoverable.ready;
 assert.throws(()=>recoverable.update(camera(),{night:NaN}),/Nonfinite street night/);assert.equal(listeners.size,0);
 assert.equal(recoverable.frameStats().failure.phase,'update');recoverable.update(camera(),{night:0});await recoverable.restore();assert.equal(listeners.size,2);
 assert.equal(recoverable.frameStats().failure,null);recoverable.dispose();assert.equal(listeners.size,0);
 const invalid=empty();invalid.items=[item('bin_240')];const missingOff=render.buildStreetVisuals(invalid,{registerWarm:()=>undefined});
 await assert.rejects(missingOff.ready,/requires a disposer/);assert.equal(missingOff.meshes.length,0);assert.equal(missingOff.frameStats().resources.gpuBytes,0);missingOff.dispose();
});

test('sharedMaterialLibrary has one real Promise identity, no second library and no hidden renderer fallback',async()=>{
 need();const renderer=rendererDouble(),residency=JSON.parse(fs.readFileSync(new URL('../content/gfx/material_residency.json',import.meta.url))),register=()=>()=>{};
 const options={renderer,profile:'T3',catalog,residency,texManifest:null,rows:[],wetUniform:{value:0},registerWarm:register};
 const promise=sharedMaterialLibrary(options);assert.equal(promise,sharedMaterialLibrary(options));const lib=await promise;
 const p=freeze(empty()),a=render.buildStreetVisuals(p,{renderer,materialOptions:options}),b=render.buildStreetVisuals(p,{renderer,materialOptions:options});
 try{await Promise.all([a.ready,b.ready]);assert.equal(a.library,lib);assert.equal(b.library,lib);}finally{a.dispose();b.dispose();}
 assert.equal(lib.profile,'T3');assert.ok(lib.stats().allocated>=0);
 const noRenderer=render.buildStreetVisuals(p);await noRenderer.ready;assert.equal(noRenderer.library,null);noRenderer.dispose();
});

test('post-XB5b9 wire renderer bytes and protected source provenance remain exact',async()=>{
 need();const protectedFiles=['place.js','index.js','flag.js','parts.js','poles.js','wires.js','wire_material.js'];
 // GBRh changes the composition lifecycle; the six other protected sources
 // and every wire attribute below retain their original baseline comparison.
 const residencyIndexSha='05067a174824aa355a288213186d3748a97e94e7330bbc382293e026d0eaf922';
 assert.equal(sha(fs.readFileSync(new URL('js/gfx/street/index.js',root))),residencyIndexSha);
 const base=process.env.XB5B6_BASE_ROOT;
 if(base)for(const file of protectedFiles)assert.equal(sha(fs.readFileSync(new URL('js/gfx/street/'+file,root))),file==='index.js'?residencyIndexSha:sha(fs.readFileSync(base+'/js/gfx/street/'+file)));
 const p=empty();p.items=[{id:'pole',kind:'pole',item:'pole_round_10',x:20,y:2,z:20,yaw:.3}];p.wires=[{id:'wire',cell:'0:0',kind:'wire',pts:[20,10,20,25,9,20,30,10,20],d:.01,far:false}];
 const before=sha(p),wires=buildWireMeshes(p),r=await visual(freeze(p),env('T3',{camera:camera()}));
 try{
  const actual=r.api.meshes.filter(m=>m.name.includes('wire_'));assert.equal(actual.length,wires.length);
  for(let i=0;i<actual.length;i++)for(const [name,attr]of Object.entries(wires[i].mesh.geometry.attributes))assert.deepEqual(actual[i].geometry.attributes[name].array,attr.array);
  r.api.update(camera());assert.equal(sha(p),before);
 }finally{r.api.dispose();wires.forEach(w=>w.mesh.geometry.dispose());}
});

test('measured post-XB5b9 real span fixture stays byte-identical across all profiles and repeated runs',async()=>{
 need();const {placeStreet}=await import('../js/gfx/street/place.js');
 const record=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/gfx_xb5b9/input.json.gz',import.meta.url))));
 const sides=record.sides.map(s=>({...s}));for(const s of sides)if(typeof s.opp==='number')s.opp=sides[s.opp];
 const poles=record.poles.map(p=>({...p,S:sides[p.S]})),input={sides,poleI:poles.filter(p=>p.kind===0),poleLampI:poles.filter(p=>p.kind===1),trafoI:poles.filter(p=>p.kind===2),spans:record.spans.map(s=>s.map(i=>poles[i]))};
 for(const [name,values]of Object.entries(record.calls))input[name]=(...args)=>{
  const key=JSON.stringify(args.map(a=>a&&typeof a==='object'?(a.ri!==undefined?'S:'+a.ri+':'+a.si+':'+a.side:'P:'+a.x+':'+a.z):a));
  assert.ok(Object.hasOwn(values,key),'unrecorded authored callback '+name);return values[key];
 };
 const pins=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb5b9/pins.json',import.meta.url)));
 const base=process.env.XB5B6_BASE_ROOT,original=base?(await import(new URL('js/gfx/street/place.js','file://'+base+'/'))).placeStreet:null,evidence=[];
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const plan=placeStreet(input,{profile}),stream=JSON.stringify(plan.wires),again=placeStreet(input,{profile});
  assert.equal(sha(legacyPlan(plan)),pins.profiles[profile].candidateHash);assert.equal(JSON.stringify(again),JSON.stringify(plan));
  if(original)assert.equal(JSON.stringify(legacyPlan(original(input,{profile}))),JSON.stringify(legacyPlan(plan)));
  evidence.push({profile,wires:plan.wires.length,wireHash:sha(stream),items:plan.items.length,planHash:sha(plan),baseCompared:!!original});
 }
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/real-stream.json',JSON.stringify(evidence,null,2));
});
