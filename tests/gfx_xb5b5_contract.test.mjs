import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {Matrix4,MeshBasicMaterial,Vector3,CompressedTexture,Group,BufferGeometry,InstancedMesh} from 'three';
import {createDressingState,finishDressingPlan} from '../js/gfx/street/context.js';
import {trimDressing} from '../js/gfx/street/layout.js';
import {rng} from '../js/gfx/street/seed.js';
import {STREET_KIT,STREET_RULES,STREET_SIGN_SYSTEM} from '../js/gfx/street/street_data.js';
import {createTokens,poolPlan,rowVariant} from '../js/gfx/materials/tokens.js';
import {predictFormat,levelBytes} from '../js/gfx/tex_formats.js';
import {createMaterialLibrary} from '../js/gfx/materials/library.js';
import {buildItemGeometry} from '../js/gfx/street/parts.js';
import {scanBrandText} from '../tools/ci_brand_grep.mjs';
import {inputFor,priorState,profiles,canonical,finiteTree} from './fixtures/gfx_xb5b5/synthetic.mjs';

const root=new URL('../',import.meta.url),sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(canonical(x))).digest('hex');
const required=[['clutter.js','clutterPass'],['decals.js','decalsPass'],['decal_render.js','buildStreetDecals']];
const missing=required.filter(([p])=>!fs.existsSync(new URL('js/gfx/street/'+p,root)));
let clutterPass,decalsPass,finishStreetDecalPlan,buildStreetDecals;
if(!missing.length){({clutterPass}=await import('../js/gfx/street/clutter.js'));({decalsPass,finishStreetDecalPlan}=await import('../js/gfx/street/decals.js'));({buildStreetDecals}=await import('../js/gfx/street/decal_render.js'));}
function need(){assert.deepEqual(missing,[],'Missing pass7/pass8/decal-only factory on dispatch base');}
function run(options={},cells=null){need();const s=priorState(options);if(cells)s.visitCells=cells;clutterPass.run(s);decalsPass.run(s);return s;}
const generated=s=>s.items.filter(r=>r.pass===7);
const parents=p=>new Set([...p.items,...p.seats,...p.bikes,...p.bikeRows,...p.input.bays].map(r=>r.id));
function assertJoin(p){const ids=parents(p);for(const d of p.decals)assert.ok(ids.has(d.parentId),'orphan '+d.id);}
const catalog=JSON.parse(fs.readFileSync(new URL('content/gfx/materials.json',root)));
const manifest=JSON.parse(fs.readFileSync(new URL('content/gfx/textures.json',root)));

// This double supplies the real XB3 metadata and instance feed. It certifies no art.
function libraryDouble({profile='T3',split=false,pending=null,failSet=false}={}){
 const tokens=createTokens(catalog),leases=new Set(),materials=new Map(),refs={acquire:0,release:0,disposed:0,prepared:0};
 const library={catalog,profile,ready:Promise.resolve(),info:()=>({profile,fallbackPools:[]}),
  place(id){const row=tokens.resolve(id);return {poolKey:split&&row.id.endsWith('oil2')?'second':poolPlan(row,profile,catalog).key,layer:0,kind:'decal'};},
  async acquire(ids){refs.acquire++;if(pending)await pending;const lease={slots:ids.map(uid=>({uid,layer:0}))};leases.add(lease);return lease;},
  release(lease){assert.ok(leases.delete(lease),'exactly one release');refs.release++;},
  material(key){if(!materials.has(key))materials.set(key,new MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));return materials.get(key);},
  prepare(mesh){refs.prepared++;mesh.geometry.setAttribute('gfxLayer',new (mesh.instanceMatrix.constructor)(new Float32Array(mesh.instanceMatrix.count),1));},
  setInstance(){if(failSet)throw Error('injected setInstance failure');},tick:()=>0,dispose(){refs.disposed++;}};
 const canvas=new EventTarget(),renderer={domElement:canvas,initTexture(){},capabilities:{getMaxAnisotropy:()=>1}};
 return {library,tokens,renderer,refs,leases,materials,canvas};
}
function visualPlan(count=3,{profile='T3',differentCells=false,second=false}={}){
 const input=inputFor({cells:[0]}),pole={id:'p',kind:'pole',pass:1,item:'pole_round_85',cell:'0:0',x:30,y:2,z:25,yaw:0};
 const decals=Array.from({length:count},(_,i)=>{const x=30+i*2+(differentCells?300*i:0),z=25;
  return {id:'d'+i,pass:8,kind:'decal',bucket:'decals',cell:Math.floor(x/300)+':0',parentId:'p',parentGroupId:'p',groupId:'d'+i,
   source:'test-published',materialRow:second&&i%2?'XD5/dec_ground_oil2':'XD5/dec_ground_oil1',hostId:'ground.paver_concrete',normal:[0,1,0],pose:{x,y:2,z,yaw:0},
   footprint:[[x-.25,z-.2],[x+.25,z-.2],[x+.25,z+.2],[x-.25,z+.2]],quad:[[x-.25,2,z-.2],[x+.25,2,z-.2],[x+.25,2,z+.2],[x-.25,2,z+.2]],bounds:[x-.25,2,z-.2,x+.25,2,z+.2]};});
 return {profile,input,items:[pole],seats:[],bikes:[],bikeRows:[],decals};
}
const options=d=>({...d,texManifest:manifest});

if(!isMainThread){
 const s=run(workerData.options,workerData.cells);
 parentPort.postMessage({items:generated(s),decals:s.decals,stats:{clutter:s.stats.clutter,decals:s.stats.decals},rejections:s.rejections});
}else{
 test.beforeEach(()=>need());
 test('XB5b5 exact Provides: imported callable passes and visual factory',()=>{
  need();assert.equal(clutterPass.id,7);assert.equal(clutterPass.name,'clutter');assert.equal(typeof clutterPass.run,'function');
  assert.equal(decalsPass.id,8);assert.equal(decalsPass.name,'decals');assert.equal(typeof decalsPass.run,'function');assert.equal(typeof buildStreetDecals,'function');assert.equal(typeof finishStreetDecalPlan,'function');
  const s=run({cells:[0]});assert.ok(generated(s).length);assert.ok(s.decals.length);assert.equal(finishStreetDecalPlan(s).profile,'T3');
 });
 test('immutable authored provenance, pass1/2 bytes, source words and no caller mutation',()=>{
  // XB5b9 (cb226077e) changed pass1/2 wires; XB5b9FU (09b7dd8ae) finalized them.
  // Pin those approved bytes (docs/XB5b9FU_REPORT.md); pass7/8 must preserve them.
  need();const pins={'content/gfx/street_kit.json':'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d','content/gfx/street_rules.json':'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7','content/gfx/sign_system.json':'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b','js/gfx/street/poles.js':'f8fa3905205949e6a9c5ba139c57862882ef9c5f0b80672843f2644b8f7abc61','js/gfx/street/wires.js':'e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453'};
  for(const [file,pin] of Object.entries(pins))assert.equal(sha(fs.readFileSync(new URL(file,root))),pin,file);
  const s=priorState({cells:[0]}),before=sha(s.input),prior=sha([s.items,s.bikeRows,s.seats]),length=s.items.length;clutterPass.run(s);decalsPass.run(s);
  assert.equal(sha(s.input),before);assert.equal(sha([s.items.filter(x=>x.pass!==7),s.bikeRows,s.seats]),prior);assert.ok(s.items.length>=length);assert.equal(s.seq,0);
  for(const [,name] of required)assert.ok(name);
  for(const word of [...STREET_SIGN_SYSTEM.words,...STREET_SIGN_SYSTEM.extra_words])assert.equal(scanBrandText('content/gfx/sign_system.json',JSON.stringify(word)).hits.length,0);
 });
 test('all fourteen clutter items have conditioned paths, including kerb-owned bins/bollards',()=>{
  const s=run({cells:[0,1,2,3,4,5,6,7],count:48}),planned=new Set(s.items.map(x=>x.item));
  const authored=STREET_KIT.items.filter(x=>x.cat==='clutter').map(x=>x.id);assert.equal(authored.length,14);
  for(const item of authored)assert.ok(planned.has(item),item+' unreachable');
  for(const r of generated(s)){
   assert.ok(r.source&&r.parentId&&r.groupId&&r.cell);assert.ok(r.body&&r.bounds);assert.ok(r.pose.y===s.input.groundY(r.pose.x,r.pose.z));assert.ok(!('seq' in r));
   const b=s.bays.find(b=>b.id===r.bayId),c=s.choices[b.id];
   if(r.source.kind==='shop')assert.ok(STREET_SIGN_SYSTEM.shop_types[c.shopType].spill.includes(r.item));
   if(r.item==='compressor')assert.equal(c.shopType,'sua_xe');
   if(r.item==='water_jugs')assert.equal(c.shopType,'tap_hoa');
  }
  assert.equal(generated(s).filter(x=>['bin_240','bollard'].includes(x.item)).length,0);
 });
 test('clutter bounds enclose the actual kit vertices after the admitted yaw transform',()=>{
  const s=run({cells:[0,1,2,3],count:36});
  const examples=[...new Map(generated(s).map(r=>[r.item,r])).values()];assert.equal(examples.length,12);
  for(const row of examples){const g=buildItemGeometry(row.item,0);try{
   const pos=g.getAttribute('position');for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),p=row.pose,w=[p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),p.y+y,p.z-x*Math.sin(p.yaw)+z*Math.cos(p.yaw)];
    for(let axis=0;axis<3;axis++)assert.ok(w[axis]>=row.bounds[axis]-1e-5&&w[axis]<=row.bounds[axis+3]+1e-5,row.item+' axis='+axis);
   }
  }finally{g.dispose();}}
 });
 test('shop-owned facade/seating/kerb references and bikes_display are never unknown geometry or duplicates',()=>{
  const s=priorState({cells:[0],count:12}),B=s.bays.find(b=>s.choices[b.id].shopType==='pho');
  s.items.push({id:'prior-pedal',pass:4,item:'bin_pedal',kind:'clutter',bayId:B.id,cell:B.cell,pose:{x:B.pose.x,y:2,z:27,yaw:0}});
  clutterPass.run(s);assert.equal(generated(s).filter(x=>x.item==='bin_pedal'&&x.bayId===B.id).length,0);
  assert.equal(generated(s).filter(x=>['sign_cube','table_mid_inox','stall_table_umb','bikes_display'].includes(x.item)).length,0);
  assert.ok(s.stats.clutter.references.bikes_display>0);assert.equal(s.stats.clutter.unknownItems,0);
  const display=s.bays.find(b=>s.choices[b.id].shopType==='xe_may');
  s.bikes.push({id:'actual-display',pass:6,kind:'bike',bayId:display.id,groupId:'display-group'});
  clutterPass.run(s);assert.deepEqual(s.clutterReferences.find(r=>r.item==='bikes_display').parentIds,['actual-display']);
 });
 test('closed/gated/vacant and absent clock produce no bay clutter or shop decals',()=>{
  for(const [hour,use,shop] of [[3,'food','pho'],[12,'gated',null],[12,'vacant',null],[null,'grocery','tap_hoa']]){
   const s=run({cells:[0],pattern:[use,shop,'tube_house_g1'],hour});assert.equal(generated(s).length,0);
   assert.equal(s.decals.filter(d=>d.parentCollection==='bays').length,0);
  }
 });
 test('trash uses exactly [18,21), one canonical source per 50m and only P/S/T',()=>{
  for(const hour of [17.999,18,20.999,21,0,null]){
   const s=run({cells:[0],count:60,pattern:['residential',null,'tube_house_g1'],hour,lunar:null});
   const trash=generated(s).filter(x=>x.item==='trash_bags');assert.equal(trash.length>0,hour!==null&&hour>=18&&hour<21,String(hour));
   const ids=trash.map(x=>x.source.slot);assert.equal(new Set(ids).size,ids.length);
  }
 });
 test('offering requires explicit confirmed lunar day 1/15 and exactly [17,20); no invented calendar',()=>{
  for(const lunar of [null,{day:1},{day:1,confirmed:false},{day:2,confirmed:true},{day:15,confirmed:true},{day:1,confirmed:true}])for(const hour of [16.999,17,19.999,20]){
   const s=run({cells:[0],count:36,pattern:['retail','hoa_tuoi','pagoda'],hour,lunar});
   const burn=generated(s).filter(x=>x.item==='burn_bin');assert.equal(burn.length>0,!!lunar?.confirmed&&[1,15].includes(lunar.day)&&hour>=17&&hour<20,JSON.stringify({hour,lunar}));
   if(!lunar?.confirmed)assert.ok(s.stats.clutter.calendarUnavailable>0);
  }
 });
 test('clutter and decals reject full water, pano, door, landmark and wall exclusion samples',()=>{
  const exclusionCases=[{openReal:()=>true},{nearPano:()=>true},{featured:()=>true},{inBuilding:()=>true},{onCarriage:()=>true}];
  for(const extra of exclusionCases){const s=run({cells:[0],...extra});assert.equal(generated(s).length,0);assert.equal(s.decals.length,0);}
  const base=inputFor({cells:[0]}),doors=base.bays.map(b=>({id:b.id+'/door',x:b.pose.x,z:b.pose.z,width:5,depth:12,normal:[0,0,-1],isShop:false}));
  const input={...base,doors,nearDoors:()=>doors},s=createDressingState(input);clutterPass.run(s);decalsPass.run(s);assert.equal(generated(s).length,0);assert.equal(s.decals.length,0);
 });
 test('surfaceY slope is followed, sharp slopes/steps are rejected, and footprints stay on pavement',()=>{
  const s=run({cells:[0]});assert.ok(s.decals.length);
  for(const d of s.decals){
   finiteTree(d);assert.ok(d.normal[1]>.98);assert.equal(d.surface.materialRow,d.hostId);assert.ok(d.bounds.length===6);
   for(const p of d.quad){assert.ok(Math.abs(p[1]-s.input.groundY(p[0],p[2]))<.006);assert.ok(p[2]>=21&&p[2]<=28);}
  }
  const steep=run({cells:[0],groundY:(x,z)=>2+z*.7});assert.equal(steep.decals.length,0);assert.equal(generated(steep).length,0);
  const stepped=run({cells:[0],groundY:(x,z)=>2+(Math.floor(x*10)%2?1:0)});assert.equal(stepped.decals.length,0);
 });
 test('both pavement sides and rotated road frames produce upward quads accepted by XB3',async()=>{
  for(const angle of [0,.63,1.47])for(const sign of [1,-1]){
   const base=inputFor({cells:[0],count:1}),ux=Math.cos(angle),uz=Math.sin(angle);
   const side={...base.sides[0],id:'frame:'+sign+':'+angle,side:sign,ax:80,az:80,ux,uz,nx:sign*uz,nz:-sign*ux};
   const input={...base,sides:[side],bays:[],frontages:[]},s=createDressingState(input);
   for(let i=0;i<8;i++){
    const x=side.ax+ux*(8+i*8)+side.nx*2.4,z=side.az+uz*(8+i*8)+side.nz*2.4;
    s.items.push({id:side.id+'/pole'+i,pass:1,kind:'pole',side:side.id,cell:'0:0',x,y:input.groundY(x,z),z,yaw:angle});
   }
   decalsPass.run(s);assert.ok(s.decals.length>0);
   for(const d of s.decals){
    const a=new Vector3(...d.quad[1]).sub(new Vector3(...d.quad[0]));
    const b=new Vector3(...d.quad[0]).sub(new Vector3(...d.quad[3]));
    assert.ok(a.cross(b).dot(new Vector3(...d.normal))>0,'upward frame '+side.id);
   }
   // Published XD5 row metadata exercises the batch ABI for synthetic quads;
   // production descriptors keep their exact XD3 row and missing-art diagnosis.
   const plan={profile:'T3',input,items:s.items,seats:[],bikes:[],bikeRows:[],decals:s.decals.map(d=>({...d,materialRow:'XD5/dec_ground_oil1'}))};
   const injected=libraryDouble(),visual=buildStreetDecals(plan,options(injected));
   try{await visual.ready;assert.equal(visual.frameStats().invalid,0);assert.equal(visual.frameStats().rendered,s.decals.length);}
   finally{visual.dispose();}
  }
 });
 test('pole_base uses the exact source probability .7 and stable per-parent RNG',()=>{
  const s=priorState({cells:[0]});s.items=s.items.filter(x=>x.kind!=='pole');
  for(let i=0;i<60;i++)s.items.push({id:'pole_'+i,kind:'pole',pass:1,item:'pole_round_85',side:s.input.sides[0].id,cell:'0:0',x:16+i*1.1,y:2,z:22,yaw:0});
  s.bikeRows=[];s.seats=[];s.bays=[];s.visitCells=['0:0'];decalsPass.run(s);
  const expected=s.items.filter(p=>p.kind==='pole'&&rng(p.side,p.id+':pole_base',8)()<.7).map(p=>p.id).sort();
  assert.deepEqual(s.decals.filter(d=>d.source==='pole_base').map(d=>d.parentId).sort(),expected);
 });
 test('oil is under admitted real row stretches only; row gaps and missing rows never get oil',()=>{
  const s=priorState({cells:[0]});clutterPass.run(s);decalsPass.run(s);
  const row=s.bikeRows[0],oil=s.decals.filter(d=>d.source==='bike_oil');assert.equal(oil.length,3);
  for(const d of oil){assert.equal(d.parentId,row.id);assert.equal(d.parentGroupId,row.groupId);for(const [x,,z] of d.quad){assert.ok(x>=row.bounds[0]&&x<=row.bounds[3]);assert.ok(z>=row.bounds[2]&&z<=row.bounds[5]);}}
  const none=priorState({cells:[0]});none.bikeRows=[];decalsPass.run(none);assert.equal(none.decals.filter(d=>d.source==='bike_oil').length,0);
  const gaps=priorState({cells:[0]}),R=gaps.bikeRows[0],a=R.bounds[0];gaps.bikes=[0,8].map((off,i)=>({id:'member'+i,pass:6,kind:'bike',groupId:R.groupId,side:R.side,cell:R.cell,pose:{x:a+off+2,y:2,z:24.7,yaw:0},bodyFootprint:[[a+off,24],[a+off+4,24],[a+off+4,25.4],[a+off,25.4]]}));
  decalsPass.run(gaps);const admitted=gaps.decals.filter(d=>d.source==='bike_oil');assert.equal(admitted.length,2);for(const d of admitted)assert.ok(d.quad.every(([x])=>x<=a+4||x>=a+8));
 });
 test('shop probability trials are exact and eligible tea seats never get a second trial',()=>{
  need();for(const [use,shop] of [['food','nuong'],['tea','tra']]){
   const s=createDressingState(inputFor({cells:[0],count:60,hour:12,pattern:[use,shop,'tube_house_g1']}));
   if(use==='tea')for(const B of s.bays)s.seats.push({id:B.id+'/tea',pass:5,kind:'seat',quan:'tra_da',groupId:B.id+'/seated',side:B.side,cell:B.cell,bayId:B.id,pose:{x:B.pose.x,y:2,z:27,yaw:0},bodyFootprint:[[B.pose.x-1,26.5],[B.pose.x+1,26.5],[B.pose.x+1,27.5],[B.pose.x-1,27.5]]});
   decalsPass.run(s);
   for(const [row,p] of Object.entries(STREET_RULES.ground_uses[use].decals)){
    const expected=s.bays.filter(B=>rng(B.side,B.id+':ground:'+row,8)()<p).map(B=>B.id).sort();
    const actual=s.decals.filter(d=>d.materialRow===row).map(d=>d.bayId).sort();assert.deepEqual(actual,expected,use+' '+row);
   }
   assert.equal(s.decals.filter(d=>d.source==='seating:tea').length,0);
  }
 });
 test('food/tea/market probabilities match source tables and produce all six source rows',()=>{
  const s=run({cells:[0,1,2,3,4,5,6,7],count:60,hour:10});
  const all=new Set(s.decals.map(d=>d.materialRow));for(const id of STREET_KIT.material_classes.decal.tex)assert.ok(all.has(id),id);
  for(const d of s.decals.filter(d=>d.parentCollection==='bays')){
   const c=s.choices[d.parentId];assert.ok(c.hourFactor>0);assert.ok(d.probability>0&&d.probability<=1);
   if(d.source.startsWith('overlay:'))assert.equal(d.probability,STREET_RULES.overlays.MARKET.decals[d.materialRow]);
   else assert.equal(d.probability,STREET_RULES.ground_uses[c.groundUse].decals[d.materialRow]);
  }
 });
 test('every authored clutter/decal cap saturates atomically with nested IDs and pole parents preserved',()=>{
  const s=run({cells:[0]}),clutter=generated(s)[0],decal=s.decals.find(d=>d.source==='pole_base');assert.ok(decal);
  s.items=s.items.filter(r=>r.kind==='pole');s.seats=[];s.bikeRows=[];s.bikes=[];s.decals=[];
  for(let i=0;i<825;i++)s.items.push({...clutter,id:'clutter-'+String(i).padStart(4,'0'),groupId:'clutter-group-'+String(Math.floor(i/3)).padStart(4,'0')});
  for(let i=0;i<640;i++)s.decals.push({...decal,id:'decal-'+String(i).padStart(4,'0'),groupId:'decal-'+String(i).padStart(4,'0')});
  const all=profiles.map(p=>finishStreetDecalPlan(s,p));
  for(let i=0;i<all.length;i++){
   const p=all[i],caps=STREET_RULES.caps.instances[p.profile];assertJoin(p);
   assert.equal(p.items.filter(r=>r.pass===7).length,Math.floor(caps.clutter/3)*3);assert.equal(p.decals.length,caps.decals);
   assert.equal(p.items.filter(r=>r.kind==='pole').length,2);
   if(i)for(const key of ['items','decals']){const above=new Map(all[i-1][key].map(r=>[r.id,r]));for(const r of p[key])assert.deepEqual(r,above.get(r.id));}
  }
  const orphan={...decal,id:'000-orphan',groupId:'000-orphan',parentId:'removed-row'};s.decals.unshift(orphan);
  const joined=finishStreetDecalPlan(s);assert.equal(joined.decals.length,600);assert.ok(!joined.decals.some(d=>d.id===orphan.id));
 });
 test('parent-first atomic trim has every cap, zero buckets, nested unchanged IDs/seq and no orphans',()=>{
  const s=run({cells:[0],count:24}),R=s.bikeRows[0];
  R.count=900;for(const d of s.decals.filter(d=>d.parentId===R.id))assert.equal(d.parentGroupId,R.groupId);
  const before=sha([s.items,s.bikeRows,s.decals,s.seats,s.input]),plans=profiles.map(p=>finishStreetDecalPlan(s,p));
  for(let i=0;i<plans.length;i++){
   const p=plans[i];assertJoin(p);finiteTree(p);assert.ok(Object.isFrozen(p));
   const caps=STREET_RULES.caps.instances[p.profile];
   for(const bucket of ['clutter','decals','quan_items','bikes_mid'])for(const cell of new Set(p.input.bays.map(b=>b.cell))){const rows=[...p.items,...p.decals,...p.seats,...p.bikeRows,...p.bikes].filter(r=>r.bucket===bucket&&r.cell===cell);assert.ok(rows.reduce((n,r)=>n+(r.count??1),0)<=caps[bucket],p.profile+' '+bucket);}
   if(i){for(const key of ['items','decals','seats','bikeRows','bikes']){const prior=new Map(plans[i-1][key].map(r=>[r.id,r]));for(const r of p[key])assert.deepEqual(r,prior.get(r.id));}}
  }
  assert.equal(plans[3].bikeRows.length,0);assert.equal(plans[3].decals.filter(d=>d.parentId===R.id).length,0);
  assert.equal(plans[4].decals.length,0);assert.equal(plans[4].seats.length,0);assert.equal(plans[4].items.filter(x=>x.bucket==='clutter').length,0);
  assert.equal(plans[4].items.filter(x=>x.kind==='pole').length,s.items.filter(x=>x.kind==='pole').length);assert.equal(sha([s.items,s.bikeRows,s.decals,s.seats,s.input]),before);
  assert.ok(trimDressing(s,'T3').items.length);assert.ok(finishDressingPlan(s,'T3').items.length);
 });
 test('cell order and canonical cell shards over 1/2/4 worker_threads have identical plan hashes',async()=>{
  for(const opts of [{cells:[0,1,2,3],count:12},{cells:[0,1],count:12,originOffset:285}]){
  const main=run(opts),expected=finishStreetDecalPlan(main),order=[...new Set([...main.input.bays,...main.items,...main.bikeRows,...main.seats].map(b=>b.cell))].sort().reverse();
  assert.equal(sha(expected),sha(finishStreetDecalPlan(run(opts,order))));console.log('XB5B5_CANONICAL_HASH main='+sha(expected));
  function add(a,b){if(typeof b==='number')return (a??0)+b;if(b&&typeof b==='object'){const r={...a};for(const [k,v] of Object.entries(b))r[k]=add(r[k],v);return r;}return b;}
  for(const count of [1,2,4]){
   const chunks=Array.from({length:count},()=>[]);order.forEach((c,i)=>chunks[i%count].push(c));
   const parts=await Promise.all(chunks.map(cells=>new Promise((resolve,reject)=>{const w=new Worker(new URL(import.meta.url),{workerData:{options:opts,cells},resourceLimits:{maxOldGenerationSizeMb:192}});w.once('message',resolve);w.once('error',reject);w.once('exit',c=>{if(c)reject(Error('worker '+c));});})));
   const merged=priorState(opts);merged.items.push(...parts.flatMap(p=>p.items));merged.decals=parts.flatMap(p=>p.decals);merged.rejections=parts.flatMap(p=>p.rejections).sort((a,b)=>a.id.localeCompare(b.id));merged.rejectionCounts={};for(const r of merged.rejections)merged.rejectionCounts[r.reason]=(merged.rejectionCounts[r.reason]??0)+1;
   for(const part of parts)for(const key of ['clutter','decals'])merged.stats[key]=add(merged.stats[key],part.stats[key]);
   const hash=sha(finishStreetDecalPlan(merged));assert.equal(sha(expected),hash,'workers='+count);console.log('XB5B5_CANONICAL_HASH workers='+count+' hash='+hash);
  }
  }
 });
 test('factory requires the injected shared library/tokens/renderer and obeys T1/T0 policy',async()=>{
  need();assert.throws(()=>buildStreetDecals(visualPlan(),{}),/inject|library|renderer/i);
  for(const profile of ['T1','T0']){const d=libraryDouble({profile}),f=buildStreetDecals(visualPlan(3,{profile}),options(d));await f.ready;const st=f.frameStats();assert.equal(st.planned,3);assert.equal(st.rendered,0);assert.equal(st.policyDisabled,3);assert.equal(d.refs.acquire,0);assert.deepEqual(f.meshes,[]);f.dispose();}
 });
 test('unknown/unpublished art is explicit and raw plans cannot render orphan children',async()=>{
  const d=libraryDouble(),p=visualPlan(4);p.decals[0].materialRow='xd3_d_pole_base';p.decals[1].materialRow='unknown-art';p.decals[2].parentId='removed';
  const unpublished=structuredClone(manifest);
  unpublished.rows=unpublished.rows.filter(row=>!row.uid.startsWith('XD3D/'));
  unpublished.files=unpublished.files.filter(file=>!/^assets(?:_lite)?\/gfx\/tex\/xd3d\//.test(file.path));
  const f=buildStreetDecals(p,{...d,texManifest:unpublished});await f.ready;const st=f.frameStats();assert.equal(st.missingArt,2);assert.equal(st.orphaned,1);assert.equal(st.rendered,1);assert.equal(st.diagnostics.length,3);f.dispose();
  const no=buildStreetDecals(visualPlan(1),libraryDouble());await no.ready;assert.equal(no.frameStats().missingArt,1);assert.equal(no.frameStats().rendered,0);no.dispose();
 });
 test('supported XB3 batches use finite surface matrices, one draw/cell/pool, zero shadows, owned disposal',async()=>{
  const d=libraryDouble(),p=visualPlan(4,{differentCells:true}),before=sha(p),f=buildStreetDecals(p,options(d));
  for(const name of ['ready','meshes','update','frameStats','dispose'])assert.ok(name in f);await f.ready;assert.equal(f.meshes.length,4);assert.equal(f.frameStats().calls,4);assert.equal(f.frameStats().rendered,4);
  let geo=0,inst=0;for(const m of f.meshes){assert.ok(m.isInstancedMesh);assert.equal(m.count,1);assert.equal(m.castShadow,false);assert.equal(m.receiveShadow,false);assert.equal(m.material.depthWrite,false);assert.ok(m.geometry.getAttribute('gfxDecal'));assert.ok([...m.instanceMatrix.array].every(Number.isFinite));assert.ok(m.boundingSphere.radius>0);m.geometry.addEventListener('dispose',()=>geo++);m.addEventListener('dispose',()=>inst++);
   const M=new Matrix4();m.getMatrixAt(0,M);const v=new Vector3(0,0,0).applyMatrix4(M);assert.ok(v.y>2&&v.y<2.006);}
  f.update({position:new Vector3(30,3,25)});assert.equal(sha(p),before);f.dispose();f.dispose();assert.equal(geo,4);assert.equal(inst,4);assert.equal(d.refs.release,d.refs.acquire);assert.equal(d.refs.disposed,0);assert.equal(d.leases.size,0);assert.equal(f.frameStats().calls,0);
 });
 test('pool splits are exact and budget overflow fails before any live publication',async()=>{
  const d=libraryDouble({split:true}),f=buildStreetDecals(visualPlan(4,{second:true}),options(d));await f.ready;assert.equal(f.frameStats().calls,2);assert.equal(f.frameStats().poolSplits,1);assert.equal(f.frameStats().cells[0].pools.length,2);f.dispose();
  const e=libraryDouble({split:true}),limited=buildStreetDecals(visualPlan(4,{second:true}),{...options(e),maxCalls:1});await assert.rejects(limited.ready,/budget|call/i);assert.equal(limited.meshes.length,0);assert.equal(e.leases.size,0);limited.dispose();
 });
 test('decal updates preserve allocations and instance bytes for stable cells in each context epoch',async t=>{
  // The supplied clutter.js is a planner. Exercise the existing visual ABI
  // here without claiming coverage of a nonexistent clutter-render factory.
  const source=finishStreetDecalPlan(run({cells:[0,1,2,3,4,5,6,7],count:48}));
  const sourceHash=sha(source),plan={...source,decals:source.decals.map(d=>({...d,materialRow:'XD5/dec_ground_oil1'}))};
  const injected=libraryDouble(),visual=buildStreetDecals(plan,options(injected));
  const camera={position:new Vector3(30,3,25)},sentinels=[];
  const geometryDispose=t.mock.method(BufferGeometry.prototype,'dispose');
  const meshDispose=t.mock.method(InstancedMesh.prototype,'dispose');
  const bytes=a=>Buffer.from(new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  const snapshot=()=>visual.meshes.map(m=>({name:m.name,count:m.count,visible:m.visible,
   matrix:bytes(m.instanceMatrix),matrixVersion:m.instanceMatrix.version,index:bytes(m.geometry.index),
   attributes:Object.fromEntries(Object.entries(m.geometry.attributes).map(([name,a])=>[name,{bytes:bytes(a),version:a.version}]))}));
  try{
   await visual.ready;
   assert.equal(visual.meshes.length,8);assert.equal(visual.frameStats().rendered,117);
   for(let epoch=0;epoch<2;epoch++){
    if(epoch){
     const previous=visual.meshes[0];
     injected.canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));
     assert.equal(visual.meshes.length,0);
     injected.canvas.dispatchEvent(new Event('webglcontextrestored'));await visual.ready;
     assert.notEqual(visual.meshes[0],previous);
    }
    for(const move of [false,true]){
     camera.position.set(30,3,25);visual.update(camera);
     const meshes=visual.meshes.slice(),geometries=meshes.map(m=>m.geometry),before=snapshot();
     const stats=JSON.stringify(visual.frameStats()),refs={...injected.refs};
     const disposed=[geometryDispose.mock.callCount(),meshDispose.mock.callCount()];
     // Three r186's monotonically assigned IDs also catch temporary resources
     // that never reach visual.meshes. Sentinels are outside the update loop.
     const objectId=new Group().id,firstGeometry=new BufferGeometry();sentinels.push(firstGeometry);
     for(let i=0;i<200;i++){
      if(move)camera.position.x=30+(i%20)*.01;
      visual.update(camera);
     }
     const lastObjectId=new Group().id,lastGeometry=new BufferGeometry();sentinels.push(lastGeometry);
     assert.equal(lastObjectId,objectId+1,'no new mesh/Object3D during 200 updates');
     assert.equal(lastGeometry.id,firstGeometry.id+1,'no new geometry during 200 updates');
     assert.deepEqual([geometryDispose.mock.callCount(),meshDispose.mock.callCount()],disposed);
     assert.deepEqual(injected.refs,refs,'no batch preparation or lease churn');
     assert.equal(visual.meshes.length,meshes.length);
     for(let i=0;i<meshes.length;i++){assert.equal(visual.meshes[i],meshes[i]);assert.equal(visual.meshes[i].geometry,geometries[i]);}
     assert.deepEqual(snapshot(),before,'ordering, counts, visibility and all instance/geometry bytes');
     assert.equal(JSON.stringify(visual.frameStats()),stats,'frameStats bytes');
    }
   }
   assert.equal(sha(source),sourceHash,'source descriptors are unchanged');
  }finally{visual.dispose();for(const geometry of sentinels)geometry.dispose();}
  assert.equal(injected.leases.size,0);assert.equal(injected.refs.acquire,injected.refs.release);
 });
 test('context loss/restore and disposal during async acquire cannot publish stale meshes',async()=>{
  const d=libraryDouble(),f=buildStreetDecals(visualPlan(2),options(d));await f.ready;const original=f.meshes[0],parent=new Group();parent.add(original);let disposed=0;original.geometry.addEventListener('dispose',()=>disposed++);
  d.canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));assert.equal(f.meshes.length,0);assert.equal(d.leases.size,0);assert.equal(disposed,1);
  d.canvas.dispatchEvent(new Event('webglcontextrestored'));await f.ready;assert.equal(f.meshes.length,1);assert.notEqual(f.meshes[0],original);assert.equal(f.meshes[0].parent,parent);assert.equal(f.frameStats().rendered,2);f.dispose();assert.equal(d.refs.release,d.refs.acquire);assert.equal(parent.children.length,0);
  let resume;const pending=new Promise(r=>{resume=r;}),e=libraryDouble({pending}),g=buildStreetDecals(visualPlan(2),options(e));await new Promise(r=>setImmediate(r));g.dispose();resume();await g.ready;assert.equal(g.meshes.length,0);assert.equal(e.leases.size,0);assert.equal(e.refs.release,1);
  const broken=libraryDouble({failSet:true}),h=buildStreetDecals(visualPlan(2),options(broken));await assert.rejects(h.ready,/injected/);assert.equal(h.meshes.length,0);assert.equal(broken.leases.size,0);h.dispose();
 });
 test('actual injected XB3 uses its public batch and layer feed, with explicit synthetic texture data',async()=>{
  need();const row=catalog.decals.find(r=>r.uid==='XD5/dec_ground_oil1'),m=manifest.rows.find(r=>r.uid===row.uid);assert.ok(m);
  // Synthetic compressed bytes exercise the API; they are not artwork evidence.
  const small={...catalog,materials:catalog.materials.filter(r=>r.id==='wall_plaster_white_a'),decals:[row]},tokens=createTokens(small);
  const renderer={domElement:new EventTarget(),initTexture(){},copyTextureToTexture(){},capabilities:{getMaxAnisotropy:()=>1}};
  const textures={ready:Promise.resolve(),info:()=>({caps:{bptc:true}}),async load(r){const v=rowVariant(row,'T3',small),format=predictFormat('albedoA',{bptc:true});return new CompressedTexture(Array.from({length:v.levels},(_,i)=>{const width=Math.max(1,v.w>>i),height=Math.max(1,v.h>>i);return {width,height,data:new Uint8Array(levelBytes(width,height,format))};}),v.w,v.h,format.format);}};
  const library=createMaterialLibrary({renderer,profile:'T3',catalog:small,capacities:2,texManifest:manifest,textures});
  try{await library.ready;const f=buildStreetDecals(visualPlan(2),{library,tokens,renderer,texManifest:manifest});await f.ready;assert.equal(f.frameStats().rendered,2);assert.equal(f.meshes[0].geometry.getAttribute('gfxLayer').getX(0),library.place(row.uid).layer);f.dispose();assert.equal(library.stats().pools.reduce((n,p)=>n+p.used,0),0);assert.ok(library.info().profile==='T3');}finally{library.dispose();}
 });
}
