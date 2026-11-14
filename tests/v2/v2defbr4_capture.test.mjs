await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {traceDraws,settleView,measureView,forceGcHeap,heapPair}=await import('../../tools/qa/v2defbr4_capture.mjs');

function glFixture(){
  let active=null;
  const handles=['main','shadow','post','unused'].map(id=>({id}));
  const angle={drawElementsInstancedANGLE(){}};
  const gl={CURRENT_PROGRAM:1,getParameter:()=>active,getExtension:()=>angle,
    useProgram(p){active=p;},drawArrays(){},drawElements(){},drawArraysInstanced(){},drawElementsInstanced(){}};
  const scene={},r={getContext:()=>gl,info:{programs:handles.map(p=>({program:p,cacheKey:p.id}))},
    shadowMap:{render(){gl.useProgram(handles[1]);gl.drawElementsInstanced();}},
    renderBufferDirect(camera,scene,geometry,material,object){gl.drawArrays();},
    render(s){
      if(s===scene){gl.useProgram(handles[0]);r.renderBufferDirect(null,s,{uuid:'geometry'},{name:'material',type:'MeshStandardMaterial'},{name:'landmark',isInstancedMesh:true,userData:{lodKey:'full'}});r.shadowMap.render();}
      else{gl.useProgram(handles[2]);gl.drawArraysInstanced();angle.drawElementsInstancedANGLE();}
    }};
  return {h:{renderer:r,scene},r,gl,angle,handles};
}

test('R4 programs count distinct USED main/shadow/post keys including native and ANGLE instancing; retain unused cache',()=>{
  const {h,r,gl,angle}=glFixture(),before=[gl.useProgram,gl.drawArrays,gl.drawElementsInstanced,angle.drawElementsInstancedANGLE,r.render,r.renderBufferDirect,r.shadowMap.render];
  const trace=traceDraws(h,{classify:()=> 'landmark'});
  try{
    r.render(h.scene);r.render({});const row=trace.export();
    assert.deepEqual(row.usedProgramKeys,['main','post','shadow']);assert.deepEqual(row.cachedProgramKeys,['main','post','shadow','unused']);
    assert.deepEqual(row.rawPassSets,{main:['main'],shadow:['shadow'],post:['post']});
    assert.equal(row.draws,4);assert.equal(row.attribution.find(r=>r.subsystem==='landmark').lod,'full');
    assert.ok(row.attribution.some(r=>r.kind==='drawElementsInstancedANGLE'&&r.instanced));
  }finally{trace.restore();trace.restore();}
  assert.deepEqual([gl.useProgram,gl.drawArrays,gl.drawElementsInstanced,angle.drawElementsInstancedANGLE,r.render,r.renderBufferDirect,r.shadowMap.render],before);
});

test('R4 unresolved program handles fail closed and hooks restore after draw errors',()=>{
  const {h,r,gl}=glFixture(),original=gl.drawArrays,render=r.render;
  const trace=traceDraws(h);
  try{gl.useProgram({unknown:true});gl.drawArrays();assert.throws(()=>trace.export(),/PROGRAM_KEY_UNRESOLVED/);}
  finally{trace.restore();}
  assert.equal(gl.drawArrays,original);assert.equal(r.render,render);
  gl.drawElements=()=>{throw Error('real draw error');};const trace2=traceDraws(h);
  try{assert.throws(()=>gl.drawElements(),/real draw error/);}finally{trace2.restore();}
});

function pageFixture(samples,{tier=1}={}){
  const log=[];let index=0,time=0,active=false,setupRemaining;
  const signature={horizon:{state:'ready',resident:64,pending:0},lod:{pairs:[{lite:'ready',far:true}],liteLoading:false},visible:[['mesh','lite',true]],cachedProgramKeys:['main','unused'],usedProgramKeys:['main'],rawPassSets:{main:['main'],shadow:[],post:[]}};
  const make=sample=>({ready:true,tier,gpu:'SwiftShader CPU',signature:{...structuredClone(signature),...sample},trace:{usedProgramKeys:['main'],cachedProgramKeys:['main','unused'],cachedPrograms:2}});
  const pg={async evaluate(fn){
    const source=String(fn);
    if(source.includes('traceSource')){log.push('install');active=true;return;}
    if(source.includes('?.restore')){log.push('restore');active=false;return;}
    if(source.includes('.tick()')){log.push('step');return;}
    if(source.includes('.trace.reset()')){log.push('reset');return;}
    if(source.includes('.snapshot()')){log.push('snapshot');const sample=samples[Math.min(index++,samples.length-1)];if(sample instanceof Error)throw sample;return make(sample);}
    if(source.includes('assetLodStats')){log.push('no-render signature');const {usedProgramKeys,rawPassSets,...readOnly}=signature;return structuredClone(readOnly);}
    throw Error('unexpected evaluate '+source);
  }};
  const options={tier,now:()=>time,wait:async ms=>{time+=ms;},setupView:async(_p,_v,{horizonTimeoutMs})=>{log.push('setup');setupRemaining=horizonTimeoutMs;time+=1800;},measure:async()=>{log.push('render');return {calls:3};}};
  return {pg,options,log,get active(){return active;},get setupRemaining(){return setupRemaining;}};
}
const view={id:'late'};

for(const change of ['horizon','lod','cachedProgramKeys','usedProgramKeys','visible'])test('R4 late '+change+' resets the three-render one-second stable window',async()=>{
  const earlier={horizon:{resident:0},lod:{pairs:[{lite:'pending'}]},cachedProgramKeys:['old'],usedProgramKeys:['old'],visible:[['mesh','full',true]]};
  const f=pageFixture([{}, {[change]:earlier[change]}, {}, {}, {}]);
  const result=await settleView(f.pg,view,f.options);
  assert.equal(result.observations.length,5);assert.equal(result.settled,true);assert.ok(result.settleMs>=3840);
  assert.equal(f.setupRemaining,88200);assert.equal(f.log.filter(x=>x==='render').length,5);
  assert.equal(f.log.at(-1),'restore');assert.equal(f.active,false);
});

test('R4 setup and renders share the 90s outer deadline; timeout never samples and restores',async()=>{
  const f=pageFixture([{}]);
  await assert.rejects(settleView(f.pg,view,{...f.options,timeoutMs:1000}),/UNSETTLED T1 late/);
  assert.equal(f.log.includes('render'),false);assert.equal(f.active,false);assert.equal(f.log.at(-1),'restore');
  const hanging=pageFixture([{}]);hanging.options.setupView=()=>new Promise(()=>{});
  await assert.rejects(settleView(hanging.pg,view,{...hanging.options,now:Date.now,timeoutMs:15}),/UNSETTLED/);assert.equal(hanging.active,false);
});

for(const error of ['HORIZON_ERROR','LANDMARK_ERROR','ASSET_LOD_ERROR','PROGRAM_KEY_UNRESOLVED'])test('R4 '+error+' is a failure with restored hooks',async()=>{
  const f=pageFixture([Error(error)]);await assert.rejects(settleView(f.pg,view,f.options),new RegExp(error));assert.equal(f.active,false);
});

test('R4 final signature change is UNSETTLED and cannot publish a measurement',async()=>{
  const f=pageFixture([{}, {}, {}, {usedProgramKeys:['late']}]);
  await assert.rejects(measureView(f.pg,view,f.options),/UNSETTLED/);
  assert.equal(f.log.filter(x=>x==='install').length,2);assert.equal(f.log.filter(x=>x==='restore').length,2);assert.equal(f.active,false);
});

for(const horizon of [{state:'absent',resident:0,pending:0},{state:'idle',enabled:false,resident:0,pending:0}])test('R4 absent/disabled horizon needs an explicit BASE expectation',async()=>{
  const f=pageFixture([{horizon}]);await assert.rejects(settleView(f.pg,view,f.options),/HORIZON_EXPECTATION/);assert.equal(f.active,false);
});

test('R4 T0 exports and restores draw hooks before GC, then rechecks without another render',async()=>{
  const f=pageFixture([{}],{tier:0});
  f.pg.context=()=>({async newCDPSession(){return {async send(method){assert.equal(f.active,false);f.log.push(method);return method==='Runtime.getHeapUsage'?{usedSize:123}:{};},async detach(){f.log.push('detach');}};}});
  const result=await measureView(f.pg,view,f.options);
  assert.equal(result.programs,1);assert.equal(result.cachedPrograms,2);assert.equal(result.heap,123);assert.equal(result.heapGc.signatureUnchanged,true);
  const lastRender=f.log.lastIndexOf('render'),firstGC=f.log.indexOf('HeapProfiler.collectGarbage');
  assert.ok(lastRender<firstGC);assert.equal(f.log.slice(firstGC).includes('render'),false);assert.equal(f.log.slice(firstGC).includes('install'),false);
  assert.equal(f.log.filter(x=>x==='restore').length,2);assert.equal(f.active,false);
});

function cdpFixture({fail,pre=100,post=50}={}){
  const log=[];let heap=0;
  return {log,cdp:{async send(method){log.push(method);if(method===fail)throw Error('CDP failure');if(method==='Runtime.getHeapUsage')return {usedSize:heap++?post:pre};return {};}}};
}
test('R4 CDP heap order is pre/enable/await-GC/post, then no-render signature recheck',async()=>{
  const f=cdpFixture();let time=0;
  const result=await forceGcHeap(null,{cdp:f.cdp,tier:0,gpu:'SwiftShader CPU',now:()=>++time,signature:{ready:1},readSignature:async()=>{f.log.push('signature without render');return {ready:1};}});
  assert.deepEqual(f.log,['Runtime.getHeapUsage','HeapProfiler.enable','HeapProfiler.collectGarbage','Runtime.getHeapUsage','signature without render']);
  assert.equal(result.preBytes,100);assert.equal(result.postBytes,50);assert.equal(result.acknowledged,true);assert.equal(result.tier,0);
});
test('R4 post-GC heap waits for the actual collection acknowledgement',async()=>{
  let release,reads=0;const gate=new Promise(resolve=>release=resolve);
  const cdp={async send(method){if(method==='HeapProfiler.collectGarbage')return gate;if(method==='Runtime.getHeapUsage'){reads++;return {usedSize:10};}return {};}};
  const pending=forceGcHeap(null,{cdp});await new Promise(resolve=>setImmediate(resolve));assert.equal(reads,1);
  release({});await pending;assert.equal(reads,2);
});
for(const ack of [undefined,null,0])test('R4 missing GC acknowledgement '+ack+' fails closed',async()=>{
  const cdp={async send(method){if(method==='HeapProfiler.collectGarbage')return ack;if(method==='Runtime.getHeapUsage')return {usedSize:10};return {};}};
  await assert.rejects(forceGcHeap(null,{cdp}),/T0_GC_UNAVAILABLE.*missing GC acknowledgement/);
});
for(const fail of ['Runtime.getHeapUsage','HeapProfiler.enable','HeapProfiler.collectGarbage'])test('R4 missing/failed '+fail+' rejects without performance.memory fallback',async()=>{
  const f=cdpFixture({fail});await assert.rejects(forceGcHeap(null,{cdp:f.cdp}),/T0_GC_UNAVAILABLE/);
});
for(const post of [NaN,Infinity,undefined,-1])test('R4 nonfinite/invalid post-GC heap '+post+' fails closed',async()=>{
  const f=cdpFixture({post:post===undefined?NaN:post});await assert.rejects(forceGcHeap(null,{cdp:f.cdp}),/T0_GC_UNAVAILABLE/);
});
test('R4 GC cannot accept a changed final signature and paired 64MiB is inclusive without noise',async()=>{
  const f=cdpFixture();await assert.rejects(forceGcHeap(null,{cdp:f.cdp,tier:0,signature:1,readSignature:async()=>2}),/UNSETTLED/);
  const limit=64*1024*1024;assert.equal(heapPair({postBytes:100+limit},{postBytes:100}).pass,true);
  assert.equal(heapPair({postBytes:101+limit},{postBytes:100}).pass,false);
  assert.throws(()=>heapPair({postBytes:null},{postBytes:100}),/T0_GC_UNAVAILABLE/);
});
