/** Opt-in WebGL2 statistics; no work, subscriptions or renderer mutation before start().
 * window(ms): n, frameP50/P95/P99/Min, cpuFrameP50/P95, cpuRenderP95,
 * gpuP50/P95 (null without a valid timer result), callsP95/trisP95 {main,shadow,post,other,total},
 * programs, renderScale (dynres scale), pixelRatio, effectivePixelRatio, renderMP,
 * droppedFrames, skippedByCap (estimated), hostStalls, longTasks, cap, refreshHz.
 * X0d may consume this fixed-ring window. A window allocates only when requested;
 * frameBegin/render/rendered reuse storage. No GPU estimate from frame or CPU time.
 * r160 resets info AFTER shadows: with autoReset=true its final counters already exclude
 * shadows; with autoReset=false subtract the measured shadow delta from the enclosing delta.
 * bytes() advances a bounded cooperative slice (32 small operations, 0.1ms target), returns the last complete scan plus pending.
 * Scans start no more often than every 5s. MiB are allocation estimates, not driver memory.
 */
import { beginSplit, tagRoots } from './subsys.js';
const MIB=1048576;
const FORMATS = new Map([
  [33776,[4,4,8]],[33777,[4,4,8]],[33778,[4,4,16]],[33779,[4,4,16]], // BC1/2/3
  [36196,[4,4,8]],[37492,[4,4,8]],[37493,[4,4,8]],[37494,[4,4,8]],[37495,[4,4,8]],
  [37496,[4,4,16]],[37497,[4,4,16]], // ETC2 RGBA
  [37488,[4,4,8]],[37489,[4,4,8]],[37490,[4,4,16]],[37491,[4,4,16]], // EAC R/RG
  [36492,[4,4,16]],[36493,[4,4,16]],[36494,[4,4,16]],[36495,[4,4,16]], // BC7/6
  [36283,[4,4,8]],[36284,[4,4,8]],[36285,[4,4,16]],[36286,[4,4,16]], // BC4/5
]);
[[4,4],[5,4],[5,5],[6,5],[6,6],[8,5],[8,6],[8,8],[10,5],[10,6],[10,8],[10,10],[12,10],[12,12]].forEach(([w,h],i)=>{FORMATS.set(37808+i,[w,h,16]);FORMATS.set(37840+i,[w,h,16]);});
const CHANNELS=Object.freeze({1021:1,1022:3,1023:4,1024:1,1025:2,1026:1,1027:1,1028:1,1029:1,1030:2,1031:2,1032:3,1033:4});
function depthBpp(stencil,type) {
  // WebGLTextures.getInternalDepthFormat: DEPTH32F_STENCIL8 uses eight bytes;
  // stencil otherwise uses DEPTH24_STENCIL8, including the ushort fallback.
  return stencil?(type===1015?8:4):type===1012?2:4;
}
function bpp(t) {
  const type=t.type;
  if(t.format===1026||t.format===1027)return depthBpp(t.format===1027,type);
  if(type===1017||type===1018||type===1019)return 2;
  if(type===1020||type===35902)return 4;
  const width=type===1011||type===1012||type===1016?2:type===1013||type===1014||type===1015?4:1;
  return (CHANNELS[t.format]??4)*width;
}
export function textureBytes(t) {
  if(!t)return 0;
  const image=t.image || t.source?.data;
  if(t.isCompressedTexture && t.mipmaps?.length) {
    let bytes=0;for(const mip of t.mipmaps)bytes+=mip.data?.byteLength||0;
    if(bytes)return bytes;
  }
  if(t.isCubeTexture && Array.isArray(image)) {
    let bytes=0;
    for(const face of image)bytes+=textureBytes({...t,isCubeTexture:false,image:face?.image||face,mipmaps:face?.mipmaps||[],generateMipmaps:t.generateMipmaps});
    return bytes;
  }
  const w=image?.width??t.userData?.width??0,h=image?.height??t.userData?.height??0,depth=image?.depth??1;
  const block=FORMATS.get(t.format);
  const valid=[w,h,depth].every(n=>Number.isSafeInteger(n)&&n>=0);
  let bytes=valid?(block?Math.ceil(w/block[0])*Math.ceil(h/block[1])*block[2]*depth:w*h*depth*bpp(t)):0;
  if(t.mipmaps?.length && !t.generateMipmaps) {
    let exact=0;for(const mip of t.mipmaps)exact+=mip.data?.byteLength||0;if(exact)return exact;
  }
  if(t.generateMipmaps)bytes*=4/3;
  return Number.isFinite(bytes)?bytes:0;
}
// Extents belong to a scan's identity Set. Keep metadata private so callers see
// only allocation identities, and release it when the Set/buffers are released.
const externalExtents=new WeakMap();
function attributeBytes(a,seen) {
  const data=a?.isInterleavedBufferAttribute?a.data:a;
  if(!data)return 0;
  if(data.isGLBufferAttribute) {
    const key=data.buffer,{count,itemSize,elementSize}=data;
    if(!key||(typeof key!=='object'&&typeof key!=='function')||
      !Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(itemSize)||itemSize<=0||
      !Number.isSafeInteger(elementSize)||elementSize<=0)return 0;
    const bytes=count*itemSize*elementSize;
    if(!Number.isSafeInteger(bytes))return 0;
    let extents=externalExtents.get(seen);
    // A preseeded allocation identity is already accounted for by the caller.
    if(seen.has(key)&&!extents?.has(key))return 0;
    if(!extents){extents=new WeakMap();externalExtents.set(seen,extents);}
    const previous=seen.has(key)?extents.get(key):0;
    seen.add(key);extents.set(key,Math.max(previous,bytes));
    return Math.max(0,bytes-previous);
  }
  // WebGL upload identity is BufferAttribute / InterleavedBuffer, not its CPU ArrayBuffer.
  if(seen.has(data))return 0;seen.add(data);
  const bytes=data.array?.byteLength??0;
  return Number.isSafeInteger(bytes)&&bytes>=0?bytes:0;
}
export function geometryBytes(g, seen = new Set()) {
  let bytes=0;
  function add(a) {bytes+=attributeBytes(a,seen);}
  for(const a of Object.values(g.attributes||{}))add(a);add(g.index);
  for(const list of Object.values(g.morphAttributes||{}))for(const a of list)add(a);
  return bytes;
}
export function targetBytes(rt) {
  const textures=rt.textures || (Array.isArray(rt.texture)?rt.texture:[rt.texture]);
  const faces=rt.isWebGLCubeRenderTarget?6:1,depth=rt.depth??1;
  if(![rt.width,rt.height,depth,rt.samples??0].every(n=>Number.isSafeInteger(n)&&n>=0))return 0;
  let color=0;for(const t of textures) if(t)color+=rt.width*rt.height*depth*bpp(t)*faces;
  const depthB=rt.depthBuffer===false?0:rt.width*rt.height*depth*depthBpp(rt.stencilBuffer||rt.depthTexture?.format===1027,rt.depthTexture?.type)*faces;
  // Resolved attachment plus multisample storage; no multisample texture is sampled.
  const bytes=(color+depthB)*(1+(rt.samples||0));
  return Number.isFinite(bytes)?bytes:0;
}
function memoryScanner(scene,hp) {
  const seen=new Set(),buffers=new Set(),attachments=new Set(),textures=new Map();
  const stack=[scene,hp?.post?.composer?.readBuffer,hp?.post?.composer?.writeBuffer,hp?.post?.scenePass];
  let tex=0,geo=0,rt=0,gfx=0,unknown=0,iterator=null;
  // One small operation per step, no generator result allocations. Arrays are traversed
  // through cursors; a scene with thousands of children never pushes them in one operation.
  function step() {
    if(stack.length){
      const o=stack.pop();
      if(!o||typeof o!=='object'||seen.has(o))return false;
      if(o.cursor){const v=o.values[o.index++];if(o.index<o.values.length)stack.push(o);stack.push(v);return false;}
      seen.add(o);
      if(o.isTexture){const n=textureBytes(o);textures.set(o,n);if(!n)unknown++;return false;}
      if(o.isBufferGeometry){geo+=geometryBytes(o,buffers);return false;}
      if(o.isGLBufferAttribute||o.isBufferAttribute||o.isInterleavedBuffer||o.isInterleavedBufferAttribute){geo+=attributeBytes(o,buffers);return false;}
      if(o.isWebGLRenderTarget||o.isRenderTarget){rt+=targetBytes(o);for(const t of o.textures||(Array.isArray(o.texture)?o.texture:[o.texture]))if(t)attachments.add(t);if(o.depthTexture)attachments.add(o.depthTexture);return false;}
      if(ArrayBuffer.isView(o)||o instanceof ArrayBuffer)return false;
      if(Array.isArray(o)){if(o.length)stack.push({cursor:true,values:o,index:0});return false;}
      if(o.isObject3D){stack.push(o.children,o.material,o.geometry,o.instanceMatrix,o.instanceColor,o.skeleton?.boneTexture,o.shadow?.map,o.shadow?.mapPass,o.background,o.environment);return false;}
      const values=[];
      for(const k in o){if(k==='parent'||k==='renderer'||k==='scene'||k==='camera'||k==='userData')continue;const v=o[k];if(v&&typeof v==='object')values.push(v);}
      if(values.length)stack.push({cursor:true,values,index:0});return false;
    }
    if(!iterator)iterator=textures.keys();
    const next=iterator.next();if(next.done)return true;
    const t=next.value,n=textures.get(t);if(!attachments.has(t)){tex+=n;if(t.userData?.gfx2)gfx+=n;}return false;
  }
  return {step,result:()=>({texMiB:tex/MIB,geoMiB:geo/MIB,rtMiB:rt/MIB,gfx2TexMiB:gfx/MIB,unknownTextures:unknown})};
}
const KEYS=['at','id','frameMs','cpuFrameMs','cpuRenderMs','gpuMs','programs','renderScale','pixelRatio','renderMP','hostStalls','longTasks','droppedFrames','skippedByCap','cm','cs','cp','co','ct','tm','ts','tp','to','tt'];
export function createStats({renderer,scene,hooks,now=()=>performance.now()}) {
  let active=false,rows=null,capacity=4096,head=0,count=0,sequence=0,bufferAllocations=0;
  let frameOpen=false,phase=false,startAt=0,renderAt=0,stamp=0,lastStamp=null,minGap=Infinity;
  let dropped=0,skippedByCap=0,longTasks=0,hostStalls=0,unsubscribeFrame,unsubscribeRendered,observer;
  let originalRender,originalShadow,splitEnabled=false,splitFrame=null,lastSplitAt=-Infinity,lastSplit=null;
  let gl=null,ext=null,queries=null,currentQuery=null,gpuTimer='none',cap=null,getCap=null;
  let rafHandle=null,rafPrevious=null,refreshGap=Infinity,lastBeginStamp=null;
  const calls={main:0,shadow:0,post:0,other:0,total:0},tris={main:0,shadow:0,post:0,other:0,total:0};
  const size={x:0,y:0,set(x,y){this.x=x;this.y=y;return this;},floor(){this.x=Math.floor(this.x);this.y=Math.floor(this.y);return this;}};
  let memory={texMiB:0,geoMiB:0,rtMiB:0,gfx2TexMiB:0,unknownTextures:0,measuredAt:null,pending:false},scan=null,scanAt=-Infinity;
  const hp=()=>globalThis.window?.__hp;
  function observeRaf(ts) {
    if(!active)return;
    if(rafPrevious!==null){const gap=ts-rafPrevious;if(gap>0&&gap<100)refreshGap=Math.min(refreshGap,gap);}
    rafPrevious=ts;
    // animate schedules its next callback before this observer. Thus a timestamp with
    // no frameBegin is a frame skipped by the cap/context gate, not a fabricated render.
    if(lastBeginStamp!==ts)skippedByCap++;
    rafHandle=globalThis.requestAnimationFrame(observeRaf);
  }
  const currentCap=()=>getCap?.()??cap??(Number.isFinite(minGap)?Math.round(1000/minGap):null);
  const refresh=()=>Number.isFinite(refreshGap)?1000/refreshGap:Number.isFinite(minGap)?1000/minGap:null;
  const refreshSource=()=>Number.isFinite(refreshGap)?'raf-estimate':'rendered-frame-estimate';
  function endQuery(discard=false) {
    if(!currentQuery)return;
    gl.endQuery(ext.TIME_ELAPSED_EXT);currentQuery.busy=true;currentQuery.id=discard?-1:sequence;currentQuery=null;
  }
  function pollQueries() {
    if(!ext)return;
    const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
    for(let i=0;i<queries.length;i++) {
      const q=queries[i];if(!q.busy)continue;
      if(disjoint)q.id=-1;
      if(!gl.getQueryParameter(q.query,gl.QUERY_RESULT_AVAILABLE))continue;
      if(q.id>=0&&!disjoint){const slot=q.id%capacity;if(rows.id[slot]===q.id)rows.gpuMs[slot]=gl.getQueryParameter(q.query,gl.QUERY_RESULT)/1e6;}
      q.busy=false;
    }
  }
  function frameHook(){if(frameOpen){phase=true;renderAt=now();
    // Patch after updates: streamed/created meshes now exist, and no callback patches remain
    // during simulation or between samples.
    if(splitEnabled && renderAt-lastSplitAt>=1000){tagRoots(scene,hp());splitFrame=beginSplit(scene,renderer);lastSplitAt=renderAt;}
  }}
  function rendered() {
    if(!active||!frameOpen)return;
    const end=now();endQuery();
    const gap=lastStamp===null?NaN:Math.max(0,stamp-lastStamp);
    if(gap>0&&gap<100)minGap=Math.min(minGap,gap);
    if(gap>100)hostStalls++;
    lastStamp=stamp;
    if(splitFrame){lastSplit={at:end,frameId:sequence,subsystems:splitFrame.finish()};splitFrame=null;}
    const i=head;
    rows.at[i]=end;rows.id[i]=sequence;rows.frameMs[i]=gap;rows.cpuFrameMs[i]=end-startAt;rows.cpuRenderMs[i]=phase?end-renderAt:NaN;rows.gpuMs[i]=NaN;
    rows.programs[i]=renderer.info.programs?.length||0;
    rows.renderScale[i]=hp()?.gfx?.dynres?.scale??1;rows.pixelRatio[i]=renderer.getPixelRatio?.()??1;
    renderer.getDrawingBufferSize?.(size);rows.renderMP[i]=size.x*size.y/1e6;
    rows.hostStalls[i]=hostStalls;rows.longTasks[i]=longTasks;rows.droppedFrames[i]=dropped;rows.skippedByCap[i]=skippedByCap;
    rows.cm[i]=calls.main;rows.cs[i]=calls.shadow;rows.cp[i]=calls.post;rows.co[i]=calls.other;rows.ct[i]=calls.total;
    rows.tm[i]=tris.main;rows.ts[i]=tris.shadow;rows.tp[i]=tris.post;rows.to[i]=tris.other;rows.tt[i]=tris.total;
    head=(head+1)%capacity;count=Math.min(count+1,capacity);sequence++;frameOpen=false;phase=false;
  }
  function wrappedShadow() {
    if(!frameOpen)return originalShadow.apply(this,arguments);
    const c=renderer.info.render.calls,t=renderer.info.render.triangles;
    try{return originalShadow.apply(this,arguments);}finally{
      const dc=Math.max(0,renderer.info.render.calls-c),dt=Math.max(0,renderer.info.render.triangles-t);
      calls.shadow+=dc;tris.shadow+=dt;calls.total+=dc;tris.total+=dt;
    }
  }
  function wrappedRender(s) {
    if(!frameOpen)return originalRender.apply(this,arguments);
    const c=renderer.info.render.calls,t=renderer.info.render.triangles,sc=calls.shadow,st=tris.shadow;
    try{return originalRender.apply(this,arguments);}finally{
      const info=renderer.info.render;
      const dc=Math.max(0,info.calls-(renderer.info.autoReset?0:c+calls.shadow-sc));
      const dt=Math.max(0,info.triangles-(renderer.info.autoReset?0:t+tris.shadow-st));
      const kind=s===scene?'main':phase?'post':'other';
      calls[kind]+=dc;tris[kind]+=dt;calls.total+=dc;tris.total+=dt;
    }
  }
  function start(opts={}) {
    if(active)return api;
    capacity=Math.max(32,Math.min(131072,opts.capacity||capacity));
    rows={};for(const key of KEYS){rows[key]=new Float64Array(capacity);bufferAllocations++;}rows.id.fill(-1);
    head=0;count=0;sequence=0;lastStamp=null;minGap=Infinity;dropped=0;hostStalls=0;longTasks=0;skippedByCap=0;lastSplit=null;
    cap=typeof opts.cap==='number'?opts.cap:hp()?.frameCap??null;getCap=typeof opts.cap==='function'?opts.cap:null;
    rafPrevious=null;refreshGap=Infinity;lastBeginStamp=null;gpuTimer='none';
    originalRender=renderer.render;originalShadow=renderer.shadowMap.render;
    renderer.render=wrappedRender;renderer.shadowMap.render=wrappedShadow;active=true;
    unsubscribeFrame=hooks.on('frame',frameHook);unsubscribeRendered=hooks.on('rendered',rendered);
    if(typeof globalThis.requestAnimationFrame==='function')rafHandle=globalThis.requestAnimationFrame(observeRaf);
    try {
      gl=renderer.getContext();ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if(ext){
        queries=[];
        for(let i=0;i<4;i++){const query=gl.createQuery();if(!query)throw new Error('GPU query allocation unavailable');queries.push({query,busy:false,id:-1});}
        gpuTimer='webgl2';
      }
    }catch{if(queries)for(const q of queries)gl.deleteQuery(q.query);queries=null;ext=null;gpuTimer='none';}
    try{if(typeof PerformanceObserver!=='undefined'){observer=new PerformanceObserver(list=>{longTasks+=list.getEntries().length;});observer.observe({type:'longtask',buffered:false});}}catch{observer=null;}
    return api;
  }
  function stop() {
    if(!active)return;
    if(frameOpen){dropped++;endQuery(true);}
    splitFrame?.finish();splitFrame=null;renderer.render=originalRender;renderer.shadowMap.render=originalShadow;
    unsubscribeFrame?.();unsubscribeRendered?.();observer?.disconnect();observer=null;
    if(rafHandle!==null)globalThis.cancelAnimationFrame?.(rafHandle);rafHandle=null;
    if(queries)for(const q of queries)gl.deleteQuery(q.query);
    queries=null;ext=null;active=false;frameOpen=false;phase=false;
  }
  function frameBegin(ts) {
    if(!active)return;
    const t=now();
    if(frameOpen){dropped++;endQuery(true);splitFrame?.finish();splitFrame=null;}
    pollQueries();
    startAt=t;stamp=Number.isFinite(ts)?ts:t;lastBeginStamp=stamp;renderAt=t;phase=false;frameOpen=true;
    calls.main=0;calls.shadow=0;calls.post=0;calls.other=0;calls.total=0;
    tris.main=0;tris.shadow=0;tris.post=0;tris.other=0;tris.total=0;
    if(ext && !gl.getParameter(ext.GPU_DISJOINT_EXT) && !gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)) {
      for(let i=0;i<queries.length;i++)if(!queries[i].busy){currentQuery=queries[i];gl.beginQuery(ext.TIME_ELAPSED_EXT,currentQuery.query);break;}
    }
  }
  function sample(frameId) {
    if(!count)return null;
    const i=frameId===undefined?(head+capacity-1)%capacity:frameId%capacity;
    if(frameId!==undefined&&rows.id[i]!==frameId)return null;
    const read=k=>Number.isFinite(rows[k][i])?rows[k][i]:null;
    return {id:rows.id[i],at:read('at'),frameMs:read('frameMs'),cpuFrameMs:read('cpuFrameMs'),cpuRenderMs:read('cpuRenderMs'),gpuMs:read('gpuMs'),gpuTimer,
      calls:{main:read('cm'),shadow:read('cs'),post:read('cp'),other:read('co'),total:read('ct')},tris:{main:read('tm'),shadow:read('ts'),post:read('tp'),other:read('to'),total:read('tt')},
      programs:read('programs'),renderScale:read('renderScale'),pixelRatio:read('pixelRatio'),effectivePixelRatio:read('renderScale')*read('pixelRatio'),renderMP:read('renderMP'),
      cap:currentCap(),refreshHz:refresh(),refreshSource:refreshSource(),droppedFrames:dropped+skippedByCap,skippedByCap,hostStalls,longTasks,
      ...(lastSplit?.frameId===rows.id[i]?{subsystems:lastSplit.subsystems}:{})};
  }
  function windowStats(ms=2000) {
    pollQueries();
    const cutoff=now()-ms,indices=[];
    for(let j=0;j<count;j++){const i=(head-1-j+capacity)%capacity;if(rows.at[i]<cutoff)break;indices.push(i);}
    const values=key=>indices.map(i=>rows[key][i]).filter(Number.isFinite).sort((a,b)=>a-b);
    const percentile=(v,p)=>v.length?v[Math.max(0,Math.ceil(p*v.length)-1)]:null;
    const p=(key,q=.95)=>percentile(values(key),q),f=values('frameMs'),s=sample();
    const sums=(prefix)=>({main:p(prefix+'m'),shadow:p(prefix+'s'),post:p(prefix+'p'),other:p(prefix+'o'),total:p(prefix+'t')});
    return {n:indices.length,frameP50:percentile(f,.5),frameP95:percentile(f,.95),frameP99:percentile(f,.99),frameMin:percentile(f,0),
      cpuFrameP50:p('cpuFrameMs',.5),cpuFrameP95:p('cpuFrameMs'),cpuRenderP95:p('cpuRenderMs'),gpuP50:p('gpuMs',.5),gpuP95:p('gpuMs'),gpuTimer,callsP95:sums('c'),trisP95:sums('t'),
      programs:s?.programs??0,renderScale:s?.renderScale??1,pixelRatio:s?.pixelRatio??1,effectivePixelRatio:s?.effectivePixelRatio??1,renderMP:s?.renderMP??0,
      droppedFrames:dropped+skippedByCap,skippedByCap,hostStalls:indices.filter(i=>rows.frameMs[i]>100).length,longTasks,cap:s?.cap??cap,refreshHz:s?.refreshHz??null,refreshSource:refreshSource(),
      ...memory,...(lastSplit && lastSplit.at>=cutoff?{subsystems:lastSplit.subsystems,splitFrameId:lastSplit.frameId}:{})};
  }
  function bytes() {
    const t=now();
    if(!scan && t-scanAt>=5000){scan=memoryScanner(scene,hp());scanAt=t;memory={...memory,pending:true};}
    if(scan){let operations=0;do{if(scan.step()){memory={...scan.result(),pending:false,measuredAt:now()};scan=null;break;}}while(++operations<32 && now()-t<.1);}
    return memory;
  }
  const api={start,stop,get active(){return active;},frameBegin,sample,window:windowStats,bytes,
    split(on){splitEnabled=!!on;if(!on&&splitFrame){splitFrame.finish();splitFrame=null;}return splitEnabled;},
    diagnostics(){return {bufferAllocations,capacity,count,sequence,hookSubscriptions:active?2:0,lastSplit};}};
  return api;
}
