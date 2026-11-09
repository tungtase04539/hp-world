import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as placement from '../js/gfx/street/place.js';

test('XB5b8 registers the eight actual producers in numeric order', () => {
  assert.deepEqual(placement.PASSES.map(pass => pass.id), [1,2,3,4,5,6,7,8]);
  assert.deepEqual(placement.STREET_PASS_IDS, [1,2,3,4,5,6,7,8]);
  assert.ok(Object.isFrozen(placement.STREET_PASS_IDS));
  for (const pass of placement.PASSES) assert.equal(typeof pass.run, 'function');
  assert.equal(typeof placement.placeStreet, 'function');
});

test('XB5b8 provides the callable whole-world budget gate', async () => {
  const url = new URL('../tools/gfx/street_budget.mjs', import.meta.url);
  assert.ok(fs.existsSync(url), 'whole-world street budget tool must exist');
  const {checkStreetBudget} = await import(url);
  assert.equal(typeof checkStreetBudget, 'function');
});

const profiles=['T3','T2','T2M','T1','T0'];
const fixture=()=>import('./fixtures/gfx_xb5b8/scene.mjs');
const sha=async value=>(await import('node:crypto')).createHash('sha256').update(JSON.stringify(value)).digest('hex');
const proof=(name,data)=>{if(process.env.XB5B8_EVIDENCE)fs.writeFileSync(process.env.XB5B8_EVIDENCE+'/'+name,JSON.stringify(data,null,2));};

test('actual eight-pass composition has nonzero producers, nested profiles, parent joins and immutable input',async()=>{
 const {integrated}=await fixture(),{validateDressingCaps}=await import('../js/gfx/street/cull.js');
 const input=integrated(),before=JSON.stringify(input),plans=profiles.map(profile=>placement.placeStreet(input,{profile}));
 for(const pass of [1,2,3,4,5,6,7,8])assert.ok(plans[0].passCounts[pass]>0,'pass '+pass);
 let previous=null;
 for(const plan of plans){
  validateDressingCaps(plan);assert.equal(JSON.stringify(input),before);
  const rows=['items','wires','facades','seats','bikes','bikeRows','decals'].flatMap(k=>plan[k]);
  const ids=new Set(rows.map(r=>r.id)),parents=new Set([...ids,...plan.input.bays.map(b=>b.id)]);
  for(const d of plan.decals)assert.ok(parents.has(d.parentId),'decal parent '+d.parentId);
  for(const group of plan.groups)for(const id of group.members)assert.ok(ids.has(id),'atomic group '+id);
  for(const row of plan.bikeRows)for(const id of row.members)assert.ok(ids.has(id),'row member '+id);
  if(previous)for(const row of rows){assert.ok(previous.has(row.id),'nested '+row.id);assert.deepEqual(row,previous.get(row.id));}
  previous=new Map(rows.map(r=>[r.id,r]));
 }
 const low=plans.at(-1);assert.equal(low.seats.length,0);assert.equal(low.decals.length,0);assert.equal(low.bikeLods.near.length,0);
 assert.equal(low.items.filter(r=>r.pass===7).length,0);
 proof('producer-counts.json',plans.map(p=>({profile:p.profile,passCounts:p.passCounts,counts:p.stats.collections})));
});

test('post-XB5b9 dispatch items/wires/colliders remain byte-identical for all five profiles',async()=>{
 const {legacyScene,stream}=await fixture();
 const {legacy,prepared}=legacyScene(),{poles}=await import('../js/gfx/street/poles.js'),{wires,trimWires}=await import('../js/gfx/street/wires.js');
 const evidence=[];
 for(const profile of profiles){
  // Exact dispatch state's defaults and two producers, without the new ABI.
  const s={input:{inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...legacy},
   items:[],wires:[],anchors:[],byLegacy:new Map(),colliders:[],seq:0,stats:{twinDowngrades:0,polesByTypeClass:{},spans:[],crossPlaced:0,crossDropped:0,drops:0,coils:0,tangles:0,meters:0,bodyRejected:0}};
  poles.run(s);wires.run(s);
  const expected={items:s.items,wires:trimWires(s.wires,profile),colliders:s.colliders};
  const actual=stream(placement.placeStreet(prepared,{profile}));
  assert.equal(JSON.stringify(actual),JSON.stringify(expected));
  evidence.push({profile,hash:await sha(actual),items:actual.items.length,wires:actual.wires.length});
 }
 proof('dispatch-stream.json',evidence);
});

test('main and shuffled placement identities agree across 1/2/4 nonempty workers (scope-local seq excluded)',async()=>{
 const {Worker}=await import('node:worker_threads'),{integrated,canonical}=await fixture();
 const input=integrated(7,3),cells=[...new Set(input.bays.map(b=>b.cell))],expected=canonical(placement.placeStreet(input));
 assert.ok(cells.length>=4,'four nonempty worker partitions');
 const evidence=[];
 for(const count of [1,2,4]){
  const groups=Array.from({length:count},()=>[]);[...cells].reverse().forEach((cell,i)=>groups[i%count].push(cell));
  const promises=groups.map(cells=>cells.length?new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('./fixtures/gfx_xb5b8/worker.mjs',import.meta.url),{workerData:{cells,shuffle:true},execArgv:['--import',new URL('./net/register.mjs',import.meta.url).href]});
   worker.once('message',resolve);worker.once('error',reject);worker.once('exit',code=>{if(code)reject(Error('worker exit '+code));});
  }):Promise.resolve([]));
  const rows=(await Promise.all(promises)).flat().sort((a,b)=>a[1].id.localeCompare(b[1].id));
  assert.deepEqual(rows,expected);evidence.push({workers:count,nonemptyWorkers:groups.filter(g=>g.length).length,hash:await sha(rows),rows:rows.length,scope:'placement records; scope-local seq excluded'});
 }
 proof('worker-hashes.json',evidence);
});

test('adapter preserves real surface and supplied evidence; canopy and bike clearance use transformed bounds',async()=>{
 const {adaptInput}=await import('../js/gfx/street/index.js'),{frontageInput}=await import('./fixtures/gfx_xb5b2/frontages.mjs');
 const {buildDressingGeometry,dressingItems,dressingMatrix}=await import('../js/gfx/street/meshes.js');
 const {input,raw,footprints}=frontageInput({count:12,ground:3,frame:'band'}),prepared=adaptInput(raw,{footprints,surfaceY:()=>3.4});
 assert.equal(prepared.groundY(1,2),3.4);assert.equal(prepared.completeness.counts.frontages,input.frontages.length);
 const {integrated}=await fixture(),plan=placement.placeStreet(integrated()),records=dressingItems(plan);
 assert.ok(records.some(r=>r.row.kind==='awning'));
 const {MATERIAL_CLASSES}=await import('../js/gfx/street/parts.js');
 for(const r of records.filter(r=>r.row.kind==='awning')){
  const g=buildDressingGeometry(r.row,0,'T3','opaque');try{g.applyMatrix4(dressingMatrix(r));const p=g.attributes.position,m=g.attributes.aMat;let low=Infinity;for(let i=0;i<p.count;i++)if(['fabric','tarp','translucent','metal_rust'].includes(MATERIAL_CLASSES[m.getX(i)]))low=Math.min(low,p.getY(i));assert.ok(Number.isFinite(low));assert.ok(low>=2+2.6-1e-4,r.row.id+' '+low);}finally{g.dispose();}
 }
 const p=plan;
 for(const b of p.bikes){assert.equal(b.pose.y,2);for(const [x,z]of b.footprint)assert.equal(Math.floor(x/300)+':'+Math.floor(z/300),b.cell);}
});

async function environment(profile='T3'){
 const {rendererDouble,libraryDouble,manifest}=await import('./fixtures/gfx_xb5b6/scene.mjs'),{recording}=await import('./fixtures/gfx_xb5b7/recording.mjs');
 const record=recording(),shared=libraryDouble(profile);
 return {profile,renderer:rendererDouble(),...shared,texManifest:manifest,signs:{...record.options,autoSchedule:true},record};
}

test('pending readiness allocates no GPU/atlas; successful slot coverage and update failure restore lists/masks/colliders',async()=>{
 const {world}=await import('./fixtures/gfx_xb5b3/pavement.mjs'),{buildStreetDressing}=await import('../js/gfx/street/index.js');
 const input={...world({count:1,length:60,hour:null,frontages:false}),poleI:[],spans:[]},env=await environment(),cols=[];
 const api=buildStreetDressing(input,{profile:'T3',colliders:cols,addCollider:(x,z,r)=>cols.push({x,z,r})});
 const owned={...api.plan.items[0].pose,v:3},uncovered={x:owned.x+30,z:owned.z,v:3},items=[owned,uncovered];
 cols.push({x:owned.x,z:owned.z,r:.35},{x:uncovered.x,z:uncovered.z,r:.35});
 const mesh={name:'props_clutter',userData:{}};api.bindLegacy(mesh,items);api.registerLegacy([['bins',items]]);
 assert.equal(api.legacyCoverage,false);assert.equal(api.meshes.length,0);assert.equal(api.frameStats().resources,undefined);
 assert.deepEqual(items,[owned,uncovered]);assert.equal(cols[0].x,owned.x);
 // Real factory, explicit delayed renderer port; no DOM/browser boot.
 const live=buildStreetDressing(input,{...env,colliders:[],scene:{add(){}}});
 await live.ready;assert.equal(live.legacyCoverage,true);live.dispose();api.dispose();
 const cols2=[],ctx={...env,colliders:cols2,addCollider:(x,z,r)=>cols2.push({x,z,r})};
 const a=buildStreetDressing(input,ctx),rows=[owned,uncovered],m={name:'props_clutter',userData:{}};
 cols2.push({x:owned.x,z:owned.z,r:.35},{x:uncovered.x,z:uncovered.z,r:.35});a.bindLegacy(m,rows);a.registerLegacy([['bins',rows]]);
 await a.ready;assert.deepEqual(rows,[uncovered]);assert.deepEqual([...m.userData.streetCoverage],[1,0]);assert.equal(cols2[0].x,1e7);assert.equal(cols2[1].x,uncovered.x);
 a.update({position:{x:owned.x,y:2,z:owned.z}},{worldSample:{n:1,callsP95:{total:10000,main:10000},trisP95:{total:1}}});
 assert.ok(a.failure);assert.equal(a.legacyCoverage,false);assert.deepEqual(rows,[owned,uncovered]);assert.deepEqual([...m.userData.streetCoverage],[0,0]);assert.equal(cols2[0].x,owned.x);
 a.dispose();assert.equal(env.leases.size,0);assert.equal(env.refs.disposed,0);
});

test('ready parked coverage avoids double bikes and disposed coverage restores every retained identity',async()=>{
 const {world}=await import('./fixtures/gfx_xb5b3/pavement.mjs'),{buildStreetDressing}=await import('../js/gfx/street/index.js');
 const env=await environment('T0'),a=buildStreetDressing(world({count:1,length:30,baysPerSide:3,hour:7,use:'tea',shop:'tra'}),env);
 const bike=a.plan.bikes[0];assert.ok(bike);const row={x:bike.pose.x,z:bike.pose.z},other={x:row.x+90,z:row.z},rows=[row,other],m={name:'props_bikes_far',userData:{}};
 a.registerLegacy([['bikes',rows]]);a.bindLegacy(m,rows);await a.ready;
 assert.deepEqual(rows,[other]);assert.deepEqual([...m.userData.streetCoverage],[1,0]);
 a.dispose();assert.deepEqual(rows,[row,other]);assert.equal(m.userData.streetCoverage,undefined);
});

test('stationary dayNight/weather/date changes refresh deterministically and readiness failure keeps legacy',async()=>{
 const {world}=await import('./fixtures/gfx_xb5b3/pavement.mjs'),{buildStreetDressing}=await import('../js/gfx/street/index.js'),{stream,integrated}=await fixture();
 const dayNight={t:7/24},env=await environment('T0'),a=buildStreetDressing(world({count:1,length:30,baysPerSide:3,hour:7,use:'tea',shop:'tra'}),{...env,dayNight});
 await a.ready;const first=JSON.stringify(stream(a.plan)),camera={position:{x:40,y:3,z:40}};
 a.update(camera);const count=a.frameStats().refreshes;
 for(let i=0;i<5;i++)a.update(camera);assert.equal(a.frameStats().refreshes,count);
 dayNight.t=23/24;a.update(camera);await a.ready;assert.equal(a.plan.input.hour,23);assert.equal(JSON.stringify(stream(a.plan)),first);
 a.update(camera,{date:'2026-11-09',weather:{wet:1}});await a.ready;assert.equal(a.plan.input.weather.wet,1);assert.equal(a.plan.input.date,'2026-11-09');
 a.dispose();
 const failed=buildStreetDressing(integrated(),await environment());await assert.rejects(failed.ready,/decal art unavailable/);
 assert.equal(failed.legacyCoverage,false);assert.equal(failed.meshes.length,0);assert.equal(failed.coverage.size,0);proof('readiness-failure.json',failed.failure);failed.dispose();
});

test('legacy atlas opt-in filters exact ready IDs, preserves buffers, and null or predicate failure restores them',async t=>{
 const THREE=await import('../lib/three.module.js'),{createShopSignAtlas}=await import('../js/shopsign_atlas.js');
 const atlas=await createShopSignAtlas({THREE,scene:new THREE.Scene(),tier:0,gpu:'node',night:{value:0},signGlow:.3,
  rows:[[10,10,0,'TẠP HÓA'],[12,10,0,'CÀ PHÊ']],anchors:null,photoBackground:()=>null,allowProc:()=>true,groundHeight:()=>2,initialX:10,initialZ:10,noWorker:true});
 t.after(()=>atlas.dispose());const attr=atlas.mesh.geometry.attributes.aSignReady,buffer=attr.array,texture=atlas.texture,version=texture.version,slot=atlas.lru.slot[0];
 assert.equal(buffer[slot],1);atlas.setStreetCoverage(id=>id===0);assert.equal(buffer[slot],0);assert.equal(buffer[atlas.lru.slot[1]],1);
 assert.equal(atlas.texture,texture);assert.equal(texture.version,version);assert.equal(attr.array,buffer);
 atlas.setStreetCoverage(null);assert.equal(buffer[slot],1);const av=attr.version;atlas.setStreetCoverage(null);assert.equal(attr.version,av);
 atlas.setStreetCoverage(()=>{throw Error('replacement failed');});assert.equal(buffer[slot],1);
});

test('coverage joins actual ready sign IDs and market tables, preserving baskets, people anchors and unowned slots',async()=>{
 const {integrated}=await fixture(),{createStreetCoverage,buildStreetDressing}=await import('../js/gfx/street/index.js');
 const plan=placement.placeStreet(integrated()),coverage=createStreetCoverage(),sign=plan.signs.find(s=>!s.blade);
 assert.ok(sign);
 const old={id:101,x:sign.pose.x,y:sign.pose.y,z:sign.pose.z,rot:sign.pose.yaw,width:sign.size[0]};
 coverage.attachLegacySigns([old,{...old,id:102,ownerId:'player'},{...old,id:103,x:old.x+100}]);
 coverage.replace(plan,false);assert.equal(coverage.sign(101),false);
 coverage.replace(plan,true);assert.equal(coverage.sign(101),true);assert.equal(coverage.sign(102),false);assert.equal(coverage.sign(103),false);
 const stall=plan.items.find(r=>r.item?.startsWith('stall_'))??plan.seats.find(r=>r.item?.startsWith('stall_'));
 assert.ok(stall,'actual producer table');
 const row={...stall.pose,v:0};assert.equal(coverage.matches('stalls',row),true);assert.equal(coverage.matches('stalls',{...row,v:1}),false);
 assert.equal(coverage.matches('stalls',{...row,road:1}),false);
 coverage.replace(plan,false);assert.equal(coverage.matches('stalls',row),false);assert.equal(coverage.sign(101),false);
 const a=buildStreetDressing({R_MAX:-1},{profile:'T3'});await assert.rejects(a.ready,/Invalid street radius/);
 assert.equal(a.failure.phase,'input');assert.equal(a.legacyCoverage,false);assert.equal(a.meshes.length,0);a.dispose();
});

test('ready T1 market coverage removes only table placements and their colliders, restoring after WebGL loss/disposal',async()=>{
 const {integrated}=await fixture(),{buildStreetDressing}=await import('../js/gfx/street/index.js');
 const env=await environment('T1'),cols=[],dayNight={t:7/24},a=buildStreetDressing(integrated(),{...env,dayNight,colliders:cols,addCollider:(x,z,r)=>cols.push({x,z,r})});
 const stall=a.plan.items.find(r=>r.kind==='stall');assert.ok(stall);
 const table={...stall.pose,v:0},basket={...table,x:table.x+.2,v:1},uncovered={...table,x:table.x+200},rows=[table,basket,uncovered];
 const mesh={name:'props_market_ground',userData:{}};
 cols.push(...rows.map(p=>({x:p.x,z:p.z,r:.5})));a.bindLegacy(mesh,rows);a.registerLegacy([['stalls',rows]]);
 await a.ready;assert.deepEqual(rows,[basket,uncovered]);assert.deepEqual([...mesh.userData.streetCoverage],[1,0,0]);
 assert.equal(cols[0].x,1e7);assert.equal(cols[1].x,basket.x);assert.equal(cols[2].x,uncovered.x);
 const camera={position:{x:table.x,y:3,z:table.z}},morningCounts=a.plan.passCounts;
 a.update(camera);assert.equal(a.failure,null);const morning=a.frameStats();assert.ok(morning.submittedTriangles>0);
 env.renderer.event('webglcontextlost');assert.equal(a.legacyCoverage,false);assert.deepEqual(rows,[table,basket,uncovered]);assert.equal(cols[0].x,table.x);
 env.renderer.event('webglcontextrestored');await a.ready;await new Promise(r=>setTimeout(r,0));
 assert.equal(a.legacyCoverage,true);assert.deepEqual(rows,[basket,uncovered]);
 dayNight.t=23/24;a.update(camera);await a.ready;a.update(camera);
 assert.equal(a.plan.input.hour,23);assert.notDeepEqual(a.plan.passCounts,morningCounts);
 assert.equal(a.legacyCoverage,true);assert.ok(rows.includes(table),'closed market restores actual legacy table');
 proof('lifecycle-costs.json',{morning,night:a.frameStats(),morningCounts,nightCounts:a.plan.passCounts,legacyTableRestored:rows.includes(table)});
 a.dispose();assert.deepEqual(rows,[table,basket,uncovered]);assert.equal(cols[0].x,table.x);assert.equal(env.leases.size,0);
});

test('budget callable rejects missing measurements, omitted cells, doubled actual counts and mutated rows without changing limits',async()=>{
 const {checkStreetBudget}=await import('../tools/gfx/street_budget.mjs'),{world}=await import('./fixtures/gfx_xb5b3/pavement.mjs'),{dressingCosts,DRESSING_LIMITS}=await import('../js/gfx/street/cull.js'),{STREET_RULES}=await import('../js/gfx/street/street_data.js');
 const input={...world({count:1,length:60,hour:null,frontages:false}),poleI:[],spans:[]},options={profiles:['T3'],cells:['0:0'],expectedCells:['0:0'],input};
 const missing=await checkStreetBudget(options);assert.equal(missing.ok,false);assert.ok(missing.failures.some(f=>f.row==='golden-measurement'));
 assert.ok(missing.results.T3.cells[0].cost.submittedTriangles>0);
 const omitted=await checkStreetBudget({...options,expectedCells:['0:0','1:0']});assert.ok(omitted.failures.some(f=>f.row==='cells'));
 const cap=STREET_RULES.caps.instances.T3.clutter;
 const doubled=await checkStreetBudget({...options,mutatePlan:p=>({...p,items:Array.from({length:cap*2},(_,i)=>({...p.items[0],id:'cap/'+i}))})});
 const excess=doubled.failures.find(f=>f.row==='caps.clutter');assert.equal(excess.actual,cap*2);assert.equal(excess.limit,cap);assert.equal(excess.ids.length,cap*2);
 const badCost=await checkStreetBudget({...options,measure:(plan,view)=>({...dressingCosts(plan,view),calls:DRESSING_LIMITS.T3.calls+1})});
 assert.ok(badCost.failures.some(f=>f.row==='calls'&&f.actual>f.limit));
 const absent=await checkStreetBudget({...options,measure:()=>({complete:true})});assert.ok(absent.failures.some(f=>f.row==='calls'&&f.actual===null));
 const missingBatch=await checkStreetBudget({...options,measure:(p,v)=>({...dressingCosts(p,v),cells:[]})});
 assert.ok(missingBatch.failures.some(f=>f.row==='batch-cells'));assert.equal(missingBatch.complete,false);
 assert.equal(DRESSING_LIMITS.T0.triangles,null);assert.equal(DRESSING_LIMITS.T0.trianglesStreetTotal,null);
 proof('budget-mutations.json',{omitted:omitted.failures,doubled:doubled.failures,badCost:badCost.failures,absent:absent.failures});
});

test('CLI exits one for actual caps doubled and default enumeration contains every WORLD cell',async()=>{
 const {spawnSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url');
 const {streetWorldCells}=await import('../tools/gfx/street_budget.mjs'),{WORLD}=await import('../js/mapdata.js');
 const cells=streetWorldCells(),width=Math.ceil(WORLD.maxX/300)-Math.floor(WORLD.minX/300),height=Math.ceil(WORLD.maxZ/300)-Math.floor(WORLD.minZ/300);
 assert.equal(cells.length,width*height);assert.equal(new Set(cells).size,cells.length);
 const args=['tools/gfx/street_budget.mjs','--profile','T3','--json','--fixture','tests/fixtures/gfx_xb5b8/budget-cap.mjs'];
 const result=spawnSync(process.execPath,args,{cwd:fileURLToPath(new URL('..',import.meta.url)),encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
 assert.equal(result.status,1,result.stderr);const audit=JSON.parse(result.stdout),excess=audit.failures.find(f=>f.row==='caps.clutter');
 assert.equal(excess.actual,1600);assert.equal(excess.limit,800);assert.equal(audit.ok,false);
 proof('budget-cli-mutation.json',{args,exit:result.status,expectedWorldCells:cells.length,excess});
});

test('OFF import and the exact props boot hook allocate zero new street geometry/material/atlas resources',async()=>{
 const {spawnSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url'),rows=[];
 for(const search of ['', '?gfx2=0']){
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./fixtures/gfx_xb5b8/off-resources.mjs',import.meta.url)),search],{encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
  assert.equal(result.status,0,result.stderr);rows.push(JSON.parse(result.stdout));
 }
 proof('off-resources.json',rows);
});
