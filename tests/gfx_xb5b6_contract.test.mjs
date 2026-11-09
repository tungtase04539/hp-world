import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as cull from '../js/gfx/street/cull.js';
import {budgetFor, BUDGET, SHARES} from '../js/gfx/budget.js';
import {STREET_RULES} from '../js/gfx/street/street_data.js';
import {STREET_KIT} from '../js/gfx/street/street_data.js';
import {buildItemGeometry,triangleCount,MATERIAL_CLASSES} from '../js/gfx/street/parts.js';
import {buildKitMeshes,buildWireMeshes} from '../js/gfx/street/meshes.js';
import * as meshes from '../js/gfx/street/meshes.js';
import {streetMaterials} from '../js/gfx/street/materials.js';
import {listWarm,warmAll} from '../js/gfx/warmup.js';
import {planFor,sourceState,rendererDouble,signOptions,finishDressingPlan} from './fixtures/gfx_xb5b6/scene.mjs';
import {resources,materialInputs,catalog,manifest} from './fixtures/gfx_xb5b6/resources.mjs';
import {sharedMaterialLibrary} from '../js/gfx/materials/shared.js';
import {Group,Matrix4,Vector3,Scene,Fog,DirectionalLight} from 'three';
import {dispatchEvidence} from './fixtures/gfx_xb5b6/legacy.mjs';
import {createHash} from 'node:crypto';

const renderPath=new URL('../js/gfx/street/render.js',import.meta.url);
const visual=fs.existsSync(renderPath)?await import(renderPath):{};
const profiles=['T3','T2','T2M','T1','T0'];
const empty=profile=>({profile,items:[],wires:[],facades:[],signs:[],bikes:[],bikeRows:[],seats:[],decals:[],input:{sides:[],bays:[]}});
const hash=value=>createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex');
const requireVisual=()=>assert.equal(typeof visual.buildStreetVisuals,'function','Missing buildStreetVisuals on dispatch base');
const numeric=['calls','activeTriangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles'];
function submitted(mesh){const g=mesh.geometry;return Math.max(0,Math.min(g.drawRange.count,(g.index?.count??g.attributes.position.count)-g.drawRange.start))/3*(mesh.isInstancedMesh?mesh.count:1);}
function active(mesh){
 const g=mesh.geometry,index=g.index?.array,begin=g.drawRange.start,end=begin+Math.min(g.drawRange.count,(g.index?.count??g.attributes.position.count)-begin);
 let n=0;for(let instance=0;instance<(mesh.isInstancedMesh?mesh.count:1);instance++)for(let i=begin;i<end;i+=3){
  const enabled=v=>{
   if(g.attributes.aVar&&Math.abs(g.attributes.aVar.getX(v)-g.attributes.aVariant.getX(instance))>.5)return false;
   const k=g.attributes.aKit,o=g.attributes.aOpt;if(k&&o){const gate=k.getY(v);if(gate){const on=Math.floor(o.getX(v)/2**(Math.abs(gate)-1))%2===1;if(!(gate>0?on:!on))return false;}}
   return true;
  };if([0,1,2].every(j=>enabled(index?index[i+j]:i+j)))n++;
 }return n;
}
function actual(v,shadowPasses=0){const shown=v.meshes.filter(m=>m.visible&&submitted(m)>0);return {calls:shown.length,activeTriangles:shown.reduce((n,m)=>n+active(m),0),submittedTriangles:shown.reduce((n,m)=>n+submitted(m),0),shadowCalls:shown.filter(m=>m.castShadow).length*shadowPasses,shadowTriangles:shown.filter(m=>m.castShadow).reduce((n,m)=>n+active(m)*shadowPasses,0),shadowSubmittedTriangles:shown.filter(m=>m.castShadow).reduce((n,m)=>n+submitted(m)*shadowPasses,0)};}
async function composed(plan,synthetic=true,options={}){requireVisual();const renderer=rendererDouble(),shared=await resources(renderer,plan.profile,synthetic),sign=signOptions();const v=visual.buildStreetVisuals(plan,{renderer,...shared,signs:sign.options,shadowPasses:2,...options});try{await v.ready;}catch(e){v.dispose();shared.library.dispose();throw e;}return {v,renderer,shared,sign,dispose(){v.dispose();shared.library.dispose();}};}

test('XB5b6 Provides: composed renderer is callable and implements the visual ABI',async()=>{
  assert.equal(typeof visual.buildStreetVisuals,'function','Missing buildStreetVisuals on dispatch base');
  const lampGlow={emissiveIntensity:.8},v=visual.buildStreetVisuals(empty('T3'),{sharedMats:{lampGlow}});
  try {
    assert.ok(Array.isArray(v.meshes));assert.ok(v.ready instanceof Promise);
    for(const name of ['update','frameStats','dispose'])assert.equal(typeof v[name],'function');
    await v.ready;v.update({position:{x:0,y:2,z:0}});
    assert.equal(v.frameStats().submittedTriangles,0);assert.equal(streetMaterials().emit.emissiveIntensity,.8/1.6*1.9,'legacy lamp exposure is preserved');
  } finally { v.dispose(); }
});

test('XB5b6 Provides: frozen DRESSING_LIMITS are literal budget allocations, including null T0 shares',()=>{
  assert.ok(cull.DRESSING_LIMITS,'Missing DRESSING_LIMITS on dispatch base');
  assert.ok(Object.isFrozen(cull.DRESSING_LIMITS));
  for(const [i,p] of profiles.entries()){
    const limit=cull.DRESSING_LIMITS[p],b=budgetFor(p);
    assert.ok(Object.isFrozen(limit));
    assert.equal(limit.calls,[29,24,14,11,6][i]);
    assert.equal(limit.callsStreetTotal,[57,48,27,21,12][i]);
    assert.equal(limit.triangles,[420000,280000,126000,70000,null][i]);
    assert.equal(limit.trianglesStreetTotal,[900000,600000,270000,150000,null][i]);
    assert.equal(limit.callsStreetTotal,Math.floor((b.callsMain??b.callsTotal)*STREET_RULES.caps.draw_calls_street_share[p]));
    if(SHARES[p])assert.equal(limit.trianglesStreetTotal,BUDGET[p].trisTotal*SHARES[p].trisTotal.street);
  }
  assert.equal(BUDGET.T0.trisTotal,400000);
});

test('XB5b6 Provides: dressingCosts reports actual submissions and leaves missing world evidence incomplete',()=>{
  assert.equal(typeof cull.dressingCosts,'function','Missing dressingCosts on dispatch base');
  const costs=cull.dressingCosts(empty('T3'),{position:{x:0,y:2,z:0}},'T3');
  assert.equal(costs.calls,0);assert.equal(costs.activeTriangles,0);assert.equal(costs.submittedTriangles,0);
  assert.equal(costs.shadowSubmittedTriangles,0);assert.equal(costs.budget.complete,false);
});

test('all 67 authored source items have exact full-kit costs at every LOD, unknown costs fail closed',()=>{
 assert.equal(Object.keys(cull.KIT_COSTS).length,67);const evidence=[];
 for(const item of STREET_KIT.items)for(const lod of [0,1,2])for(const key of ['opaque','emit']){
  const g=buildItemGeometry(item,lod,{materialKey:key,legacyLamp:true});try{assert.equal(cull.KIT_COSTS[item.id][lod][key],triangleCount(g),item.id+'/'+lod+'/'+key);assert.ok(Object.values(g.attributes).every(a=>a.array.every(Number.isFinite)));
   if(g.attributes.position.count)g.computeBoundingBox();evidence.push({item:item.id,lod,key,triangles:triangleCount(g),bytes:meshes.streetGeometryBytes(g),bounds:g.boundingBox?[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()]:null});
  }finally{g.dispose();}
 }
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/source-geometries.json',JSON.stringify(evidence)+'\n');
 assert.throws(()=>cull.planCosts({items:[{item:'missing'}]}),/Missing cost/);
 assert.throws(()=>cull.countCost({items:[{item:'missing',x:0,z:0}],wires:[]},{x:0,z:0},'T3',{}),/Missing cost/);
});

test('post-XB5b9 real input preserves pass1/2 streams, every geometry buffer, material and culling function byte for byte',()=>{
 const expected=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb5b6/dispatch.json',import.meta.url))),actual=dispatchEvidence();assert.deepEqual(actual,expected);
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/dispatch-candidate.json',JSON.stringify(actual,null,2)+'\n');
});

test('real merged batches cover every session2 kit source and submit selected ranges without variant multiplication',async()=>{
 requireVisual();
 const items=STREET_KIT.items.filter(i=>i.cat!=='pole').map((source,i)=>({id:'source/'+source.id,item:source.id,pass:source.cat==='facade'||source.cat==='awning'||source.cat==='sign'?3:source.cat==='quan'?5:7,bucket:source.cat==='awning'?'awnings':source.cat==='sign'?'signs':source.cat==='facade'?'facade_clutter':source.cat==='quan'?'quan_items':'clutter',pose:{x:20+i*.7,y:2,z:30,yaw:.19},scale:[1.2,1.1,.8]}));
 const p={...empty('T3'),items},before=hash(p),v=visual.buildStreetVisuals(p,{shadowPasses:2});
 try{await v.ready;for(const x of [35,100,205,500]){const camera={position:{x,y:4,z:30}};v.update(camera);const s=v.frameStats(),cost=cull.dressingCosts(p,v.costView(),p.profile),real=actual(v,2);for(const key of numeric){assert.equal(s[key],real[key],key);assert.equal(cost[key],real[key],key);}assert.ok(s.session2.calls<=13);assert.equal(s.session2.activeTriangles,s.session2.submittedTriangles);}
  assert.equal(hash(p),before);
 }finally{v.dispose();}
});

test('real mixed, facade and market factories agree with independent submitted, active and shadow counts in five profiles',async()=>{
 const evidence=[];
 for(const kind of ['mixed','facade','market'])for(const profile of profiles){
  const p=planFor(kind,profile),before=hash(p),f=await composed(p,true,{camera:{position:{x:65,y:4,z:40}}});
  try{for(const x of [65,105,185,390]){const camera={position:{x,y:4,z:40}};f.v.update(camera,{night:1});const s=f.v.frameStats(),cost=cull.dressingCosts(p,f.v.costView(),profile),real=actual(f.v,2);
    for(const key of numeric){assert.equal(s[key],real[key],kind+'/'+profile+'/'+x+'/'+key);assert.equal(cost[key],real[key]);}
    assert.ok(s.session2.calls<=cull.DRESSING_LIMITS[profile].calls);assert.ok(s.calls<=cull.DRESSING_LIMITS[profile].callsStreetTotal);
    if(cull.DRESSING_LIMITS[profile].triangles!==null)assert.ok(s.session2.submittedTriangles<=cull.DRESSING_LIMITS[profile].triangles);
    assert.equal(s.budget.complete,false);evidence.push({kind,profile,x,calls:s.calls,session2:s.session2,resources:s.resources});
    if(kind==='mixed'&&profile==='T3'&&x===65)for(const pass of [3,4,5,6,7,8])assert.ok(s.perPass[pass].submittedTriangles>0,'nonzero pass '+pass);
    if(profile==='T0')for(const pass of [5,7,8])assert.equal(s.perPass[pass].submittedTriangles,0);
    if(profile==='T0')assert.equal(s.factories.bikes.visible.near.length,0);
    if(profile==='T1')assert.equal(s.perPass[8].submittedTriangles,0);
   }assert.equal(hash(p),before);
  }finally{f.dispose();}
 }
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/profile-costs.json',JSON.stringify(evidence,null,2)+'\n');
});

test('authored absent XD3 decal art cannot produce a complete or passing composition claim',async()=>{
 const p=planFor(),f=await composed(p,false,{camera:{position:{x:65,y:4,z:40}}});
 try{const s=f.v.frameStats();assert.ok(s.factories.decals.planned>0);assert.ok(s.factories.decals.missingArt>0);assert.equal(s.perPass[8].submittedTriangles,0);assert.equal(s.budget.complete,false);assert.equal(s.budget.ok,false);}finally{f.dispose();}
});

test('render roles are partitioned before kit geometry and pending specialized costs never fabricate zeroes',async()=>{
 const p=structuredClone(planFor());p.items.push(...p.bikes,...p.bikeRows,...p.decals);p.bikes=[];p.bikeRows=[];p.decals=[];
 const parts=meshes.dressingRows(p);assert.ok(parts.bikes.length&&parts.decals.length);assert.ok(parts.kit.every(r=>r.item));
 assert.throws(()=>cull.dressingCosts(p,{position:{x:65,y:4,z:40}},'T3'),/factory measurements/);
 const f=await composed(p,true,{camera:{position:{x:65,y:4,z:40}}});try{assert.ok(f.v.frameStats().perPass[6].visible>0);}finally{f.dispose();}
 assert.throws(()=>visual.buildStreetVisuals({...empty('T3'),items:[{id:'bad',item:'missing',pass:7}]}),/Unknown/);
});

test('literal caps reject untrimmed plans deterministically and lower-profile IDs remain nested',()=>{
 const state=sourceState(),plans=profiles.map(p=>finishDressingPlan(state,p));
 for(let i=1;i<plans.length;i++)for(const key of ['items','facades','bikes','seats','decals']){const upper=new Map(plans[i-1][key].map(r=>[r.id,r]));for(const r of plans[i][key])assert.deepEqual(r,upper.get(r.id));}
 const row={id:'overflow',pass:7,item:'bin_120',bucket:'clutter',pose:{x:30,y:2,z:30,yaw:0}};
 const p={...empty('T3'),items:Array.from({length:801},(_,i)=>({...row,id:row.id+i}))};
 const first=cull.dressingAdmission(p),second=cull.dressingAdmission({...p,items:[...p.items].reverse()});assert.deepEqual(first.violations,second.violations);assert.equal(first.ok,false);
 assert.throws(()=>visual.buildStreetVisuals(p),/cell cap/);assert.throws(()=>visual.buildStreetVisuals({...empty('T0'),items:[row]}),/cell cap/);
});

test('per-item pose/scale and planner part transforms enclose real canopy and support geometry',()=>{
 const p=planFor('market'),input=sourceState('market').input;let canopies=0,bodyVertices=0;const evidence=[];
 for(const row of [...p.items,...p.facades,...p.seats].filter(r=>r.item&&r.pass>2))for(const lod of [0,1]){
  const g=meshes.dressingGeometry(row,lod,p.profile),a=g.attributes.position,m=g.attributes.aMat;
  try{let lowestCanopy=Infinity;for(let i=0;i<a.count;i++)if(['fabric','tarp','umbrella','translucent'].includes(MATERIAL_CLASSES[m.getX(i)])){assert.ok(a.getY(i)>=row.pose.y+2.6-2e-4,row.id+'/'+lod+'/'+a.getY(i));canopies++;lowestCanopy=Math.min(lowestCanopy,a.getY(i));}
   evidence.push({id:row.id,item:row.item,lod,pose:row.pose,scale:row.scale,bounds:[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()],lowestCanopy:Number.isFinite(lowestCanopy)?lowestCanopy:null});
   const s=row.scale??[1,1,1],inv=new Matrix4().makeRotationY(row.pose.yaw).scale(new Vector3(...s)).setPosition(row.pose.x,row.pose.y,row.pose.z).invert();
   for(let i=0;i<a.count;i++){
    assert.ok(new Vector3().fromBufferAttribute(a,i).applyMatrix4(inv).toArray().every(Number.isFinite));
    if([4,5,7].includes(row.pass)&&a.getY(i)>row.pose.y+.3&&a.getY(i)<row.pose.y+2.6-2e-4){bodyVertices++;
     assert.equal(input.onCarriage(a.getX(i),a.getZ(i)),false,row.id+' body over carriageway');assert.equal(input.nearPano(a.getX(i),a.getZ(i),3),false,row.id+' body inside pano clearance');
    }
   }
  }finally{g.dispose();}
 }assert.ok(canopies>0);assert.ok(bodyVertices>0);
 if(process.env.XB5B6_EVIDENCE)fs.writeFileSync(process.env.XB5B6_EVIDENCE+'/transformed-clearances.json',JSON.stringify(evidence)+'\n');
 const row={id:'scaled',item:'bin_120',pass:7,pose:{x:7,y:12,z:9,yaw:.72},scale:[2,3,.5]},g=meshes.dressingGeometry(row,0),source=buildItemGeometry(row.item,0);
 try{source.applyMatrix4(new Matrix4().makeRotationY(row.pose.yaw).scale(new Vector3(...row.scale)).setPosition(7,12,9));assert.deepEqual(Array.from(g.attributes.position.array),Array.from(source.attributes.position.array));}finally{g.dispose();source.dispose();}
});

test('full bounds keep an intersecting scaled item whose anchor is beyond the cull radius',async()=>{
 const row={id:'edge',item:'bench_wood',pass:5,pose:{x:305,y:2,z:0,yaw:0},scale:[20,1,1]},p={...empty('T3'),seats:[row]},v=visual.buildStreetVisuals(p,{castShadow:false});
 try{await v.ready;const camera={position:{x:0,y:2,z:0}};v.update(camera);const model=v.costView().kitModel;assert.notEqual(meshes.dressingLod(row,model.records[0].bounds,camera,'T3'),-1);}finally{v.dispose();}
});

test('admitted blade faces use their final pose and actual face scale without rotating twice',async()=>{
 const p=planFor('blade'),before=hash(p);assert.ok(p.signs.some(s=>s.blade));
 const f=await composed(p,true,{camera:{position:{x:35,y:4,z:15}},castShadow:false});
 try{const points=f.v.meshes.filter(m=>m.name.startsWith('street-sign-faces-')&&m.visible).flatMap(m=>Array.from({length:m.geometry.drawRange.count},(_,i)=>new Vector3().fromBufferAttribute(m.geometry.attributes.position,i)));
  for(const sign of p.signs){const row=p.facades.find(r=>r.id===sign.id);assert.ok(row);const [w,h]=row.scale,c=Math.cos(row.pose.yaw),s=Math.sin(row.pose.yaw);
   for(const [x,y] of [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]){const expected=new Vector3(row.pose.x+c*x+s*.002,row.pose.y+y,row.pose.z-s*x+c*.002);assert.ok(points.some(p=>p.distanceTo(expected)<1e-5),sign.id);}
  }assert.equal(hash(p),before);
 }finally{f.dispose();}
});

test('T1/T0 awnings are single transformed planes and T0 forbids every zero-cap category',async()=>{
 for(const profile of ['T1','T0'])for(const source of STREET_KIT.items.filter(i=>i.cat==='awning'))for(const lod of [0,1,2]){
  const row={id:source.id,item:source.id,pass:3,pose:{x:12,y:2,z:7,yaw:.8},scale:[1.3,1,.8]},g=meshes.dressingGeometry(row,lod,profile);
  try{assert.equal(triangleCount(g),2);assert.ok(g.boundingBox.min.y>=4.6-2e-4,source.id);const normals=g.attributes.normal;for(let i=1;i<normals.count;i++)assert.ok(new Vector3().fromBufferAttribute(normals,i).distanceTo(new Vector3().fromBufferAttribute(normals,0))<1e-5);}finally{g.dispose();}
 }
 for(const [item,bucket,pass] of [['stool_low_red','quan_items',5],['bin_120','clutter',7],['ac_unit','facade_clutter',3]])assert.equal(cull.dressingAdmission({...empty('T0'),items:[{id:item,item,bucket,pass,pose:{x:0,y:2,z:0,yaw:0}}]}).ok,false);
 const before=listWarm().length,f=await composed(planFor('mixed','T0'));
 try{assert.equal(f.v.frameStats().resources.shadowWarmTargetBytes,0);assert.ok(listWarm().slice(before).every(e=>!e.material.isMeshDepthMaterial&&!e.material.isMeshDistanceMaterial),'T0 never warms unreachable near shadows');}finally{f.dispose();}
});

test('whole-view overflow rejects real submitted batches without deleting categories',async()=>{
 const p={...empty('T3'),items:Array.from({length:30},(_,i)=>({id:'cell/'+i,item:'awn_ton',pass:3,bucket:'awnings',cell:i+':0',pose:{x:i*300,y:2,z:0,yaw:0}}))};
 const before=hash(p),v=visual.buildStreetVisuals(p,{camera:{position:{x:0,y:3,z:0},isOrthographicCamera:true}});
 try{await assert.rejects(v.ready,/call\/triangle budget/);assert.equal(v.meshes.length,0);assert.equal(hash(p),before);}finally{v.dispose();}
});

test('warm entries use synchronous actual objects with stable lit/depth/point/alpha/night/LOD programs',async()=>{
 const baseline=listWarm().length,p=planFor(),f=await composed(p,true,{camera:{position:{x:65,y:4,z:40}}});
 try{const entries=listWarm().slice(baseline);assert.ok(entries.length>0);assert.ok(entries.every(e=>e.material?.isMaterial));
  const keys=entries.map(e=>e.material.customProgramCacheKey());
  const compiled=[],renderer={getRenderTarget:()=>null,setRenderTarget(){},async compileAsync(scene){scene.traverse(m=>{if(m.isMesh){assert.ok(m.geometry.attributes.position.count>0);assert.ok(m.material?.isMaterial);compiled.push(m.material.customProgramCacheKey());}});}};
  await warmAll(renderer,{}, {profile:'T3'});assert.ok(compiled.length>=entries.length);
  const contexts=[],lighting=new Scene();lighting.fog=new Fog(0xffffff,1,100);const sun=new DirectionalLight();sun.castShadow=true;lighting.add(sun);
  f.renderer.compileAsync=async(scene,camera,target)=>{contexts.push({fog:!!target?.fog,shadows:scene.children.every(m=>m.material.isMeshDepthMaterial||m.material.isMeshDistanceMaterial),lightCount:target?.children.filter(o=>o.isLight).length??0});};
  await f.v.warm({}, {lightingScene:lighting});assert.ok(contexts.some(c=>c.shadows&&!c.fog&&c.lightCount===1),'actual shadow context preserves light counts and excludes main fog');
  for(const x of [65,120,230])for(const night of [0,1])f.v.update({position:{x,y:4,z:40}},{night});
  assert.deepEqual(listWarm().slice(baseline).map(e=>e.material.customProgramCacheKey()),keys);
  assert.ok(entries.some(e=>e.material.isMeshDepthMaterial));assert.ok(entries.some(e=>e.material.isMeshDistanceMaterial));assert.ok(entries.some(e=>e.material.alphaTest>0));
 }finally{f.dispose();}assert.equal(listWarm().length,baseline);
});

test('dispose and context restore release only owned resources, restore parents, preserve shared siblings',async()=>{
 const before=listWarm().length,renderer=rendererDouble(),shared=await resources(renderer,'T3',true),p=planFor(),s=signOptions(),t=signOptions(),parent=new Group();
 let sharedDisposed=0;const originalDispose=shared.library.dispose;shared.library.dispose=()=>{sharedDisposed++;originalDispose();};
 const a=visual.buildStreetVisuals(p,{renderer,...shared,signs:s.options,camera:{position:{x:65,y:4,z:40}}}),b=visual.buildStreetVisuals(p,{renderer,...shared,signs:t.options,camera:{position:{x:65,y:4,z:40}}});
 try{await Promise.all([a.ready,b.ready]);assert.equal(a.library,b.library);parent.add(...a.meshes);let oldDisposed=0;const old=a.meshes[0];old.geometry.addEventListener('dispose',()=>oldDisposed++);
  renderer.event('webglcontextlost');assert.equal(a.meshes.length,0);assert.equal(b.meshes.length,0);assert.equal(oldDisposed,1);
  renderer.event('webglcontextrestored');await Promise.all([a.ready,b.ready]);assert.ok(a.meshes.length>0);assert.ok(a.meshes.every(m=>m.parent===parent));assert.notEqual(a.meshes[0],old);
  const restored=a.meshes[0];renderer.event('webglcontextrestored');await a.ready;assert.equal(a.meshes[0],restored,'duplicate restore cannot leak a generation');
  a.dispose();a.dispose();assert.ok(b.meshes.length>0);b.update({position:{x:65,y:4,z:40}});assert.equal(sharedDisposed,0);assert.equal(a.frameStats().resources.geometryBytes,0);assert.equal(a.frameStats().resources.textureBytes,0);
 }finally{a.dispose();b.dispose();shared.library.dispose();}
 assert.equal(sharedDisposed,1);assert.equal(listWarm().length,before);assert.equal(renderer.listenerCount(),0);assert.equal(parent.children.length,0);
});

test('asynchronous failure, early disposal and memory rejection never leave warm entries, leases or stale meshes',async()=>{
 const baseline=listWarm().length,p=planFor(),renderer=rendererDouble(),shared=await resources(renderer,'T3',true),s=signOptions();
 try{
  const v=visual.buildStreetVisuals(p,{renderer,...shared,signs:s.options,maxBufferBytes:1});await assert.rejects(v.ready,/budget/);assert.equal(v.meshes.length,0);v.dispose();
  const early=visual.buildStreetVisuals(p);early.dispose();await early.ready;assert.equal(early.meshes.length,0);
  const broken=rendererDouble();broken.render=()=>{throw Error('injected card bake failure');};const r=signOptions(),fail=visual.buildStreetVisuals(p,{renderer:broken,...shared,signs:r.options});await assert.rejects(fail.ready,/injected/);assert.equal(fail.meshes.length,0);fail.dispose();
  assert.equal(shared.library.stats().pools.reduce((n,p)=>n+p.used,0),0);
 }finally{shared.library.dispose();}assert.equal(listWarm().length,baseline);
});

test('whole-world program/texture/pipeline gates use budget.evaluate and T0 has no invented triangle share',async()=>{
 const p=empty('T0'),v=visual.buildStreetVisuals(p);try{await v.ready;
  const sample={n:1,callsP95:{main:0,total:0},trisP95:{total:400001},gfx2TexMiB:17,programsBase:0,programs:5};v.update({position:{x:0,z:0}},{worldSample:sample});
  const b=v.frameStats().budget;assert.equal(b.ok,false);assert.equal(b.wholeWorldTriangles,400000);assert.equal(b.limits.triangles,null);assert.equal(b.limits.trianglesStreetTotal,null);assert.ok(['trisTotal','gfx2TexMiB','programsOverBase'].every(k=>b.world.rows.find(r=>r.key===k).ok===false));
 }finally{v.dispose();}
});

test('cost snapshots reject stale cameras and incomplete or nonfinite factory measurements',async()=>{
 const p=planFor(),f=await composed(p,true,{camera:{position:{x:65,y:4,z:40}}});
 try{const view=f.v.costView();assert.throws(()=>cull.dressingCosts(p,{...view,position:{x:66,z:40}}),/Stale factory/);
  assert.throws(()=>cull.dressingCosts(p,{...view,factories:{...view.factories,signs:{...view.factories.signs,callsMain:NaN}}}),/Invalid factory/);
  assert.equal(cull.dressingCosts(p,{...view,worldSample:{n:0}}).budget.complete,false);
 }finally{f.dispose();}
});

test('injected renderer reuses exactly the page sharedMaterialLibrary identity after asynchronous readiness',async()=>{
 const renderer=rendererDouble(),input=materialInputs('T3',false),p=empty('T3');
 const expected=sharedMaterialLibrary({...input,renderer});assert.equal(expected,sharedMaterialLibrary({...input,renderer}));
 const a=visual.buildStreetVisuals(p,{renderer,materialInputs:input}),b=visual.buildStreetVisuals(p,{renderer,materialInputs:input});
 try{await Promise.all([a.ready,b.ready]);assert.equal(a.library,await expected);assert.equal(a.library,b.library);}finally{a.dispose();b.dispose();(await expected).dispose();}
});
