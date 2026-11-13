await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

const {BUDGET,PROFILES,SHARES}=await import('../js/gfx/budget.js');
const {deriveRows}=await import('../tools/gfx/ring_budget.mjs');
const {optionGrid,validateRingChoice}=await import('../tools/gfx/rb1_lib.mjs');
const target=new URL('../tools/gfx/rb1_table.mjs',import.meta.url);
const load=()=>import(target.href).catch(e=>{
  if(e.code==='ERR_MODULE_NOT_FOUND'&&e.url===target.href)return {};
  throw e;
});
const groups=['kits','street','veg','landmarks','traffic_npc_actors','water_sky_hlod_cityx','post_ui'];
function fixture(){
  const ledger={coverage:{complete:true,inputComplete:true,geometryComplete:true,cardsComplete:true,
    expectedCells:2,completedCells:2,expectedEligibleRecords:3,records:3,probeSourcesCurrent:true},profiles:{}};
  for(const p of PROFILES)ledger.profiles[p]={cell:{calls:2,tris:100,geometryBytes:1024},
    cards:{plannedBytes:2048,fallbackBytes:512},environment:{complete:true,allocationComplete:true,allocatedBytes:1048576,
      frames:Array.from({length:4},()=>({water:{calls:1,tris:10},sky:{calls:1,tris:20},hlod:{calls:1,tris:30}}))},
    stream:{complete:true,ringMs:Array(10).fill(10),legacyMs:Array(10).fill(10)}};
  const gpu={schema:'hp.gfx.rb1-gpu/1',complete:true,profiles:Object.fromEntries(PROFILES.map(p=>[p,{
    split:{views:[0,1].map((_,i)=>({id:'fixture'+i,frames:Array.from({length:4},()=>({
      groups:Object.fromEntries(groups.map(g=>[g,{callsTotal:g==='water_sky_hlod_cityx'?3:2+i,
        trisTotal:g==='water_sky_hlod_cityx'?60:100+100*i}]))})),
      allocation:{allocatedBytes:2*1048576,excludingEnvironmentBytes:1048576}}))},
    stream:{complete:true,baselineWithin15Percent:true,k:{1:{ringP95Ms:10,legacyP95Ms:10},2:{ringP95Ms:6,legacyP95Ms:6},4:{ringP95Ms:4,legacyP95Ms:4},8:{ringP95Ms:2,legacyP95Ms:2}}}
  }]))};
  return {ledger,gpu};
}
const o0=()=>optionGrid().find(o=>o.option==='O0'&&o.profiles.T3.cards==='whole');

test('RB1 O0 equals deriveRows',async()=>{
  const t=await load();
  assert.equal(typeof t.evaluateOption,'function','RB1 evaluateOption missing');
  const {ledger,gpu}=fixture(),expected=deriveRows(ledger),before=structuredClone(ledger);
  for(const profile of PROFILES){
    const actual=t.evaluateOption({ledger,gpu,option:o0(),profile,streamSlices:1});
    for(const key of ['residentCells','calls','tris','residentMiB','streamInMsPerCell','needCells','fits'])
      assert.equal(actual[key],expected[profile][key],profile+'/'+key);
    for(const key of ['memoryBytes','memoryPass','sharedCardBytes','environmentP95','perCell','pairedLegacyP95Ms','streamPass','errors'])
      assert.deepEqual(actual.source[key],expected[profile].source[key],profile+'/'+key);
  }
  assert.deepEqual(ledger,before,'evaluation cannot mutate its merged ledger');
});

test('RB1 share proposal uses scene p95 maxima, margin, ceiling and T0 to T1 shares',async()=>{
  const t=await load();assert.equal(typeof t.proposeShares,'function','RB1 share proposal missing');
  const {gpu}=fixture(),before=structuredClone(gpu),proposed=t.proposeShares(gpu);
  for(const p of PROFILES){
    const shareProfile=p==='T0'?'T1':p,b=BUDGET[shareProfile],r=proposed[p];
    assert.equal(r.shareProfile,shareProfile);
    for(const m of ['callsTotal','trisTotal']){
      const need=(m==='callsTotal'?3:200)/b[m],s=Math.max(.02,Math.ceil(1.15*need/.005-1e-12)*.005);
      assert.equal(r.shares[m].kits,s);
      assert.ok(Math.abs(r.shares[m].water_sky_hlod_cityx-(1-6*s))<1e-12);
      assert.ok(Math.abs(Object.values(r.shares[m]).reduce((a,b)=>a+b,0)-1)<1e-12);
    }
    assert.equal(r.ringMemMiB,BUDGET[p].gpuMemMiB-1.15);
    assert.equal(r.noGain,false);
  }
  assert.deepEqual(proposed.T0.shares,proposed.T1.shares);
  assert.deepEqual(gpu,before);
  // Four synchronized group sums have p95=max, never a sum of independent p95s.
  gpu.profiles.T3.split.views[0].frames[3].groups.kits.callsTotal=100;
  assert.equal(t.proposeShares(gpu).T3.shares.callsTotal.kits,.18);
});

test('RB1 share proposal names no gain and missing evidence instead of emitting invalid shares',async()=>{
  const t=await load();assert.equal(typeof t.proposeShares,'function','RB1 share proposal missing');
  const {gpu}=fixture();
  for(const view of gpu.profiles.T3.split.views)for(const frame of view.frames)
    for(const g of groups.filter(g=>g!=='water_sky_hlod_cityx'))frame.groups[g].callsTotal=650;
  let r=t.proposeShares(gpu).T3;
  assert.equal(r.noGain,true);assert.equal(r.shares,null);assert.ok(r.errors.some(e=>/callsTotal.*no gain/.test(e)));
  const second=fixture().gpu;
  second.profiles.T2.split.views[1].allocation.excludingEnvironmentBytes=1024*1048576;
  r=t.proposeShares(second).T2;assert.equal(r.noGain,true);assert.ok(r.errors.some(e=>/memory.*no gain/.test(e)));
  assert.ok(Math.abs(r.ringMemMiB-(-153.6))<1e-9,'negative known reservation stays numeric');
  delete second.profiles.T1.split.views[0].frames[0].groups.veg;
  assert.ok(t.proposeShares(second).T1.errors.some(e=>/veg/.test(e)));
  const unsized=fixture().gpu;unsized.profiles.T3.split.views[0].allocation.unknownTextures=1;
  const incomplete=t.proposeShares(unsized).T3;
  assert.equal(incomplete.noGain,true);assert.equal(incomplete.memoryComplete,false);
  assert.equal(incomplete.shares,null);assert.ok(incomplete.errors.some(e=>/memory lower bound/.test(e)));
});

function candidate(profile,id,{ownerNeeded=false,radiusM=450,simplifiedRings=0,streamSlices=1,fits=true}={}){
  const config=structuredClone(o0().profiles[profile]);config.streamSlices=streamSlices;
  return {profile,id,option:'O0',config,ownerNeeded,radiusM,simplifiedRings,streamSlices,fits};
}
test('RB1 recommendation ordering and invalid choice never emitted',async()=>{
  const t=await load();assert.equal(typeof t.recommendOptions,'function','RB1 recommendation missing');
  const rows=[candidate('T3','owner',{ownerNeeded:true}),candidate('T3','smaller',{radiusM:400}),
    candidate('T3','simplified',{simplifiedRings:1}),candidate('T3','sliced',{streamSlices:2}),candidate('T3','winner'),
    candidate('T2','does-not-fit',{fits:false})];
  const result=t.recommendOptions(rows);
  assert.equal(result.selected.T3,'winner');assert.equal(result.recommendation.profiles.T2.on,false);
  assert.equal(result.recommendation.decidedBy,'claude');
  assert.deepEqual(validateRingChoice(result.recommendation),{ok:true,errors:[]});
  assert.deepEqual(t.recommendOptions(rows.slice().reverse()),result,'stable order independent of input order');
  const broken=candidate('T3','broken');broken.config.streamSlices=3;
  assert.throws(()=>t.recommendOptions([broken]),/invalid.*choice/i);
  for(const pair of [
    [candidate('T3','prefer',{radiusM:400}),candidate('T3','reject',{ownerNeeded:true,radiusM:450})],
    [candidate('T3','prefer',{radiusM:450,simplifiedRings:3,streamSlices:8}),candidate('T3','reject',{radiusM:400})],
    [candidate('T3','prefer',{simplifiedRings:0,streamSlices:8}),candidate('T3','reject',{simplifiedRings:1})],
    [candidate('T3','prefer',{streamSlices:1}),candidate('T3','reject',{streamSlices:2})],
  ])assert.equal(t.recommendOptions(pair).selected.T3,'prefer');
});

test('RB1 option evaluation is deterministic and named missing overrides cannot fit',async()=>{
  const t=await load();assert.equal(typeof t.evaluateOption,'function','RB1 evaluateOption missing');
  const {ledger,gpu}=fixture(),option=optionGrid().find(o=>o.option==='O1'&&o.profiles.T3.ringLod1RadiusM===225);
  const a=t.evaluateOption({ledger,gpu,option,profile:'T3'}),b=t.evaluateOption({ledger,gpu,option,profile:'T3'});
  assert.deepEqual(a,b);assert.equal(a.needCells,6);assert.equal(a.ownerNeeded,true);
  assert.equal(a.fits,false);assert.ok(a.errors.some(e=>/window|CPU/i.test(e)));
});

function completeInputs(){
  const {ledger,gpu}=fixture();
  const fingerprints=Object.fromEntries(['geometry','budget','shares','radii','lod','ring'].map(k=>[k,'fixture-'+k]));
  const cpu={schema:'hp.gfx.rb1-cpu/1',base:'fixture-base',input:{input:'fixture-csv'},
    scale:{workersJoined:true,reconciliation:true,completedCells:1632,expectedCells:1632,records:331498,fingerprints},
    windowColumns:['radiusM','needCells','wholeCardBytes','maxWindowCardBytes','worstGeometryBytes'],profiles:{}};
  gpu.base='fixture-base';gpu.inputCsvSha256='fixture-csv';gpu.fingerprints=fingerprints;
  gpu.environment={complete:true,profiles:Object.fromEntries(PROFILES.map(p=>[p,{environment:ledger.profiles[p].environment,stream:ledger.profiles[p].stream}]))};
  for(const p of PROFILES){
    cpu.profiles[p]={wholeCardBytes:2048,windows:[]};
    const row=gpu.profiles[p],view=row.split.views[0];
    row.tier={T3:3,T2:2,T2M:1,T1:1,T0:0}[p];row.gpu='ANGLE (Apple, ANGLE Metal Renderer: fixture)';row.split.complete=true;
    row.split.views=['C1_walk','C2_walk','C3_walk','C4_walk','C5_walk','C6_walk','C7_walk','C8_walk','C8','compass_0','compass_1','compass_2','compass_3','aerial'].map(id=>({...structuredClone(view),id}));
  }
  return {cpu,gpu,ledger};
}

test('RB1 full grid is deterministic, complete and emits a valid choice',async()=>{
  const t=await load(),input=completeInputs(),before=structuredClone(input),grid=optionGrid();
  const a=t.buildTable(input),b=t.buildTable(input);
  assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(t.renderMarkdown(a),t.renderMarkdown(b));
  assert.equal(a.rows.length,grid.length*5);assert.equal(a.optionCount,grid.length);
  const keys=new Set(a.rows.map(r=>r.id+'|'+r.profile));
  for(const option of grid)for(const p of PROFILES)assert.ok(keys.has(option.id+'|'+p),option.id+'/'+p);
  assert.deepEqual(validateRingChoice(a.recommendation),{ok:true,errors:[]});
  assert.equal(t.summaryRows(a).length,25);assert.match(t.renderMarkdown(a),/^RB1_RECOMMEND /m);
  const encoded=t.serializeOptions(a),compact=JSON.parse(encoded);
  assert.equal(encoded,t.serializeOptions(b));assert.equal(compact.rows.length,a.rows.length);
  assert.equal(t.renderMarkdown(compact),t.renderMarkdown(a));
  for(const [i,row]of compact.rows.entries()){
    assert.deepEqual(row.config,a.rows[i].config);assert.deepEqual(row.errors,a.rows[i].errors);
    assert.deepEqual(compact.streamByProfile[row.streamProfile],a.rows[i].streamByK);
    assert.equal(row.memoryBytes,a.rows[i].source.memoryBytes);
  }
  assert.deepEqual(input,before);
  // O0 uses the same explicitly merged Mac ledger, rather than the inherited
  // SwiftShader environment or a different stream timing denominator.
  input.gpu.environment.profiles.T3.environment=structuredClone(input.ledger.profiles.T3.environment);
  input.gpu.environment.profiles.T3.environment.allocatedBytes=2*1048576;
  const merged=t.mergeLedger(input.cpu,input.gpu,input.ledger);
  const row=t.evaluateOption({...input,ledger:merged.ledger,option:o0(),profile:'T3'});
  assert.equal(row.residentMiB,deriveRows(merged.ledger).T3.residentMiB);
  assert.equal(row.source.environmentP95.tris,60);
});

test('RB1 coverage/hash failures and uncalibrated slices cannot produce a fit',async()=>{
  const t=await load(),input=completeInputs();
  input.gpu.fingerprints={...input.gpu.fingerprints,geometry:'wrong'};
  const merged=t.mergeLedger(input.cpu,input.gpu,input.ledger);
  assert.ok(merged.errors.some(e=>/fingerprint mismatch: geometry/.test(e)));
  assert.equal(t.evaluateOption({...input,ledger:merged.ledger,option:o0(),profile:'T3'}).fits,false);
  const control=fixture();control.ledger.profiles.T3.stream.ringMs.fill(20);
  control.gpu.profiles.T3.stream.baselineWithin15Percent=false;
  control.gpu.profiles.T3.stream.flags=['k=1 mismatch'];
  const row=t.evaluateOption({...control,option:o0(),profile:'T3',streamSlices:2});
  assert.equal(row.streamInMsPerCell,6);assert.equal(row.source.pairedLegacyP95Ms,10);
  assert.equal(row.fits,false);assert.equal(row.streamByK[2].calibrated,false);assert.ok(row.binding.includes('stream'));
  assert.deepEqual(row.streamFlags,['k=1 mismatch']);
  const missing=completeInputs();delete missing.gpu.environment.profiles.T2;
  const table=t.buildTable(missing);
  assert.equal(table.rowCount,optionGrid().length*5);
  assert.ok(table.errors.includes('missing Mac environment profile T2'));
  assert.equal(table.evidenceComplete,false);
  assert.ok(table.rows.filter(r=>r.profile==='T2').every(r=>!r.fits&&r.errors.length>0));
  assert.equal(table.recommendation.profiles.T2.on,false);
  assert.deepEqual(validateRingChoice(table.recommendation),{ok:true,errors:[]});
});

test('RB1 HLOD override preserves measured non-building costs and exact resident memory delta',async()=>{
  const t=await load(),{ledger,gpu}=fixture();
  ledger.profiles.T3.environment.frames=Array.from({length:24},()=>({water:{calls:1,tris:10},sky:{calls:1,tris:20},hlod:{calls:3,tris:300}}));
  const cpu={hlod:{columns:['profile','pose','variant','residentGeometryBufferBytes','frustumCalls','frustumTris','maxErrorM'],rows:[]}};
  for(const pose of ['C8','compass_0','compass_1','compass_2','compass_3','aerial']){
    cpu.hlod.rows.push(['T3',pose,'current',10000,2,200,0]);
    cpu.hlod.rows.push(['T3',pose,'O2-6000-outer',6000,2,100,2.5]);
  }
  const option=optionGrid().find(o=>o.option==='O2'&&o.id.includes('6000-outer')&&o.profiles.T3.cards==='whole');
  const r=t.evaluateOption({ledger,gpu,cpu,option,profile:'T3'});
  assert.deepEqual(r.source.environmentP95,{calls:5,tris:230});
  assert.equal(r.residentMiB,.1*1536-(1048576-4000)/1048576);
  assert.equal(r.hlod.maxErrorM,2.5);assert.equal(r.ownerNeeded,true);
  assert.equal(r.visibleImpact.hlod.coverageComplete,false);
  ledger.profiles.T3.environment.frames[0].hlod.tris=100;
  const broken=t.evaluateOption({ledger,gpu,cpu,option,profile:'T3'});
  assert.equal(broken.fits,false);assert.ok(broken.errors.some(e=>/HLOD baseline mismatch/.test(e)));
});

test('RB1 compact GPU group columns retain synchronized sums and import is safe',async()=>{
  const t=await load(),{gpu}=fixture(),columns=groups.flatMap(g=>[g+'.callsTotal',g+'.trisTotal']);
  const original=t.proposeShares(gpu);gpu.groupColumns=columns;
  for(const profile of PROFILES)for(const view of gpu.profiles[profile].split.views)
    view.frames=view.frames.map(f=>groups.flatMap(g=>[f.groups[g].callsTotal,f.groups[g].trisTotal]));
  assert.deepEqual(t.proposeShares(gpu),original);
  const probe=await import('../tools/qa/mac/rb1_gpu.mjs');
  assert.equal(typeof probe.runRb1Gpu,'function');assert.equal(typeof probe.measureStreamSlices,'function');
  await assert.rejects(probe.measureStreamSlices({evaluate(){throw Error('must not open a page');}},
    {rows:[],profile:'T3'}),/twenty verified inputs required/);
});

test('RB1 actual slice loop covers legacy chunks without triangle metadata',async()=>{
  const {measureStreamSlices}=await import('../tools/qa/mac/rb1_gpu.mjs'),T=await import('../lib/three.module.js');
  const out=fs.mkdtempSync(path.join(process.cwd(),'.rb1-stream-fixture-'));
  const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window'),oldFetch=globalThis.fetch;
  const attr=(array,size)=>({type:array.constructor.name,size,data:Buffer.from(array.buffer).toString('base64')});
  const chunk={position:attr(new Float32Array([0,0,0,1,0,0,0,1,0]),3),index:attr(new Uint16Array(Array(10).fill([0,1,2]).flat()),1)};
  const rows=['ring','legacy'].flatMap(kind=>Array.from({length:10},(_,i)=>({id:kind+'_'+i,kind,key:String(i),sha256:'fixture'})));
  const page={async evaluate(fn,arg){
    if(fn.toString().includes("await import('/lib/three.module.js')")){
      window.__rb1Stream={T,scene:new T.Scene(),material:new T.MeshBasicMaterial()};return;
    }
    return fn(arg);
  }};
  try{
    Object.defineProperty(globalThis,'window',{configurable:true,writable:true,value:{Float32Array,Uint16Array}});
    globalThis.fetch=async()=>({ok:true,headers:{get:()=>'.01'},json:async()=>({meshes:{first:structuredClone(chunk),second:structuredClone(chunk)}})});
    const measured=await measureStreamSlices(page,{rows,profile:'T3',out,identity:{tier:3,gpu:'fixture'},
      environment:{streamP95:{ringMs:10,legacyMs:10}}});
    assert.equal(measured.complete,true);assert.equal(measured.cells.length,20);
    for(const cell of measured.cells)for(const k of [1,2,4,8]){
      assert.equal(cell.k[k].triangles,20);assert.equal(cell.k[k].allocatedBytes,192);
      assert.equal(cell.k[k].slices.length,k);assert.equal(cell.k[k].published,true);
      assert.ok(cell.k[k].criticalMs>=cell.k[k].maxSliceBuildPublishMs);
    }
  }finally{
    globalThis.fetch=oldFetch;
    if(oldWindow)Object.defineProperty(globalThis,'window',oldWindow);else delete globalThis.window;
    fs.rmSync(out,{recursive:true,force:true});
  }
});

test('RB1 retained CPU costs use verified whole-ring p95, not maxima or stale cell values',async()=>{
  const {verifyCpuCosts}=await load();
  const costs=Array.from({length:20},(_,i)=>({key:'fixture-'+i,records:1,profiles:Object.fromEntries(PROFILES.map(p=>[p,
    {calls:i+1,tris:10*(i+1),allocatedBytes:100*(i+1),fallbackBytes:4}]))}));
  const bytes=gzipSync(JSON.stringify(costs)),digest=createHash('sha256').update(bytes).digest('hex');
  const cpu={scale:{expectedCells:20,records:20},evidence:{scaleCostLedgerSha256:digest}};
  const result=verifyCpuCosts(cpu,bytes);
  for(const p of PROFILES)assert.deepEqual(result.profiles[p],{cell:{calls:19,tris:190,geometryBytes:1900},fallbackBytes:4});
  assert.equal(result.cells,20);assert.equal(result.sha256,digest);
  assert.throws(()=>verifyCpuCosts({...cpu,evidence:{scaleCostLedgerSha256:'wrong'}},bytes),/SHA mismatch/);
  assert.throws(()=>verifyCpuCosts({...cpu,scale:{expectedCells:19,records:20}},bytes),/coverage mismatch/);
});

test('RB1 first SPLIT navigation avoids opaque-origin storage and later local navigation retains the guard',async()=>{
  const {markSplitNavigation}=await import('../tools/qa/mac/rb1_gpu.mjs');
  let calls=0;const origin='http://127.0.0.1:12345';
  for(const url of ['about:blank','https://example.invalid/']){
    const page={url:()=>url,evaluate(){calls++;throw Error('SecurityError: opaque storage');}};
    assert.equal((await markSplitNavigation(page,origin)).marked,false);
  }
  assert.equal(calls,0);
  const local={url:()=>origin+'/index.html',async evaluate(fn,key){calls++;assert.equal(typeof fn,'function');assert.equal(typeof key,'string');return {marked:true};}};
  assert.equal((await markSplitNavigation(local,origin)).marked,true);assert.equal(calls,1);
});

test('RB1 static server serves a trailing-slash root and preserves the file fence',async()=>{
  const {createRb1Server}=await import('../tools/qa/mac/rb1_gpu.mjs');
  const root=fs.mkdtempSync(path.join(process.cwd(),'.rb1-static-fixture-')),errors=[],substitutions=[];
  fs.writeFileSync(path.join(root,'index.html'),'<!doctype html>RB1 fixture');
  fs.mkdirSync(path.join(root,'assets_lite'));fs.writeFileSync(path.join(root,'assets_lite/a.glb'),'fixture bytes');
  let owned;
  try{
    owned=await createRb1Server([],errors,substitutions,root+'/');
    for(const file of ['/','/index.html?qa=1']){
      const response=await fetch(owned.origin+file);assert.equal(response.status,200,'owned root must be served');
      assert.equal(await response.text(),'<!doctype html>RB1 fixture');
    }
    const asset=await fetch(owned.origin+'/assets/a.glb');assert.equal(asset.status,200);
    assert.equal(await asset.text(),'fixture bytes');assert.deepEqual(substitutions,[{requested:'/assets/a.glb',served:'/assets_lite/a.glb'}]);
    assert.equal((await fetch(owned.origin+'/..%2foutside')).status,403);
    assert.deepEqual(errors,[]);
  }finally{
    if(owned)await new Promise(resolve=>{owned.server.close(resolve);owned.server.closeAllConnections();});
    fs.rmSync(root,{recursive:true,force:true});
  }
});
