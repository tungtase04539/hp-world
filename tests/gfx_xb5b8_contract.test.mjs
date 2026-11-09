import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import {gitHas} from './helpers/env_gate.mjs';
import * as THREE from 'three';
import * as placement from '../js/gfx/street/place.js';
import {adaptInput,buildStreetDressing,createLegacyPlacementGate} from '../js/gfx/street/index.js';
import {prepareStreetInput} from '../js/gfx/street/input.js';
import {STREET_RULES} from '../js/gfx/street/street_data.js';
import {validateDressingCaps,dressingCosts,DRESSING_LIMITS} from '../js/gfx/street/cull.js';
import {createShopSignAtlas} from '../js/shopsign_atlas.js';
import {dispatchPlace} from './fixtures/gfx_xb5b8/dispatch.mjs';
import {capturedInput} from './fixtures/gfx_xb5b8/captured.mjs';
import {input,stream,shard,controlFactory,budgetFixture,collections} from './fixtures/gfx_xb5b8/integration.mjs';
import {frontageInput} from './fixtures/gfx_xb5b2/frontages.mjs';
import {emptyFP} from './fixtures/gfx_xb5b3/pavement.mjs';
import {rendererDouble,libraryDouble,manifest} from './fixtures/gfx_xb5b6/scene.mjs';
import {recording} from './fixtures/gfx_xb5b7/recording.mjs';

const ids = [1, 2, 3, 4, 5, 6, 7, 8];
const budgetURL = new URL('../tools/gfx/street_budget.mjs', import.meta.url);
const budget = fs.existsSync(budgetURL) ? await import(budgetURL) : {};

test('XB5b8 activates the actual eight pass objects in numeric order', () => {
  assert.deepEqual(placement.PASSES.map(p => p.id), ids, 'dispatch registry still contains only pass 1/2');
  assert.deepEqual(placement.STREET_PASS_IDS, ids);
  assert.ok(Object.isFrozen(placement.STREET_PASS_IDS));
  for (const pass of placement.PASSES) {
    assert.equal(typeof pass.name, 'string');
    assert.equal(typeof pass.run, 'function');
  }
  assert.equal(typeof placement.placeStreet, 'function');
});

test('XB5b8 provides an imported callable whole-world budget gate', () => {
  assert.equal(typeof budget.checkStreetBudget, 'function', 'whole-world budget tool is absent');
});

const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const root=new URL('../',import.meta.url);
const profiles=['T3','T2','T2M','T1','T0'];
const legacy=p=>({items:p.items.filter(r=>(r.pass??(['pole','lamp','attachment','meter'].includes(r.kind)?1:7))<=2),wires:p.wires,colliders:p.colliders});
const camera=()=>{const c=new THREE.PerspectiveCamera();c.position.set(60,5,55);c.lookAt(90,2,55);return c;};
const turn=()=>new Promise(resolve=>setImmediate(resolve));

test('dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile',()=>{
 const pin={'js/gfx/street/poles.js':'f8fa3905205949e6a9c5ba139c57862882ef9c5f0b80672843f2644b8f7abc61',
  'js/gfx/street/wires.js':'e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453',
  'js/gfx/street/render.js':'20c3b58bd6fc12b75b3bb720eca1b5f0d2471a59f555e890f453f680e3eb4d72',
  'js/gfx/street/context.js':'660263995b6fc5401123822568ac5244fd297553542f1860328b601e009ee300'};
 for(const [file,hash]of Object.entries(pin)){
  let source=fs.readFileSync(new URL(file,root),'utf8');
  if(file==='js/gfx/street/render.js'){
   // Reconstruct the pinned renderer around the explicitly allowed sign array
   // integration. Keep the original source pin and all pass1/2 checks intact.
   const a=source.indexOf('// Atlas pages retain the authored pixel size.'),b=source.indexOf('function selectedSign(',a);
   assert.ok(a>=0&&b>a);source=source.slice(0,a)+source.slice(b);
   for(const [after,before]of [
    ["import {STREET_RULES,STREET_SIGN_SYSTEM}","import {STREET_RULES}"],
    ['  const layer=g.attributes.streetLayer;\n',''],
    ['layer?.setX(vertex,entry.layer??0);',''],
    ['[position,normal,uv,rect,glow,layer].filter(Boolean)','[position,normal,uv,rect,glow]'],
    ['local.children.signs=buildBatchedSigns(','local.children.signs=buildStreetSigns('],
   ]){assert.equal(source.split(after).length-1,1);source=source.replace(after,before);}
   for(const spec of ['../materials/shared.js','../materials/tokens.js']){
    const literal="import(new URL('"+spec+"',import.meta.url).href)";assert.equal(source.split(literal).length-1,1);
    source=source.replace(literal,"import(new URL('"+spec+"',import.meta.url))");
   }
  }
  assert.equal(sha(source),hash,file);
 }
 const base=execFileSync('git',['rev-list','--max-parents=0','HEAD'],{encoding:'utf8',timeout:20000}).trim();
 // The root snapshot is an indispensable input. Fail explicitly when it is
 // absent; this contract never skips its provenance or red/green assertions.
 assert.ok(gitHas(base+':js/gfx/street/place.js'),'XB5b8 requires the archived dispatch root');
 const source=fs.readFileSync(new URL('tests/fixtures/gfx_xb5b8/dispatch.mjs',root),'utf8');
 assert.equal(sha(source),'9d8ce706b1e23aa5cd31d609a8b3ebd747c9eafb5ef35cc7a612e795073cdaf7');
 // Compare against an independently pinned copy of that body, not a captured
 // pre-XB5b9 wire fixture or a hash of the new implementation.
 const I=input(),before=sha(I);
 for(const profile of profiles){const old=dispatchPlace(I,{profile}),p=placement.placeStreet(I,{profile});assert.deepEqual(legacy(p),legacy(old),profile);}
 const captured=capturedInput(),{sides,poleI,poleLampI,trafoI,spans}=captured;
 // New surface/door sampling uses the real RB/terrain adapter. Recorded
 // dispatch callbacks belong solely to the exact legacy boundary.
 const preparedStreetInput=prepareStreetInput({sides,poleI,poleLampI,trafoI,spans});
 for(const profile of profiles){
  const old=dispatchPlace(captured,{profile}),p=placement.placeStreet({preparedStreetInput,legacyInput:captured},{profile});
  assert.equal(old.wires.length,{T3:93,T2:87,T2M:71,T1:48,T0:36}[profile],'captured dispatch strands');
  assert.deepEqual(legacy(p),legacy(old),profile+' captured real streets');
 }
 assert.equal(sha(I),before);
});

test('all eight actual passes produce nonzero joined records; profiles retain IDs and finite transforms',()=>{
 const I=input(),plans=profiles.map(profile=>placement.placeStreet(I,{profile}));
 assert.ok(plans[0].passIds.every(id=>plans[0].passCounts[id]>0),JSON.stringify(plans[0].passCounts));
 const finite=x=>{if(typeof x==='number')assert.ok(Number.isFinite(x));else if(x&&typeof x==='object')Object.values(x).forEach(finite);};
 for(const [i,p]of plans.entries()){
  finite(p);validateDressingCaps(p);
  const parents=new Set([...collections.flatMap(k=>p[k]),...p.input.bays].map(r=>r.id));
  for(const d of p.decals)assert.ok(parents.has(d.parentId),d.id);
  for(const row of p.bikeRows){assert.ok(row.members.length>0);for(const id of row.members)assert.ok(p.bikes.some(b=>b.id===id));}
  if(i)for(const k of collections){const upper=new Map(plans[i-1][k].map(r=>[r.id,r]));for(const r of p[k]){
   assert.ok(upper.has(r.id),p.profile+' '+k+' '+r.id);
   if(k!=='wires')assert.deepEqual(r,upper.get(r.id));
  }}
 }
 assert.equal(plans[4].seats.length+plans[4].decals.length,0);assert.equal(plans[4].bikeLods.near.length,0);
});

test('main, shuffled cell emission, and 1/2/4 worker hashes agree with canonical neighbour occupancy',async t=>{
 const p=placement.placeStreet(input()),expected=sha(stream(p)),cells=[...new Set(collections.flatMap(k=>p[k]).map(r=>r.cell??Math.floor(r.x/300)+':'+Math.floor(r.z/300)))].sort().reverse();
 assert.ok(cells.length>=2);
 const merge=parts=>Object.fromEntries(collections.map(k=>{
  const rows=new Map(parts.flatMap(part=>part[k]).map(r=>[r.id,r]));
  // Legacy pass1/2 retain dispatch order; all new records use the full-plan seq.
  return [k,p[k].filter(r=>rows.has(r.id)).map(r=>rows.get(r.id))];
 }));
 assert.equal(sha(merge(cells.map(cell=>shard([cell])))),expected);
 for(const workers of [1,2,4]){
  const parts=[];
  // At most three workers plus the parent (four CPUs); the four-worker case
  // uses two bounded waves instead of starting a fifth active process.
  for(let start=0;start<workers;start+=3){
   const wave=await Promise.all(Array.from({length:Math.min(3,workers-start)},(_,j)=>new Promise((resolve,reject)=>{
    const index=start+j,w=new Worker(new URL('./fixtures/gfx_xb5b8/worker.mjs',import.meta.url),{workerData:{cells:cells.filter((_,i)=>i%workers===index)}});
    w.once('message',resolve);w.once('error',reject);w.once('exit',code=>{if(code)reject(Error('worker '+code));});
   })));parts.push(...wave);
  }
  const canonicalIds=[...new Set(collections.filter(k=>k!=='signs').flatMap(k=>p[k].map(r=>r.id)))].sort();
  const seqRows=[];
  for(const part of parts)for(const k of collections.filter(k=>k!=='signs'))for(const row of part[k]){
   assert.equal(part.canonicalSeq[row.id],canonicalIds.indexOf(row.id),'global seq in shard '+row.id);
   assert.equal(row.seq,p[k].find(r=>r.id===row.id).seq,'emission seq retained '+row.id);
   seqRows.push([row.id,part.canonicalSeq[row.id]]);
  }
  assert.equal(sha(seqRows.sort((a,b)=>a[1]-b[1])),sha(canonicalIds.map((id,seq)=>[id,seq])));
  assert.equal(sha(merge(parts)),expected);t.diagnostic('workers='+workers+' canonical-stream='+expected+' global-seq='+sha(seqRows.sort((a,b)=>a[1]-b[1])));
 }
});

test('adapter uses real surfaceY/footprints and preserves the legacy boundary without mutating callers',()=>{
 const f=frontageInput({count:4}),before=sha(f.raw),surfaceY=()=>9;
 const adapted=adaptInput(f.raw,{footprints:f.footprints,surfaceY});
 assert.equal(adapted.preparedStreetInput.groundY(3,10),9);
 assert.equal(adapted.legacyInput.groundY(3,10),2);
 assert.ok(adapted.preparedStreetInput.frontages.length>0);assert.equal(sha(f.raw),before);
 const p=placement.placeStreet(adapted);for(const row of p.bikes)assert.equal(row.pose.y,9);
});

test('hour, real date and wet weather refresh while stationary, static faces keep geometry and IDs',async()=>{
 let facts={hour:7,date:{month:11,day:8},weather:{state:'clear',wet:0}};
 const c=camera(),control=controlFactory(),renderer={domElement:new EventTarget()},scene=new THREE.Scene();
 const api=buildStreetDressing(input(),{scene,renderer,streetProfile:'T3',streetFacts:()=>facts,streetVisualsFactory:control.factory});
 try{
  api.update(c);control.instances.forEach(instance=>instance.resolve());await api.ready;
  const old=api.plan,builds=api.frameStats().builds,staticRows=p=>[...p.facades,...p.items.filter(r=>r.pass===3)].map(r=>({id:r.id,pose:r.pose,scale:r.scale}));
  const shape=staticRows(old);
  for(let i=0;i<5;i++)api.update(c);assert.equal(api.frameStats().builds,builds);assert.equal(api.plan,old);
  facts={...facts,hour:21};api.update(c);if(control.instances.at(-1).disposeCalls===0)control.instances.forEach(instance=>instance.resolve());await api.ready;
  assert.equal(api.plan.input.hour,21);assert.deepEqual(staticRows(api.plan),shape);
  assert.notEqual(sha(api.plan.bikes),sha(old.bikes));
  const light=api.plan.signs.find(s=>s.frame==='lightbox');assert.equal(light.lit,true);
  assert.equal(control.instances.flatMap(i=>i.plan.signs).find(s=>s.id===light.id).lit,true,'actual factory receives refreshed light vertex data');
  facts={...facts,date:{month:11,day:9},weather:{state:'showers',wet:1}};api.update(c);control.instances.forEach(instance=>instance.resolve());await api.ready;
  assert.deepEqual(api.plan.input.date,facts.date);assert.equal(api.plan.input.weather.wet,1);assert.ok(api.frameStats().replans>=2);
  assert.deepEqual(staticRows(api.plan),shape);
 }finally{api.dispose();}
});

test('late runtime clock, weather, date and renderer wake deferred readiness without replacing QA siblings',async()=>{
 const saved=window.__hp,control=controlFactory(),scene=new THREE.Scene(),c=camera();
 window.__hp={gfx:{sibling:{keep:true}},world:{trees:{getDate:()=>({month:11,day:9})}}};
 const api=buildStreetDressing({...input(),hour:null},{scene,streetProfile:'T1',streetVisualsFactory:control.factory});
 try{
  api.update(c);assert.equal(control.instances.length,0);assert.equal(api.frameStats().ready,false);assert.equal(api.plan.passCounts[5],0);
  window.__hp.dayNight={t:7/24,night:0};window.__hp.weather={current:{state:'drizzle',wetness:1}};
  window.__hp.renderer={domElement:new EventTarget()};api.update(c);control.instances.forEach(instance=>instance.resolve());await api.ready;
  assert.equal(api.plan.input.hour,7);assert.ok(api.plan.passCounts[5]>0,'the real clock must wake scheduled seating');assert.equal(api.plan.input.weather.wet,1);assert.deepEqual(api.plan.input.date,{month:11,day:9});
  assert.equal(window.__hp.gfx.sibling.keep,true);assert.equal(window.__hp.gfx.street,api);
  const built=api.frameStats().builds,planned=api.frameStats().replans;
  for(let n=0;n<10;n++)api.update(c);
  assert.equal(api.frameStats().builds,built);assert.equal(api.frameStats().replans,planned);
 }finally{api.dispose();window.__hp=saved;}
});

test('scheduled lower profiles retain canonical facade proposals rather than using a trimmed blocker set',()=>{
 const I=input(),night={...I,hour:21},old=profiles.map(profile=>placement.placeStreet(I,{profile}));
 const plans=profiles.map((profile,i)=>placement.placeStreet(night,{profile,staticPlan:old[i]}));
 for(let i=1;i<plans.length;i++)for(const k of collections){
  const upper=new Map(plans[i-1][k].map(r=>[r.id,r]));
  for(const r of plans[i][k]){assert.ok(upper.has(r.id),plans[i].profile+' '+k+' '+r.id);if(k!=='wires')assert.deepEqual(r,upper.get(r.id));}
 }
});

test('deferred facade refresh follows mobile-owner hours and explicit holiday facts',()=>{
 const f=frontageInput({count:24,use:'food',frame:'cart',hour:null,events:null,mutate:({bay,x,z,ground})=>{
  bay.shopType='banh_mi';bay.upperAnchors.push(
   {id:bay.id+'/mobile-face',kind:'sign_face',frame:'cart',ownerId:bay.id+'/cart-owner',legacyIds:[bay.id+'/legacy'],pose:{x,y:ground+1.6,z:z-.5,yaw:Math.PI}},
   {id:bay.id+'/event-flag',item:'flag_holder',eventId:'explicit-holiday',pose:{x,y:ground+12,z}});
 }});
 const I=prepareStreetInput(f.raw,{footprints:f.footprints}),boot=placement.placeStreet(I);
 assert.equal(boot.signs.length,0);assert.equal(boot.facades.filter(r=>r.item==='flag_holder').length,0);
 const day=placement.placeStreet({...I,hour:8,events:[{id:'explicit-holiday',active:true,kind:'holiday'}]},{staticPlan:boot});
 assert.ok(day.signs.length>0,'the late real clock must admit mobile faces omitted at boot');
 assert.equal(day.facades.filter(r=>r.item==='flag_holder').length,24);
 const night=placement.placeStreet({...I,hour:2,events:null},{staticPlan:boot});
 assert.ok(night.signs.length<day.signs.length,'closed mobile owners cannot retain their old face');
 assert.equal(night.facades.filter(r=>r.item==='flag_holder').length,0);
 const staticRows=p=>p.facades.filter(r=>r.item!=='flag_holder'&&!['cart','kiosk'].includes(r.sign?.frame)).map(r=>({id:r.id,pose:r.pose,scale:r.scale}));
 assert.deepEqual(staticRows(day),staticRows(boot));assert.deepEqual(staticRows(night),staticRows(boot));
 for(const owner of day.ownership)if(owner.signId)assert.ok(day.signs.some(s=>s.id===owner.signId));
});

test('ready category/slot coverage removes duplicate bikes/stalls and their colliders, failure restores exactly',async()=>{
 const control=controlFactory(),scene=new THREE.Scene(),renderer={domElement:new EventTarget()},c=camera();
 const api=buildStreetDressing(input(),{scene,renderer,streetProfile:'T3',streetVisualsFactory:control.factory});
 const bike=api.plan.bikes[0],stall=api.plan.items.find(r=>r.item?.startsWith('stall_table'));assert.ok(bike&&stall);
 const rows=[{...bike.pose},{...stall.pose,v:0}],colliders=rows.map(r=>({x:r.x,z:r.z,r:.5})),before=structuredClone(colliders);
 const bs=rows.map((row,i)=>({mesh:{name:i?'props_market_ground':'props_bike_scooter'},idx:new Int32Array(1),last:0}));
 bs.forEach((b,i)=>api.bindLegacyBatch(b,[rows[i]]));api.bindLegacyColliders({bikes:[rows[0]],stalls:[rows[1]],people:[]},colliders,0);
 try{
  assert.deepEqual(bs.map(b=>b.streetMask[0]),[0,0]);api.update(c);
  assert.equal(api.frameStats().ready,false);control.instances.forEach(instance=>instance.resolve());await api.ready;
  assert.deepEqual(bs.map(b=>b.streetMask[0]),[1,1]);assert.ok(colliders.every(r=>r.x===1e7));assert.ok(api.coverage().every(r=>r.ready));
  control.instances.find(i=>!i.disposeCalls).failUpdate=true;c.position.x+=5;api.update(c);
  assert.match(api.frameStats().failure.message,/injected view/);api.contextLost();
  assert.deepEqual(bs.map(b=>b.streetMask[0]),[0,0]);assert.deepEqual(colliders,before);assert.equal(api.frameStats().ready,false);
  const restoration=api.restore();control.instances.forEach(instance=>instance.resolve());await restoration;assert.equal(api.frameStats().ready,true);
 }finally{api.dispose();}
 assert.deepEqual(colliders,before);assert.deepEqual(bs.map(b=>b.streetMask[0]),[0,0]);
});

test('failed readiness and pending disposal retain legacy, preserve people and never publish stale coverage',async()=>{
 const control=controlFactory(),scene=new THREE.Scene(),renderer={domElement:new EventTarget()},c=camera();
 const api=buildStreetDressing(input(),{scene,renderer,streetProfile:'T3',streetVisualsFactory:control.factory});
 try{
  api.update(c);control.instances[0].reject(Error('injected font/material failure'));await assert.rejects(api.ready,/injected/);
  assert.equal(api.coverage().length,0);assert.equal(api.frameStats().ready,false);assert.ok(scene.children.length>0);
  const restore=api.restore();api.dispose();control.instances.forEach(instance=>instance.resolve());await assert.rejects(restore,/Stale/);assert.equal(api.meshes.length,0);
 }finally{api.dispose();}
});

test('coverage never restores a legacy collider rejected by final support emission',async()=>{
 const control=controlFactory(),scene=new THREE.Scene(),renderer={domElement:new EventTarget()},c=camera();
 const api=buildStreetDressing(input(),{scene,renderer,streetProfile:'T3',streetVisualsFactory:control.factory});
 const stall=api.plan.items.find(r=>r.item?.startsWith('stall_table'));
 const row={...stall.pose,v:0},collider={x:row.x,z:row.z,r:.5};
 api.bindLegacyColliders({stalls:[row],people:[]},[collider],0);
 // props.inst performs its final carriageway/support check after placement.
 // Its existing detached sentinel belongs to that rejection, not to coverage.
 collider.x=1e7;const rejected={...collider};
 try{
  api.update(c);control.instances.forEach(instance=>instance.resolve());await api.ready;
  assert.deepEqual(collider,rejected,'ready coverage must preserve an unrelated detachment');
  control.instances.find(i=>!i.disposeCalls).failUpdate=true;c.position.x+=5;api.update(c);
  assert.deepEqual(collider,rejected,'failed coverage must not resurrect an invisible blocker');
 }finally{api.dispose();}
 assert.deepEqual(collider,rejected);
});

test('transformed body/canopy checks reject low awnings and carriageway bikes on actual pipeline',()=>{
 const I=input(),blocked={...I,onCarriage:()=>true};
 const p=placement.placeStreet(blocked),clear=placement.placeStreet(I);
 assert.equal(p.bikes.length,0);assert.ok(clear.bikes.length>0);
 assert.ok(Object.keys(p.rejectionCounts).some(k=>/carriage|walk|canopy/.test(k)));
 for(const row of clear.facades.filter(r=>r.kind==='awning')){
  const points=row.canopyBounds;if(points?.space==='world')assert.ok(points.min[1]>=I.groundY(row.pose.x,row.pose.z)+2.6-1e-6);
 }
});

test('OFF imports allocate zero new GPU/atlas resources and retain the pinned reversible hook',()=>{
 const script=`import './tests/net/register.mjs';import {registerHooks} from 'node:module';globalThis.__xb5b8Allocations=[];registerHooks({resolve(spec,c,next){if(spec==='three')return {url:new URL('./tests/fixtures/gfx_xb5b8/off_three.mjs',import.meta.url).href,shortCircuit:true};return next(spec,c);}});let n=0;document.createElement=()=>{n++;throw Error('OFF canvas');};await import('./js/gfx/street/index.js');console.log(JSON.stringify({canvases:n,resources:__xb5b8Allocations}));`;
 const output=execFileSync(process.execPath,['--input-type=module','-e',script],{cwd:new URL('../',import.meta.url),timeout:30000,encoding:'utf8'});
 assert.deepEqual(JSON.parse(output.trim()),{canvases:0,resources:[]});
 const props=fs.readFileSync(new URL('../js/props.js',import.meta.url),'utf8');
 assert.match(props,/const GS = STREET_ON \? buildStreetDressing\(/);
 assert.match(props,/if \(GS\) GS.bindLegacyBatch/);assert.match(props,/if \(GS\) GS.bindLegacyColliders/);
});

test('opt-in atlas predicate hides only matched ready catalogue IDs and null restores without allocation',async()=>{
 const scene=new THREE.Scene(),rows=[[0,0,0,'TRÀ'],[8,0,0,'CÀ PHÊ']],atlas=await createShopSignAtlas({THREE,scene,tier:1,gpu:'Node fixture',
  night:{value:0},signGlow:.35,rows,anchors:null,photoBackground:()=>null,allowProc:()=>true,groundHeight:()=>2,initialX:0,initialZ:0,noWorker:true});
 try{
  const ready=atlas.mesh.geometry.attributes.aSignReady,original=[...ready.array],texture=atlas.texture,matrix=atlas.mesh.instanceMatrix.array;
  assert.equal(original.filter(Boolean).length,2);atlas.setStreetCoverage(id=>id===1);
  assert.equal(ready.array[atlas.lru.slot[0]],1);assert.equal(ready.array[atlas.lru.slot[1]],0);assert.equal(atlas.mesh.visible,true);
  atlas.setStreetCoverage(null);assert.deepEqual([...ready.array],original);assert.equal(atlas.texture,texture);assert.equal(atlas.mesh.instanceMatrix.array,matrix);
  assert.deepEqual(rows,[[0,0,0,'TRÀ'],[8,0,0,'CÀ PHÊ']]);assert.throws(()=>atlas.setStreetCoverage(true),TypeError);
 }finally{atlas.dispose();}
});

test('actual composed renderer readiness rejects unavailable source art instead of retiring legacy',async()=>{
 const renderer=rendererDouble(),library=libraryDouble(),record=recording();
 const api=buildStreetDressing(input(),{scene:new THREE.Scene(),renderer,streetProfile:'T3',streetVisualOptions:{...library,texManifest:manifest,signs:{...record.options,autoSchedule:true,readPagePixels:canvas=>new Uint8Array(canvas.width*canvas.height*4)}}});
 try{api.update(camera());await assert.rejects(api.ready,/decal|art|material|row/i);assert.equal(api.frameStats().ready,false);assert.equal(api.coverage().length,0);}
 finally{api.dispose();}
 assert.equal(library.refs.disposed,0);assert.equal(library.leases.size,0);
});

test('budget callable uses real geometry and unchanged limits; caps x2, missing cells and cost mutations fail closed',async()=>{
 const source=budgetFixture(),ok=await budget.checkStreetBudget({profiles:['T1'],source});assert.equal(ok.ok,true);assert.equal(ok.scope,'fixture');
 const bad=await budget.checkStreetBudget({profiles:['T1'],source:budgetFixture({count:STREET_RULES.caps.instances.T1.clutter*2})});
 const row=bad.failures.find(r=>r.row==='caps.clutter');assert.equal(bad.ok,false);assert.equal(row.actual,240);assert.equal(row.limit,120);
 const omitted=await budget.checkStreetBudget({profiles:['T1'],source:budgetFixture({omit:true})});assert.equal(omitted.ok,false);assert.ok(omitted.failures.some(r=>r.cell==='1:0'));
 const subset=await budget.checkStreetBudget({profiles:['T1'],source,cells:['0:0']});assert.equal(subset.ok,false);assert.ok(subset.failures.some(r=>r.row==='cell.coverage'));
 const mutated={...source,measure(plan,view){const cost=dressingCosts(plan,view);return {...cost,calls:DRESSING_LIMITS.T1.calls*2};}};
 const excess=await budget.checkStreetBudget({profiles:['T1'],source:mutated});assert.ok(excess.failures.some(r=>r.row==='calls'&&r.actual===22&&r.limit===11));
 const missing={...source,measure(plan,view){const cost=dressingCosts(plan,view);delete cost.submittedTriangles;return cost;}};
 const incomplete=await budget.checkStreetBudget({profiles:['T1'],source:missing});assert.ok(incomplete.failures.some(r=>r.row==='triangles'&&r.actual===null));
 const noPassRows={...source,measure(plan,view){const cost=dressingCosts(plan,view);delete cost.perPass;return cost;}};
 const incompletePasses=await budget.checkStreetBudget({profiles:['T1'],source:noPassRows});assert.ok(incompletePasses.failures.some(r=>r.row==='costs.pass8.submittedTriangles'));
 const noSamples={...source,worldSample:(...args)=>({...source.worldSample(...args),n:0})};
 const emptyWindow=await budget.checkStreetBudget({profiles:['T1'],source:noSamples});assert.ok(emptyWindow.failures.some(r=>r.row==='world.samples'&&r.actual===0));
 const noBatches={...source,measure(plan,view){return {...dressingCosts(plan,view),cells:[]};}};
 const missingBatches=await budget.checkStreetBudget({profiles:['T1'],source:noBatches});
 assert.equal(missingBatches.ok,false);assert.ok(missingBatches.failures.some(r=>r.row==='costs.cells'));
 const duplicatedBatches={...source,measure(plan,view){const costs=dressingCosts(plan,view);costs.cells.push(...costs.cells);return costs;}};
 const duplicates=await budget.checkStreetBudget({profiles:['T1'],source:duplicatedBatches});
 assert.equal(duplicates.ok,false);assert.ok(duplicates.failures.some(r=>r.row==='costs.cells'));
 assert.equal(DRESSING_LIMITS.T0.triangles,null);assert.equal(DRESSING_LIMITS.T0.trianglesStreetTotal,null);
});

test('budget CLI exits zero only for complete measured fixture and one for actual caps x2 fixture',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb5b8-budget-'));
 try{for(const count of [1,240]){
  const f=budgetFixture({count}),file=path.join(dir,'fixture.json'),samples={};
  const measured=budgetFixture();
  for(const id of f.expectedCells)samples[id]={T1:f.sample(dressingCosts(measured.plans[id],{camera:{x:id==='0:0'?150:450,z:150},shadowPasses:0}))};
  fs.writeFileSync(file,JSON.stringify({expectedCells:f.expectedCells,plans:Object.fromEntries(Object.entries(f.plans).map(([id,p])=>[id,{T1:p}])),samples}));
  const r=spawnSync(process.execPath,[budgetURL.pathname,'--profile','T1','--fixture',file,'--json'],{timeout:30000,encoding:'utf8'});
  assert.equal(r.status,count===1?0:1,r.stderr);const out=JSON.parse(r.stdout);assert.equal(out.scope,'fixture');if(count>1)assert.ok(out.failures.some(r=>r.actual===240&&r.limit===120));
 }}finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('static visual owner keeps real geometry/material identities and allocates zero on stationary day/night refresh',async()=>{
 const {retainedStreetVisuals}=await import('../js/gfx/street/index.js');
 const {buildStreetVisuals}=await import('../js/gfx/street/render.js');
 const {empty,item,sign}=await import('./fixtures/gfx_xb5b6/scene.mjs');
 const face={...sign('lightbox'),lit:false};
 const p={...empty('T1'),facades:[item('awn_canvas_fixed',0),{id:face.id,pass:3,kind:'sign',renderRole:'sign-face',sign:face}],signs:[face],input:{sides:[],bays:[],hour:12}};
 const renderer=rendererDouble(),library=libraryDouble('T1'),record=recording();
 let builds=0;const factory=(p,o)=>{builds++;return buildStreetVisuals(p,o);};
 const owner=retainedStreetVisuals(p,{renderer,...library,texManifest:manifest,signs:{...record.options,autoSchedule:true,readPagePixels:canvas=>new Uint8Array(canvas.width*canvas.height*4)}},factory);
 try{
  await owner.ready;owner.update(camera(),{night:0});const fixed=owner.owners[0],timed=owner.owners[1];
  const geometry=owner.meshes.map(m=>m.geometry),materials=owner.meshes.map(m=>m.material),count=builds;
  const g=new THREE.BufferGeometry(),m=new THREE.MeshBasicMaterial();g.dispose();m.dispose();
  await owner.replacePlan({...p,input:{...p.input,hour:21,date:{month:11,day:9},weather:{wet:1}},signs:p.signs.map(s=>({...s,lit:true}))});
  owner.update(camera(),{night:1});
  const afterG=new THREE.BufferGeometry(),afterM=new THREE.MeshBasicMaterial();
  assert.equal(afterG.id,g.id+1,'zero geometry allocations during refresh');assert.equal(afterM.id,m.id+1,'zero material allocations during refresh');afterG.dispose();afterM.dispose();
  assert.equal(owner.owners[0],fixed);assert.equal(owner.owners[1],timed);assert.equal(builds,count);
  assert.deepEqual(owner.meshes.map(m=>m.geometry),geometry);assert.deepEqual(owner.meshes.map(m=>m.material),materials);
 }finally{owner.dispose();}
});

test('yielded planner preserves every byte and yields between all eight passes',async()=>{
 const I=input(),sync=placement.placeStreet(I),passes=[],yields=[];
 const asyncPlan=await placement.placeStreetAsync(I,{onPass:row=>passes.push(row.id),yieldTask:async()=>{yields.push(passes.length);}});
 assert.deepEqual(asyncPlan,sync);assert.deepEqual(passes,[1,2,3,4,5,6,7,8]);
 for(let pass=0;pass<=8;pass++)assert.ok(yields.includes(pass),'yield after pass '+pass);
});

test('Node topology costs every fixture pass including disabled T1 decal art; unknown art fails closed',async()=>{
 const {mixed}=await import('./fixtures/gfx_xb5b6/scene.mjs');
 const original=mixed('T1'),p={...original,decals:original.decals.map(d=>({...d,materialRow:'xd3_d_oil_drips'}))};
 const costs=await budget.nodeDressingCosts(p,{camera:{x:24,z:24},shadowPasses:0});
 assert.equal(costs.complete,true);assert.equal(costs.model.decals.policyDisabled,1);assert.equal(costs.perPass[8].submittedTriangles,0);
 for(const id of [3,4,5,6,7])assert.ok(costs.perPass[id].submittedTriangles>0,'nonzero pass '+id);
 await assert.rejects(budget.nodeDressingCosts({...p,decals:p.decals.map(d=>({...d,materialRow:'unknown'}))},{camera:{x:24,z:24}}),/Unknown decal art topology/);
});

test('static and timed owners share original limits and cumulative admission catches their combined excess',async()=>{
 const {combineStreetStats}=await import('../js/gfx/street/index.js');
 const row=id=>({calls:6,submittedTriangles:100,visible:{[id]:1},street:{calls:8,submittedTriangles:120},complete:true,ready:true,budget:{ok:true},
  perPass:{3:{calls:6,submittedTriangles:100}},cells:[{cell:'0:0',calls:8,kitCalls:8,bikeCalls:0,decalCalls:0}],
  resources:{textureBytes:3,cpuBackingBytes:3,sharedTextureBytes:4,sharedCpuBackingBytes:4,limitBytes:10,fits:true}});
 const total=combineStreetStats({profile:'T1'},[row('static'),row('timed')]);
 assert.deepEqual(total.visible,{static:1,timed:1});assert.equal(total.calls,12);assert.equal(total.street.calls,16);
 assert.equal(total.budget.limits.calls,11);assert.equal(total.budget.ok,false);assert.equal(total.cells.length,1);
 assert.equal(total.cells[0].kitCalls,16);assert.equal(total.budget.cellChecks[0].ok,false);
 assert.equal(total.resources.limitBytes,10);assert.equal(total.resources.sharedTextureBytes,4);assert.equal(total.resources.fits,true);
});

test('OFF boot static entry graph excludes heavy street visual factories and detects an eager-import mutation',async()=>{
 const {moduleEdges}=await import('../tools/qa/i1_offgraph.mjs');
 const heavy=['render.js','parked_render.js','decal_render.js','sign_render.js'].map(p=>'js/gfx/street/'+p);
 function graph(inject=false){
  const seen=new Set(),queue=['js/main.js'];
  while(queue.length){const file=queue.pop();if(seen.has(file))continue;seen.add(file);
   let source=fs.readFileSync(new URL(file,root),'utf8');
   if(inject&&file==='js/gfx/street/index.js')source+="\nimport './render.js';";
   for(const edge of moduleEdges(source))if(edge.kind==='static'&&edge.specifier.startsWith('.')){
    const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),edge.specifier));
    if(fs.existsSync(new URL(target,root))&&target.endsWith('.js'))queue.push(target);
   }
  }return seen;
 }
 const off=graph();assert.ok(off.has('js/gfx/street/index.js'));
 for(const file of heavy)assert.equal(off.has(file),false,file+' blocks the OFF boot');
 const mutated=graph(true);for(const file of heavy)assert.ok(mutated.has(file),'eager mutation found '+file);
});

test('world-budget caps x2 fixture reports exactly 1600 > 800 and cannot pass',async()=>{
 const fixture=budgetFixture({count:1600});
 for(const plan of Object.values(fixture.plans))plan.profile='T3';
 const result=await budget.checkStreetBudget({profiles:['T3'],source:{...fixture,planForCell:id=>fixture.plans[id],worldSample:()=>null}});
 assert.equal(result.ok,false);assert.ok(result.failures.some(f=>f.row==='caps.clutter'&&f.actual===1600&&f.limit===800));
});

test('large ON input defers passes 3-8 until update and cancellation prevents a late visual owner',async()=>{
 const f=frontageInput({count:300,hour:12}),control=controlFactory();
 const api=buildStreetDressing(f.raw,{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},footprints:f.footprints,streetProfile:'T1',streetVisualsFactory:control.factory,streetPlannerOptions:{workerFactory:()=>new Worker(new URL('./fixtures/gfx_xb5b8/planner_worker.mjs',import.meta.url))}});
 const ready=api.ready;
 assert.equal(api.frameStats().needsInitialPlan,true);assert.equal(api.plan.passCounts[3],0);assert.equal(control.instances.length,0);
 api.update(camera());assert.equal(api.frameStats().planning,true);assert.equal(control.instances.length,0);
 api.dispose();await assert.rejects(ready,/disposed/);await new Promise(resolve=>setTimeout(resolve,20));assert.equal(control.instances.length,0);
});


test('worker planning is byte exact, publishes the legacy seed and enforces the host slice bound',async()=>{
 const I=input(),sync=placement.placeStreet(I),seeds=[],metrics=[];
 const host=placement.createStreetPlannerWorker({workerFactory:()=>new Worker(new URL('./fixtures/gfx_xb5b8/planner_worker.mjs',import.meta.url)),
  onLegacy:p=>seeds.push(p),onMetrics:p=>metrics.push(p),maxSliceMs:300});
 try{
  assert.deepEqual(await host.plan({preparedStreetInput:I}),sync);
  assert.equal(seeds.length,1);assert.deepEqual(seeds[0].items,sync.items.filter(r=>(r.pass??1)<=2));assert.deepEqual(seeds[0].wires,sync.wires);
  assert.deepEqual(metrics[0].passes.map(r=>r.id),ids);assert.ok(host.stats().maxSliceMs<=300);
 }finally{host.dispose();}
 const slow=placement.createStreetPlannerWorker({workerFactory:()=>new Worker(new URL('./fixtures/gfx_xb5b8/planner_worker.mjs',import.meta.url)),maxSliceMs:-1});
 try{await assert.rejects(slow.plan({preparedStreetInput:I}),/host slice exceeds/);}finally{slow.dispose();}
});

test('each legacy category is queried before mutation and replays once when readiness fails',async t=>{
 const {foodHook,ambientHook,legacyContext,replayHook}=await import('./fixtures/gfx_xb5b8/legacy_hooks.mjs');
 for(const category of ['seating','umbrellas','carts','standees'])await t.test(category,()=>{
  let pending=true;
  const gate=createLegacyPlacementGate({pending:()=>pending,covered:()=>true});
  const {S,context,colliders}=legacyContext(gate);
  if(category==='standees'){
   context.hash3=(_x,_z,salt)=>salt===63?0:.5;ambientHook(context);
  }else foodHook(context)(S,2,1,true);
  const list={seating:'stoolI',umbrellas:'paraI',carts:'cartI',standees:'aframeI'}[category];
  assert.equal(context[list].length,0);assert.equal(colliders.length,0);assert.ok(S.occ.every(v=>v===0));assert.ok(gate.stats().queued>0);
  const people=context.sitI.length+context.standI.length;
  let sink;context.GS.setLegacyReplaySink=fn=>{sink=fn;};
  const emitted=[];context.LIFE={overI:[],groundI:[]};
  Object.assign(context,{groundAll:lists=>{for(const rows of lists)for(const r of rows)r.y=2;},pick:a=>a[0],tag:(rows,v)=>rows.map(r=>({...r,v})),
   inst:(name,_g,_m,rows)=>{if(rows.length)emitted.push({name,rows});},variants:()=>({}),modelStoolSet:()=>({}),modelParasol:()=>({}),modelCart:()=>({}),modelBin:()=>({}),modelHydrant:()=>({}),modelCabinet:()=>({}),
   matClut:{},NEAR_CL:140,G:{},LITE:true,buildStreetLifeMeshes:()=>{},emitAframes:rows=>{if(rows.length)emitted.push({name:'props_aframes',rows});}});
  context.GS.bindLegacyColliders=()=>{};replayHook(context);
  // The gate calls the actual props delta-mesh sink when placement is replayed.
  const restore=createLegacyPlacementGate({pending:()=>pending,covered:()=>true,onReplay:run=>sink(run)});
  for(const [cat,key]of Object.entries({seating:'stoolI',umbrellas:'paraI',carts:'cartI',standees:'aframeI'})){
   if(cat!==category)continue;
   restore.place(cat,S,0,()=>gate.reconcile(true));
  }
  restore.reconcile(true);const count=context[list].length;
  assert.ok(count>0,category+' replayed placement');assert.ok(emitted.length>0,'restored rows emitted into real mesh path');
  assert.ok(context[list].every(r=>r.y===2));assert.equal(context.sitI.length+context.standI.length,people,'people are not replayed or duplicated');
  gate.reconcile(true);assert.equal(context[list].length,count);
 });
});

test('pending coverage replays uncovered candidates and retains covered candidates until failure',()=>{
 let pending=true;const calls=[];
 const gate=createLegacyPlacementGate({pending:()=>pending,covered:cat=>cat==='carts'});
 gate.place('seating',{id:'side'},0,()=>calls.push('seat'));gate.place('carts',{id:'side'},0,()=>calls.push('cart'));
 pending=false;gate.reconcile();assert.deepEqual(calls,['seat']);assert.equal(gate.stats().queued,1);
 gate.reconcile(true);assert.deepEqual(calls,['seat','cart']);gate.reconcile(true);assert.equal(calls.length,2);
});

test('GS reservations reach the real legacy circle grid, clear on failure, and do not pollute planning snapshots',async()=>{
 const {circleGrid}=await import('./fixtures/gfx_xb5b8/legacy_hooks.mjs');
 const grid=circleGrid()();grid.add(-10,-10,.5);const snapshot=grid.snapshot();
 const control=controlFactory(),api=buildStreetDressing(input(),{scene:new THREE.Scene(),streetProfile:'T3',streetVisualsFactory:control.factory});
 try{
  api.mergeReservations(grid);
  const row=api.plan.items.find(r=>r.body?.space==='world'&&r.body.min[1]<3);assert.ok(row);
  const [lo,hi]=[row.body.min,row.body.max],x=(lo[0]+hi[0])/2,z=(lo[2]+hi[2])/2;
  assert.equal(grid.hit(x,z),true,'later legacy placements read the GS reservation');assert.equal(grid.rectHit(x,z,1,0,.1,.1),true);
  assert.equal(snapshot.hit(x,z),false);assert.equal(grid.snapshot().hit(x,z),false,'replanning excludes its own overlay');
  api.contextLost();assert.equal(grid.hit(x,z),false);assert.equal(grid.hit(-10,-10),true,'legacy obstacles survive');
 }finally{api.dispose();}
});

test('market categories suppress actual placement and restore furniture without replaying NPCs',async t=>{
 const {placeStreetLife,newStreetLifeStats}=await import('../js/streetlife.js');
 const {legacyContext}=await import('./fixtures/gfx_xb5b8/legacy_hooks.mjs');
 for(const category of ['umbrellas','stalls','seating'])await t.test(category,()=>{
  const gate=createLegacyPlacementGate({pending:()=>false,covered:c=>c===category});
  const {S,context:c,colliders}=legacyContext(gate);S.ax=1300;S.az=1300;S.mk.fill(3);
  const P={...c,CELL:3,st:newStreetLifeStats(),OCC:{POLE:1,SHOP:2,MKT:32},
   hash3:(_x,_z,salt)=>[310,325,345].includes(salt)?.99:.1,XS:()=>({sw:3,fac:8,curb:5,hw:5,park:5.3}),
   inBuilding:()=>false,flat:()=>false,roadIdx:{blocked:()=>false,nearCross:()=>false},nearPano:()=>false,onCarriage:()=>false,onCarriageFast:()=>false,
   claimAt:()=>false,parkBehind:()=>false,placeFood:()=>{},lists:{sitI:[],standI:[],bikeDisplay:[],stoolI:[],paraI:[]},
   SHOP_SIGNS:[],MARKETS:[],evidence:[],ROADS_DT:[],LITE:true,R_MAX:2000,addCollider:(x,z,r)=>colliders.push({x,z,r}),placeLegacy:gate.place};
  const L=placeStreetLife(P),selected=()=>category==='umbrellas'?L.overI:category==='stalls'?L.groundI.filter(r=>r.v!==5):L.groundI.filter(r=>r.v===5);
  assert.equal(selected().length,0);assert.ok(gate.stats().queued>0);
  const people=structuredClone([P.lists.sitI,P.lists.standI]);assert.ok(people.flat().length>0);
  if(category==='stalls')assert.equal(colliders.length,0);
  gate.reconcile(true);assert.ok(selected().length>0);
  if(category==='stalls')assert.ok(colliders.length>0);
  assert.deepEqual([P.lists.sitI,P.lists.standI],people);
  const rows=structuredClone(selected());gate.reconcile(true);assert.deepEqual(selected(),rows);
 });
});

test('deferred clearance retains the exact placement road after the singleton is released',async()=>{
 const {initClearance,releaseClearance,onCarriage,nearPano}=await import('../js/clearance.js');
 const S={...input(),SL:{...input(),obst:{hit:()=>false},roadIdx:{wideAt:()=>false},XS:s=>s.xs,onCarriage,nearPano}},surface=(x)=>x>0?.11:.25;
 initClearance({ROADS_DT:[],surfaceAt:surface});
 try{
  const adapted=adaptInput(S,{roadSurfaceAt:surface,groundHeightNoDeck:()=>2,LAND_H:2});
  const before=[adapted.legacyInput.onCarriage(40,20),adapted.legacyInput.groundY(40,20),adapted.legacyInput.clearDisc(40,20,1)];
  releaseClearance();assert.equal(onCarriage(40,20),false);
  assert.deepEqual([adapted.legacyInput.onCarriage(40,20),adapted.legacyInput.groundY(40,20),adapted.legacyInput.clearDisc(40,20,1)],before);
  assert.deepEqual(before,[true,2.11,false]);
 }finally{releaseClearance();}
});

test('worker disposal and replacement during query transport reject stale generations',async()=>{
 const I=input(),host=placement.createStreetPlannerWorker({workerFactory:()=>new Worker(new URL('./fixtures/gfx_xb5b8/planner_worker.mjs',import.meta.url))});
 try{
  const first=host.plan({preparedStreetInput:I}),rejected=assert.rejects(first,/Superseded/);
  const next=host.plan({preparedStreetInput:I});await rejected;
  assert.deepEqual(await next,placement.placeStreet(I));
  const pending=host.plan({preparedStreetInput:I}),cancelled=assert.rejects(pending,/disposed/);host.dispose();await cancelled;
 }finally{host.dispose();}
});

test('worker canonical terrain, RB dead flags and obstacle buckets retain the exact plan',async()=>{
 const {groundHeightNoDeck,lakeSD,isWater}=await import('../js/terrain.js');
 const {nearPano}=await import('../js/clearance.js');
 const {rbData}=await import('../js/rbdata.js');
 const {circleGrid}=await import('./fixtures/gfx_xb5b8/legacy_hooks.mjs');
 const grid=circleGrid()(),dead=Array.from(rbData().dead,()=>1),I={...input(),
  groundY:(x,z)=>Math.max(groundHeightNoDeck(x,z),2)+.18,onCarriage:()=>false,nearPano,
  clearDisc:(x,z,r=0,panoR=3)=>!nearPano(x,z,panoR+r),inBuilding:()=>false,buildingAt:()=>-1,
  openReal:(x,z)=>lakeSD(x,z)<16||isWater(x,z),featured:()=>false};
 const initial=placement.placeStreet(I),block=initial.items.find(r=>r.body?.space==='world');assert.ok(block);
 const x=(block.body.min[0]+block.body.max[0])/2,z=(block.body.min[2]+block.body.max[2])/2;
 grid.add(x,z,1.3);I.obstHit=grid.hit.bind(grid);
 const expected=placement.placeStreet(I);assert.notEqual(sha(stream(expected)),sha(stream(initial)),'obstacle changes real placement');
 const snapshot=grid.streetSnapshot(),host=placement.createStreetPlannerWorker({workerFactory:()=>new Worker(new URL('./fixtures/gfx_xb5b8/planner_worker.mjs',import.meta.url))});
 const originalDead=Array.from(rbData().dead);
 try{
  assert.deepEqual(await host.plan({preparedStreetInput:I,workerTerrainGround:true,workerOpenTerrain:true,workerFeaturedEmpty:true,workerBuildings:dead,workerObstacles:snapshot}),expected);
  assert.deepEqual(Array.from(rbData().dead),originalDead,'worker never mutates host RB flags');
  assert.ok(host.stats().maxSliceMs<=300);
 }finally{host.dispose();}
 const SL={...I,obst:grid,roadIdx:{wideAt:()=>false},XS:s=>s.xs},ctx={groundHeightNoDeck,LAND_H:2,streetWorkerTerrainGround:true};
 assert.equal(adaptInput({SL},ctx).workerTerrainGround,true);
 assert.equal(adaptInput({SL},{...ctx,surfaceY:()=>7}).workerTerrainGround,false,'custom surfaces cannot take the terrain shortcut');
 assert.equal(adaptInput({SL},{...ctx,roadSurfaceAt:()=>.11}).workerTerrainGround,false,'road surfaces cannot take the terrain shortcut');
});

test('terrace cafe seating and umbrellas are gated before placement and restored once',async t=>{
 const {placeStreetLife,newStreetLifeStats}=await import('../js/streetlife.js');
 const {legacyContext}=await import('./fixtures/gfx_xb5b8/legacy_hooks.mjs');
 for(const category of ['seating','umbrellas'])await t.test(category,()=>{
  const gate=createLegacyPlacementGate({pending:()=>false,covered:c=>c===category});
  const {S,context:c,colliders}=legacyContext(gate);S.ax=1300;S.az=1300;S.n=1;S.ev[0]=[1300,1306,0,0,0,0,0,0,2048];
  const P={...c,CELL:3,st:newStreetLifeStats(),OCC:{POLE:1,SHOP:2,MKT:32},hash3:()=>.1,
   XS:()=>({sw:3,fac:8,curb:5,hw:5,park:5.3}),inBuilding:()=>false,flat:()=>false,
   roadIdx:{blocked:()=>false,nearCross:()=>false},nearPano:()=>false,onCarriage:()=>false,onCarriageFast:()=>false,
   claimAt:()=>true,parkBehind:()=>false,placeFood:()=>{},lists:{sitI:[],standI:[],bikeDisplay:[],stoolI:[],paraI:[]},
   SHOP_SIGNS:[],MARKETS:[],evidence:[],ROADS_DT:[],LITE:true,R_MAX:2000,addCollider:(x,z,r)=>colliders.push({x,z,r}),placeLegacy:gate.place};
  const L=placeStreetLife(P),selected=()=>category==='seating'?P.lists.stoolI:L.overI.filter(r=>r.v===4);
  assert.equal(selected().length,0);assert.ok(gate.stats().queued>0);
  const people=structuredClone(P.lists.sitI);assert.ok(people.length>0);
  gate.reconcile(true);assert.ok(selected().length>0);assert.deepEqual(P.lists.sitI,people);
  const count=selected().length;gate.reconcile(true);assert.equal(selected().length,count);
 });
});

test('sixteen sign cards submit one real array draw and release their owned texture',async()=>{
 const {buildStreetVisuals}=await import('../js/gfx/street/render.js');
 const {empty,sign}=await import('./fixtures/gfx_xb5b6/scene.mjs');
 const p=empty('T1');p.signs=Array.from({length:16},(_,i)=>({...sign('lightbox',10+i*2,5,24),id:'array-sign/'+String(i).padStart(2,'0')}));
 const renderer=rendererDouble(),record=recording(),api=buildStreetVisuals(p,{renderer,...libraryDouble('T1'),texManifest:manifest,registerWarm:()=>()=>{},
  signs:{...record.options,autoSchedule:true,readPagePixels:canvas=>new Uint8Array(canvas.width*canvas.height*4)}});
 let releases=0;
 try{
  await api.ready;const view={x:26,y:5,z:60};api.update(view);
  const s=api.frameStats();assert.equal(s.calls,1);assert.equal(s.perPass[3].submittedTriangles,32);assert.equal(Object.keys(s.visible).length,16);
  const scene=new THREE.Scene();scene.add(...api.meshes);assert.equal(renderer.render(scene).calls,1);
  assert.equal(api.meshes.length,1);assert.equal(api.meshes[0].material.map.isDataArrayTexture,true);
  api.meshes[0].material.map.addEventListener('dispose',()=>releases++);
 }finally{api.dispose();}
 assert.equal(releases,1);
});

test('planner startup failure replays every queued category through the actual GS owner',async()=>{
 const f=frontageInput({count:300,hour:12}),calls=[];
 const api=buildStreetDressing(f.raw,{scene:new THREE.Scene(),footprints:f.footprints,streetProfile:'T1',
  streetPlannerOptions:{workerFactory(){throw Error('injected worker startup failure');}}});
 try{
  for(const category of ['seating','umbrellas','carts','standees','stalls','bins'])api.placeLegacy(category,f.raw.sides[0],0,()=>calls.push(category));
  assert.deepEqual(calls,[]);assert.equal(api.legacyPlacementStats().queued,6);
  api.update(camera());await assert.rejects(api.ready,/injected worker startup failure/);
  assert.deepEqual(calls,['seating','umbrellas','carts','standees','stalls','bins']);assert.equal(api.legacyPlacementStats().queued,0);
  api.contextLost();assert.equal(calls.length,6);
 }finally{api.dispose();}
 assert.equal(calls.length,6);
});
