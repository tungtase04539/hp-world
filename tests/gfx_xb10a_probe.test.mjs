import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
test('XB10a strict parity and deterministic parity have separate synthetic-data verdicts',async()=>{
  const {classifyParity,probePlan}=await import('../tools/qa/gfx/xb10_probe.mjs');
  const comparisons=probePlan({mode:'parity'}).parity.profiles.flatMap(profile=>probePlan().parity.views.map(({id:view})=>({profile,view,pass:true})));
  const failed={...comparisons[0],pass:false,rgba:{identical:false,diffPixels:495},settle:{settled:true},base:{settle:{settled:true}}};
  comparisons[0]=failed;
  const strict=classifyParity(comparisons);assert.equal(strict.pass,false);assert.equal(strict.deterministicPass,false);assert.deepEqual(strict.nondeterministicViews,[]);
  const controlled=classifyParity(comparisons,[{...failed,control:true}]);
  assert.equal(controlled.pass,false);assert.equal(controlled.deterministicPass,true);assert.deepEqual(controlled.nondeterministicViews,[{profile:failed.profile,view:failed.view}]);
  assert.equal(controlled.comparisons[0].classification,'NONDETERMINISTIC-CONTROL');assert.equal(controlled.comparisons[0].pass,false,'a control never rewrites strict pixel equality');
  assert.equal(comparisons[0].classification,undefined,'raw comparisons remain intact');
  const regression=comparisons.map((r,i)=>i===1?{...r,pass:false}:r);
  assert.equal(classifyParity(regression,[failed]).deterministicPass,false,'a deterministic regression remains NO-GO');
  assert.equal(classifyParity(comparisons,[{...failed,settle:{settled:false}}]).deterministicPass,false,'an unsettled control cannot excuse a failure');
  assert.equal(classifyParity(comparisons.slice(1),[failed]).deterministicPass,false,'missing coverage cannot pass');
  assert.equal(classifyParity([...comparisons.slice(1),comparisons[1]],[failed]).deterministicPass,false,'duplicate views cannot replace coverage');
  const exact=comparisons.map(r=>({...r,pass:true}));assert.equal(classifyParity(exact).pass,true);assert.equal(classifyParity(exact).deterministicPass,true);
});
test('XB10a cell atlas paint has an isolated seed and restores RNG even when drawing throws',async()=>{
  const {cellAtlasPaintInit,seedCellAtlasSource}=await import('../tools/qa/gfx/xb10_probe.mjs');
  function boot(consumed){
    const context=vm.createContext({});
    vm.runInContext(`window=globalThis; let rng=314159; Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
      __goldenClock={state:()=>({rng})}; const nativeRandom=Math.random;
      for(let i=0;i<${consumed};i++)Math.random();`,context);
    vm.runInContext(`(${cellAtlasPaintInit.toString()})({seed:314159});`,context);
    const value=vm.runInContext(`__xb10CellAtlasPaint(()=>Array.from({length:1200},()=>Math.random()))`,context);
    assert.equal(vm.runInContext('Math.random===nativeRandom',context),true);
    const audit=vm.runInContext('__xb10CellAtlasPaintAudit',context);assert.equal(audit.runs[0].calls,1200);assert.equal(audit.runs[0].completed,true);assert.equal(audit.runs[0].incomingRng,audit.runs[0].outgoingRng);
    assert.throws(()=>vm.runInContext(`__xb10CellAtlasPaint(()=>{Math.random();throw Error('paint failed')})`,context),/paint failed/);
    assert.equal(vm.runInContext('Math.random===nativeRandom',context),true);assert.equal(audit.runs[1].completed,false);
    return JSON.stringify(value);
  }
  assert.equal(boot(0),boot(1007),'unrelated boot RNG consumption cannot change canvas paint');
  assert.equal(seedCellAtlasSource('before; sink.settleTextures(dead); after;'),'before; window.__xb10CellAtlasPaint(() => sink.settleTextures(dead)); after;');
  assert.throws(()=>seedCellAtlasSource(''),/exactly once/);assert.throws(()=>seedCellAtlasSource('sink.settleTextures(dead); sink.settleTextures(dead);'),/exactly once/);
});
test('XB10a standard orbit warmup keeps the player anchor and actual projection',async()=>{
  const {standardView}=await import('../tools/qa/gfx/xb10_probe.mjs');
  class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}clone(){return new V(this.x,this.y,this.z);}toArray(){return [this.x,this.y,this.z];}}
  class Camera{constructor(){this.position=new V();this.projectionMatrix={toArray:()=>[42]};this.matrixWorld={toArray:()=>[24]};this.fov=60;}clone(){const c=new Camera();c.position=this.position.clone();return c;}copy(c){this.position=c.position.clone();return this;}getWorldDirection(){return new V(0,0,-1);}updateMatrixWorld(){}updateProjectionMatrix(){}}
  const warm=[],h={camera:new Camera(),THREE:{Vector3:V},pState:{pos:new V()},player:{group:{}},setTime(){},weather:{force(){}},world:{trees:{setDate(){}},shopSignAtlas:{update(_r,c){warm.push(['atlas',c.position.toArray()]);}}},camOcclusion(){},gh:()=>2};
  h.teleport=function(x,z){this.pState.pos=new V(x,2,z);this.camera.position=new V(x+80,54,z-80);};h.aerialOff=()=>{h._aerialCam=null;};
  h.cityx={update(p,c){warm.push(['cityx',p.toArray(),c.position.toArray()]);}};h.horizonCity={update(c){warm.push(['horizon',c.position.toArray()]);}};
  const originalTeleport=h.teleport,originalUpdate=h.cityx.update;
  h.golden={load(data){this.data=data;},async apply(){const c=this.data.scenes[0].cameras.walk;h.teleport(c.dx,c.dz);h.cityx.update(h.pState.pos,{position:new V(-1,-1,-1)});h.horizonCity.update({position:new V(-1,-1,-1)});h.world.shopSignAtlas.update(null,{position:new V(-1,-1,-1)});},settle:async()=>({settled:true,frames:6})};
  const context=vm.createContext({__hp:h,__goldenClock:{beginShot(){}},Math,Date,Promise});context.window=context;context.__xb10StandardLens={fov:60};
  const page={evaluate:async(fn,arg)=>{context.arg=arg;return vm.runInContext('('+fn.toString()+')(arg)',context);}};
  const result=await standardView(page,{id:'orbit',kind:'cam',x:-500,z:230,yaw:2.4,pitch:.45,dist:160},0,{parity:true});
  assert.equal(result.settled,true);assert.deepEqual(warm,[['cityx',[-500,2,230],[-420,54,150]],['horizon',[-420,54,150]],['atlas',[-420,54,150]]]);
  assert.equal(h.teleport,originalTeleport);assert.equal(h.cityx.update,originalUpdate);
});
test('XB10a parity clock restores real timing and scene dt before count reuse',async()=>{
  const {parityClockInit,restoreParityClockInPage,cellAtlasPaintInit}=await import('../tools/qa/gfx/xb10_probe.mjs');
  const {virtualClockInit}=await import('../tools/qa/gfx/golden.mjs');
  const context=vm.createContext({});
  vm.runInContext(`window=globalThis; performance={now:()=>12345}; Date.now=()=>67890;
    requestAnimationFrame=()=>7; cancelAnimationFrame=()=>{}; localStorage={setItem(){}};
    class Clock { getDelta(){return .02} start(){this.started=performance.now()} }
    class Timer { getDelta(){return .03} reset(){this.started=performance.now()} }
    nativeDelta=Clock.prototype.getDelta; nativeTimerDelta=Timer.prototype.getDelta; clocks=[new Clock(),new Timer()];
    hp={THREE:{Clock,Timer},perfStatic:false,gfx:{stats:{stop(){}}},traffic:{setEnabled(v){this.enabled=v}},aerialOff(){}};
  `,context);
  vm.runInContext(`(${parityClockInit.toString()})(${JSON.stringify({seed:314159,virtualSource:virtualClockInit.toString()})});
    (${cellAtlasPaintInit.toString()})({seed:314159});
    __hp=hp; hp.golden={release(){delete hp.golden}};
  `,context);
  assert.equal(vm.runInContext('typeof __xb10CellAtlasPaint',context),'function');
  assert.equal(vm.runInContext('clocks[0].getDelta()',context),0);
  assert.equal(vm.runInContext('clocks[1].getDelta()',context),0);
  const reset=vm.runInContext(`(${restoreParityClockInPage.toString()})()`,context);
  assert.equal(reset.perfStatic,false);assert.equal(reset.clockFrozen,false);assert.equal(reset.imageClock,false);assert.equal(reset.goldenHook,false);
  assert.equal(vm.runInContext('typeof __xb10CellAtlasPaint',context),'undefined');
  assert.equal(vm.runInContext('clocks[0].getDelta()',context),.02);
  assert.equal(vm.runInContext('clocks[1].getDelta()',context),.03);
  assert.equal(vm.runInContext('hp.THREE.Clock.prototype.getDelta===nativeDelta',context),true);
  assert.equal(vm.runInContext('hp.THREE.Timer.prototype.getDelta===nativeTimerDelta',context),true);
  assert.equal(vm.runInContext('performance.now()',context),12345);assert.equal(vm.runInContext('Date.now()',context),67890);
  assert.equal(vm.runInContext('clocks.every(c=>c.started===12345)&&hp.traffic.enabled',context),true);
});
test('XB10a probe parity is always 24 views at exactly T1+T3; smoke limits counts only',async()=>{
  const {probePlan}=await import('../tools/qa/gfx/xb10_probe.mjs');
  const p=probePlan({mode:'parity,counts,combined',profiles:'T1',cells:'main-walk-high',limit:2,smoke:true,flags:'gfx2=1'});
  assert.deepEqual(p.parity.profiles,['T1','T3']);assert.equal(p.parity.views.length,24);assert.equal(p.parity.flags,'gfx2=0');assert.equal(p.counts.cells.length,2);assert.deepEqual(p.counts.profiles,['T1']);assert.equal(p.combined.durationMs,60000);
  const defaults=probePlan({mode:'counts'});assert.equal(defaults.counts.cells.length,16);assert.deepEqual(defaults.counts.profiles,['T3','T2M','T1']);
  assert.throws(()=>probePlan({mode:'counts',flags:'?gfx2=0'}));
  assert.equal(probePlan({mode:'parity',flags:'gfx2=0',limit:2,smoke:true}).parity.views.length,24);
});
test('XB10a explicit allocation accounting preserves raw estimates and checks correction arithmetic',async()=>{
  const {evaluateWindow}=await import('../tools/qa/gfx/xb10_perf_golden.mjs');
  const w={n:60,callsP95:{main:10,total:15},trisP95:{total:500},programs:4,renderMP:.2},b={texMiB:1,geoMiB:1,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:1};
  const catalog={schema:'hp-xb10-allocation-catalog/1',source:'authored allocation table',unknownTexturesAccounted:1,allocations:[{uuid:'unknown',kind:'texture',rawBytes:0,bytes:2097152,gfx2:true}],texMiB:3,geoMiB:1,rtMiB:0,gfx2TexMiB:2};
  const opts={software:true,memoryAudit:{unknownTextureIds:['unknown'],compressedArrayTextures:[]},catalog},r=evaluateWindow('T1',w,b,{programs:4,profile:'T1'},opts);
  assert.equal(r.countMeasured,true);assert.equal(r.corrected.texMiB,3);assert.equal(r.corrected.gfx2TexMiB,2);assert.equal(b.texMiB,1);assert.equal(r.rows.find(r=>r.key==='gpuMemMiB').value,4);
  assert.equal(evaluateWindow('T1',w,b,{programs:4},{...opts,catalog:{...catalog,texMiB:0}}).countMeasured,false);
  assert.equal(evaluateWindow('T1',w,b,{programs:4},{...opts,catalog:{...catalog,allocations:[]}}).countMeasured,false);
  assert.equal(evaluateWindow('T1',w,b,null,opts).rows.find(r=>r.key==='programsOverBase').status,'UNMEASURED');
});
test('XB10a uploaded tree atlas catalog uses its name/reference rather than a placeholder UUID',async()=>{
  const {evaluateWindow}=await import('../tools/qa/gfx/xb10_perf_golden.mjs');
  const uuid='00000000-0000-0000-0000-000000000000',texture={uuid,name:'hp-tree-leaves',reference:'texture:hp-tree-leaves'};
  const w={n:60,callsP95:{main:10,total:15},trisP95:{total:500},programs:4,renderMP:.2},bytes={texMiB:1,geoMiB:1,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:1};
  const memoryAudit={unknownTextureIds:[uuid],unknownTextureReferences:[texture]},entry={kind:'texture',rawBytes:0,bytes:2097152,gfx2:false};
  const catalog={schema:'hp-xb10-allocation-catalog/1',source:'synthetic authored tree allocation',unknownTexturesAccounted:1,allocations:[{...entry,name:'hp-tree-leaves'}],texMiB:3,geoMiB:1,rtMiB:0,gfx2TexMiB:0};
  const check=(c=catalog,a=memoryAudit,b=bytes)=>evaluateWindow('T1',w,b,{programs:4,profile:'T1'},{software:true,memoryAudit:a,catalog:c});
  assert.equal(check().countMeasured,true);assert.equal(check().corrected.texMiB,3);assert.equal(bytes.texMiB,1);
  assert.equal(check({...catalog,allocations:[{...entry,reference:texture.reference}]}).countMeasured,true);
  assert.equal(check({...catalog,allocations:[{...entry,uuid}]}).countMeasured,false,'all-zero UUID cannot establish allocation identity');
  assert.equal(check({...catalog,allocations:[{...entry,name:'another-texture'}]}).countMeasured,false);
  assert.equal(check(catalog,{unknownTextureIds:[uuid]}).countMeasured,false,'legacy UUID-only audit cannot prove the named allocation');
  const ambiguous={...catalog,unknownTexturesAccounted:2,texMiB:5,allocations:[{...entry,name:'hp-tree-leaves'},{...entry,name:'other-texture'}]};
  assert.equal(check(ambiguous,{unknownTextureIds:[uuid,uuid],unknownTextureReferences:[texture,{...texture}]},{...bytes,unknownTextures:2}).countMeasured,false,'a repeated name cannot cover two allocations even with enough catalog entries and consistent totals');
});
test('XB10a memory cannot pass as initialized zero, unknown textures or compressed-array undercount',async()=>{
  const {evaluateWindow}=await import('../tools/qa/gfx/xb10_perf_golden.mjs');
  const w={n:60,callsP95:{main:10,total:15},trisP95:{total:500},programs:4,renderMP:.2};
  for(const b of [{texMiB:0,geoMiB:0,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:null},{texMiB:0,geoMiB:0,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:0},{texMiB:1,geoMiB:1,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:1}]){
    const r=evaluateWindow('T1',w,b,{programs:4},{software:true});assert.equal(r.rows.find(r=>r.key==='gpuMemMiB').status,'UNMEASURED');assert.equal(r.complete,false);
  }
  const r=evaluateWindow('T1',w,{texMiB:1,geoMiB:1,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:0},{programs:4},{software:true,memoryAudit:{compressedArrayTextures:[{uuid:'x'}]}});
  assert.equal(r.rows.find(r=>r.key==='gfx2TexMiB').status,'UNMEASURED');assert.ok(r.rows.filter(r=>['frameMs','cpuFrameMs','cpuRenderMs','gpuMs'].includes(r.key)).every(r=>r.status==='UNMEASURED-BOX'));
});
test('XB10a combined check contract rejects missing checks, invented successes and failed checks',async()=>{
  const {validateProbeChecks}=await import('../tools/qa/gfx/xb10_probe.mjs');
  const required=['singleLibrary','patch','exposure','solar'];
  const good={schema:'hp-xb10-probe-checks/1',checks:required.map(id=>({id,pass:true,evidence:{observed:true}}))};
  assert.equal(validateProbeChecks(good).valid,true);assert.equal(validateProbeChecks({...good,checks:good.checks.slice(1)}).valid,false);
  assert.equal(validateProbeChecks({...good,checks:good.checks.map(c=>({...c,pass:c.id!=='solar'}))}).valid,false);assert.equal(validateProbeChecks(null).valid,false);
  assert.equal(validateProbeChecks({...good,checks:[null]}).valid,false);
});
