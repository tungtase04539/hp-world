import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
test('XB10a standard orbit warmup keeps the player anchor and actual projection',async()=>{
  const {standardView}=await import('../tools/qa/gfx/xb10_probe.mjs');
  class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}clone(){return new V(this.x,this.y,this.z);}toArray(){return [this.x,this.y,this.z];}}
  class Camera{constructor(){this.position=new V();this.projectionMatrix={toArray:()=>[42]};this.matrixWorld={toArray:()=>[24]};this.fov=60;}clone(){const c=new Camera();c.position=this.position.clone();return c;}copy(c){this.position=c.position.clone();return this;}getWorldDirection(){return new V(0,0,-1);}updateMatrixWorld(){}updateProjectionMatrix(){}}
  const warm=[],h={camera:new Camera(),THREE:{Vector3:V},pState:{pos:new V()},player:{group:{}},setTime(){},weather:{force(){}},world:{trees:{setDate(){}},shopSignAtlas:{update(_r,c){warm.push(['atlas',c.position.toArray()]);}}},camOcclusion(){},gh:()=>2};
  h.teleport=function(x,z){this.pState.pos=new V(x,2,z);this.camera.position=new V(x+80,54,z-80);};h.aerialOff=()=>{h._aerialCam=null;};
  h.cityx={update(p,c){warm.push(['cityx',p.toArray(),c.position.toArray()]);}};h.horizonCity={update(c){warm.push(['horizon',c.position.toArray()]);}};
  const originalTeleport=h.teleport,originalUpdate=h.cityx.update;
  Object.assign(h.world.shopSignAtlas,{stats:{pending:0,drawn:0,required:0,resident:0,cached:0},residency:{wanted:[]},lru:{owner:[],slot:[]},mesh:{count:0,geometry:{getAttribute:()=>({array:[]})}}});
  h.renderer={info:{render:{calls:1,triangles:2},memory:{geometries:1,textures:1},programs:[]}};
  h.hooks={on(_event,fn){let active=true;queueMicrotask(()=>{for(let i=0;i<10&&active;i++)fn();});return ()=>{active=false;};}};
  h.golden={load(data){this.data=data;},async apply(){const c=this.data.scenes[0].cameras.walk;h.teleport(c.dx,c.dz);h.cityx.update(h.pState.pos,{position:new V(-1,-1,-1)});h.horizonCity.update({position:new V(-1,-1,-1)});h.world.shopSignAtlas.update(null,{position:new V(-1,-1,-1)});},settle:async()=>({settled:true,frames:8}),state:()=>({queues:quietQueues()}),pause(){}};
  const context=vm.createContext({__hp:h,__goldenClock:{beginShot(){},wallNow:Date.now,hold(){},resume(){}},Math,Date,Promise,setTimeout,clearTimeout,imports:async()=>({fabricAtlasInfo:()=>({size:2048,height:3584,cells:105})})});context.window=context;context.__xb10StandardLens={fov:60};
  const page={evaluate:async(fn,arg)=>{context.arg=arg;return vm.runInContext('('+fn.toString().replace("import('/js/citygen.js')","imports('/js/citygen.js')")+')(arg)',context);}};
  const result=await standardView(page,{id:'orbit',kind:'cam',x:-500,z:230,yaw:2.4,pitch:.45,dist:160},0,{parity:true});
  assert.equal(result.settled,true);assert.deepEqual(warm,[['cityx',[-500,2,230],[-420,54,150]],['horizon',[-420,54,150]],['atlas',[-420,54,150]]]);
  assert.equal(h.teleport,originalTeleport);assert.equal(h.cityx.update,originalUpdate);
  assert.ok(result.atlasStream.stable>=8);
});
const quietQueues=()=>({landmarks:0,assets:false,shopSigns:0,cityx:0,cityxTransitions:0,horizon:0,facade:0,cityxError:null,landmarkError:null});
const quietSnapshot=()=>({queues:{...quietQueues(),cityx:0},atlas:{drawn:12,pending:0,queued:0,required:3,resident:3,slots:[1,2,3]},render:{calls:10,triangles:100},streams:{cityxResident:1}});
test('XB10a atlas/stream gate requires consecutive quiet frames after every late install or queue change',async()=>{
  const {paritySettleStep}=await import('../tools/qa/gfx/xb10_probe.mjs');
  const snapshot=quietSnapshot();let state;
  for(let i=0;i<7;i++){state=paritySettleStep(state,snapshot);assert.equal(state.ready,false);}
  snapshot.atlas.drawn++;state=paritySettleStep(state,snapshot);assert.equal(state.stable,1);assert.equal(state.ready,false);
  for(let i=0;i<7;i++)state=paritySettleStep(state,snapshot);assert.equal(state.ready,true);
  for(const blocked of [s=>s.atlas.pending=1,s=>s.atlas.queued=1,s=>s.atlas.resident=2,s=>s.queues.assets=true,s=>s.queues.cityxTransitions=1,s=>s.queues.facade=1,s=>s.queues.cityxError='failed',s=>s.queues.landmarkError='failed']){
    const busy=quietSnapshot();blocked(busy);state=paritySettleStep(state,busy);assert.equal(state.ready,false);assert.equal(state.stable,0);
  }
  state=paritySettleStep(state,snapshot);assert.equal(state.stable,1);
  const remapped=structuredClone(snapshot);remapped.atlas.slots.reverse();state=paritySettleStep(state,remapped);assert.equal(state.stable,1,'slot changes matter even when drawn/calls are identical');
});
function gateHarness(facadeReady=true) {
  const listeners=new Set(),stats={drawn:1,pending:0,required:1,resident:1,cached:1},owner=[0,-1],slot=[0,-1],attributes={aSignReady:{array:[1,0]},aSignBorn:{array:[0,0]}};
  const atlas={stats,lru:{owner,slot},residency:{wanted:[1,2]},mesh:{count:1,geometry:{getAttribute:k=>attributes[k]}}};
  const clock={held:false,wallNow:Date.now,hold(){this.held=true;},resume(){this.held=false;}},h={world:{shopSignAtlas:atlas},
    renderer:{info:{render:{calls:10,triangles:100},memory:{geometries:1,textures:1},programs:[]}},
    hooks:{on(_event,fn){listeners.add(fn);return ()=>listeners.delete(fn);}},golden:{state:()=>({queues:quietQueues()}),settle:async()=>({settled:true,phases:['stream','signFade','renderStable']}),pause(value){this.paused=value;}}};
  const context=vm.createContext({__hp:h,__goldenClock:clock,setTimeout,clearTimeout,config:{fabricAtlasInfo:()=>facadeReady?{size:2048,height:3584,cells:105}:null}});
  return {context,h,clock,atlas,listeners,render:()=>{for(const fn of [...listeners])fn();}};
}
test('XB10a rendered gate detects unscheduled atlas prefetch despite empty pending and stable total counters',async()=>{
  const {settleParityInPage,paritySettleStep}=await import('../tools/qa/gfx/xb10_probe.mjs'),f=gateHarness();
  Object.assign(f.context.config,{stepSource:paritySettleStep.toString(),timeoutMs:1000});
  const pending=vm.runInContext('('+settleParityInPage.toString()+')(config)',f.context);let finished=false;pending.then(()=>{finished=true;});
  await Promise.resolve();for(let i=0;i<8;i++)f.render();await Promise.resolve();assert.equal(finished,false,'pending=0 must not hide the unallocated prefetch job');
  Object.assign(f.atlas.stats,{drawn:2,cached:2});f.atlas.lru.owner[1]=1;f.atlas.lru.slot[1]=1;f.atlas.mesh.count=2;f.atlas.mesh.geometry.getAttribute('aSignReady').array[1]=1;
  for(let i=0;i<7;i++)f.render();await Promise.resolve();assert.equal(finished,false);
  f.render();const result=await pending;assert.equal(result.settled,true);assert.equal(result.atlasStream.stable,8);assert.equal(result.atlasStream.frames,16);
  assert.equal(result.atlasStream.snapshot.atlas.queued,0);assert.equal(f.listeners.size,0);assert.equal(f.clock.held,true);assert.equal(f.h.golden.paused,true);
});
test('XB10a rendered gate deadline retains unsettled facade state and removes its frame listener',async()=>{
  const {settleParityInPage,paritySettleStep}=await import('../tools/qa/gfx/xb10_probe.mjs'),f=gateHarness(false);
  Object.assign(f.context.config,{stepSource:paritySettleStep.toString(),timeoutMs:5});
  const pending=vm.runInContext('('+settleParityInPage.toString()+')(config)',f.context);f.render();
  const result=await pending;assert.equal(result.settled,false);assert.equal(result.atlasStream.snapshot.queues.facade,1);assert.equal(f.listeners.size,0);assert.equal(f.clock.held,true);
});
test('XB10a self-parity labels preserve the independent exact base/final result and never waive a failing control',async()=>{
  const {classifyParity}=await import('../tools/qa/gfx/xb10_probe.mjs');
  const match={rgba:{identical:true,diffPixels:0,maxDelta:0},programSourcesEqual:true,settled:true},diff={...match,rgba:{identical:false,diffPixels:1,maxDelta:1}};
  assert.equal(classifyParity(match,match).pass,true);
  assert.deepEqual(classifyParity(diff,match),{label:'FAIL',baseVsFinalPass:false,baseVsFinalStatus:'FAIL',controlPass:true,pass:false});
  for(const candidate of [match,diff]){
    const verdict=classifyParity(candidate,diff);assert.equal(verdict.label,'NONDETERMINISTIC-CONTROL');assert.equal(verdict.pass,false);assert.equal(verdict.baseVsFinalPass,candidate===match);
  }
  assert.equal(classifyParity(match,{...match,programSourcesEqual:false}).label,'NONDETERMINISTIC-CONTROL');
  assert.equal(classifyParity(match,null).label,'UNMEASURED-CONTROL');assert.equal(classifyParity(match,null).pass,false);
  assert.equal(classifyParity(match,{...match,settled:false}).label,'UNSETTLED-CONTROL');assert.equal(classifyParity(match,{...match,settled:false}).pass,false);
  assert.equal(classifyParity({...match,settled:false},match).pass,false);
});
test('XB10a parity clock restores real timing and scene dt before count reuse',async()=>{
  const {parityClockInit,restoreParityClockInPage}=await import('../tools/qa/gfx/xb10_probe.mjs');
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
    __hp=hp; hp.golden={release(){delete hp.golden}};
  `,context);
  assert.equal(vm.runInContext('clocks[0].getDelta()',context),0);
  assert.equal(vm.runInContext('clocks[1].getDelta()',context),0);
  const reset=vm.runInContext(`(${restoreParityClockInPage.toString()})()`,context);
  assert.equal(reset.perfStatic,false);assert.equal(reset.clockFrozen,false);assert.equal(reset.imageClock,false);assert.equal(reset.goldenHook,false);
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
  assert.deepEqual(p.parity.selfControl,{tree:'final',boots:2});assert.equal(p.parity.stableFrames,8);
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
test('XB10a memory cannot pass as initialized zero, unknown textures or compressed-array undercount',async()=>{
  const {evaluateWindow}=await import('../tools/qa/gfx/xb10_perf_golden.mjs');
  const w={n:60,callsP95:{main:10,total:15},trisP95:{total:500},programs:4,renderMP:.2};
  for(const b of [{texMiB:0,geoMiB:0,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:null},{texMiB:0,geoMiB:0,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:0},{texMiB:1,geoMiB:1,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:1}]){
    const r=evaluateWindow('T1',w,b,{programs:4},{software:true});assert.equal(r.rows.find(r=>r.key==='gpuMemMiB').status,'UNMEASURED');assert.equal(r.complete,false);
  }
  const r=evaluateWindow('T1',w,{texMiB:1,geoMiB:1,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:0},{programs:4},{software:true,memoryAudit:{compressedArrayTextures:[{uuid:'x'}]}});
  assert.equal(r.rows.find(r=>r.key==='gfx2TexMiB').status,'UNMEASURED');assert.ok(r.rows.filter(r=>['frameMs','cpuFrameMs','cpuRenderMs','gpuMs'].includes(r.key)).every(r=>r.status==='UNMEASURED-BOX'));
});
test('XB10a unknown texture metadata preserves readable dimensions/labels and leaves released images unknown',async()=>{
  const {describeUnknownTexture}=await import('../tools/qa/gfx/xb10_perf_golden.mjs');
  const released={uuid:'released',name:'canopy',image:null,source:{uuid:'source-id',data:null},userData:{},format:1023,type:1009};
  const row=describeUnknownTexture(released,'scene.children[0](trees).material.map');
  assert.equal(row.uuid,'released');assert.equal(row.sourceUuid,'source-id');assert.equal(row.sourceLabel,'canopy');assert.equal(row.rawBytes,0);
  assert.equal(row.width,null);assert.equal(row.height,null);assert.equal(row.depth,null);assert.match(row.reference,/trees/);
  const readable=describeUnknownTexture({uuid:'known-dims',image:{width:128,height:64,depth:3,src:'/texture.png'},userData:{gfx2:true}});
  assert.equal(readable.width,128);assert.equal(readable.height,64);assert.equal(readable.depth,3);assert.equal(readable.sourceLabel,'/texture.png');assert.equal(readable.rawBytes,0);
  const opaque={uuid:'opaque',get image(){throw Error('not readable');},get source(){throw Error('not readable');}};
  assert.equal(describeUnknownTexture(opaque).width,null);assert.equal(describeUnknownTexture(opaque).sourceLabel,null);
});
test('XB10a actual count audit names each unknown texture once with its scene reference',async()=>{
  const {collectWindow,evaluateWindow}=await import('../tools/qa/gfx/xb10_perf_golden.mjs'),{textureBytes}=await import('../js/gfx/stats.js');
  const texture={isTexture:true,uuid:'missing-size',name:'released atlas',image:null,source:{uuid:'src',data:null}},material={map:texture,uniforms:{same:{value:texture}}};
  const bytes={texMiB:1,geoMiB:2,rtMiB:0,gfx2TexMiB:0,unknownTextures:1,pending:false,measuredAt:100};
  const h={scene:{isObject3D:true,name:'world',children:[{isObject3D:true,name:'tree canopy',children:[],material}]},tier:1,gpu:'test',renderer:{info:{programs:[]}},
    gfx:{stats:{window:()=>({n:60,callsP95:{main:10,total:15},trisP95:{total:100},programs:4,renderMP:.2,...bytes}),bytes:()=>bytes}},
    hooks:{on(_event,fn){let active=true;queueMicrotask(()=>{for(let i=0;i<60&&active;i++)fn();});return ()=>{active=false;};}}};
  const context=vm.createContext({__hp:h,performance:{now:()=>100},setTimeout,clearTimeout,setInterval,clearInterval,URLSearchParams,location:{search:'?qaProfile=T1'},imports:async name=>name.includes('stats')?{textureBytes}:{resolveProfile:()=>({profile:'T1',profileSource:'qaProfile'})}});
  const page={evaluate:async(fn,arg)=>{context.arg=arg;const source=fn.toString().replace(/import\((['"])(\/js\/[^'"]+)\1\)/g,(_,q,s)=>'imports('+JSON.stringify(s)+')');return vm.runInContext('('+source+')(arg)',context);}};
  const result=await collectWindow(page),audit=result.memoryAudit;
  assert.equal(result.completed,60);assert.equal(audit.unknownTextures,1);assert.equal(audit.unknownTextureCountMatches,true);assert.deepEqual(Array.from(audit.unknownTextureIds),['missing-size']);
  assert.equal(audit.unknownTextureDetails.length,1);const row=audit.unknownTextureDetails[0];
  assert.equal(row.uuid,'missing-size');assert.equal(row.name,'released atlas');assert.match(row.reference,/tree canopy.*material/);assert.equal(row.width,null);assert.equal(row.height,null);
  const checked=evaluateWindow('T1',result.w,result.bytes,{programs:4},{software:true,memoryAudit:audit});
  assert.equal(checked.rows.find(r=>r.key==='gpuMemMiB').status,'UNMEASURED');assert.equal(checked.rows.find(r=>r.key==='gfx2TexMiB').status,'UNMEASURED');
});
test('XB10a combined check contract rejects missing checks, invented successes and failed checks',async()=>{
  const {validateProbeChecks}=await import('../tools/qa/gfx/xb10_probe.mjs');
  const required=['singleLibrary','patch','exposure','solar'];
  const good={schema:'hp-xb10-probe-checks/1',checks:required.map(id=>({id,pass:true,evidence:{observed:true}}))};
  assert.equal(validateProbeChecks(good).valid,true);assert.equal(validateProbeChecks({...good,checks:good.checks.slice(1)}).valid,false);
  assert.equal(validateProbeChecks({...good,checks:good.checks.map(c=>({...c,pass:c.id!=='solar'}))}).valid,false);assert.equal(validateProbeChecks(null).valid,false);
  assert.equal(validateProbeChecks({...good,checks:[null]}).valid,false);
});
