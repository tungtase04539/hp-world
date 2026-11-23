import {setupView,measure} from './gfx/diet_lib.mjs';

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const stable=value=>JSON.stringify(value);
const unsettled=(tier,view)=>Object.assign(Error(`UNSETTLED T${tier} ${view.id}`),{code:'UNSETTLED'});

// Keep the request recorder in entry while the native actor selection starts
// and installs its serial GLB requests. RAF is already paused by the adapter.
export async function settleEntryActors(page) {
  return page.evaluate(async () => {
    const h=window.__hp, game=window.__v2defGame, assets=await import('/js/assets.js');
    const start=performance.now();
    let previous, quietSince=start, samples=0, peakPending=0;
    while (performance.now()-start < 90000) {
      const r=h.renderer, composer=h.post.composer, render=r.render, compose=composer?.render;
      r.render=()=>{}; if(composer)composer.render=()=>{};
      try { window.__dietQA.step(); assets.pumpAssetUploads(8); }
      finally { r.render=render; if(composer)composer.render=compose; }
      const npc=h.npc4, pending=npc?.pendingTemplates??0;
      const actors=(npc?.actors??[]).filter(a=>a.lod&&a.lod!=='hidden')
        .map(a=>[a.id,a.lod,a.model?.visible===true,a.modelSourceKey??null]);
      const story=game.npcs.filter(n=>n.rig.group.visible).map(n=>n.npc80Record?.id??n.data.id);
      const state=JSON.stringify([actors,story,npc?.stats().modelLoads]);
      const storyReady=!game.npcs.npc80||game.npc80?.snapshot().status==='ready';
      const now=performance.now();
      samples++; peakPending=Math.max(peakPending,pending);
      if(pending||!storyReady||state!==previous)quietSince=now;
      if(now-quietSince>=1000)return {samples,ms:now-start,pending,peakPending,actors,story};
      previous=state;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    throw Error('NPC_ENTRY_UNSETTLED');
  });
}

// Also used by the Node fakes. Instrument only this context/renderer; preserve
// own descriptors so teardown restores inherited methods as well as values.
export function traceDraws(h,{classify=()=> 'unclassified'}={}){
  const r=h.renderer,gl=r.getContext(),undo=[],passes={main:new Set(),shadow:new Set(),post:new Set()},rows=new Map();
  let pass='main',owner=null,current=gl.getParameter(gl.CURRENT_PROGRAM),draws=0,unresolved=0,closed=false;
  const hook=(object,key,wrap)=>{
    if(typeof object?.[key]!=='function')return;
    const descriptor=Object.getOwnPropertyDescriptor(object,key),original=object[key];
    object[key]=wrap(original);
    undo.push(()=>{if(descriptor)Object.defineProperty(object,key,descriptor);else delete object[key];});
  };
  const note=kind=>{
    // A shader can compile during the draw immediately preceding this one.
    const program=r.info.programs.find(p=>p.program===current),key=program?.cacheKey;
    draws++;if(typeof key!=='string'||!key){unresolved++;return;}
    passes[pass].add(key);
    const material=owner?.material,object=owner?.object;
    const row={pass,key,kind,subsystem:object?classify(object):'post',object:object?.name??'',
      material:material?.name??'',materialType:material?.type??null,geometry:owner?.geometry?.uuid??null,
      lod:object?.userData?.lodKey??object?.parent?.userData?.lodKey??null,instanced:kind.includes('Instanced')||!!object?.isInstancedMesh};
    const id=JSON.stringify(row),old=rows.get(id)||{...row,draws:0};old.draws++;rows.set(id,old);
  };
  try{
    hook(gl,'useProgram',original=>function(program){current=program;return Reflect.apply(original,this,arguments);});
    for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements'])
      hook(gl,name,original=>function(){note(name);return Reflect.apply(original,this,arguments);});
    const angle=gl.getExtension?.('ANGLE_instanced_arrays');
    for(const name of ['drawArraysInstancedANGLE','drawElementsInstancedANGLE'])
      hook(angle,name,original=>function(){note(name);return Reflect.apply(original,this,arguments);});
    hook(r,'render',original=>function(scene){const previous=pass;pass=scene===h.scene?'main':'post';try{return Reflect.apply(original,this,arguments);}finally{pass=previous;}});
    hook(r.shadowMap,'render',original=>function(){const previous=pass;pass='shadow';try{return Reflect.apply(original,this,arguments);}finally{pass=previous;}});
    hook(r,'renderBufferDirect',original=>function(camera,scene,geometry,material,object){
      const previous=owner;owner={geometry,material,object};try{return Reflect.apply(original,this,arguments);}finally{owner=previous;}
    });
  }catch(error){for(const restore of undo.reverse())restore();throw error;}
  return {
    reset(){draws=0;unresolved=0;rows.clear();for(const keys of Object.values(passes))keys.clear();},
    export(){
      if(unresolved)throw Error('PROGRAM_KEY_UNRESOLVED '+unresolved);
      if(!draws)throw Error('DRAW_TRACE_EMPTY');
      const rawPassSets=Object.fromEntries(Object.entries(passes).map(([key,set])=>[key,[...set].sort()]));
      return {draws,rawPassSets,usedProgramKeys:[...new Set(Object.values(rawPassSets).flat())].sort(),
        cachedProgramKeys:r.info.programs.map(p=>p.cacheKey).sort(),cachedPrograms:r.info.programs.length,attribution:[...rows.values()]};
    },
    restore(){if(closed)return;closed=true;for(const restore of undo.reverse())restore();},
  };
}

// Self-contained browser installer: no closure over Node/module state survives
// Playwright serialization. The function source is supplied explicitly below.
async function installPageTrace({traceSource}){
  if(window.__v2defbr4Capture)throw Error('CAPTURE_ALREADY_INSTALLED');
  const assets=await import('/js/assets.js');
  const {pendingShopSigns}=await import('/js/shopsign_readiness.js');
  const {classifier}=await import('/tools/qa/gfx/diet_classify.mjs');
  const h=window.__hp,trace=(0,eval)('('+traceSource+')')(h,{classify:classifier(h)});
  function snapshot(){
    const lm=h.world.lmProc,lod=assets.assetLodStats(),horizon=h.horizonCity?.stats?.();
    if(lm?.error||lm?.cache?.errors)throw Error('LANDMARK_ERROR '+(lm.error??lm.cache.errors));
    if(horizon?.state==='error'||horizon?.error||horizon?.errors?.length)throw Error('HORIZON_ERROR '+JSON.stringify(horizon));
    if(lod.pairs.some(p=>p.lite==='failed'))throw Error('ASSET_LOD_ERROR');
    const visible=[];
    function visit(object,parentVisible){
      const shown=parentVisible&&object.visible!==false;
      if(object.geometry)visible.push([object.uuid,object.geometry.uuid,shown,object.layers?.mask,
        object.isInstancedMesh?object.count:null,object.userData?.lodKey??null,
        object.geometry.index?.count??null,object.geometry.attributes?.position?.count??null,
        object.geometry.drawRange?.start??0,object.geometry.drawRange?.count??null]);
      for(const child of object.children??[])visit(child,shown);
    }
    visit(h.scene,true);visible.sort((a,b)=>a[0].localeCompare(b[0]));
    const exported=trace.export();
    const ready=!pendingShopSigns(h.world.shopSignAtlas?.stats)&&!h.npc4?.pendingTemplates&&
      (!lm||lm.complete===true&&lm.pending===0)&&!assets.assetsBusy()&&!lod.liteLoading&&
      !lod.pairs.some(p=>p.lite==='pending'||p.lite==='loading')&&
      (!h.horizonCity||horizon?.enabled===false||h.horizonCity.ready&&horizon?.pending===0);
    return {ready,tier:h.tier,gpu:h.gpu,
      signature:{horizon:h.horizonCity?{state:horizon.state,enabled:horizon.enabled,ready:h.horizonCity.ready,
        resident:horizon.resident,pending:horizon.pending}: {state:'absent',resident:0,pending:0},
        landmarks:lm?{complete:lm.complete,pending:lm.pending}:null,assetsBusy:assets.assetsBusy(),lod,visible,
        cachedProgramKeys:exported.cachedProgramKeys,usedProgramKeys:exported.usedProgramKeys,rawPassSets:exported.rawPassSets},trace:exported};
  }
  window.__v2defbr4Capture={trace,snapshot,tick(){
    assets.pumpAssetUploads(8);
    const camera=h._aerialCam||h.camera;h.horizonCity?.update(camera,h.dayNight.night,.5);
    window.__dietQA.step();h.player.group.visible=false;assets.pumpAssetUploads(8);
  },restore(){trace.restore();delete window.__v2defbr4Capture;}};
}

function budget(options,view){
  const now=options.now??Date.now,start=now(),end=options.deadline??start+(options.timeoutMs??90000);
  return {now,start,end,remaining:()=>Math.max(0,end-now()),error:()=>unsettled(options.tier??'?',view)};
}
async function bounded(operation,b){
  if(!b.remaining())throw b.error();let timer;
  try{return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{timer=setTimeout(()=>reject(b.error()),b.remaining());})]);}
  finally{clearTimeout(timer);}
}
async function installed(pg,body,b){
  try{
    await bounded(()=>pg.evaluate(installPageTrace,{traceSource:traceDraws.toString()}),b);
    return await body();
  }finally{
    // Queued restoration is sent even after a timed-out browser operation.
    let timer;
    try{await Promise.race([pg.evaluate(()=>window.__v2defbr4Capture?.restore()),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('CAPTURE_RESTORE_TIMEOUT')),5000);})]);}
    finally{clearTimeout(timer);}
  }
}

export async function settleView(pg,view,options={}){
  const b=budget(options,view),render=options.measure??measure,wait=options.wait??delay;
  const setup=options.setupView??(async(page,camera,settings)=>{
    await setupView(page,camera,settings);
    const signs=await page.evaluate(async ms=>{
      const {drainCameraSigns}=await import('/js/shopsign_readiness.js');
      const h=window.__hp,atlas=h.world.shopSignAtlas,start=performance.now();
      const before=atlas?.mesh.count??0,ready=await drainCameraSigns(h,ms);
      return {ready,ms:performance.now()-start,before,after:atlas?.mesh.count??0,
        pending:atlas?.stats.pending??0,required:atlas?.stats.required??0,resident:atlas?.stats.resident??0};
    },b.remaining());
    if(!signs.ready)throw b.error();
    return {signs};
  });
  return installed(pg,async()=>{
    const setupResult=await bounded(()=>setup(pg,view,{horizonTimeoutMs:Math.max(1,b.remaining()-1800)}),b);
    let previous=null,firstAt=0,count=0;const observations=[];
    for(;;){
      await bounded(()=>pg.evaluate(()=>{window.__v2defbr4Capture.tick();window.__v2defbr4Capture.trace.reset();}),b);
      await bounded(()=>render(pg,true),b);
      const sample=await bounded(()=>pg.evaluate(()=>window.__v2defbr4Capture.snapshot()),b),at=b.now();
      const horizon=sample.signature.horizon,expected=options.expectedHorizon??'enabled';
      if(expected==='enabled'&&(horizon.state==='absent'||horizon.enabled===false)||
        expected==='absent'&&horizon.state!=='absent'||expected==='disabled'&&horizon.enabled!==false)
        throw Error('HORIZON_EXPECTATION '+expected);
      const signature=stable(sample.signature);observations.push({at,ready:sample.ready,signature:sample.signature});
      if(!sample.ready||signature!==previous){count=sample.ready?1:0;firstAt=at;previous=signature;}else count++;
      if(sample.ready&&count>=3&&at-firstAt>=1000){
        return {settled:true,signs:setupResult?.signs,signature:sample.signature,trace:sample.trace,tier:sample.tier,gpu:sample.gpu,
          horizon:{...sample.signature.horizon,settled:true,waitMs:at-b.start},observations,settleMs:at-b.start,deadline:b.end};
      }
      await bounded(()=>wait(Math.min(510,b.remaining())),b);
    }
  },b);
}

export async function forceGcHeap(pg,{tier,gpu,view='unknown',signature,readSignature,cdp,now=Date.now}={}){
  let session=cdp,owned=false;const commands=[],started=now();
  try{
    if(!session){session=await pg.context().newCDPSession(pg);owned=true;}
    const send=async method=>{commands.push(method);return session.send(method);};
    const pre=await send('Runtime.getHeapUsage');
    await send('HeapProfiler.enable');
    const ack=await send('HeapProfiler.collectGarbage'),gcAt=now();
    if(!ack||typeof ack!=='object'||Array.isArray(ack))throw Error('missing GC acknowledgement');
    const post=await send('Runtime.getHeapUsage');
    if(!Number.isFinite(pre.usedSize)||!Number.isFinite(post.usedSize)||pre.usedSize<0||post.usedSize<0)throw Error('nonfinite heap');
    const after=readSignature?await readSignature():undefined;
    if(signature!==undefined&&stable(after)!==stable(signature))throw Object.assign(Error('UNSETTLED T'+tier+' '+view+' (after GC)'),{code:'UNSETTLED'});
    return {preBytes:pre.usedSize,postBytes:post.usedSize,usedSize:post.usedSize,preUsage:pre,postUsage:post,tier,gpu,
      method:'HeapProfiler.collectGarbage',ack,acknowledged:true,gcAt,elapsedMs:now()-started,commands,signatureUnchanged:true};
  }catch(error){
    if(error.code==='UNSETTLED')throw error;
    throw Object.assign(Error('T0_GC_UNAVAILABLE: '+error.message),{code:'T0_GC_UNAVAILABLE',cause:error,commands});
  }finally{if(owned)await session?.detach();}
}

// No averaging or best-of retries: callers may repeat only an UNSETTLED boot,
// and must archive both attempts. Heap is sampled after exporting/removing all
// instrumentation and before the caller takes screenshots or shader sources.
export async function measureView(pg,view,options={}){
  const b=budget(options,view),render=options.measure??measure;
  const settled=await settleView(pg,view,{...options,deadline:b.end});
  let metrics,final;
  await installed(pg,async()=>{
    await bounded(()=>pg.evaluate(()=>window.__v2defbr4Capture.trace.reset()),b);
    metrics=await bounded(()=>render(pg,true),b);
    final=await bounded(()=>pg.evaluate(()=>window.__v2defbr4Capture.snapshot()),b);
    if(!final.ready||stable(final.signature)!==stable(settled.signature))throw b.error();
  },b);
  // The no-render inventory validates residency/geometry/cache after GC,
  // with every draw and renderer hook already removed.
  const readSignature=()=>pg.evaluate(async()=>{
    const h=window.__hp,assets=await import('/js/assets.js'),lm=h.world.lmProc,hs=h.horizonCity?.stats?.(),visible=[];
    if(lm?.error||lm?.cache?.errors||hs?.state==='error'||hs?.error||hs?.errors?.length)throw Error('RESIDENCY_ERROR_AFTER_GC');
    function visit(o,parent){const shown=parent&&o.visible!==false;if(o.geometry)visible.push([o.uuid,o.geometry.uuid,shown,o.layers?.mask,o.isInstancedMesh?o.count:null,o.userData?.lodKey??null,o.geometry.index?.count??null,o.geometry.attributes?.position?.count??null,o.geometry.drawRange?.start??0,o.geometry.drawRange?.count??null]);for(const c of o.children??[])visit(c,shown);}
    visit(h.scene,true);visible.sort((a,b)=>a[0].localeCompare(b[0]));
    return {horizon:h.horizonCity?{state:hs.state,enabled:hs.enabled,ready:h.horizonCity.ready,resident:hs.resident,pending:hs.pending}:{state:'absent',resident:0,pending:0},
      landmarks:lm?{complete:lm.complete,pending:lm.pending}:null,assetsBusy:assets.assetsBusy(),lod:assets.assetLodStats(),visible,cachedProgramKeys:h.renderer.info.programs.map(p=>p.cacheKey).sort()};
  });
  const {usedProgramKeys,rawPassSets,...readOnlySignature}=final.signature;
  const heapGc=final.tier===0?await bounded(()=>forceGcHeap(pg,{tier:final.tier,gpu:final.gpu,view:view.id,signature:readOnlySignature,readSignature}),b):null;
  return {...metrics,programs:final.trace.usedProgramKeys.length,programCacheKeys:final.trace.usedProgramKeys,
    cachedPrograms:final.trace.cachedPrograms,cachedProgramKeys:final.trace.cachedProgramKeys,
    usedProgramKeys:final.trace.usedProgramKeys,drawTrace:final.trace,residency:settled,heapGc,
    heap:heapGc?.postBytes??null,tier:final.tier,gpu:final.gpu};
}

export function heapPair(on,off){
  if(!Number.isFinite(on?.postBytes)||!Number.isFinite(off?.postBytes))throw Error('T0_GC_UNAVAILABLE');
  const delta=on.postBytes-off.postBytes,limit=64*1024*1024;
  return {onBytes:on.postBytes,offBytes:off.postBytes,deltaBytes:delta,limitBytes:limit,pass:delta<=limit};
}
