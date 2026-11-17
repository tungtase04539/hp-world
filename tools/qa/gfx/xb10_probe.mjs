#!/usr/bin/env node
/** CPU evidence probe; one browser, sequential contexts. No performance verdict in the box. */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {programSourcesInit} from './xb10_programs.mjs';
import {makePlan,parseArgs,virtualClockInit,startServer,parseStreetArgs,streetOptions,loadStreetPlans,waitForStreet,prepareStreetDrive,STREET_PLANS_PATH} from './golden.mjs';
import {canvasScreenshot} from './clip.mjs';
import {comparePng,decodePng,pixelStats} from './png.mjs';
import {loadScenes} from './golden_lib.mjs';
import {enterSolo} from './perf_gate_lib.mjs';
import {allowRuntimeInputs} from './xb10_base_tree.mjs';
import {goldenViews,configureSession,applyGoldenCell,readPins,pinIssues,collectWindow,evaluateWindow,flagsSuffix,treeIdentity,sha256,COUNT_KEYS,loadAllocationCatalog} from './xb10_perf_golden.mjs';

const standard=JSON.parse(fs.readFileSync(new URL('../views_std.json',import.meta.url)));
const sourceScenes=JSON.parse(fs.readFileSync(new URL('./golden_scenes.json',import.meta.url)));
const csv=v=>Array.isArray(v)?v:String(v).split(',').filter(Boolean);
export function probePlan(options={}) {
  const street=streetOptions(options);
  const modes=csv(options.mode??'counts');if(!modes.length||new Set(modes).size!==modes.length||modes.some(m=>!['parity','counts','combined'].includes(m)))throw Error('Invalid --mode list');
  if(street.streetPlans&&(modes.length!==1||modes[0]!=='counts'))throw Error('--street-plans is counts-only; combined/parity stay live');
  const profiles=csv(options.profiles??'T3,T2M,T1');if(!profiles.length||new Set(profiles).size!==profiles.length||profiles.some(p=>!['T0','T1','T2M','T2','T3'].includes(p)))throw Error('Invalid profiles');
  const flags=flagsSuffix(options.flags??'gfx2=1').slice(1);if(modes.some(m=>m!=='parity')&&(new URLSearchParams(flags).get('gfx2')==='0'||!flags))throw Error('Counts/combined require an explicit enabled gfx2 flag');
  const selection=options.cells??'main-walk-high';let cells=goldenViews(sourceScenes,'pc',selection);
  if(options.limit!==undefined){const n=Number(options.limit);if(!Number.isInteger(n)||n<1)throw Error('Invalid --limit');cells=cells.slice(0,n);}
  return {modes,...street,parity:{profiles:['T1','T3'],views:structuredClone(standard),flags:'gfx2=0',selfControl:{tree:'final',boots:2},stableFrames:8},counts:{profiles,flags,selection,cells,smoke:!!options.smoke},combined:{profile:'T1',flags,durationMs:60000},seed:314159};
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
// Conservative projected bounds, in canvas pixels (top-left origin). A box
// crossing the near plane stays a candidate; this is diagnostic, never a gate.
export function parityBoundsOverlap(points,bbox,width,height) {
  if(!points.length||points.some(p=>!p.every(Number.isFinite)||p[3]<=0))return true;
  const xs=points.map(p=>(p[0]/p[3]+1)*width/2),ys=points.map(p=>(1-p[1]/p[3])*height/2);
  return Math.min(...xs)<bbox.x+bbox.width&&Math.max(...xs)>=bbox.x&&Math.min(...ys)<bbox.y+bbox.height&&Math.max(...ys)>=bbox.y;
}
// Capture the submitted draw, after Three has uploaded its uniforms. Keep only
// the last completed game frame; no extra render or scene mutation is needed.
export function installParityDrawAuditInPage({overlapSource,bbox={x:287,y:79,width:33,height:37}}) {
  const h=__hp,r=h.renderer,gl=r.getContext(),overlap=(0,eval)('('+overlapSource+')');
  const audit=window.__xb10DrawAudit={bbox,enabled:false,draws:[],errors:[],uniforms:new WeakMap()};
  const original=r.renderBufferDirect;
  const off=h.hooks.on('frame',()=>{if(audit.enabled)audit.draws=[];});
  r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
    const value=original.apply(this,arguments);if(!audit.enabled)return value;
    try{
    const target=r.getRenderTarget(),world=camera===(h._aerialCam||h.camera),instances=[];
    if(world){
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      const box=geometry.boundingBox;
      if(box){
        const n=object.isInstancedMesh?object.count:1,local=new h.THREE.Matrix4(),m=new h.THREE.Matrix4(),v=new h.THREE.Vector4();
        for(let i=0;i<n;i++){
          if(object.isInstancedMesh){object.getMatrixAt(i,local);m.multiplyMatrices(object.matrixWorld,local);}else m.copy(object.matrixWorld);
          m.premultiply(camera.matrixWorldInverse).premultiply(camera.projectionMatrix);
          const points=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(v.set(x,y,z,1).applyMatrix4(m).toArray());
          if(overlap(points,bbox,r.domElement.width,r.domElement.height))instances.push(i);
        }
        if(!instances.length)return value;
      }
    }else if(scene===h.scene)return value; // Shadow cameras have a different pixel space.
    const program=gl.getParameter(gl.CURRENT_PROGRAM),uniforms={};
    if(program){
      let names=audit.uniforms.get(program);
      if(!names){names=Array.from({length:gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(program,i).name);audit.uniforms.set(program,names);}
      for(const name of names){const v=gl.getUniform(program,gl.getUniformLocation(program,name));uniforms[name]=ArrayBuffer.isView(v)?Array.from(v):v;}
    }
    audit.draws.push({object,geometry,material,target,program,world,instances,group:group?{start:group.start,count:group.count,materialIndex:group.materialIndex}:null,uniforms,
      state:{blend:gl.isEnabled(gl.BLEND),depthTest:gl.isEnabled(gl.DEPTH_TEST),depthWrite:gl.getParameter(gl.DEPTH_WRITEMASK),depthFunc:gl.getParameter(gl.DEPTH_FUNC),viewport:Array.from(gl.getParameter(gl.VIEWPORT)),scissor:Array.from(gl.getParameter(gl.SCISSOR_BOX)),scissorTest:gl.isEnabled(gl.SCISSOR_TEST)}});
    }catch(error){if(audit.errors.length<100)audit.errors.push(String(error));}
    return value;
  };
  const observed=r.renderBufferDirect;
  audit.release=()=>{audit.enabled=false;audit.draws=[];off();if(r.renderBufferDirect===observed)r.renderBufferDirect=original;delete window.__xb10DrawAudit;};
}
// Read held-frame GPU storage, including the half-float values BEFORE tone
// mapping/dither. Restore raw GL bindings so Three's cached state stays valid.
export async function auditParityDrawsInPage() {
  const h=__hp,r=h.renderer,gl=r.getContext(),a=window.__xb10DrawAudit;
  if(!a?.enabled)return null;
  const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  const serial=v=>v?.isTexture?{texture:v.name||null}:v?.toArray?v.toArray():ArrayBuffer.isView(v)?Array.from(v):v;
  const uniforms=material=>Object.fromEntries(Object.entries(material?.uniforms||{}).map(([k,v])=>[k,serial(v.value)]));
  const reference=o=>{const parts=[];for(let p=o;p;p=p.parent)parts.push(`${p.name||p.type}[${p.parent?.children.indexOf(p)??0}]`);return parts.reverse().join('/');};
  const textures=new Map(),geometries=new Map(),draws=[];
  const gpuRead=(texture,level,rect=null)=>{
    const image=texture.image,w=Math.max(1,image.width>>level),ht=Math.max(1,image.height>>level),box=rect||{x:0,y:0,width:w,height:ht};
    const handle=r.properties.get(texture).__webglTexture;if(!handle)throw Error('Texture not uploaded');
    const prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),fbo=gl.createFramebuffer();
    try{
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,level);
      if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Texture level not color-readable');
      const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE),format=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT);
      if(format!==gl.RGBA)throw Error('Unsupported GPU read format '+format);
      const Type=type===gl.FLOAT?Float32Array:type===gl.HALF_FLOAT?Uint16Array:type===gl.UNSIGNED_BYTE?Uint8Array:null;
      if(!Type)throw Error('Unsupported GPU read type '+type);
      const data=new Type(box.width*box.height*4);gl.readPixels(box.x,box.y,box.width,box.height,format,type,data);
      const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('GPU read error '+error);
      return {data,type,format,width:box.width,height:box.height,x:box.x,y:box.y,origin:'bottom-left'};
    }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prev);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);gl.deleteFramebuffer(fbo);}
  };
  async function textureAudit(texture){
    if(textures.has(texture))return textures.get(texture).id;
    const row={id:textures.size,name:texture.name||null,width:texture.image?.width??null,height:texture.image?.height??null,version:texture.version,
      colorSpace:texture.colorSpace,minFilter:texture.minFilter,magFilter:texture.magFilter,anisotropy:texture.anisotropy,flipY:texture.flipY,generateMipmaps:texture.generateMipmaps,matrix:texture.matrix?.toArray(),levels:[]};textures.set(texture,row);
    if(!texture.isTexture||texture.isCubeTexture||texture.isDataArrayTexture||texture.isCompressedTexture){row.error='Unsupported texture target';return row.id;}
    if(!(row.width>0&&row.height>0)){row.error='Texture dimensions unavailable';return row.id;}
    const levels=texture.generateMipmaps?Math.floor(Math.log2(Math.max(row.width,row.height)))+1:Math.max(1,texture.mipmaps?.length??0);
    for(let level=0;level<levels;level++)try{const {data,...meta}=gpuRead(texture,level);row.levels.push({level,...meta,sha256:await hash(data)});}catch(e){row.levels.push({level,error:String(e)});break;}
    return row.id;
  }
  async function attributeAudit(attr){
    const row={itemSize:attr.itemSize,count:attr.count,sha256:null};
    try{const data=attr.isInterleavedBufferAttribute?attr.data.array:attr.array;if(!ArrayBuffer.isView(data))throw Error('CPU attribute bytes unavailable');row.sha256=await hash(new Uint8Array(data.buffer,data.byteOffset,data.byteLength).slice());}catch(error){row.error=String(error);}
    return row;
  }
  for(const d of a.draws){
    if(!geometries.has(d.geometry)){
      const g=d.geometry,attributes={};
      for(const [key,attr]of Object.entries(g.attributes))attributes[key]=await attributeAudit(attr);
      geometries.set(g,{id:geometries.size,attributes,index:g.index?await attributeAudit(g.index):null});
    }
    const maps={};for(const [slot,texture]of Object.entries(d.material))if(texture?.isTexture)maps[slot]=await textureAudit(texture);
    for(const [key,u]of Object.entries(d.material.uniforms||{}))if(u.value?.isTexture)maps['uniforms.'+key]=await textureAudit(u.value);
    draws.push({reference:reference(d.object),world:d.world,instances:d.instances,group:d.group,geometry:geometries.get(d.geometry).id,
      matrix:d.object.matrixWorld.toArray(),target:d.target?.texture?.name||(!d.target?'screen':'unnamed-RT'),
      material:{name:d.material.name,type:d.material.type,color:d.material.color?.toArray(),opacity:d.material.opacity,transparent:d.material.transparent,depthWrite:d.material.depthWrite,side:d.material.side,alphaTest:d.material.alphaTest,polygonOffset:d.material.polygonOffset,polygonOffsetFactor:d.material.polygonOffsetFactor,polygonOffsetUnits:d.material.polygonOffsetUnits,maps},
      state:d.state,uniforms:d.uniforms});
  }
  const lighting=[];
  if(h.scene.environment?.isTexture)lighting.push({reference:'scene.environment',texture:await textureAudit(h.scene.environment)});
  const lights=[];h.scene.traverse?.(o=>{if(o.isLight)lights.push(o);});
  for(const light of lights){const row={reference:reference(light),type:light.type,intensity:light.intensity,color:light.color?.toArray(),matrix:light.matrixWorld.toArray()};
    if(light.shadow){row.shadow={matrix:light.shadow.matrix.toArray(),bias:light.shadow.bias,normalBias:light.shadow.normalBias,radius:light.shadow.radius,mapSize:light.shadow.mapSize.toArray()};if(light.shadow.map)row.shadow.texture=await textureAudit(light.shadow.map.texture);}
    lighting.push(row);
  }
  const post=h.post,sp=post?.scenePass,targets=[];
  for(const [name,target]of [['scene',sp?.sceneRT],['ao',sp?.aoRT],['blur',sp?.blurRT],['composer.read',post?.composer?.readBuffer],['composer.write',post?.composer?.writeBuffer]]){
    if(!target)continue;
    const sx=target.width/r.domElement.width,sy=target.height/r.domElement.height,x=Math.floor(a.bbox.x*sx),right=Math.ceil((a.bbox.x+a.bbox.width)*sx),top=Math.floor(a.bbox.y*sy),bottom=Math.ceil((a.bbox.y+a.bbox.height)*sy);
    const rect={x,y:target.height-bottom,width:right-x,height:bottom-top};
    try{const {data,...meta}=gpuRead(target.texture,0,rect);targets.push({name,...meta,sha256:await hash(data),values:Array.from(data)});}catch(e){targets.push({name,error:String(e)});}
  }
  const atlas=h.world.shopSignAtlas,slots=[];
  if(atlas){const ready=atlas.mesh.geometry.getAttribute('aSignReady').array,born=atlas.mesh.geometry.getAttribute('aSignBorn').array;
    for(let cell=0;cell<atlas.lru.owner.length;cell++){const id=atlas.lru.owner[cell];slots.push({cell,id,wanted:id<0?0:atlas.residency.wanted[id],submitted:cell<atlas.mesh.count,ready:ready[cell],born:born[cell],matrix:Array.from(atlas.mesh.instanceMatrix.array.subarray(cell*16,cell*16+16))});}}
  const hits=[],ray=new h.THREE.Raycaster(),camera=h._aerialCam||h.camera;
  for(const [x,y]of [[a.bbox.x+a.bbox.width/2,a.bbox.y+a.bbox.height/2],[a.bbox.x,a.bbox.y],[a.bbox.x+a.bbox.width-1,a.bbox.y+a.bbox.height-1]]){
    ray.setFromCamera(new h.THREE.Vector2(x/r.domElement.width*2-1,1-y/r.domElement.height*2),camera);
    const objects=[...new Set(a.draws.filter(d=>d.world).map(d=>d.object))];
    const errors=[],found=[];
    for(const object of objects)try{found.push(...ray.intersectObject(object,false));}catch(error){errors.push({reference:reference(object),error:String(error)});}
    hits.push({pixel:[x,y],errors,hits:found.sort((a,b)=>a.distance-b.distance).slice(0,8).map(hit=>({reference:reference(hit.object),distance:hit.distance,point:hit.point.toArray(),uv:hit.uv?.toArray(),faceIndex:hit.faceIndex,materialIndex:hit.face?.materialIndex,instanceId:hit.instanceId}))});
  }
  return {schema:'hp-xb10-draw-audit/1',observerErrors:a.errors,bbox:a.bbox,viewport:{width:r.domElement.width,height:r.domElement.height},draws,geometries:[...geometries.values()],textures:[...textures.values()],hits,lighting,
    signs:atlas?{drawn:atlas.stats.drawn,instances:atlas.mesh.count,slots}:null,
    post:{toneMapping:r.toneMapping,exposure:r.toneMappingExposure,outputColorSpace:r.outputColorSpace,aoEnabled:sp?.aoEnabled??null,ao:uniforms(sp?.aoMat),blur:uniforms(sp?.blurMat),composite:uniforms(sp?.compMat),final:uniforms(post?.finalPass?.material),passes:post?.composer?.passes?.map(p=>({type:p.constructor.name,enabled:p.enabled,renderToScreen:p.renderToScreen})),targets}};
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
  // Captures await atlas/program audits after holding rAF. Retain that frame
  // when the compositor consumes the default WebGL drawing buffer meanwhile.
  const canvas=window.HTMLCanvasElement?.prototype;
  if(canvas){native.canvasGetContext=canvas.getContext;native.parityGetContext=canvas.getContext=function(type,attributes){
    return native.canvasGetContext.call(this,type,/^(?:webgl2?|experimental-webgl)$/.test(type)?{...attributes,preserveDrawingBuffer:true}:attributes);
  };}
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
  window.__xb10DrawAudit?.release();
  window.__xb10ProgramAudit?.release();
  __hp.golden?.release();const native=window.__xb10NativeClock,clock=window.__goldenClock;
  clock?.resume();Object.defineProperty(performance,'now',{configurable:true,value:native.now});Date.now=native.date;
  window.requestAnimationFrame=native.raf;window.cancelAnimationFrame=native.cancel;
  if(native.parityGetContext&&window.HTMLCanvasElement?.prototype.getContext===native.parityGetContext)window.HTMLCanvasElement.prototype.getContext=native.canvasGetContext;
  for(const patch of native.clockPatches)patch.proto.getDelta=patch.getDelta;
  for(const instance of native.clocks){if(typeof instance.reset==='function')instance.reset();else instance.start();}
  native.parityActive=false;native.clockFrozen=false;delete window.__goldenClock;
  __hp.gfx?.stats?.stop();__hp.traffic?.setEnabled?.(true);__hp.aerialOff();
  return {perfStatic:!!__hp.perfStatic,clockFrozen:native.clockFrozen,imageClock:!!window.__goldenClock,goldenHook:!!__hp.golden};
}
// Capture actual submitted and linked GLSL, not Three's cache key.
export async function parityProgramSources(page) {
  const programs=await page.evaluate(()=>{
    const h=__hp,gl=h.renderer.getContext(),audit=window.__xb10ProgramAudit?.snapshot(h.scene);
    return (h.renderer.info.programs||[]).map(p=>{
      const ownership=audit?.get(p)??{excluded:false,reason:null,owners:[]};
      const saved=window.__xb10LinkedSources?.get(p.program);if(saved)return {...saved,ownership};
      const stages={vertex:[],fragment:[]};for(const shader of gl.getAttachedShaders(p.program)||[]){const text=gl.getShaderSource(shader);stages[gl.getShaderParameter(shader,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment'].push(text);}return {...stages,ownership};
    });
  });
  if(!programs.length||programs.some(p=>!p.vertex.length||!p.fragment.length||[...p.vertex,...p.fragment].some(v=>typeof v!=='string'||!v.length)))throw Error('Actual linked program GLSL unavailable');
  const raw=programs.map(p=>{const source={vertex:p.vertex.slice().sort(),fragment:p.fragment.slice().sort()},hash=sha256(JSON.stringify(source));return {sha256:hash,vertexSha256:source.vertex.map(sha256),fragmentSha256:source.fragment.map(sha256),...source,ownership:p.ownership??{excluded:false,reason:null,owners:[]}};});
  const unique=rows=>[...new Map(rows.map(p=>[p.sha256,p])).values()].sort((a,b)=>a.sha256.localeCompare(b.sha256));
  // Deduplicate after eligibility: an identical live program protects its hash
  // even when another cancelled owner compiled the same GLSL independently.
  const eligible=unique(raw.filter(p=>!p.ownership.excluded)),kept=new Set(eligible.map(p=>p.sha256));
  if(!eligible.length)throw Error('No eligible linked GLSL programs');
  return {programs:eligible,rawPrograms:unique(raw),audit:{schema:'hp-xb10-program-eligibility/1',rawProgramCount:raw.length,rawSourceSet:unique(raw).map(p=>p.sha256),excluded:raw.filter(p=>p.ownership.excluded&&!kept.has(p.sha256)).map(p=>({sha256:p.sha256,...p.ownership}))}};
}
export async function standardView(page,view,index,{parity=false,streetReadyMs=0}={}) {
  const result=await page.evaluate(async({view,index,parity,settleSource,stepSource})=>{
    const h=__hp;if(parity)__goldenClock.beginShot(60000+index*10000);
    if(window.__xb10DrawAudit)window.__xb10DrawAudit.enabled=parity&&view.id==='game_8';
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
  result.streetReady=await waitForStreet(page,{timeoutMs:streetReadyMs,enabled:!parity});
  if(result.streetReady.status==='FAILED'){result.settled=false;result.status='FAILED';}
  return result;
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
  let browser,bakedPlans=null;
  const streetWait=flags=>({timeoutMs:plan.streetReadyMs,enabled:!!flags&&new URLSearchParams(flags).get('gfx2')!=='0',injected:!!plan.streetPlans});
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
      }
      page.on('pageerror',e=>session.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&session.consoleErrors.length<200)session.consoleErrors.push(m.text().slice(0,500));});
      page.on('response',r=>{if(r.status()>=400)session.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});page.on('requestfailed',r=>session.requestFailures.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
      const params=new URLSearchParams({qa:'1',server:'off',aq:'0',qaTier:String(profileTier[profile]),qaProfile:profile,time:'17:20',timefreeze:'1',weather:'clear',cityx:'1',assetsrc:'local'});
      if(bakedPlans&&streetWait(flags).enabled)params.set('streetplans',STREET_PLANS_PATH);
      const url=`http://127.0.0.1:${servers[tree].port}/index.html?${params}${flagsSuffix(flags)}`;session.url=url;console.log('Boot '+key);save();
      const navigationStarted=Date.now();session.navigationAt=new Date(navigationStarted).toISOString();
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:300000});await enterSolo(page);
      session.bootSeconds=(Date.now()-navigationStarted)/1000;session.enterSoloDoneAt=new Date().toISOString();save();
      if(parity)Object.assign(session,await page.evaluate(()=>({parityWarmup:__hp.parityWarmup??null,programOwnerAudit:window.__xb10ProgramAudit?.schema??null})));
      if(parity&&!session.cellAtlasInjection.requests)throw Error('Cell atlas probe injection route was not used');
      await page.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();document.querySelector('[data-coach="resident.later"]')?.click();for(const id of ['hud','dialogue','prompt','toast','banner','touchControls','gpuWarn','minimap','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}const rt=__hp.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}window.__xb10StandardLens={fov:__hp.camera.fov,near:__hp.camera.near,far:__hp.camera.far};__hp.pinQuality(true);});
      await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important}'});
      Object.assign(session,await page.evaluate(async profile=>{const h=__hp,{resolveProfile}=await import('/js/gfx/bench.js');return {tier:h.tier,gpu:h.gpu,...resolveProfile(h,profile),gfxKeys:Object.keys(h.gfx||{}),street:h.gfx?.street?.stats?.()??null};},profile));
      session.flagsModulePresent=fs.existsSync(path.join(roots[tree],'js/gfx/flags.js'));session.softwareOverrides={viewport:{width:320,height:180},dpr:1,msaa:0};
      if(parity){
        const json=await loadScenes(path.join(roots[tree],'tools/qa/gfx/golden_scenes.json'));
        await page.evaluate(installParityDrawAuditInPage,{overlapSource:parityBoundsOverlap.toString()});
        // Reuse the golden plan, clock and runtime image hook, with the existing screenshot helper.
        const p=makePlan(json,{...parseArgs(['--tree',roots[tree],'--render','pc','--label','before','--flags','gfx2=0','--plan']),port:servers[tree].port});
        await page.evaluate(async data=>{await import('/js/gfx/golden_hook.js');__hp.golden.load(data);__goldenClock.beginShot(60000);await __hp.golden.apply('C1','main','walk');return __hp.golden.settle();},p.data);
      }else{await configureSession(page,{profile,software:true});session.streetReady=await waitForStreet(page,streetWait(flags));if(session.streetReady.status==='FAILED')throw Error(session.streetReady.error);}
      session.readyAt=new Date().toISOString();save();return {page,ctx,session,close:async()=>{try{await ctx.close();}catch(e){session.cleanupError=String(e);}finally{session.closed=true;save();}}};
    }catch(e){session.error=String(e.stack||e);session.status='FAILED';
      if(!parity&&plan.modes.includes('counts'))for(const cell of countCells(profile))result.counts.records.push({key:`${key}|${cell.id}`,cell:cell.id,profile,flags,baselineOnly:!streetWait(flags).enabled,status:'FAILED',streetReady:session.streetReady??{status:'FAILED',error:session.error},error:session.error,rows:[]});
      if(!parity&&plan.modes.includes('combined')&&profile==='T1')Object.assign(result.combined,{status:'FAILED',pass:false,streetReady:session.streetReady??{status:'FAILED',error:session.error},error:session.error,drive:{startedAt:null,requestedMs:60000,samples:[],frames:0,elapsedMs:0}});
      await ctx.close().catch(error=>{session.cleanupError=String(error);});session.closed=true;save();throw e;}
  }
  const countCells=profile=>goldenViews(sourceScenes,['T1','T2M','T0'].includes(profile)?'phone':'pc',plan.counts.selection).slice(0,plan.counts.cells.length);
  async function countSession(g,profile,{baselineOnly=false}={}) {
    for(const cell of countCells(profile)){
      const record={key:`${g.session.key}|${cell.id}`,cell:cell.id,profile,flags:g.session.flags,baselineOnly,identity:identities.final,expectedPins:cell.pins,pose:cell.pose,catalog,rows:[],errors:[]};result.counts.records.push(record);save();
      try{
        await applyGoldenCell(g.page,cell);record.streetReady=await waitForStreet(g.page,streetWait(g.session.flags));if(record.streetReady.status==='FAILED')throw Error(record.streetReady.error);await g.page.waitForTimeout(1800);
        const m=await collectWindow(g.page),pins=await readPins(g.page);m.memoryAudit={...m.memoryAudit,assetFallback:servers.final.assetFallback,fullAssetsRequired:profileTier[profile]>=2,assetsSha:identities.final.assetsSha};
        Object.assign(record,{window:m.w,bytes:m.bytes,memoryAudit:m.memoryAudit,pins,completed:m.completed,elapsedMs:m.elapsedMs,settleMs:1800,gpu:m.gpu,tier:m.tier,profileSource:m.profileSource});
        record.errors.push(...pinIssues(pins,cell));if(m.profile!==profile||m.tier!==profileTier[profile]||m.w.n<60||m.completed<60)record.errors.push('Profile/tier/completed rendered-frame mismatch');
        const baselineKey=`${profile}|${cell.id}`;
        if(baselineOnly)baselines.set(baselineKey,{key:record.key,programs:m.w.programs,profile,flags:'gfx2=0',source:'same-profile flag-off, real-clock completed window',history:plan.modes.includes('parity')&&['T1','T3'].includes(profile)?'views_std/24':'golden-only'});
        record.baseline=baselines.get(baselineKey)??null;
        const checked=evaluateWindow(profile,m.w,m.bytes,record.baseline,{software:true,memoryAudit:m.memoryAudit,catalog,profileSource:m.profileSource});Object.assign(record,{evaluation:checked.evaluation,rows:checked.rows,correctedWindow:checked.corrected,estimateSources:checked.sources,frameProxy:checked.frameProxy,countMeasured:checked.countMeasured,countPass:checked.countPass});
        if(!checked.countMeasured||record.errors.length)throw Error(record.errors.join('; ')||'Applicable count/memory rows are UNMEASURED');
        console.log(JSON.stringify({counts:cell.id,profile,baselineOnly,frames:m.w.n,rows:record.rows.filter(r=>COUNT_KEYS.includes(r.key)).map(r=>[r.key,r.value,r.status])}));save();
      }catch(e){record.status='FAILED';record.error=String(e.stack||e);save();}
    }
  }
  async function paritySession(g,profile,role) {
    const allSources=new Map();
    for(const [index,view]of plan.parity.views.entries()){
      const captureStarted=Date.now();
      const dir=path.join(out,'parity'),file=`${profile}-${view.id}.png`,basePath=path.join(dir,'.base-'+file),controlPath=path.join(dir,'.control-'+file);
      const settle=await standardView(g.page,view,index,{parity:true});
      const cellAtlas=await g.page.evaluate(auditCellAtlasInPage);
      const captured=await parityProgramSources(g.page),programs=captured.programs;for(const p of captured.rawPrograms)allSources.set(p.sha256,p);
      const png=await canvasScreenshot(g.page),decoded=decodePng(png),hashes=programs.map(p=>p.sha256);
      const row={profile,view:view.id,tree:g.session.tree,bootRole:role,captureSeconds:(Date.now()-captureStarted)/1000,sourceSet:hashes,programEligibility:captured.audit,rgbaSha256:sha256(decoded.data),width:decoded.width,height:decoded.height,settle,cellAtlas,pixelStats:pixelStats(decoded),pass:false};
      if(view.id==='game_8'){
        const audit=await g.page.evaluate(auditParityDrawsInPage).catch(error=>({schema:'hp-xb10-draw-audit/1',error:String(error)}));
        if(audit){const file=`${role}-${profile}-${view.id}-draws.json.gz`,bytes=gzipSync(JSON.stringify(audit));fs.writeFileSync(path.join(dir,file),bytes);row.drawAudit={file,sha256:sha256(bytes),schema:audit.schema};}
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
      Object.assign(result.combined,await prepareStreetDrive(g.page,streetWait(g.session.flags)));save();
      if(result.combined.streetActivationCreates.length)result.combined.findings=[{owner:'GBFXa/XB5b',streetActivationCreates:result.combined.streetActivationCreates}];
      if(result.combined.streetReady.status==='FAILED')throw Error(result.combined.streetReady.error);
      await g.page.evaluate(()=>{window.__xb10DriveFrames=0;});
      await g.page.keyboard.down('ArrowUp');
      start=Date.now();drive.startedAt=new Date(start).toISOString();
      while(Date.now()-start<60000){await g.page.waitForTimeout(Math.min(1000,60000-(Date.now()-start)));drive.samples.push(await g.page.evaluate(()=>({at:performance.now(),position:__hp.pState.pos.toArray(),mounted:!!__hp.pState.mounted,frames:window.__xb10DriveFrames})));save();}
    }catch(e){drive.error=String(e.stack||e);result.combined.status='FAILED';result.combined.streetReady??={status:'FAILED',error:drive.error};}
    finally{await g.page.keyboard.up('ArrowUp').catch(()=>{});await g.page.evaluate(()=>{window.__xb10DriveOff?.();}).catch(()=>{});drive.elapsedMs=drive.startedAt?Date.now()-start:0;drive.frames=drive.samples.at(-1)?.frames??0;}
    if(options.checks){const file=fs.realpathSync(path.resolve(final,options.checks));if(!file.startsWith(fs.realpathSync(final)+path.sep))throw Error('Checks module must be inside final repository');const module=await import(pathToFileURL(file));if(typeof module.probeChecks!=='function')throw Error('Checks module must export probeChecks({page,profile})');try{result.combined.result=await module.probeChecks({page:g.page,profile:'T1'});}catch(e){result.combined.checkError=String(e.stack||e);}}
    const checked=validateProbeChecks(result.combined.result);result.combined.validation=checked;result.combined.pass=!drive.error&&drive.elapsedMs>=60000&&drive.frames>0&&checked.valid;save();
  }
  save();
  try{
    if(plan.streetPlans){try{bakedPlans=await loadStreetPlans(plan.streetPlans,final,plan.counts.profiles,identities.final);result.streetPlans={dir:bakedPlans.dir,manifestSha256:bakedPlans.manifestSha256};}catch(error){for(const profile of plan.counts.profiles)for(const cell of countCells(profile))result.counts.records.push({profile,cell:cell.id,status:'FAILED',streetReady:{status:'FAILED',error:String(error)},error:String(error),rows:[]});throw error;}}
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
    for(const [tree,root]of Object.entries(roots)){servers[tree]=await startServer(root,0,{env:'box',streetPlans:tree==='final'?bakedPlans:null});allowRuntimeInputs(servers[tree],root);}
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
        if(plan.modes.includes('parity')&&['T1','T3'].includes(profile)){g.session.standardViews=[];for(const [i,v]of plan.parity.views.entries()){const row={view:v.id,...await standardView(g.page,v,i,{streetReadyMs:plan.streetReadyMs})};g.session.standardViews.push(row);save();if(row.streetReady.status==='FAILED')throw Error(row.streetReady.error);}}
        await countSession(g,profile);if(plan.modes.includes('combined')&&profile==='T1')await combined(g);
      }finally{await g.close();}
    }
    if(plan.modes.includes('combined')&&result.combined.pass===null){const g=await boot('final','T1',plan.combined.flags);try{await combined(g);}finally{await g.close();}}
    if(plan.modes.includes('counts')){const records=result.counts.records.filter(r=>!r.baselineOnly);result.counts.schemaValid=records.length===plan.counts.profiles.length*plan.counts.cells.length&&result.counts.records.every(r=>r.countMeasured&&!r.error);result.counts.budgetPass=records.every(r=>r.countPass);result.counts.pass=result.counts.schemaValid&&(plan.counts.smoke||result.counts.budgetPass);result.counts.acceptance=plan.counts.smoke?'SMOKE-NOT-ACCEPTANCE':'BOX-COUNTS-ONLY';}
    result.pass=plan.modes.every(m=>result[m].pass===true);save();
  }catch(e){result.fatal=String(e.stack||e);result.pass=false;for(const mode of plan.modes)if(result[mode].pass===null)result[mode].pass=false;save();}
  finally{if(browser)await browser.close();for(const [tree,server]of Object.entries(servers)){result[tree+'Server']={assetFallback:server.assetFallback,notFound:server.notFound};await server.close();}result.closed=true;save();}
  return result;
}
export function parseProbeArgs(argv=[]){const street=parseStreetArgs(argv),options={};for(let i=0;i<argv.length;i++){const k=argv[i].replace(/^--/,'');if(k==='smoke'){options.smoke=true;continue;}if(!['mode','base','final','profiles','flags','cells','limit','checks','catalog','out','street-ready-ms','street-plans'].includes(k)||!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Unknown/missing option '+argv[i]);options[k]=argv[++i];}return {...options,...street};}
async function main(argv){const result=await runProbe(parseProbeArgs(argv));console.log(JSON.stringify({pass:result.pass,fatal:result.fatal,browserProcesses:result.browserProcesses,parity:result.parity.pass,counts:result.counts.pass,combined:result.combined.pass}));if(!result.pass)process.exitCode=1;}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
