#!/usr/bin/env node
/** CPU evidence probe; one browser, sequential contexts. No performance verdict in the box. */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {makePlan,parseArgs,virtualClockInit,startServer} from './golden.mjs';
import {canvasScreenshot} from './clip.mjs';
import {comparePng,decodePng,pixelStats} from './png.mjs';
import {loadScenes} from './golden_lib.mjs';
import {enterSolo} from './perf_gate_lib.mjs';
import {goldenViews,configureSession,applyGoldenCell,readPins,pinIssues,collectWindow,evaluateWindow,flagsSuffix,treeIdentity,sha256,COUNT_KEYS,loadAllocationCatalog} from './xb10_perf_golden.mjs';

const standard=JSON.parse(fs.readFileSync(new URL('../views_std.json',import.meta.url)));
const sourceScenes=JSON.parse(fs.readFileSync(new URL('./golden_scenes.json',import.meta.url)));
const csv=v=>Array.isArray(v)?v:String(v).split(',').filter(Boolean);
export function probePlan(options={}) {
  const modes=csv(options.mode??'counts');if(!modes.length||new Set(modes).size!==modes.length||modes.some(m=>!['parity','counts','combined'].includes(m)))throw Error('Invalid --mode list');
  const profiles=csv(options.profiles??'T3,T2M,T1');if(!profiles.length||new Set(profiles).size!==profiles.length||profiles.some(p=>!['T0','T1','T2M','T2','T3'].includes(p)))throw Error('Invalid profiles');
  const flags=flagsSuffix(options.flags??'gfx2=1').slice(1);if(modes.some(m=>m!=='parity')&&(new URLSearchParams(flags).get('gfx2')==='0'||!flags))throw Error('Counts/combined require an explicit enabled gfx2 flag');
  const selection=options.cells??'main-walk-high';let cells=goldenViews(sourceScenes,'pc',selection);
  if(options.limit!==undefined){const n=Number(options.limit);if(!Number.isInteger(n)||n<1)throw Error('Invalid --limit');cells=cells.slice(0,n);}
  return {modes,parity:{profiles:['T1','T3'],views:structuredClone(standard),flags:'gfx2=0',selfControl:{tree:'final',boots:2},stableFrames:8},counts:{profiles,flags,selection,cells,smoke:!!options.smoke},combined:{profile:'T1',flags,durationMs:60000},seed:314159};
}
// Pure transition shared by the browser gate and synthetic regression tests.
export function paritySettleStep(previous,snapshot,{stableFrames=8}={}) {
  const q=snapshot.queues,a=snapshot.atlas;
  const clear=!!q&&['landmarks','assets','shopSigns','cityx','cityxTransitions','horizon','facade'].every(k=>q[k]===0||q[k]===false)&&!q.cityxError&&!q.landmarkError&&
    (!a||a.pending===0&&a.queued===0&&a.resident>=a.required);
  const signature=JSON.stringify(snapshot),stable=clear?(previous?.signature===signature?previous.stable+1:1):0;
  return {frames:(previous?.frames??0)+1,stable,signature,clear,ready:clear&&stable>=stableFrames};
}
export function classifyParity(comparison,control) {
  const exact=r=>r?.rgba?.identical===true&&r?.programSourcesEqual===true&&r?.settled===true;
  const baseVsFinalPass=exact(comparison),controlPass=exact(control);
  const label=!control?'UNMEASURED-CONTROL':control.rgba?.identical===false||control.programSourcesEqual===false?'NONDETERMINISTIC-CONTROL':!controlPass?'UNSETTLED-CONTROL':baseVsFinalPass?'PASS':'FAIL';
  return {label,baseVsFinalPass,baseVsFinalStatus:baseVsFinalPass?'PASS':'FAIL',controlPass,pass:baseVsFinalPass&&controlPass};
}
// A supplementary XB10b verdict; only measured, settled nondeterminism may be
// excluded. Missing/duplicate views and unmeasured/unsettled controls fail closed.
export function deterministicParityPass(comparisons) {
  const expected=new Set(['T1','T3'].flatMap(profile=>standard.map(view=>`${profile}|${view.id}`)));
  if(!Array.isArray(comparisons)||comparisons.length!==expected.size)return false;
  for(const row of comparisons){
    if(!row||!expected.delete(`${row.profile}|${row.view}`)||row.selfControl?.settled!==true)return false;
    if(row.label==='NONDETERMINISTIC-CONTROL')continue;
    if(row.label!=='PASS'||row.baseVsFinalPass!==true||row.controlPass!==true||row.rgba?.identical!==true||row.programSourcesEqual!==true)return false;
  }
  return expected.size===0;
}
// Serve these bytes only to parity pages. Lazy canvas paint must not depend on
// how many random draws unrelated boot/worker scheduling consumed beforehand.
export function patchCellAtlasSource(source,seed=314159) {
  const anchor='sink.settleTextures(dead);',count=source.split(anchor).length-1;
  if(count!==1)throw Error(`Cell atlas probe injection: expected exactly one ${anchor} in js/cellsink.js; found ${count}`);
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid cell atlas seed');
  return source.replace(anchor,`{
    const xb10PreviousRandom = Math.random;
    let xb10CellSeed = ${seed};
    try {
      Math.random = () => { xb10CellSeed = (Math.imul(xb10CellSeed, 1664525) + 1013904223) >>> 0; return xb10CellSeed / 4294967296; };
      ${anchor}
    } finally { Math.random = xb10PreviousRandom; }
  }`);
}
// Optional parity diagnostics: observe accepted installs at the counter's real
// increment, including boot/warmup. Do not reset counters, slots or worker jobs.
export function patchSignInstallTraceSource(source) {
  const anchor='stats.drawn++;',count=source.split(anchor).length-1;
  if(count!==1)throw Error(`Sign install trace: expected exactly one ${anchor} in js/shopsign_atlas.js; found ${count}`);
  return source.replace(anchor,`${anchor}
    (globalThis.__xb10SignInstalls ||= []).push({drawn:stats.drawn,id,cell,now,born:born.array[cell],warming,wanted:residency.wanted[id]});`);
}
// Read CPU canvas RGBA while the parity clock is held. Object identity, not a
// possibly placeholder UUID, deduplicates pages shared by many merged meshes.
export async function auditCellAtlasInPage() {
  const textures=new Map(),pages=[];
  __hp.scene.traverse(object=>{
    const materials=Array.isArray(object.material)?object.material:[object.material];
    materials.forEach((material,index)=>{
      if(!material)return;
      for(const [slot,texture]of Object.entries(material))if(texture?.isTexture&&(/^cellAtlas\d+$/.test(texture.name)||material.name==='cellAtlas')){
        if(!textures.has(texture))textures.set(texture,`${object.name||object.type||'object'}.material[${index}].${slot}`);
      }
    });
  });
  for(const [texture,reference]of textures){
    const row={name:texture.name||null,uuid:texture.uuid||null,reference,width:null,height:null,rgbaSha256:null};
    try{
      const canvas=texture.image;row.width=canvas?.width??null;row.height=canvas?.height??null;
      if(!canvas?.getContext||!(row.width>0&&row.height>0))throw Error('Cell atlas canvas unavailable');
      const rgba=canvas.getContext('2d').getImageData(0,0,row.width,row.height).data;
      const digest=await crypto.subtle.digest('SHA-256',rgba);
      row.rgbaSha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    }catch(error){row.error=String(error);}
    pages.push(row);
  }
  pages.sort((a,b)=>String(a.name).localeCompare(String(b.name))||a.reference.localeCompare(b.reference));
  return {schema:'hp-xb10-cell-atlas/1',source:'canvas-2d.getImageData RGBA',complete:pages.length>0&&pages.every(p=>p.rgbaSha256!==null),pages};
}
// Run AFTER the acceptance PNG, on the last standard view with the clock held.
// Read actual framebuffer colour after submitted draws; ray hits alone cannot
// resolve alpha/depth rejection. Diagnostic renders never decide parity.
export async function captureParityDiagnosticsInPage({bbox={x:287,y:79,width:33,height:37}}={}) {
  const h=__hp,r=h.renderer,T=h.THREE,gl=r.getContext(),sp=h.post?.scenePass;
  const width=r.domElement.width,height=r.domElement.height;
  if(!globalThis.__goldenClock?.state?.().held)throw Error('Parity diagnostics require a held clock');
  if(!bbox||!['x','y','width','height'].every(k=>Number.isInteger(bbox[k]))||bbox.x<0||bbox.y<0||bbox.width<1||bbox.height<1||bbox.x+bbox.width>width||bbox.y+bbox.height>height)throw Error('Invalid parity diagnostic rectangle');
  const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),b=>b.toString(16).padStart(2,'0')).join('');
  const encode=a=>{const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
  const value=v=>v==null||typeof v!=='object'?v:v.isTexture?{texture:v.name,type:v.type,format:v.format,width:v.image?.width??null,height:v.image?.height??null}:v.toArray?v.toArray():Array.isArray(v)||ArrayBuffer.isView(v)?Array.from(v,value):null;
  const uniforms=m=>m?Object.fromEntries(Object.entries(m.uniforms||{}).map(([k,u])=>[k,value(u.value)])):null;
  const result={schema:'hp-xb10-render-diagnostic/1',bbox,width,height,clock:__goldenClock.state(),renderer:{exposure:r.toneMappingExposure,toneMapping:r.toneMapping,outputColorSpace:r.outputColorSpace},
    post:sp?{aoEnabled:sp.aoEnabled,AO:h.post.AO,GRADE:h.post.GRADE,ao:uniforms(sp.aoMat),blur:uniforms(sp.blurMat),comp:uniforms(sp.compMat),copy:uniforms(sp.copyMat),final:uniforms(h.post.finalPass?.material)}:null,targets:[],draws:[],textures:[],geometries:[],programs:[]};
  const rawTargets=sp?[['sceneRT',sp.sceneRT],['aoRT',sp.aoRT],['blurRT',sp.blurRT],['readBuffer',h.post.composer.readBuffer],['writeBuffer',h.post.composer.writeBuffer]]:[];
  for(const [name,rt]of rawTargets){
    if(!r.properties.get(rt).__webglFramebuffer){
      result.targets.push({name,width:rt.width,height:rt.height,type:rt.texture.type,glError:null,sha256:null,pixels:null,error:'Render target framebuffer unavailable'});continue;
    }
    const pixels=rt.texture.type===T.HalfFloatType?new Uint16Array(rt.width*rt.height*4):rt.texture.type===T.FloatType?new Float32Array(rt.width*rt.height*4):new Uint8Array(rt.width*rt.height*4);
    r.readRenderTargetPixels(rt,0,0,rt.width,rt.height,pixels);
    const glError=gl.getError();
    result.targets.push({name,width:rt.width,height:rt.height,samples:rt.samples,type:rt.texture.type,format:rt.texture.format,glError,sha256:glError?null:await hash(pixels),pixels:glError?null:encode(pixels)});
  }
  const original=r.renderBufferDirect,target=r.getRenderTarget(),textures=new Map(),programs=new Map(),geometries=[],buffers=[];
  let previous=null,clearPixels=null;
  r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
    if(previous===null&&scene===h.scene&&r.getRenderTarget()===sp?.sceneRT){
      const viewport=gl.getParameter(gl.VIEWPORT),x=viewport[0]+Math.floor(bbox.x/width*viewport[2]),y=viewport[1]+Math.floor((height-bbox.y-bbox.height)/height*viewport[3]);
      const readWidth=Math.ceil((bbox.x+bbox.width)/width*viewport[2])+viewport[0]-x,readHeight=Math.ceil((height-bbox.y)/height*viewport[3])+viewport[1]-y;
      previous=new Uint16Array(readWidth*readHeight*4);gl.readPixels(x,y,readWidth,readHeight,gl.RGBA,gl.HALF_FLOAT,previous);
      const glError=gl.getError();result.clear={glError};if(glError)previous=null;else clearPixels=previous;
    }
    original.apply(this,arguments);
    if(scene!==h.scene||r.getRenderTarget()!==sp?.sceneRT)return;
    const viewport=Array.from(gl.getParameter(gl.VIEWPORT)),x=viewport[0]+Math.floor(bbox.x/width*viewport[2]),y=viewport[1]+Math.floor((height-bbox.y-bbox.height)/height*viewport[3]);
    const readWidth=Math.ceil((bbox.x+bbox.width)/width*viewport[2])+viewport[0]-x,readHeight=Math.ceil((height-bbox.y)/height*viewport[3])+viewport[1]-y;
    const pixels=new Uint16Array(readWidth*readHeight*4);
    gl.readPixels(x,y,readWidth,readHeight,gl.RGBA,gl.HALF_FLOAT,pixels);
    const glError=gl.getError(),changed=!previous||previous.length!==pixels.length||pixels.some((v,i)=>v!==previous[i]);previous=pixels;
    const row={index:result.draws.length,object:object.name,type:object.type,material:material.name,materialType:material.type,group,count:object.count??null,matrix:object.matrixWorld.toArray(),viewport,bboxFramebuffer:{x,y,width:readWidth,height:readHeight},glError,changed};
    if(changed&&!glError){
      const attributes={};
      for(const [name,attribute]of Object.entries({...geometry.attributes,index:geometry.index,instanceMatrix:object.instanceMatrix,instanceColor:object.instanceColor})){
        if(!attribute)continue;const array=attribute.array??attribute.data?.array;
        attributes[name]={itemSize:attribute.itemSize,count:attribute.count,normalized:attribute.normalized,offset:attribute.offset??0,stride:attribute.data?.stride??null,type:array?.constructor.name??null,bytes:ArrayBuffer.isView(array)?new Uint8Array(array.buffer,array.byteOffset,array.byteLength).slice():null};
      }
      row.geometry=geometries.length;geometries.push({index:row.geometry,attributes,groups:geometry.groups,drawRange:geometry.drawRange});
      row.uniforms={};const program=gl.getParameter(gl.CURRENT_PROGRAM);
      if(program){
        if(!programs.has(program)){
          const saved=globalThis.__xb10LinkedSources?.get(program),source=saved?.vertex.length&&saved?.fragment.length?saved:{vertex:[],fragment:[]};
          if(!source.vertex.length||!source.fragment.length)for(const shader of gl.getAttachedShaders(program)||[])source[gl.getShaderParameter(shader,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment'].push(gl.getShaderSource(shader));
          programs.set(program,{index:programs.size,vertex:source.vertex.slice().sort(),fragment:source.fragment.slice().sort()});
        }
        row.program=programs.get(program).index;
      }
      if(program)for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(program,i);row.uniforms[u.name]=value(gl.getUniform(program,gl.getUniformLocation(program,u.name)));}
      row.materialState=Object.fromEntries(['color','emissive','opacity','side','depthTest','depthWrite','depthFunc','transparent','alphaTest','blending','polygonOffset','polygonOffsetFactor','polygonOffsetUnits'].map(k=>[k,value(material[k])]));
      row.textures=[];
      for(const [slot,texture]of Object.entries(material))if(texture?.isTexture){
        if(!textures.has(texture))textures.set(texture,{index:textures.size,texture,reference:`${object.name||object.type}.material.${slot}`});
        row.textures.push({slot,index:textures.get(texture).index});
      }
    }
    result.draws.push(row);buffers.push(glError?null:pixels);
  };
  try{if(h.post?.composer)h.post.composer.render(0);else r.render(h.scene,h._aerialCam||h.camera);}
  finally{r.renderBufferDirect=original;r.setRenderTarget(target);}
  if(result.clear)result.clear.rgbaSha256=clearPixels?await hash(clearPixels):null;
  for(let i=0;i<buffers.length;i++)result.draws[i].rgbaSha256=buffers[i]?await hash(buffers[i]):null;
  for(const {index,vertex,fragment}of programs.values()){
    const readable=vertex.length>0&&fragment.length>0&&[...vertex,...fragment].every(s=>typeof s==='string'&&s.length);
    result.programs.push({index,vertex,fragment,sha256:readable?await hash(new TextEncoder().encode(JSON.stringify({vertex,fragment}))):null});
  }
  for(const {index,attributes:captured,groups,drawRange}of geometries){
    const attributes={};
    for(const [name,{bytes,...metadata}]of Object.entries(captured))attributes[name]={...metadata,sha256:bytes?await hash(bytes):null};
    result.geometries.push({index,attributes,groups,drawRange});
  }
  for(const {index,texture,reference}of textures.values()){
    const row={index,name:texture.name,reference,type:texture.type,format:texture.format,colorSpace:texture.colorSpace,minFilter:texture.minFilter,magFilter:texture.magFilter,anisotropy:texture.anisotropy,width:texture.image?.width??null,height:texture.image?.height??null,cpuSha256:null,gpuMips:[]};
    try{
      const image=texture.image,pixels=image?.getContext?image.getContext('2d').getImageData(0,0,image.width,image.height).data:image?.data;
      if(!ArrayBuffer.isView(pixels))throw Error('CPU texture pixels unavailable');
      row.cpuSha256=await hash(pixels);
    }catch(error){row.cpuError=String(error);}
    const framebuffer=gl.getParameter(gl.FRAMEBUFFER_BINDING),audit=gl.createFramebuffer();
    try{
      const uploaded=r.properties.get(texture).__webglTexture;
      if(!uploaded||texture.isCubeTexture||texture.isDataArrayTexture||texture.isCompressedTexture||texture.type!==T.UnsignedByteType)throw Error('GPU audit requires an uploaded unsigned-byte 2D texture');
      if(!(row.width>0&&row.height>0))throw Error('GPU texture dimensions unavailable');
      gl.bindFramebuffer(gl.FRAMEBUFFER,audit);
      const levels=texture.generateMipmaps?1+Math.floor(Math.log2(Math.max(row.width,row.height))):Math.max(1,texture.mipmaps?.length??0);
      for(let level=0;level<levels;level++){
        const width=Math.max(1,row.width>>level),height=Math.max(1,row.height>>level),pixels=new Uint8Array(width*height*4);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,uploaded,level);
        const status=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(status!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete texture audit framebuffer: '+status);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);const glError=gl.getError();
        row.gpuMips.push({level,width,height,glError,sha256:glError?null:await hash(pixels)});
      }
    }catch(error){row.gpuError=String(error);}
    finally{gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.deleteFramebuffer(audit);}
    result.textures.push(row);
  }
  return result;
}
// Runs only in the parity page. Observe actual rendered frames, including idle
// gaps between worker jobs; an empty in-flight queue alone is not sufficient.
export async function settleParityInPage({stepSource,fabricAtlasInfo,stableFrames=8,timeoutMs=90000}) {
  const step=(0,eval)('('+stepSource+')'),h=__hp,clock=__goldenClock,start=clock.wallNow();
  let state=null,core=null,off=()=>{},timer,done=false;
  const samples=[];
  const snapshot=()=>{
    const a=h.world.shopSignAtlas,info=h.renderer.info;
    let atlas=null;
    if(a){
      const s=a.stats,wanted=a.residency.wanted,owner=a.lru.owner,slots=a.lru.slot;
      let requiredMissing=0,prefetchMissing=0,spare=false;
      for(let id=0;id<wanted.length;id++)if(slots[id]<0){if(wanted[id]===1)requiredMissing++;else if(wanted[id]===2)prefetchMissing++;}
      for(const id of owner)if(id<0||!wanted[id]){spare=true;break;}
      atlas={drawn:s.drawn,pending:s.pending,required:s.required,resident:s.resident,cached:s.cached,instances:a.mesh.count,
        queued:requiredMissing+(spare?prefetchMissing:0),slots:Array.from(owner),ready:Array.from(a.mesh.geometry.getAttribute('aSignReady').array),born:Array.from(a.mesh.geometry.getAttribute('aSignBorn').array)};
    }
    const city=h.cityx?.stats?.(),horizon=h.horizonCity?.stats?.(),facade=fabricAtlasInfo();
    return {queues:{...h.golden.state().queues,facade:facade?0:1},facade:facade?{width:facade.size,height:facade.height,cells:facade.cells}:null,atlas,streams:{cityxKeys:city?.keys?.slice().sort()??[],cityxResident:city?.resident??0,horizonResident:horizon?.resident??0,horizonDrawCalls:horizon?.drawCalls??0},
      render:{calls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries,textures:info.memory.textures,programs:info.programs?.length??0}};
  };
  return new Promise((resolve,reject)=>{
    const finish=(settled,error)=>{
      if(done)return;done=true;off();clearTimeout(timer);h.golden.pause(true);clock.hold();
      if(error){reject(error);return;}
      resolve({...core,settled,ms:clock.wallNow()-start,phases:[...(core?.phases??[]),'atlasStreamStable'],atlasStream:{stableFrames,frames:state?.frames??0,stable:state?.stable??0,clear:state?.clear??false,snapshot:snapshot(),clock:clock.state?.()??null,samples}});
    };
    off=h.hooks.on('rendered',()=>{
      try{
        const value=snapshot();state=step(state,value,{stableFrames});
        samples.push({frame:state.frames,stable:state.stable,clear:state.clear,drawn:value.atlas?.drawn??null,pending:value.atlas?.pending??null,queued:value.atlas?.queued??null,render:value.render,queues:value.queues});
        if(core?.settled&&state.ready)finish(true);
      }catch(e){finish(false,e);}
    });
    timer=setTimeout(()=>finish(false),timeoutMs);
    h.golden.settle({minFrames:stableFrames,stableFrames,timeoutMs,pause:false}).then(value=>{core=value;if(!value.settled)finish(false);else if(state?.ready)finish(true);}).catch(e=>finish(false,e));
    clock.resume();
  });
}
export function validateProbeChecks(result) {
  const required=['singleLibrary','patch','exposure','solar'],issues=[];
  if(result?.schema!=='hp-xb10-probe-checks/1'||!Array.isArray(result?.checks))issues.push('Expected hp-xb10-probe-checks/1');
  const checks=Array.isArray(result?.checks)?result.checks:[];
  if(checks.some(c=>!c||typeof c.id!=='string')||new Set(checks.map(c=>c?.id)).size!==checks.length)issues.push('Invalid/duplicate check IDs');
  for(const id of required){const c=checks.find(c=>c?.id===id);if(!c||c.pass!==true||!c.evidence||typeof c.evidence!=='object'||!Object.keys(c.evidence).length)issues.push('Missing/failed required check: '+id);}
  return {valid:issues.length===0,issues,checks};
}
export function parityClockInit({seed=314159,virtualSource}) {
  const native=window.__xb10NativeClock={now:performance.now.bind(performance),date:Date.now.bind(Date),raf:requestAnimationFrame.bind(window),cancel:cancelAnimationFrame.bind(window),parityActive:true,clockFrozen:false,clocks:new Set(),clockPatches:[]};
  (0,eval)('('+virtualSource+')')({seed});
  let hp;
  Object.defineProperty(window,'__hp',{configurable:true,get:()=>hp,set(value){
    hp=value;
    for(const type of ['Timer','Clock']){const proto=value?.THREE?.[type]?.prototype;
    if(native.parityActive&&proto&&!native.clockPatches.some(p=>p.proto===proto)){native.clockPatches.push({proto,getDelta:proto.getDelta});native.clockFrozen=true;
      // Freeze image dt at its initial zero, while the golden scheduling clock can stream.
      // Do not set perfstatic: its boot-time traffic freeze cannot be released for counts.
      proto.getDelta=function(){native.clocks.add(this);return 0;};
    }
    }
  }});
}
export function restoreParityClockInPage() {
  __hp.golden?.release();const native=window.__xb10NativeClock,clock=window.__goldenClock;
  clock?.resume();Object.defineProperty(performance,'now',{configurable:true,value:native.now});Date.now=native.date;
  window.requestAnimationFrame=native.raf;window.cancelAnimationFrame=native.cancel;
  for(const patch of native.clockPatches)patch.proto.getDelta=patch.getDelta;
  for(const instance of native.clocks){if(typeof instance.reset==='function')instance.reset();else instance.start();}
  native.parityActive=false;native.clockFrozen=false;delete window.__goldenClock;
  __hp.gfx?.stats?.stop();__hp.traffic?.setEnabled?.(true);__hp.aerialOff();
  return {perfStatic:!!__hp.perfStatic,clockFrozen:native.clockFrozen,imageClock:!!window.__goldenClock,goldenHook:!!__hp.golden};
}
// Capture actual submitted and linked GLSL, not Three's cache key.
function programSourcesInit() {
  const shaders=new WeakMap(),linked=new WeakMap();window.__xb10LinkedSources=linked;
  for(const ctor of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
    if(!ctor)continue;const p=ctor.prototype,source=p.shaderSource,link=p.linkProgram;
    p.shaderSource=function(shader,text){shaders.set(shader,String(text));return source.call(this,shader,text);};
    p.linkProgram=function(program){const value=link.call(this,program),sources={vertex:[],fragment:[]};for(const shader of this.getAttachedShaders(program)||[]){const text=shaders.get(shader)??this.getShaderSource(shader);sources[this.getShaderParameter(shader,this.SHADER_TYPE)===this.VERTEX_SHADER?'vertex':'fragment'].push(text);}linked.set(program,sources);return value;};
  }
}
async function sources(page) {
  const programs=await page.evaluate(()=>{
    const h=__hp,gl=h.renderer.getContext();return (h.renderer.info.programs||[]).map(p=>{
      const saved=window.__xb10LinkedSources?.get(p.program);if(saved)return saved;
      const stages={vertex:[],fragment:[]};for(const shader of gl.getAttachedShaders(p.program)||[]){const text=gl.getShaderSource(shader);stages[gl.getShaderParameter(shader,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment'].push(text);}return stages;
    });
  });
  if(!programs.length||programs.some(p=>!p.vertex.length||!p.fragment.length||[...p.vertex,...p.fragment].some(v=>typeof v!=='string'||!v.length)))throw Error('Actual linked program GLSL unavailable');
  return [...new Map(programs.map(p=>{const source={vertex:p.vertex.slice().sort(),fragment:p.fragment.slice().sort()},hash=sha256(JSON.stringify(source));return [hash,{sha256:hash,vertexSha256:source.vertex.map(sha256),fragmentSha256:source.fragment.map(sha256),...source}];})).values()].sort((a,b)=>a.sha256.localeCompare(b.sha256));
}
export async function standardView(page,view,index,{parity=false}={}) {
  return page.evaluate(async({view,index,parity,settleSource,stepSource})=>{
    const h=__hp;if(parity)__goldenClock.beginShot(60000+index*10000);
    h.setTime(view.time??.55);h.weather.force('clear',true);h.world.trees.setDate(10,4);h.camOcclusion(false);
    if(view.kind==='aerial')h.aerial(view.x,view.z,view.half||400);
    else{h.aerialOff();if(parity){Object.assign(h.camera,window.__xb10StandardLens);h.camera.updateProjectionMatrix();}h.teleport(view.X??view.x,view.Z??view.z,view.kind==='pano'?-view.h*Math.PI/180:view.yaw??0,view.pitch??.02,view.dist??.1);}
    h.player.group.visible=false;
    if(parity){
      const normal=h.camera.clone(),wanted=(h._aerialCam||h.camera).clone(),anchor=h.pState.pos.clone();wanted.updateMatrixWorld(true);
      const eye=wanted.position.toArray(),direction=wanted.getWorldDirection(new h.THREE.Vector3()),ground=h.gh(eye[0],eye[2]);
      const mins=Math.round((view.time??.55)*1440),hour=`${Math.floor(mins/60)}:${String(mins%60).padStart(2,'0')}`;
      const camera={lm:'opera',dx:eye[0],dz:eye[2],eyeAboveGround:eye[1]-ground,yaw:Math.atan2(direction.x,direction.z),pitch:wanted.isOrthographicCamera?.3:Math.atan2(-direction.y,Math.hypot(direction.x,direction.z)),fov:wanted.fov??60};
      // The existing golden apply path warms queues and resets atlas allocation at EACH view.
      // Restore the native standard projection/anchor afterwards, including orthographic aerials.
      const condition={hour,weather:'clear',date:'2026-10-04'},id='S'+index;
      h.golden.load({schema:'hp-golden-scenes/1',scenes:[{id,conditions:{main:condition},cameras:{walk:camera}}]});
      // Orbit/aerial anchors differ from their eyes. Warm the actual standard
      // anchor/projection, so restoring them cannot create a dt=0 handoff.
      const restores=[],wrap=(object,key,make)=>{if(typeof object?.[key]!=='function')return;const original=object[key];object[key]=make(original);restores.push(()=>{object[key]=original;});};
      wrap(h,'teleport',fn=>(_x,_z,...args)=>fn.call(h,anchor.x,anchor.z,...args));
      wrap(h.cityx,'update',fn=>(position,_camera,...args)=>fn.call(h.cityx,position,wanted,...args));
      wrap(h.horizonCity,'update',fn=>(_camera,...args)=>fn.call(h.horizonCity,wanted,...args));
      wrap(h.world.shopSignAtlas,'update',fn=>(renderer,_camera,...args)=>fn.call(h.world.shopSignAtlas,renderer,wanted,...args));
      try{await h.golden.apply(id,'main','walk');}finally{for(const restore of restores.reverse())restore();}
      h.teleport(anchor.x,anchor.z,view.kind==='pano'?-view.h*Math.PI/180:view.yaw??0,view.pitch??.02,view.dist??.1);
      h.camera.copy(normal);
      if(view.kind==='aerial')h.aerial(view.x,view.z,view.half||400);else h._aerialCam=wanted;
      const {fabricAtlasInfo}=await import('/js/citygen.js');
      const settle=await (0,eval)('('+settleSource+')')({stepSource,fabricAtlasInfo});
      // Drawn is cumulative across views/boot warmup. Hash the currently required
      // cell pixels as well, so a counter difference cannot be mistaken for a
      // raster difference. The clock is held throughout this read-only audit.
      const a=h.world.shopSignAtlas,mip=a?.texture?.mipmaps?.[0],signPixels=[];
      if(mip?.data&&globalThis.crypto?.subtle){
        const {cellW,cellH,cols}=a.layout,ready=a.mesh.geometry.getAttribute('aSignReady').array;
        for(let cell=0;cell<a.lru.owner.length;cell++){
          const id=a.lru.owner[cell];if(id<0||a.residency.wanted[id]!==1||ready[cell]<.5)continue;
          const pixels=new Uint8Array(cellW*cellH*4),x=cell%cols*cellW,y=Math.floor(cell/cols)*cellH;
          for(let row=0;row<cellH;row++){const from=((y+row)*mip.width+x)*4;pixels.set(mip.data.subarray(from,from+cellW*4),row*cellW*4);}
          const digest=await crypto.subtle.digest('SHA-256',pixels);
          signPixels.push({id,cell,sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')});
        }
        signPixels.sort((a,b)=>a.id-b.id);
      }
      settle.atlasStream.signPixels=signPixels;
      return {...settle,standardCamera:{eye:wanted.position.toArray(),projection:wanted.projectionMatrix.toArray(),matrix:wanted.matrixWorld.toArray(),orthographic:!!wanted.isOrthographicCamera}};
    }
    await new Promise((resolve,reject)=>{let off=()=>{};const timer=setTimeout(()=>{off();reject(Error('Warmup rendered-frame deadline'));},120000);off=h.hooks.on('rendered',()=>{off();clearTimeout(timer);resolve();});});
    return {settled:true};
  },{view,index,parity,settleSource:settleParityInPage.toString(),stepSource:paritySettleStep.toString()});
}
async function releaseParityClock(page) {
  const state=await page.evaluate(restoreParityClockInPage);
  await page.waitForTimeout(1800);
  return state;
}

export async function runProbe(options={}) {
  const plan=probePlan(options),base=path.resolve(options.base??'.'),final=path.resolve(options.final??'.'),out=path.resolve(options.out??'/work/evidence/xb10a/probe');
  if(process.env.HPW_QA_EXTRA)throw Error('Remove inherited HPW_QA_EXTRA before probing');
  for(const dir of ['parity','counts','combined'])fs.mkdirSync(path.join(out,dir),{recursive:true});
  const catalog=loadAllocationCatalog(options.catalog,path.join(out,'counts'));
  const roots={base,final},identities={base:treeIdentity(base),final:treeIdentity(final)},servers={},sessions=[],baselines=new Map();
  const result={schema:'hp-xb10-probe/1',plan,identities,software:true,browserProcesses:0,sessions,parity:{schema:'hp-xb10-parity/1',comparisons:[],selfControl:{schema:'hp-xb10-self-parity/1',tree:'final',identity:identities.final,boots:['control','final'],comparisons:[],pass:null},nondeterministicViews:[],deterministicPass:false,pass:null},counts:{schema:'hp-xb10-counts/1',smoke:plan.counts.smoke,acceptanceEligible:!plan.counts.smoke,records:[],pass:null},combined:{schema:'hp-xb10-combined/1',pass:null},fatal:null};
  let browser;
  const save=()=>{
    for(const mode of ['parity','counts','combined'])fs.writeFileSync(path.join(out,mode,'comparison.json'),JSON.stringify(result[mode],null,2)+'\n');
    fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(result,null,2)+'\n');
  };
  const profileTier={T3:3,T2:2,T2M:1,T1:1,T0:0};
  async function boot(tree,profile,flags,{parity=false,role=tree}={}) {
    const key=`${tree}|${profile}|${flags}${role===tree?'':'|'+role}`;if(sessions.some(s=>s.key===key))throw Error('Duplicate boot '+key);
    const session={key,tree,role,profile,flags,parity,sourceIdentity:identities[tree],errors:[],consoleErrors:[],httpErrors:[],requestFailures:[],bootStartedAt:new Date().toISOString(),closed:false};sessions.push(session);save();
    const ctx=await browser.newContext({viewport:{width:320,height:180},deviceScaleFactor:1,serviceWorkers:'block'});let page;
    try{
      if(parity){await ctx.addInitScript(parityClockInit,{seed:314159,virtualSource:virtualClockInit.toString()});await ctx.addInitScript(programSourcesInit);}
      else await ctx.addInitScript(seed=>{let state=seed>>>0;Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};try{localStorage.setItem('hp3d.coach.enabled','false');}catch{}},314159);
      page=await ctx.newPage();page.setDefaultTimeout(180000);
      if(parity){
        const file='js/cellsink.js',source=fs.readFileSync(path.join(roots[tree],file),'utf8'),body=patchCellAtlasSource(source,plan.seed);
        session.cellAtlasInjection={file,anchor:'sink.settleTextures(dead);',anchorCount:1,seed:plan.seed,sourceSha256:sha256(source),injectedSha256:sha256(body),requests:0};
        await page.route(/\/js\/cellsink\.js(?:\?.*)?$/,async route=>{session.cellAtlasInjection.requests++;await route.fulfill({status:200,contentType:'text/javascript; charset=utf-8',body});});
        if(options.diagnostics){
          const file='js/shopsign_atlas.js',source=fs.readFileSync(path.join(roots[tree],file),'utf8'),body=patchSignInstallTraceSource(source);
          session.signTraceInjection={file,anchor:'stats.drawn++;',anchorCount:1,sourceSha256:sha256(source),injectedSha256:sha256(body),requests:0};
          await page.route(/\/js\/shopsign_atlas\.js(?:\?.*)?$/,async route=>{session.signTraceInjection.requests++;await route.fulfill({status:200,contentType:'text/javascript; charset=utf-8',body});});
        }
      }
      page.on('pageerror',e=>session.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&session.consoleErrors.length<200)session.consoleErrors.push(m.text().slice(0,500));});
      page.on('response',r=>{if(r.status()>=400)session.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});page.on('requestfailed',r=>session.requestFailures.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
      const params=new URLSearchParams({qa:'1',server:'off',aq:'0',qaTier:String(profileTier[profile]),qaProfile:profile,time:'17:20',timefreeze:'1',weather:'clear',cityx:'1',assetsrc:'local'});
      const url=`http://127.0.0.1:${servers[tree].port}/index.html?${params}${flagsSuffix(flags)}`;session.url=url;console.log('Boot '+key);save();
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:300000});await enterSolo(page);
      if(parity&&!session.cellAtlasInjection.requests)throw Error('Cell atlas probe injection route was not used');
      if(parity&&options.diagnostics&&!session.signTraceInjection.requests)throw Error('Sign install trace route was not used');
      await page.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();document.querySelector('[data-coach="resident.later"]')?.click();for(const id of ['hud','dialogue','prompt','toast','banner','touchControls','gpuWarn','minimap','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}const rt=__hp.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}window.__xb10StandardLens={fov:__hp.camera.fov,near:__hp.camera.near,far:__hp.camera.far};__hp.pinQuality(true);});
      await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important}'});
      Object.assign(session,await page.evaluate(async profile=>{const h=__hp,{resolveProfile}=await import('/js/gfx/bench.js');return {tier:h.tier,gpu:h.gpu,...resolveProfile(h,profile),gfxKeys:Object.keys(h.gfx||{}),street:h.gfx?.street?.stats?.()??null};},profile));
      session.flagsModulePresent=fs.existsSync(path.join(roots[tree],'js/gfx/flags.js'));session.softwareOverrides={viewport:{width:320,height:180},dpr:1,msaa:0};
      if(parity){
        const json=await loadScenes(path.join(roots[tree],'tools/qa/gfx/golden_scenes.json'));
        // Reuse the golden plan, clock and runtime image hook, with the existing screenshot helper.
        const p=makePlan(json,{...parseArgs(['--tree',roots[tree],'--render','pc','--label','before','--flags','gfx2=0','--plan']),port:servers[tree].port});
        await page.evaluate(async data=>{await import('/js/gfx/golden_hook.js');__hp.golden.load(data);__goldenClock.beginShot(60000);await __hp.golden.apply('C1','main','walk');return __hp.golden.settle();},p.data);
      }else await configureSession(page,{profile,software:true});
      session.readyAt=new Date().toISOString();save();return {page,ctx,session,close:async()=>{try{await ctx.close();}catch(e){session.cleanupError=String(e);}finally{session.closed=true;save();}}};
    }catch(e){session.error=String(e.stack||e);await ctx.close().catch(error=>{session.cleanupError=String(error);});session.closed=true;save();throw e;}
  }
  const countCells=profile=>goldenViews(sourceScenes,['T1','T2M','T0'].includes(profile)?'phone':'pc',plan.counts.selection).slice(0,plan.counts.cells.length);
  async function countSession(g,profile,{baselineOnly=false}={}) {
    for(const cell of countCells(profile)){
      const record={key:`${g.session.key}|${cell.id}`,cell:cell.id,profile,flags:g.session.flags,baselineOnly,identity:identities.final,expectedPins:cell.pins,pose:cell.pose,catalog,rows:[],errors:[]};result.counts.records.push(record);save();
      try{
        await applyGoldenCell(g.page,cell);await g.page.waitForTimeout(1800);
        const m=await collectWindow(g.page),pins=await readPins(g.page);m.memoryAudit={...m.memoryAudit,assetFallback:servers.final.assetFallback,fullAssetsRequired:profileTier[profile]>=2,assetsSha:identities.final.assetsSha};
        Object.assign(record,{window:m.w,bytes:m.bytes,memoryAudit:m.memoryAudit,pins,completed:m.completed,elapsedMs:m.elapsedMs,settleMs:1800,gpu:m.gpu,tier:m.tier,profileSource:m.profileSource});
        record.errors.push(...pinIssues(pins,cell));if(m.profile!==profile||m.tier!==profileTier[profile]||m.w.n<60||m.completed<60)record.errors.push('Profile/tier/completed rendered-frame mismatch');
        const baselineKey=`${profile}|${cell.id}`;
        if(baselineOnly)baselines.set(baselineKey,{key:record.key,programs:m.w.programs,profile,flags:'gfx2=0',source:'same-profile flag-off, real-clock completed window',history:plan.modes.includes('parity')&&['T1','T3'].includes(profile)?'views_std/24':'golden-only'});
        record.baseline=baselines.get(baselineKey)??null;
        const checked=evaluateWindow(profile,m.w,m.bytes,record.baseline,{software:true,memoryAudit:m.memoryAudit,catalog,profileSource:m.profileSource});Object.assign(record,{evaluation:checked.evaluation,rows:checked.rows,correctedWindow:checked.corrected,estimateSources:checked.sources,frameProxy:checked.frameProxy,countMeasured:checked.countMeasured,countPass:checked.countPass});
        if(!checked.countMeasured||record.errors.length)throw Error(record.errors.join('; ')||'Applicable count/memory rows are UNMEASURED');
        console.log(JSON.stringify({counts:cell.id,profile,baselineOnly,frames:m.w.n,rows:record.rows.filter(r=>COUNT_KEYS.includes(r.key)).map(r=>[r.key,r.value,r.status])}));save();
      }catch(e){record.error=String(e.stack||e);save();}
    }
  }
  async function paritySession(g,profile,role) {
    const allSources=new Map(),signHistory={schema:'hp-xb10-sign-installs/1',profile,role,views:[],events:[]};
    for(const [index,view]of plan.parity.views.entries()){
      const dir=path.join(out,'parity'),file=`${profile}-${view.id}.png`,basePath=path.join(dir,'.base-'+file),controlPath=path.join(dir,'.control-'+file);
      const settle=await standardView(g.page,view,index,{parity:true});
      const cellAtlas=await g.page.evaluate(auditCellAtlasInPage);
      const programs=await sources(g.page);for(const p of programs)allSources.set(p.sha256,p);
      const png=await canvasScreenshot(g.page),decoded=decodePng(png),hashes=programs.map(p=>p.sha256);
      const row={profile,view:view.id,tree:g.session.tree,bootRole:role,sourceSet:hashes,rgbaSha256:sha256(decoded.data),width:decoded.width,height:decoded.height,settle,cellAtlas,pixelStats:pixelStats(decoded),pass:false};
      if(options.diagnostics){
        const from=signHistory.events.length,events=await g.page.evaluate(from=>{
          if(!Array.isArray(globalThis.__xb10SignInstalls))throw Error('Sign install trace unavailable');
          return globalThis.__xb10SignInstalls.slice(from);
        },from);
        signHistory.events.push(...events);
        const file=`${role}-${profile}-sign-installs.json.gz`,range={view:view.id,from,to:signHistory.events.length,drawn:settle.atlasStream.snapshot.atlas?.drawn??null};
        signHistory.views.push(range);row.signInstalls={file,...range};
        fs.writeFileSync(path.join(dir,file),gzipSync(JSON.stringify(signHistory)));
        if(profile==='T3'&&view.id==='game_8'){
          const diagnostic=await g.page.evaluate(captureParityDiagnosticsInPage),file=`${role}-${profile}-${view.id}-render.json.gz`;
          const bytes=gzipSync(JSON.stringify(diagnostic));fs.writeFileSync(path.join(dir,file),bytes);
          row.renderDiagnostic={file,sha256:sha256(bytes),bbox:diagnostic.bbox};
        }
      }
      const meta=path.join(dir,'.base-'+file+'.json');
      if(role!=='final'){const ref=role==='base'?basePath:controlPath;fs.writeFileSync(ref,png);fs.writeFileSync(ref+'.json',JSON.stringify(row));}
      else{
        const before=JSON.parse(fs.readFileSync(meta)),controlBefore=JSON.parse(fs.readFileSync(controlPath+'.json'));
        const comparison=comparePng(fs.readFileSync(basePath),png),programsEqual=JSON.stringify(before.sourceSet)===JSON.stringify(hashes);
        const controlRgba=comparePng(fs.readFileSync(controlPath),png),control={profile,view:view.id,tree:'final',reference:controlBefore,repeat:{...row},rgba:controlRgba,programSourcesEqual:JSON.stringify(controlBefore.sourceSet)===JSON.stringify(hashes),settled:controlBefore.settle.settled===true&&settle.settled===true,deltaE:controlRgba.identical?0:null};
        Object.assign(row,{base:before,rgba:comparison,programSourcesEqual:programsEqual,deltaE:comparison.identical?0:null,...classifyParity({rgba:comparison,programSourcesEqual:programsEqual,settled:settle.settled===true&&before.settle.settled===true},control)});
        control.pass=row.controlPass;control.label=control.pass?'PASS':row.label==='NONDETERMINISTIC-CONTROL'?row.label:'UNSETTLED-CONTROL';
        row.selfControl={profile,view:view.id,pass:control.pass,label:control.label,rgba:control.rgba,programSourcesEqual:control.programSourcesEqual,settled:control.settled};
        if(!row.pass){
          fs.mkdirSync(path.join(dir,'failures'),{recursive:true});
          fs.copyFileSync(basePath,path.join(dir,'failures','base-'+file));fs.copyFileSync(controlPath,path.join(dir,'failures','control-'+file));fs.writeFileSync(path.join(dir,'failures','final-'+file),png);
          row.images={base:'failures/base-'+file,control:'failures/control-'+file,final:'failures/final-'+file};
        }
        for(const ref of [basePath,controlPath]){fs.unlinkSync(ref);fs.unlinkSync(ref+'.json');}
        result.parity.selfControl.comparisons.push(control);result.parity.comparisons.push(row);save();
      }
      console.log(JSON.stringify({parity:profile,tree:g.session.tree,role,view:view.id,settled:settle.settled,programs:hashes.length,...(role==='final'?{pass:row.pass,label:row.label,baseVsFinalPass:row.baseVsFinalPass,diffPixels:row.rgba.diffPixels,controlDiffPixels:row.selfControl.rgba.diffPixels}:{})}));
    }
    fs.writeFileSync(path.join(out,'parity',`${role}-${profile}-sources.json.gz`),gzipSync(JSON.stringify({schema:'hp-xb10-program-sources/1',tree:g.session.tree,role,profile,programs:[...allSources.values()]})));
  }
  async function combined(g) {
    let start=Date.now();const drive={startedAt:null,requestedMs:60000,samples:[],frames:0};result.combined.drive=drive;save();
    try{
      await g.page.evaluate(()=>{window.__xb10CellRelease?.();__hp.aerialOff();const v=__hp.vehicles.find(v=>v.land);if(!v)throw Error('No land vehicle for combined drive');__hp.teleport(v.pos.x,v.pos.z,0,.25,12);__hp.mount(v);if(!__hp.pState.mounted)throw Error('Drive mount rejected');window.__xb10DriveFrames=0;window.__xb10DriveOff=__hp.hooks.on('rendered',()=>window.__xb10DriveFrames++);});
      await g.page.keyboard.down('ArrowUp');
      start=Date.now();drive.startedAt=new Date(start).toISOString();
      while(Date.now()-start<60000){await g.page.waitForTimeout(Math.min(1000,60000-(Date.now()-start)));drive.samples.push(await g.page.evaluate(()=>({at:performance.now(),position:__hp.pState.pos.toArray(),mounted:!!__hp.pState.mounted,frames:window.__xb10DriveFrames})));save();}
    }catch(e){drive.error=String(e.stack||e);}
    finally{await g.page.keyboard.up('ArrowUp').catch(()=>{});await g.page.evaluate(()=>{window.__xb10DriveOff?.();}).catch(()=>{});drive.elapsedMs=Date.now()-start;drive.frames=drive.samples.at(-1)?.frames??0;}
    if(options.checks){const file=fs.realpathSync(path.resolve(final,options.checks));if(!file.startsWith(fs.realpathSync(final)+path.sep))throw Error('Checks module must be inside final repository');const module=await import(pathToFileURL(file));if(typeof module.probeChecks!=='function')throw Error('Checks module must export probeChecks({page,profile})');try{result.combined.result=await module.probeChecks({page:g.page,profile:'T1'});}catch(e){result.combined.checkError=String(e.stack||e);}}
    const checked=validateProbeChecks(result.combined.result);result.combined.validation=checked;result.combined.pass=!drive.error&&drive.elapsedMs>=60000&&drive.frames>0&&checked.valid;save();
  }
  save();
  try{
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
    for(const [tree,root]of Object.entries(roots)){const port=tree==='base'?18270:18271;servers[tree]={...await startServer(root,port,{env:'box'}),port};}
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--disable-sync','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});result.browserProcesses=1;result.chromium=browser.version();save();
    if(plan.modes.includes('parity'))for(const profile of plan.parity.profiles)for(const role of ['base','control','final']){
      const tree=role==='control'?'final':role;
      const g=await boot(tree,profile,'gfx2=0',{parity:true,role});try{await paritySession(g,profile,role);if(role==='final'&&plan.modes.includes('counts')&&plan.counts.profiles.includes(profile)){g.session.countClockReset=await releaseParityClock(g.page);await configureSession(g.page,{profile,software:true});await countSession(g,profile,{baselineOnly:true});}}finally{await g.close();}
    }
    if(plan.modes.includes('parity')){
      result.parity.selfControl.pass=result.parity.selfControl.comparisons.length===48&&result.parity.selfControl.comparisons.every(r=>r.pass);
      result.parity.nondeterministicViews=result.parity.comparisons.filter(r=>r.label==='NONDETERMINISTIC-CONTROL').map(r=>({profile:r.profile,view:r.view,baseVsFinalStatus:r.baseVsFinalStatus}));
      result.parity.deterministicPass=deterministicParityPass(result.parity.comparisons);
      result.parity.pass=result.parity.selfControl.pass&&result.parity.comparisons.length===48&&result.parity.comparisons.every(r=>r.pass);
    }
    if(plan.modes.includes('counts'))for(const profile of plan.counts.profiles){
      if(!countCells(profile).every(c=>baselines.has(`${profile}|${c.id}`))){const g=await boot('final',profile,'gfx2=0');try{await countSession(g,profile,{baselineOnly:true});}finally{await g.close();}}
      const g=await boot('final',profile,plan.counts.flags);try{
        if(plan.modes.includes('parity')&&['T1','T3'].includes(profile))for(const [i,v]of plan.parity.views.entries())await standardView(g.page,v,i);
        await countSession(g,profile);if(plan.modes.includes('combined')&&profile==='T1')await combined(g);
      }finally{await g.close();}
    }
    if(plan.modes.includes('combined')&&result.combined.pass===null){const g=await boot('final','T1',plan.combined.flags);try{await combined(g);}finally{await g.close();}}
    if(plan.modes.includes('counts')){const records=result.counts.records.filter(r=>!r.baselineOnly);result.counts.schemaValid=records.length===plan.counts.profiles.length*plan.counts.cells.length&&result.counts.records.every(r=>r.countMeasured&&!r.error);result.counts.budgetPass=records.every(r=>r.countPass);result.counts.pass=result.counts.schemaValid&&(plan.counts.smoke||result.counts.budgetPass);result.counts.acceptance=plan.counts.smoke?'SMOKE-NOT-ACCEPTANCE':'BOX-COUNTS-ONLY';}
    result.pass=plan.modes.every(m=>result[m].pass===true);save();
  }catch(e){result.fatal=String(e.stack||e);result.pass=false;save();}
  finally{if(browser)await browser.close();for(const [tree,server]of Object.entries(servers)){result[tree+'Server']={assetFallback:server.assetFallback,notFound:server.notFound};await server.close();}result.closed=true;save();}
  return result;
}
async function main(argv){const options={};for(let i=0;i<argv.length;i++){const k=argv[i].replace(/^--/,'');if(['smoke','diagnostics'].includes(k)){options[k]=true;continue;}if(!['mode','base','final','profiles','flags','cells','limit','checks','catalog','out'].includes(k)||!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Unknown/missing option '+argv[i]);options[k]=argv[++i];}const result=await runProbe(options);console.log(JSON.stringify({pass:result.pass,fatal:result.fatal,browserProcesses:result.browserProcesses,parity:result.parity.pass,counts:result.counts.pass,combined:result.combined.pass}));if(!result.pass)process.exitCode=1;}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
