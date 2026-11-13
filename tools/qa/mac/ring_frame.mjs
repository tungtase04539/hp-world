// RFRAME: offline synthetic ring evidence only; no runtime imports this tool.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRb1Server,markSplitNavigation} from './rb1_gpu.mjs';
import {createAssetFallback,instrumentAllocationSource,waitForRendererOrBootFailure,collectEnvironmentAllocation} from './ring_env_probe.mjs';
import {sourceFingerprints} from '../../gfx/ring_budget.mjs';
import {discCells,worstNeedCells} from '../../gfx/ring_regions.mjs';
import {readHalo} from '../../gfx/ring_lib/stream.mjs';
import {processCell} from '../../gfx/ring_lib/cell.mjs';
import {xb8b2AdmitReplica,selectInRingPoses,postUiBreakdown,classifyUnsizedTexture,explainMemLeft,hlodUnderCells} from '../../gfx/ring_frame_lib.mjs';
import {BUDGET} from '../../../js/gfx/budget.js';
import {LM} from '../../../js/mapdata.js';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const BASE='194f5a7b33163f27693f21fbf68795b3a9a66194';
const LABEL='Apple M5 Ultra Metal, not phone, not laptop',MIB=1048576,TIERS={T3:3,T2:2};
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f));
const readGz=f=>JSON.parse(gunzipSync(fs.readFileSync(f)));
const write=(f,v)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f+'.tmp',JSON.stringify(v)+'\n');fs.renameSync(f+'.tmp',f);};
const metal=g=>typeof g==='string'&&/Apple/i.test(g)&&/ANGLE.*Metal/i.test(g)&&!/SwiftShader|D3D11|software|llvmpipe/i.test(g);
const p95=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.max(0,Math.ceil(s.length*.95)-1)]??0;};
const git=args=>execFileSync('git',args,{cwd:ROOT,timeout:60000,maxBuffer:256*MIB,env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'},stdio:['ignore','pipe','ignore']});

// Copied from the pinned RB1 source; only the marked RFRAME seams extend it.
async function installSplit(golden){
  const h=window.__hp,r=h.renderer;
  const [{beginSplit,tagRoots,subsystemOf},{SUBSYS_GROUP},{geometryBytes,textureBytes,targetBytes},{groundHeightNoDeck},{LM}]=await Promise.all([
    import('/js/gfx/subsys.js'),import('/js/gfx/budget.js'),import('/js/gfx/stats.js'),import('/js/terrain.js'),import('/js/mapdata.js')]);
  h.pinQuality?.(true);h.camOcclusion?.(false);if(h.dayNight)h.dayNight.frozen=true;
  const environment=new Set(['water','sky','hlod']);
  const tag=()=>{h.scene.traverse(o=>{if(o.name==='horizon_hlod'||o.name==='horizon_ground')o.userData.gfxSys='hlod';});tagRoots(h.scene,h);};
  function allocation(exclude){
    const seen=new Set(),buffers=new Set(),textures=new Map(),attachments=new Set(),targets=new Set();
    let geometry=0,rt=0,unknownTextures=0;
    const scan=o=>{
      if(!o||typeof o!=='object'||seen.has(o)||ArrayBuffer.isView(o)||o instanceof ArrayBuffer)return;seen.add(o);
      if(o.isTexture){const bytes=textureBytes(o);textures.set(o,bytes);if(bytes<=0)unknownTextures++;return;}
      if(o.isBufferGeometry){geometry+=geometryBytes(o,buffers);return;}
      if(o.isBufferAttribute||o.isInterleavedBufferAttribute||o.isGLBufferAttribute){geometry+=geometryBytes({attributes:{a:o}},buffers);return;}
      if(o.isWebGLRenderTarget||o.isRenderTarget){if(!targets.has(o)){targets.add(o);rt+=targetBytes(o);}
        for(const t of o.textures??[o.texture])if(t)attachments.add(t);if(o.depthTexture)attachments.add(o.depthTexture);return;}
      if(Array.isArray(o)){o.forEach(scan);return;}
      if(o.isObject3D){if(exclude&&environment.has(subsystemOf(o)))return;
        scan(o.geometry);scan(o.material);scan(o.instanceMatrix);scan(o.instanceColor);scan(o.skeleton?.boneTexture);
        scan(o.shadow?.map);scan(o.shadow?.mapPass);o.children.forEach(scan);return;}
      if(o.isMaterial)scan(r.properties.get(o).uniforms);
      for(const [key,value]of Object.entries(o))if(!['parent','renderer','scene','camera','userData'].includes(key))scan(value);
    };
    h.scene.children.forEach(scan);scan(h.post?.composer?.readBuffer);scan(h.post?.composer?.writeBuffer);scan(h.post?.scenePass);
    if(!exclude){scan(h.scene.environment);scan(h.scene.background);}
    for(const [target,state]of globalThis.__nx186Allocation?.targets??[])
      if(state.renderer===r&&!state.disposed&&(!exclude||!globalThis.__nx186Allocation.pmrems.has(target)&&!target.isWebGLCubeRenderTarget))scan(target);
    let texture=0;for(const [t,bytes]of textures)if(!attachments.has(t))texture+=bytes;
    return {geometryBytes:geometry,textureBytes:texture,targetBytes:rt,allocatedBytes:geometry+texture+rt,unknownTextures,
      geometryAllocations:buffers.size,textureObjects:textures.size,targetObjects:targets.size};
  }
  const camera=()=>h._aerialCam||h.camera;
  const place=view=>{
    h.aerialOff();window.__rframePlacement={};let x,y,z;
    if(view.kind==='aerial'){h.teleport(0,0);h.aerial(0,0,2600,4200);}
    else{
      const groundAt=(x,z)=>{const height=groundHeightNoDeck(x,z);window.__rframePlacement={...window.__rframePlacement,ground:Number.isFinite(height)?height:0,terrainMissing:!Number.isFinite(height)};return Number.isFinite(height)?height:0;};
      const v=view.pose;
      // RFRAME: absolute in-ring pose, finite ground fallback, no spawn assumptions.
      if(view.worldPose){x=view.worldPose.x;z=view.worldPose.z;const ground=groundHeightNoDeck(x,z);
        window.__rframePlacement={requested:[x,z],terrainMissing:!Number.isFinite(ground),ground:Number.isFinite(ground)?ground:0};
        y=(Number.isFinite(ground)?ground:0)+v.eyeAboveGround;}
      else if(v){const lm=LM[v.lm];if(!lm)throw Error('missing landmark '+v.lm);x=lm[0]+v.dx;z=lm[1]+v.dz;y=groundAt(x,z)+v.eyeAboveGround;}
      else{x=1700*Math.sin(view.angle);z=1700*Math.cos(view.angle);y=groundAt(x,z)+24;}
      const yaw=v?.yaw??view.angle+Math.PI,pitch=v?.pitch??.08;
      h.teleport(x,z,yaw,pitch,.1);const c=h.camera;c.fov=v?.fov??62;c.position.set(x,y,z);
      if(v)c.lookAt(x+Math.sin(yaw)*100,y-Math.tan(pitch)*100,z+Math.cos(yaw)*100);else c.lookAt(0,y-24,0);
      c.updateProjectionMatrix();c.updateMatrixWorld(true);h._aerialCam=c;
    }
    return {matrix:camera().matrixWorld.toArray(),position:camera().position.toArray(),projection:camera().projectionMatrix.toArray()};
  };
  const update=()=>{const c=camera();h.world?.updateDynMatrices?.();h.horizonCity?.update(c,h.dayNight?.night??0,.5);
    h.cityx?.update?.(h.pState.pos,c,h.dayNight?.night??0,.5,[]);tag();};
  const frame=pose=>{
    const c=camera();c.matrix.fromArray(pose.matrix);c.matrix.decompose(c.position,c.quaternion,c.scale);c.updateMatrixWorld(true);update();
    const auto=r.info.autoReset;r.info.autoReset=false;r.info.reset();window.__rframeTap?.begin(c);const split=beginSplit(h.scene,r);let parts;
    window.__rb1Gate.allow=true;
    try{if(h.post?.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else r.render(h.scene,c);}
    finally{window.__rb1Gate.allow=false;parts=split.finish();r.info.autoReset=auto;}
    const groups=Object.fromEntries([...new Set(Object.values(SUBSYS_GROUP).filter(Boolean))].map(g=>[g,{callsTotal:0,trisTotal:0}]));
    for(const [sys,row]of Object.entries(parts)){const group=SUBSYS_GROUP[sys];if(!group)continue;
      groups[group].callsTotal+=row.callsMain+row.callsShadow;groups[group].trisTotal+=row.trisMain+row.trisShadow;}
    // Retain unclassified geometry and post-only renderer deltas explicitly.
    // Reserve them in post_ui so O3 never gives their allowance to the ring.
    const counted=Object.values(groups).reduce((a,g)=>({calls:a.calls+g.callsTotal,tris:a.tris+g.trisTotal}),{calls:0,tris:0});
    const residual={callsTotal:Math.max(0,r.info.render.calls-counted.calls),trisTotal:Math.max(0,r.info.render.triangles-counted.tris)};
    groups.post_ui.callsTotal+=residual.callsTotal;groups.post_ui.trisTotal+=residual.trisTotal;
    return {profile:h.gfx?.profile?.id,tier:h.tier,gpu:h.gpu,groups,parts,residual,renderer:{...r.info.render},rframe:window.__rframeTap?.finish(),gfx2:new URLSearchParams(location.search).get('gfx2')};
  };
  window.__rb1Split={async capture(view){
    const pose=place(view),begin=performance.now();let stable=0,last='',queues,settleFrames=0;
    do{
      await new Promise(requestAnimationFrame);settleFrames++;update();
      const hlod=h.horizonCity?.stats(),cityx=h.cityx?.stats();
      queues={hlodState:hlod?.state,hlodPending:hlod?.pending??0,hlodErrors:hlod?.errors??0,cityxPending:cityx?.pending??0,
        cityxTransitions:cityx?.handoff?.transitioning??0,cityxRetiring:cityx?.retiring??0,cityxError:h.cityxError??cityx?.error??null,kitPending:h.gfx?.kits?.queue??0,kitError:h.gfx?.kits?.error??null};
      if(queues.kitError)throw Error('RFRAME K kit runtime failed before synchronized capture: '+queues.kitError);
      const signature=JSON.stringify(queues),idle=queues.hlodState==='ready'&&!queues.hlodPending&&!queues.cityxPending&&!queues.cityxTransitions&&!queues.cityxRetiring&&!queues.cityxError&&!queues.kitPending&&!queues.kitError;
      stable=idle&&signature===last?stable+1:0;last=signature;
      if(performance.now()-begin>90000)throw Error('SPLIT queues not idle: '+view.id+' '+signature);
      if(stable<3||performance.now()-begin<3000)await new Promise(resolve=>setTimeout(resolve,50));
    }while(stable<3||performance.now()-begin<3000);
    const frames=[];for(let i=0;i<4;i++){await new Promise(requestAnimationFrame);frames.push(frame(pose));}
    const total=allocation(false),nonEnvironment=allocation(true);
    return {id:view.id,pose,settled:{pass:true,frames:settleFrames,stableFrames:stable,wallMs:performance.now()-begin,queues},
      frames,placement:{...window.__rframePlacement,player:[h.pState.pos.x,h.pState.pos.y,h.pState.pos.z]},allocation:{...total,excludingEnvironmentBytes:nonEnvironment.allocatedBytes,nonEnvironment}};
  }};
}

/** Actual per-object renderer deltas, including shadow callbacks and fullscreen
 * scenes. Reversible wrappers live only during a synchronized render call. */
async function installRframeTap(){
  const h=window.__hp,r=h.renderer,{subsystemOf}=await import('/js/gfx/subsys.js');
  const original=r.render;let draws=[],active=false;
  const family=o=>(o.type||o.constructor.name)+':'+(o.name||o.parent?.name||'anonymous').replace(/[-_]?\d+([_,].*)?$/,'');
  r.render=function(scene,camera,...rest){
    if(!active||!window.__rb1Gate.allow)return original.call(this,scene,camera,...rest);
    const restore=[],pass=scene===h.scene?'main':'post',stack=[];
    const patch=(o,before,after,shadow)=>{
      const first=o[before],last=o[after],ownFirst=Object.hasOwn(o,before),ownLast=Object.hasOwn(o,after),pending=[];
      o[before]=function(...args){first?.apply(this,args);const m=shadow?args[5]:args[4];const item={calls:r.info.render.calls,tris:r.info.render.triangles,childCalls:0,childTris:0,materialType:m?.type??o.material?.type??'unknown'};pending.push(item);stack.push(item);};
      o[after]=function(...args){const item=pending.pop();if(item){const calls=r.info.render.calls-item.calls,tris=r.info.render.triangles-item.tris,index=stack.lastIndexOf(item);stack.splice(index,1);if(index>0){stack[index-1].childCalls+=calls;stack[index-1].childTris+=tris;}
        draws.push({pass:shadow?'shadow':pass,gfxSys:pass==='post'?'post':subsystemOf(o),family:family(o),materialType:item.materialType,calls:Math.max(0,calls-item.childCalls),tris:Math.max(0,tris-item.childTris),horizonRing:o.userData.horizonRing??null,cell:o.userData.rframeCell??null});}last?.apply(this,args);};
      restore.push(()=>{if(ownFirst)o[before]=first;else delete o[before];if(ownLast)o[after]=last;else delete o[after];});
    };
    scene.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints||o.isSprite){patch(o,'onBeforeRender','onAfterRender',false);patch(o,'onBeforeShadow','onAfterShadow',true);}});
    try{return original.call(this,scene,camera,...rest);}finally{for(let i=restore.length-1;i>=0;i--)restore[i]();}
  };
  window.__rframeTap={begin(){draws=[];active=true;},finish(){active=false;const grouped=new Map();
    for(const row of draws){const key=JSON.stringify([row.pass,row.gfxSys,row.family,row.materialType,row.horizonRing,row.cell]);const old=grouped.get(key);if(old){old.calls+=row.calls;old.tris+=row.tris;}else grouped.set(key,{...row});}
    return {draws:[...grouped.values()]};}};
}

async function syntheticCells({rows,profile}){
  const h=window.__hp;
  if(window.__rframeSynthetic){h.scene.remove(window.__rframeSynthetic.root);window.__rframeSynthetic.root.traverse(o=>o.geometry?.dispose());window.__rframeSynthetic=null;}
  if(!rows.length)return {cells:[],materialSource:window.__rframeMaterials?.source??null};
  const [T,{kitsLibrary},{createLod2Material},{KIT_RENDER},{geometryBytes}]=await Promise.all([import('/lib/three.module.js'),import('/js/gfx/kits/runtime.js'),import('/js/gfx/materials/facade_card.js'),import('/js/gfx/kits/render_consts.js'),import('/js/gfx/stats.js')]);
  if(!window.__rframeMaterials){
    const library=await kitsLibrary();let lod2=null,card=null,depth=null;
    h.scene.traverse(o=>{for(const m of [o.material].flat().filter(Boolean)){if(m.userData?.kitLod2&&!lod2){lod2=m;depth=o.customDepthMaterial;}if(m.userData?.kitCard&&!card)card=m;}});
    const source=lod2?'kitsLibrary/scene-instance':'factory';
    if(!lod2)lod2=createLod2Material({profile});
    window.__rframeMaterials={library,lod2,card,depth,source,libraryPresent:!!library,cardBorrowed:!!card};
  }
  const materials=window.__rframeMaterials,root=new T.Group(),cells=[];
  root.name='rframe_synthetic_ring';root.userData.gfxSys='cityx';
  // Publish the owner immediately, so failure cleanup can dispose partial builds.
  window.__rframeSynthetic={root};h.scene.add(root);
  for(const row of rows){
    const response=await fetch('/__xb8c1_decode/'+row.id+'?profile='+profile);if(!response.ok)throw Error('RFRAME decode HTTP '+response.status+' '+row.id);
    const cell=await response.json(),chunks=cell.kit?.lod1?.entries?.flatMap(e=>e.chunks);if(!chunks)throw Error('RFRAME FULL lod1 missing '+row.key);
    const group=new T.Group();group.name='rframe_cell_'+row.key;group.userData.rframeCell=row.key;root.add(group);let bytes=0,tris=0,meshes=0,cardMeshes=0;
    for(const chunk of chunks){
      const g=new T.BufferGeometry(),rename={positions:'position',normals:'normal',uvs:'uv',colors:'color'};
      // k=1 STREAM decode/construction order; no slicing or geometry simplification.
      for(const [key,attr]of Object.entries(chunk)){if(!attr?.type||typeof attr.data!=='string')continue;
        const text=atob(attr.data),raw=Uint8Array.from(text,c=>c.charCodeAt(0)),array=new window[attr.type](raw.buffer),name=rename[key]??key;
        const attribute=new T.BufferAttribute(array,attr.size,name==='color'||name==='normal'&&array instanceof Int8Array);
        name==='index'?g.setIndex(attribute):g.setAttribute(name,attribute);}
      if(!g.attributes.position||!g.index)throw Error('RFRAME actual position/index missing');
      const useCard=chunk.kind==='card'&&materials.card,material=useCard?materials.card:materials.lod2;
      // Borrowed core materials use the runtime's packed vertex ABI. Preserve
      // k=1 source topology; copy the same identity/card packing only when needed.
      if(material.userData.kitPacked){const n=g.attributes.position.count,get=(name,i,j=0)=>g.getAttribute(name)?.getComponent(i,j)??0;
        const pack=(name,fields)=>{const data=new Float32Array(n*4);for(let i=0;i<n;i++)fields.forEach(([key,j=0],k)=>data[i*4+k]=get(key,i,j));g.setAttribute(name,new T.BufferAttribute(data,4));};
        pack('kitIdentity',[['kitBld'],['kitWin'],['kitWinFB',0],['kitWinFB',1]]);for(const name of ['kitBld','kitWin','kitWinFB','gfxLayer','gfxAux'])g.deleteAttribute(name);
        if(useCard){pack('kitCard',[['cardLayer'],['cardUV',0],['cardUV',1]]);for(const name of ['cardLayer','cardUV','cardRect','kitFX'])g.deleteAttribute(name);}
        else for(const name of ['cardLayer','cardUV','cardRect','kitFX'])g.deleteAttribute(name);
        // Reserved generic fade identity belongs to no real core building.
        for(let i=0;i<n;i++)g.attributes.kitIdentity.setX(i,0);
      }else if(g.attributes.kitBld)g.attributes.kitBld.array.fill(0);
      g.computeBoundingBox();g.computeBoundingSphere();const mesh=new T.Mesh(g,material);mesh.name='rframe_'+(chunk.kind??'chunk');mesh.userData={gfxSys:'cityx',rframeCell:row.key};
      mesh.castShadow=!!h.renderer.shadowMap.enabled&&(KIT_RENDER.shadow[profile]?.live??0)>0;mesh.receiveShadow=true;
      mesh.customDepthMaterial=useCard?material.userData.depthMaterial:materials.depth??material.userData.depthMaterial;
      group.add(mesh);bytes+=geometryBytes(g);tris+=g.index.count/3;meshes++;if(useCard)cardMeshes++;
    }
    group.updateMatrixWorld(true);cells.push({key:row.key,calls:meshes,tris,bytes,meshes,cardMeshes,costSource:'actual-built-lod1-geometry; calls are authored meshes, frame taps give rendered main+shadow'});
  }
  root.updateMatrixWorld(true);return {cells,materialSource:materials.source,libraryPresent:materials.libraryPresent,cardBorrowed:materials.cardBorrowed,fadeIdentity:'reserved zero',packing:'runtime packed ABI for borrowed materials; exact source topology'};
}

async function collectTextureTable(){
  const h=window.__hp,r=h.renderer,{subsystemOf}=await import('/js/gfx/subsys.js'),{textureBytes}=await import('/js/gfx/stats.js');
  const textures=new Map(),targets=new Map(),seen=new Map();
  const image=i=>i?{kind:i.constructor?.name??typeof i,width:i.width??null,height:i.height??null,depth:i.depth??1,naturalWidth:i.naturalWidth??null,naturalHeight:i.naturalHeight??null,videoWidth:i.videoWidth??null,videoHeight:i.videoHeight??null}: {kind:'undefined'};
  const texture=(t,owner,chain,attachment=false)=>{if(!t?.isTexture)return;let row=textures.get(t);if(row){if(!row.sharers.includes(owner))row.sharers.push(owner);if(row.ownerChains.length<12)row.ownerChains.push(chain.slice(-3));row.attachment||=attachment;return;}
    let raw=t.image??t.source?.data;const gl=globalThis.__nx186TextureStorage?.textures.get(r.properties.get(t).__webglTexture);
    let basename='';for(const i of Array.isArray(raw)?raw:[raw]){const src=i?.currentSrc??i?.src??i?.image?.src;if(typeof src==='string'&&!src.startsWith('data:')&&!src.startsWith('blob:')){try{basename=new URL(src,location.href).pathname.split('/').pop();}catch{}}}
    row={id:t.uuid,ctor:t.constructor.name,name:t.name||'',subsystem:owner,sharers:[owner],ownerChains:[chain.slice(-3)],flags:Object.fromEntries(['Data','DataArray','Data3D','Compressed','CompressedArray','Cube','Video','Depth','RenderTarget'].map(k=>[k,!!t['is'+k+'Texture']])),image:Array.isArray(raw)?{kind:'Array',faces:raw.map(i=>image(i.image??i))}:image(raw),mips:t.mipmaps?.map(m=>({width:m.width,height:m.height,depth:m.depth??1,bytes:m.data?.byteLength??0}))??[],generateMipmaps:t.generateMipmaps,format:t.format,type:t.type,internalFormat:t.internalFormat,estimatedBytes:textureBytes(t),gl:gl?structuredClone(gl):null,sourceBasename:basename,attachment};textures.set(t,row);
  };
  const scan=(o,owner,chain)=>{if(!o||typeof o!=='object'||ArrayBuffer.isView(o)||o instanceof ArrayBuffer)return;
    if(o.isTexture){texture(o,owner,chain);return;}
    if(o.isWebGLRenderTarget||o.isRenderTarget){if(!targets.has(o)){targets.set(o,{id:o.uuid??o.texture?.uuid,width:o.width,height:o.height,depth:o.depth??1,samples:o.samples,depthBuffer:o.depthBuffer,stencilBuffer:o.stencilBuffer,subsystem:owner});for(const t of o.textures??[o.texture])texture(t,owner,[...chain,'color'],true);texture(o.depthTexture,owner,[...chain,'depth'],true);}return;}
    if(o.isBufferGeometry||o.isBufferAttribute)return;const owners=seen.get(o)??new Set();if(owners.has(owner))return;owners.add(owner);seen.set(o,owners);
    if(o.isObject3D){const sys=subsystemOf(o);scan(o.material,sys,[o.parent?.name||'scene',o.name||o.type,'material']);scan(o.shadow?.map,'shared',[o.name,'shadow','map']);for(const c of o.children)scan(c,sys,[...chain,c.name||c.type]);return;}
    if(o.isMaterial)scan(r.properties.get(o).uniforms,owner,[...chain,'compiled-uniforms']);
    if(Array.isArray(o)){o.forEach((v,i)=>scan(v,owner,[...chain,String(i)]));return;}
    for(const [k,v]of Object.entries(o))if(!['parent','renderer','scene','camera','userData'].includes(k))scan(v,owner,[...chain,k]);
  };
  scan(h.scene,'scene',['scene']);scan(h.scene.environment,'sky',['scene','environment']);scan(h.scene.background,'sky',['scene','background']);scan(h.post?.composer?.readBuffer,'shared',['post','readBuffer']);scan(h.post?.composer?.writeBuffer,'shared',['post','writeBuffer']);scan(h.post?.scenePass,'shared',['post','scenePass']);
  for(const [t,state]of globalThis.__nx186Allocation?.targets??[])if(state.renderer===r&&!state.disposed)scan(t,globalThis.__nx186Allocation.pmrems.has(t)||t.isWebGLCubeRenderTarget?'sky':'shared',['registry','target',t.texture?.name||t.texture?.uuid]);
  return {textures:[...textures.values()],targets:[...targets.values()]};
}

// No serialization of licensed geometry: only overlap triangle counts leave page.
async function captureHlodOverlap(cells){
  const h=window.__hp,byRing={r0:0,r1:0,r2:0,r3:0},mask=new Set(cells),freed=[],meshes=[];
  h.scene.updateMatrixWorld(true);
  h.scene.traverse(o=>{if(o.userData.horizonRing==null||!o.geometry)return;
    const p=o.geometry.attributes.position,index=o.geometry.index,ring='r'+o.userData.horizonRing;
    if(!p?.array||index&&!index.array){freed.push(o.name);meshes.push({name:o.name,ring,tris:(index?.count??p?.count??0)/3,under:null,freed:true});return;}
    const e=o.matrixWorld.elements,n=index?.count??p.count;let under=0;
    for(let i=0;i<n;i+=3){let x=0,z=0;for(let j=0;j<3;j++){const k=index?index.getX(i+j):i+j,a=p.getX(k),b=p.getY(k),c=p.getZ(k);x+=e[0]*a+e[4]*b+e[8]*c+e[12];z+=e[2]*a+e[6]*b+e[10]*c+e[14];}
      if(mask.has(Math.floor(x/3/450)+','+Math.floor(z/3/450)))under++;}
    byRing[ring]=(byRing[ring]??0)+under;meshes.push({name:o.name,ring,tris:n/3,under});
  });
  return {method:'in-page world-space arrays, triangle centroid in half-open 450 m square; resident meshes include off-frustum geometry',byRing,total:Object.values(byRing).reduce((a,b)=>a+b,0),meshes,freed,complete:freed.length===0};
}

/** Rebuild the exact runtime resident HLOD groups if upload callbacks released
 * their CPU arrays. Immutable asset bytes, selection and group topology must all
 * match the live meshes before this count can replace the in-page count. */
async function nodeHlodOverlap(capture,cells,profile,pageOverlap){
  const policy=await import('../../../js/horizon_policy.js'),worker=await import('../../../js/horizon_worker.js'),{simplifyHorizonGroup}=await import('../../../js/horizon_simplify.js');
  const manifest=read(path.join(ROOT,'content/horizon/manifest.json')),pins=new Map(manifest.files.map(p=>[p.path,p])),assetSha=/export const ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))?.[1];
  if(!assetSha)throw Error('HLOD immutable asset pin missing');
  const tier=TIERS[profile],[x,y,z]=capture.pose.position,selected=policy.horizonResidentTiles(manifest.tiles,x,z,y,tier),landmarks=policy.horizonLandmarkTiles(manifest.tiles,x,z,tier,selected),variant=policy.horizonBudget(tier).variant;
  const entries=[...selected,...landmarks].map(t=>({...t,url:'rframe://'+variant+'/horizon/'+t.file}));
  if(y>1200&&manifest.core)entries.unshift({key:'core',x:0,z:0,file:manifest.core.file,url:'rframe://'+variant+'/horizon/'+manifest.core.file,ring:0,sector:0,group:'r0s0',core:true});
  const assets=[],oldFetch=globalThis.fetch,buckets=new Map(),byRing={r0:0,r1:0,r2:0,r3:0},meshes=[];
  globalThis.fetch=async url=>{
    const relative=String(url).replace(/^rframe:\/\//,'');if(!/^(assets|assets_lite)\/horizon\/[a-zA-Z0-9_.-]+$/.test(relative))throw Error('unexpected HLOD decode URL');
    const pin=pins.get(relative);if(!pin)throw Error('HLOD manifest entry missing '+relative);
    const local=path.join(ROOT,relative),bytes=fs.existsSync(local)?fs.readFileSync(local):git(['cat-file','blob',assetSha+':'+relative]);
    if(bytes.length!==pin.bytes||sha(bytes)!==pin.sha256)throw Error('HLOD asset SHA mismatch '+relative);
    assets.push({path:relative,sha256:pin.sha256,bytes:pin.bytes});return new Response(bytes);
  };
  worker.clearHorizonTileCache();
  try{
    for(const entry of entries){const decoded=await worker.decodeHorizonTile({...entry,mode:'gfx2'}),tiles=buckets.get(entry.group)??[];tiles.push({...entry,...decoded});buckets.set(entry.group,tiles);}
    for(const [key,tiles]of buckets){const ring=tiles[0].ring,merged=worker.mergeHorizonBuffers(tiles),g=policy.horizonSimplifyRings(tier).includes(ring)?simplifyHorizonGroup(merged,{ring,maxError:3}):merged;if(!g.n)continue;
      const positions=new Float32Array(g.b,4,g.n*3),under=hlodUnderCells(positions,null,cells,450);byRing['r'+ring]+=under;meshes.push({name:'horizon_'+key,ring:'r'+ring,tris:g.n/3,under});}
    const identity=xs=>xs.map(m=>[m.name,m.tris]).sort((a,b)=>a[0].localeCompare(b[0]));
    if(JSON.stringify(identity(meshes))!==JSON.stringify(identity(pageOverlap.meshes)))throw Error('Node HLOD reconstruction does not match live resident group names/triangles');
    return {method:'Node decodeHorizonTile -> mergeHorizonBuffers -> runtime simplification; immutable manifest SHA/bytes checked; live group names and topology matched; centroid-in-square',byRing,total:Object.values(byRing).reduce((a,b)=>a+b,0),meshes,assets,freed:pageOverlap.freed,complete:true};
  }finally{globalThis.fetch=oldFetch;worker.clearHorizonTileCache();}
}

async function prepareInputs(out,scaleDir,profiles){
  const report=fs.readFileSync(path.join(ROOT,'docs/RB1a_REPORT.md'),'utf8'),[,defaultDir,partitionSha]=/^RB1A_SCALE_DIR (\S+) (\S+)/m.exec(report);
  scaleDir=path.resolve(scaleDir??defaultDir);
  const ledgerFile=path.join(scaleDir,'cost-ledger.json.gz'),ledgerSha=sha(fs.readFileSync(ledgerFile));
  if(ledgerSha!=='f88704045f3e6cdc219bca2849df5ee1ce5d1170ab376d468d0571146a2923c7'||sha(fs.readFileSync(path.join(scaleDir,'partition-fingerprint.json')))!==partitionSha)throw Error('RB1a scale hash mismatch');
  const ledger=readGz(ledgerFile),partition=read(path.join(scaleDir,'partition.json')),progress=read(path.join(scaleDir,'progress.json'));
  if(!progress.complete||ledger.length!==1632)throw Error('RB1a scale incomplete');
  const checkpoints=ledger.map(c=>{const file=path.join(scaleDir,'checkpoints',c.key+'.json.gz'),digest=sha(fs.readFileSync(file));if(digest!==progress.cellRuns[c.key]?.checkpointSha256)throw Error('checkpoint SHA mismatch '+c.key);return [c.key,digest];});
  if(sha(JSON.stringify(checkpoints))!=='92a6f054551e122a128ff9b8dc2d932ef5135de77923d1e96965430335e059dc')throw Error('checkpoint ordered digest mismatch');
  const sectors=read(path.join(ROOT,'tools/data/ring/sectors.json')).sectors;
  const eligible=sectors.filter(s=>s.world==='in'&&s.cityx===false&&ledger.find(c=>c.key===s.key)?.profiles.T3.tris>0);
  const sort=(a,b)=>ledger.find(c=>c.key===b.key).profiles.T3.tris-ledger.find(c=>c.key===a.key).profiles.T3.tris||a.x-b.x||a.z-b.z;
  const chosen=[...eligible.filter(s=>s.ring==='A').sort(sort).slice(0,4),...eligible.filter(s=>s.key==='14,-15'),...eligible.filter(s=>s.ring==='B'&&s.key!=='14,-15').sort(sort).slice(0,3)];
  const rows=new Map();for(const s of chosen)rows.set(s.key,await readHalo(partition.rowsDir,s.key));
  const poses=selectInRingPoses(sectors,ledger,rows),golden=read(path.join(ROOT,'tools/qa/gfx/golden_scenes.json'));
  const high=golden.scenes.find(s=>s.id==='C8').cameras.high;
  const views=poses.flatMap(p=>[{id:p.id+'_walk',worldPose:{x:p.x,z:p.z},pose:{eyeAboveGround:1.7,pitch:.08,fov:62,yaw:p.yaw},key:p.key,ring:p.ring,inRing:true,mode:'walk'},
    {id:p.id+'_high',worldPose:{x:p.x,z:p.z},pose:{eyeAboveGround:high.eyeAboveGround,pitch:high.pitch,fov:high.fov,yaw:high.yaw},key:p.key,ring:p.ring,inRing:true,mode:'high'}]);
  views.push({id:'C8',pose:high},...Array.from({length:4},(_,i)=>({id:'compass_'+i,angle:i*Math.PI/2})),{id:'aerial',kind:'aerial'});
  const allowed=new Set(sectors.filter(s=>s.cityx===false&&['A','B'].includes(s.ring)).map(s=>s.key)),keys=new Set();
  const masks={};
  for(const profile of profiles){const radii=profile==='T3'?[315,450]:[220,400];masks[profile]={};
    for(const view of views){const [x,z]=view.worldPose?[view.worldPose.x,view.worldPose.z]:view.pose?[LM[view.pose.lm][0]+view.pose.dx,LM[view.pose.lm][1]+view.pose.dz]:view.kind==='aerial'?[0,0]:[1700*Math.sin(view.angle),1700*Math.cos(view.angle)];
      masks[profile][view.id]=Object.fromEntries(radii.map(radius=>{const mask=discCells(x,z,radius).filter(k=>allowed.has(k)).sort();mask.forEach(k=>keys.add(k));return [radius,{keys:mask,x,z}];}));
    }
  }
  const fingerprints=sourceFingerprints(ROOT);
  const input={scaleDir,fingerprints,scaleFingerprints:progress.fingerprints,geometryDrift:progress.fingerprints.geometry!==fingerprints.geometry,partitionSha,ledgerSha,checkpointDigest:sha(JSON.stringify(checkpoints)),checkpointCount:checkpoints.length,rowsDir:partition.rowsDir,contextDir:partition.contextDir,poses,views,masks,keys:[...keys].sort(),radii:Object.fromEntries(profiles.map(p=>[p,p==='T3'?[315,450]:[220,400]])),worstNeedCells:Object.fromEntries([220,315,400,450].map(r=>[r,worstNeedCells(r).count]))};
  write(path.join(out,'full/input.json'),input);
  return {...input,ledger,golden};
}

async function generateCells(input,cellDir,out){
  const {Worker}=await import('node:worker_threads');let cursor=0;const rows=[],workers=[];
  const options={rowsDir:input.rowsDir,contextDir:input.contextDir,ringData:path.join(ROOT,'tools/data/ring'),cellDir};
  const currentFingerprints=sourceFingerprints(ROOT),sourceSha=sha(JSON.stringify({geometry:currentFingerprints.geometry,upstream:currentFingerprints.upstream,ring:currentFingerprints.ring}));
  try{
    await Promise.all(Array.from({length:Math.min(2,input.keys.length)},async(_,slot)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:{rframeCell:true,options},resourceLimits:{maxOldGenerationSizeMb:1024}});workers.push(w);
      while(cursor<input.keys.length){const key=input.keys[cursor++],dir=path.join(cellDir,key),cache=path.join(dir,'rframe-receipt.json');let measured;
        if(fs.existsSync(cache)){const v=read(cache);if(v.sourceSha===sourceSha&&v.ledgerSha===input.ledgerSha){const m=read(path.join(dir,'manifest.json')).tiles[0];if(sha(fs.readFileSync(path.join(dir,m.file)))===m.sha256&&(!m.fullFile||sha(fs.readFileSync(path.join(dir,m.fullFile)))===m.fullSha256))measured=v.measurement;}}
        if(!measured){measured=await new Promise((resolve,reject)=>{const clean=()=>{w.off('message',message);w.off('error',error);w.off('exit',exit);};const message=m=>{clean();m.ok?resolve(m.measurement):reject(Error(m.error));},error=e=>{clean();reject(e);},exit=code=>{clean();reject(Error('cell worker exit '+code));};w.once('message',message);w.once('error',error);w.once('exit',exit);w.postMessage({key});});
          write(cache,{sourceSha,ledgerSha:input.ledgerSha,measurement:measured});}
        const tile=read(path.join(dir,'manifest.json')).tiles[0];
        rows.push({id:'rframe_'+key.replace(',','_'),key,kind:'ring',file:path.join(dir,tile.file),sha256:tile.sha256,fullFile:tile.fullFile?path.join(dir,tile.fullFile):null,fullSha256:tile.fullSha256??null,measurement:measured});
        console.log(JSON.stringify({stage:'cell',key,records:measured.records,done:rows.length,total:input.keys.length,slot}));
      }
    }));
  }finally{await Promise.allSettled(workers.map(w=>w.terminate()));}
  rows.sort((a,b)=>a.key.localeCompare(b.key));
  const reference=read('/Users/macstudio/hp-world-work/jobs-out/RB1/run/stream/stream-inputs.json').rows.find(r=>r.key==='14,-15'),regen=rows.find(r=>r.key===reference.key);
  const regenDrift=!regen||regen.sha256!==reference.sha256||regen.fullSha256!==reference.fullSha256;
  const manifest={workerCount:Math.min(2,input.keys.length),workersJoined:true,regenDrift,reference,rows};write(path.join(out,'full/cells.json'),manifest);return manifest;
}
async function assetResolver(out){
  const pin=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))?.[1];
  const {parseGlbPartBytes}=await import('../../asset_urls.mjs'),partBytes=parseGlbPartBytes(fs.readFileSync(path.join(ROOT,'js/glbparts.js'),'utf8'));
  const dir=path.join(out,'assets-cache'),blobs=new Map();fs.mkdirSync(dir,{recursive:true});
  const resolver=createAssetFallback({pin,partBytes,exists:rel=>fs.existsSync(path.join(ROOT,rel)),readBlob(rel){if(blobs.has(rel))return fs.readFileSync(blobs.get(rel).file);
    const object=pin+':'+rel,oid=git(['rev-parse',object]).toString().trim(),body=git(['cat-file','blob',object]);
    if(createHash('sha1').update('blob '+body.length+'\0').update(body).digest('hex')!==oid)throw Error('asset Git blob hash mismatch');
    const file=path.join(dir,sha(object)+'.blob');fs.writeFileSync(file,body);blobs.set(rel,{file,oid,sha256:sha(body),bytes:body.length});return body;}});
  return {...resolver,save(){const receipt={pin,partBytes,served:[...resolver.served.values()],missing:[...resolver.missing].sort(),blobs:[...blobs].map(([relative,row])=>({relative,...row}))};write(path.join(out,'full/assets.json'),receipt);return {pin,missing:receipt.missing,served:receipt.served.length};}};
}

async function boot(page,origin,profile,kBoot,rb1,golden){
  await markSplitNavigation(page,origin);
  const control=new URL(rb1.profiles[profile].split.url),params=control.searchParams;
  if(kBoot)params.set('gfx2','sky,light,weather,water,lod,kits');
  const url=origin+control.pathname+'?'+params;
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:300000});await waitForRendererOrBootFailure(page);
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading')||document.getElementById('bootLoopDialog')?.isConnected,null,{timeout:600000});
  const failure=await page.evaluate(()=>document.getElementById('bootLoopDialog')?.isConnected?document.getElementById('bootLoopDialog').innerText:null);if(failure)throw Error('RFRAME boot failure '+failure);
  const identity=await page.evaluate(()=>({profile:__hp.gfx?.profile?.id,tier:__hp.tier,gpu:__hp.gpu,gfx2:new URLSearchParams(location.search).get('gfx2'),flags:__hp.gfx?.flags?.list??null}));
  if(identity.profile!==profile||identity.tier!==TIERS[profile]||!metal(identity.gpu))throw Error('RFRAME boot identity/Metal mismatch');
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled)solo.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  await page.evaluate(async()=>{await __hp.world?.lmProc?.done;const r=__hp.renderer,original=r.render;window.__rb1Gate={allow:false};r.render=function(...args){if(window.__rb1Gate.allow)return original.apply(this,args);};});
  await page.evaluate(installSplit,golden);await page.evaluate(installRframeTap);
  return {...identity,url,kBoot};
}
function summarizeCapture(capture){
  const frames=capture.frames.map(f=>({calls:f.renderer.calls,tris:f.renderer.triangles}));
  const hlodByRing=Object.fromEntries([0,1,2,3].map(r=>['r'+r,{calls:p95(capture.frames.map(f=>f.rframe.draws.filter(d=>d.horizonRing===r).reduce((n,d)=>n+d.calls,0))),tris:p95(capture.frames.map(f=>f.rframe.draws.filter(d=>d.horizonRing===r).reduce((n,d)=>n+d.tris,0)))}]));
  const post=capture.frames.map(f=>postUiBreakdown(f.rframe.draws));
  for(let i=0;i<4;i++){const f=capture.frames[i],draws=f.rframe.draws,total=draws.reduce((s,d)=>({calls:s.calls+d.calls,tris:s.tris+d.tris}),{calls:0,tris:0});
    if(total.calls!==f.renderer.calls||Math.abs(total.tris-f.renderer.triangles)>1e-5)throw Error('draw tap does not reconcile '+capture.id+' '+JSON.stringify({total,renderer:f.renderer}));
    if(post[i].calls!==f.groups.post_ui.callsTotal||Math.abs(post[i].tris-f.groups.post_ui.trisTotal)>1e-5)throw Error('post_ui does not reconcile '+capture.id+' '+JSON.stringify({post:post[i],split:f.groups.post_ui}));}
  return {calls:p95(frames.map(f=>f.calls)),tris:p95(frames.map(f=>f.tris)),MiB:capture.allocation.allocatedBytes/MIB,envMiB:capture.environmentBytes/MIB,hlodByRing,postUi:post[0],unknownTextures:capture.allocation.unknownTextures};
}
function textureAudit(table,environment){
  const bySubsystem={},byFormat={},unresolved=[],textures=table.textures.map(t=>{const classification=classifyUnsizedTexture(t),row={...t,...classification};if(row.bytes==null)unresolved.push(row.id);if(!t.attachment&&row.bytes!=null){bySubsystem[t.subsystem]=(bySubsystem[t.subsystem]??0)+row.bytes;const key=t.format+'/'+t.type;byFormat[key]=(byFormat[key]??0)+row.bytes;}return row;});
  // Renderbuffer/depth/target allocations are observed by the environment probe,
  // never added again as sampled textures. Its GL identities are unique.
  const targets=environment.allocations.filter(a=>a.subsystem==='shared'||['target','depth','pmrem'].includes(a.kind));
  const targetBytes=targets.reduce((n,t)=>n+t.bytes,0);bySubsystem.sharedTargets=targetBytes;
  for(const t of targets){const format=t.detail?.format??t.detail?.storage?.internalFormat??'target';byFormat['GL:'+format]=(byFormat['GL:'+format]??0)+t.bytes;}
  return {schema:'hp.gfx.t2-tex-audit/1',textures,targets,threeTargets:table.targets,bySubsystem,byFormat,totalBytes:Object.values(bySubsystem).reduce((a,b)=>a+b,0),unresolved,unsized:textures.filter(t=>t.estimatedBytes<=0)};
}
function cellCost(capture,built,key,ledger,profile){
  const measured=built.cells.find(c=>c.key===key),taps=capture.frames.map(f=>f.rframe.draws.filter(d=>d.cell===key));
  if(measured)return {key,bytes:measured.bytes,calls:p95(taps.map(ds=>ds.reduce((n,d)=>n+d.calls,0))),tris:p95(taps.map(ds=>ds.reduce((n,d)=>n+d.tris,0))),authoredCalls:measured.calls,authoredTris:measured.tris,costSource:'measured main+shadow frame draws and unique geometry bytes',ledgerFallback:false};
  const fallback=ledger.find(c=>c.key===key)?.profiles[profile];if(!fallback)throw Error('cell cost missing '+key);
  return {key,calls:fallback.calls,tris:fallback.tris,bytes:fallback.allocatedBytes,costSource:'ledger fallback',ledgerFallback:true};
}
function proposalCuts(audit){
  const resources=[];let possibleCutMiB=0;
  for(const t of audit.textures.filter(t=>!t.attachment&&t.bytes>0&&!t.flags.Cube&&!t.flags.Depth&&!t.flags.Video).sort((a,b)=>b.bytes-a.bytes||a.id.localeCompare(b.id))){
    const width=t.image.width??t.gl?.width,height=t.image.height??t.gl?.height;if(!(width>=2&&height>=2))continue;
    const cutMiB=t.bytes*.75/MIB;
    resources.push({id:t.id,name:t.name||t.sourceBasename||'(unnamed)',subsystem:t.subsystem,sharers:t.sharers,format:t.format,type:t.type,currentMiB:t.bytes/MIB,currentDimensions:[width,height],proposalDimensions:[Math.floor(width/2),Math.floor(height/2)],possibleCutMiB:cutMiB});possibleCutMiB+=cutMiB;if(possibleCutMiB>=130)break;
  }
  return {resources,possibleCutMiB,meets130:possibleCutMiB>=130,proposalOnly:true,limits:'Hypothetical 75% mip-chain reduction for half width/height; requires atlas generation/UV/residency and visual review. No bytes changed and no runtime-fit or quality approval.'};
}

export async function runRingFrame({out,profiles=['T3','T2'],scaleDir}={}){
  if(!out)throw Error('--out is required');out=path.resolve(out);
  if(out===ROOT||out.startsWith(ROOT+path.sep))throw Error('licensed-derived evidence must stay outside checkout');
  if(!profiles.length||new Set(profiles).size!==profiles.length||profiles.some(p=>!Object.hasOwn(TIERS,p)))throw Error('profiles must be T3,T2');
  fs.mkdirSync(path.join(out,'full'),{recursive:true});
  const started=Date.now(),rbSource=fs.readFileSync(path.join(ROOT,'tools/qa/mac/rb1_gpu.mjs'),'utf8'),rawCopy=rbSource.slice(rbSource.indexOf('async function installSplit('),rbSource.indexOf('\nexport async function markSplitNavigation')).trimEnd();
  const full={schema:'hp.gfx.ring-frame-full/1',measurementLabel:LABEL,base:BASE,head:git(['rev-parse','HEAD']).toString().trim(),startedAt:new Date(started).toISOString(),profiles:{},errors:[],flags:[],sources:{rb1_gpu:sha(rbSource),installSplitCopied:sha(rawCopy),installSplitExtended:sha(installSplit.toString()),ring_frame:sha(fs.readFileSync(fileURLToPath(import.meta.url))),ring_frame_lib:sha(fs.readFileSync(path.join(ROOT,'tools/gfx/ring_frame_lib.mjs')))},gpuLease:{provider:'tools/qa/gpulock.mjs',attempts:0,heldDuringCapture:false,released:false,browserClosed:false}};
  fs.writeFileSync(path.join(out,'full/installSplit-copied.mjs'),rawCopy);
  const input=await prepareInputs(out,scaleDir,profiles);if(input.geometryDrift)full.flags.push('geometryDrift');full.input={file:'full/input.json',sha256:sha(fs.readFileSync(path.join(out,'full/input.json'))),poses:input.poses,worstNeedCells:input.worstNeedCells};
  const cellDir=path.join(path.dirname(out),'cells'),cells=await generateCells(input,cellDir,out);full.cells={file:'full/cells.json',count:cells.rows.length,workerCount:cells.workerCount,workersJoined:cells.workersJoined,regenDrift:cells.regenDrift};if(cells.regenDrift)full.flags.push('regenDrift');
  const rb1=read(path.join(ROOT,'docs/gfx/rb1_gpu.json')),options=read(path.join(ROOT,'docs/gfx/rb1_options.json')),oldEnv=read('/Users/macstudio/hp-world-work/jobs-out/RB1/run/env/ring_env_mac.json');
  full.memoryExplanation=Object.fromEntries(profiles.map(p=>[p,explainMemLeft(options.rows.find(r=>r.profile===p&&r.option==='O0'),oldEnv.profiles[p].allocation)]));
  const {acquireGpu,gpuChromeArgs}=await import('../gpulock.mjs'),{PW_URL}=await import('../pw.mjs'),{chromium}=await import(PW_URL);
  const args=[...gpuChromeArgs(),'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--no-first-run','--mute-audio'];
  if(!args.includes('--use-angle=metal')||args.some(a=>/swiftshader|d3d11/i.test(a)))throw Error('Metal-only gpulock args required');
  let browser,release,server,assets,context,held=false,interrupted=false;const temp=process.env.TMPDIR;
  const stop=()=>{interrupted=true;void browser?.close().catch(()=>{});};process.once('SIGINT',stop);process.once('SIGTERM',stop);
  const deadline=setTimeout(stop,3450000);
  full.diagnostics={pageErrors:[],consoleErrors:[],httpErrors:[],requestFailures:[]};
  try{
    for(let attempt=1;attempt<=2;attempt++){full.gpuLease.attempts=attempt;console.log(JSON.stringify({stage:'gpu-lease-wait',attempt,timeoutMs:300000}));try{release=await acquireGpu('RFRAME synthetic ring evidence',300000);break;}catch(error){full.gpuLease.lastError=error.message;if(attempt===2)throw error;}}
    held=true;full.gpuLease.heldDuringCapture=true;if(interrupted)throw Error('interrupted before browser');
    const browserTemp=path.join(out,'browser-temp');fs.mkdirSync(browserTemp,{recursive:true});process.env.TMPDIR=browserTemp;
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,timeout:120000});full.launch={args,headless:true,browserSessions:1};
    full.substitutions=[];assets=await assetResolver(out);const serving=await createRb1Server(cells.rows,full.errors,full.substitutions);server=serving.server;const origin=serving.origin;
    context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:384},deviceScaleFactor:1});
    await context.addInitScript(seed=>{let state=seed;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};},314159);
    const source=instrumentAllocationSource(fs.readFileSync(path.join(ROOT,'lib/three.module.js'),'utf8'));
    await context.route('**/lib/three.module.js*',route=>route.fulfill({status:200,contentType:'text/javascript',body:source}));
    await context.route(/\/assets(?:_lite)?\//,async route=>{const supplied=assets.resolve(route.request().url());if(supplied)await route.fulfill({status:200,...supplied});else await route.fallback();});
    await context.route('**/*',async route=>{const url=route.request().url();if(url.startsWith(origin)||/^(data|blob):/.test(url))await route.fallback();else await route.abort();});
    const page=await context.newPage();let currentBoot='';
    page.on('pageerror',e=>full.diagnostics.pageErrors.push({boot:currentBoot,error:e.stack||String(e)}));
    page.on('console',m=>{if(m.type()==='error')full.diagnostics.consoleErrors.push({boot:currentBoot,text:m.text(),location:m.location()});});
    page.on('response',r=>{if(r.status()>=400)full.diagnostics.httpErrors.push({boot:currentBoot,path:new URL(r.url()).pathname,status:r.status()});});
    page.on('requestfailed',r=>full.diagnostics.requestFailures.push({boot:currentBoot,path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
    for(const profile of profiles){
      full.profiles[profile]={profile,tier:TIERS[profile],k:null,control:null,views:[]};const result=full.profiles[profile];
      try{
      currentBoot=profile+'/control';console.log(JSON.stringify({stage:'boot',profile,kind:'control'}));result.control=await boot(page,origin,profile,false,rb1,input.golden);result.control.views=[];
      for(const view of input.views.filter(v=>['C8','compass_0','aerial'].includes(v.id))){const c=await page.evaluate(v=>__rb1Split.capture(v),view);c.environmentBytes=c.allocation.allocatedBytes-c.allocation.excludingEnvironmentBytes;const summary=summarizeCapture(c),old=rb1.profiles[profile].split.views.find(v=>v.id===view.id),oldCalls=p95(old.frames.map(f=>f.filter((_,i)=>i%2===0).reduce((a,b)=>a+b,0))),oldTris=p95(old.frames.map(f=>f.filter((_,i)=>i%2).reduce((a,b)=>a+b,0)));
        const drift={calls:Math.abs(summary.calls-oldCalls)/Math.max(1,oldCalls),tris:Math.abs(summary.tris-oldTris)/Math.max(1,oldTris)};if(drift.calls>.05||drift.tris>.05)full.flags.push('controlDrift');
        const environment=await page.evaluate(collectEnvironmentAllocation),table=await page.evaluate(collectTextureTable),audit=textureAudit(table,environment),file='full/'+profile+'_control_'+view.id+'_textures.json';
        write(path.join(out,file),audit);write(path.join(out,'full',profile+'_control_'+view.id+'_environment.json'),environment);
        result.control.views.push({id:view.id,summary,reference:{calls:oldCalls,tris:oldTris},drift,textureAudit:{file,bytes:audit.totalBytes,bySubsystem:audit.bySubsystem,byFormat:audit.byFormat,unsized:audit.unsized,unresolved:audit.unresolved}});write(path.join(out,'full',profile+'_control_'+view.id+'.json'),c);
        console.log(JSON.stringify({stage:'control',profile,view:view.id,calls:summary.calls,tris:summary.tris,MiB:summary.MiB,drift}));}
      result.control.auditCuts=proposalCuts(read(path.join(out,result.control.views[0].textureAudit.file)));
      currentBoot=profile+'/K';console.log(JSON.stringify({stage:'boot',profile,kind:'K'}));result.k=await boot(page,origin,profile,true,rb1,input.golden);result.gpu=result.k.gpu;
      for(const view of input.views){
        if(interrupted||!held)throw Error('capture interrupted or lease absent');
        const states=[],radii=input.radii[profile];
        for(const [name,radius]of [['OFF',null],['ON_small',radii[0]],['ON_current',radii[1]],['OFF_again',null]]){
          const mask=radius?input.masks[profile][view.id][radius]:{keys:[]},rows=mask.keys.map(k=>cells.rows.find(c=>c.key===k));
          const built=await page.evaluate(syntheticCells,{rows:rows.map(({id,key})=>({id,key})),profile});
          const c=await page.evaluate(v=>__rb1Split.capture(v),view);
          if(c.frames.length!==4||c.frames.some(f=>f.profile!==profile||f.tier!==TIERS[profile]||!metal(f.gpu)))throw Error('capture identity/frames mismatch');
          const env=await page.evaluate(collectEnvironmentAllocation);c.environmentBytes=env.allocations.reduce((n,a)=>n+a.bytes,0);c.environment={allocatedBytes:c.environmentBytes,bySubsystem:{},unknown:env.unknown};
          for(const a of env.allocations)c.environment.bySubsystem[a.subsystem]=(c.environment.bySubsystem[a.subsystem]??0)+a.bytes;
          c.identity={profile,tier:c.frames[0].tier,gpu:c.frames[0].gpu,gfx2:c.frames[0].gfx2};c.state=name;c.radius=radius;c.cells=built;
          const summary=summarizeCapture(c);let overlap=radius?await page.evaluate(captureHlodOverlap,mask.keys):null;
          if(overlap&&!overlap.complete)overlap=await nodeHlodOverlap(c,mask.keys,profile,overlap);
          const clamped=view.worldPose?Math.hypot(c.placement.player[0]-view.worldPose.x,c.placement.player[2]-view.worldPose.z):0;c.placement.playerClampM=clamped;
          if(c.placement.terrainMissing)full.flags.push('terrainMissing');if(clamped>1)full.flags.push('playerClamp');
          const state={state:name,radius,cells:mask.keys,summary,identity:c.identity,placement:c.placement,materialSource:built.materialSource,overlap,cellCosts:radius?mask.keys.map(k=>cellCost(c,built,k,input.ledger,profile)):[]};
          if(name==='OFF'){
            const table=await page.evaluate(collectTextureTable),audit=textureAudit(table,env);const auditFile='full/'+profile+'_'+view.id+'_textures.json';write(path.join(out,auditFile),audit);state.textureAudit={file:auditFile,bySubsystem:audit.bySubsystem,byFormat:audit.byFormat,bytes:audit.totalBytes,unsized:audit.unsized,unresolved:audit.unresolved};
            write(path.join(out,'full',profile+'_'+view.id+'_environment.json'),env);
          }
          write(path.join(out,'full',profile+'_'+view.id+'_'+name+'.json'),c);states.push(state);
          console.log(JSON.stringify({stage:'capture',profile,view:view.id,state:name,radius,cells:mask.keys.length,calls:summary.calls,tris:summary.tris,MiB:summary.MiB,envMiB:summary.envMiB,gpu:c.identity.gpu}));
        }
        const off=states[0],again=states[3];const leakMiB=again.summary.MiB-off.summary.MiB;if(Math.abs(leakMiB)>1)full.flags.push('leak');
        for(const state of states.slice(1,3)){state.delta={calls:state.summary.calls-off.summary.calls,tris:state.summary.tris-off.summary.tris,MiB:state.summary.MiB-off.summary.MiB};
          const envUsed={calls:0,tris:0,bytes:off.summary.envMiB*MIB};
          // Read synchronized OFF group sums; no sums of independent percentiles.
          const raw=read(path.join(out,'full',profile+'_'+view.id+'_OFF.json'));
          envUsed.calls=p95(raw.frames.map(f=>f.groups.water_sky_hlod_cityx.callsTotal));envUsed.tris=p95(raw.frames.map(f=>f.groups.water_sky_hlod_cityx.trisTotal));
          const mask=input.masks[profile][view.id][state.radius],costs=state.cellCosts.map(c=>{const [x,z]=c.key.split(',').map(Number);return {...c,d:Math.hypot(Math.max(x*450-mask.x,0,mask.x-(x+1)*450),Math.max(z*450-mask.z,0,mask.z-(z+1)*450))};});
          state.admission={envUsed,...xb8b2AdmitReplica({profile,envUsed,cells:costs})};
        }
        result.views.push({id:view.id,key:view.key??null,ring:view.ring??null,inRing:!!view.inRing,mode:view.mode??null,leakMiB,states});write(path.join(out,'progress.json'),{profile,views:result.views.length,flags:[...new Set(full.flags)],errors:full.errors});
      }
      result.auditCuts=proposalCuts(read(path.join(out,result.views.find(v=>v.id==='C8').states[0].textureAudit.file)));
      }catch(error){
        result.error=error.stack||String(error);full.errors.push(profile+': '+result.error);console.error(result.error);
        const failure=await page.evaluate(()=>{const h=window.__hp,r=h?.renderer,gl=r?.getContext();return {url:location.href,profile:h?.gfx?.profile?.id,tier:h?.tier,gpu:h?.gpu,gfx2:new URLSearchParams(location.search).get('gfx2'),kits:h?.gfx?.kits??null,syntheticPresent:!!window.__rframeSynthetic,splitInstalled:!!window.__rb1Split,caps:gl?{maxTextureImageUnits:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),maxVertexTextureImageUnits:gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),maxCombinedTextureImageUnits:gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)}:null};}).catch(e=>({error:e.message}));
        write(path.join(out,'full',profile+'_K_failure.json'),failure);result.failureFile='full/'+profile+'_K_failure.json';
      }
    }
    full.assets=assets.save();
    const unexpectedHttp=full.diagnostics.httpErrors.filter(r=>!/^\/assets(?:_lite)?\//.test(r.path));
    const unexpectedConsole=full.diagnostics.consoleErrors.filter(r=>!(r.text.includes('Failed to load resource')&&/\/assets(?:_lite)?\//.test(r.location.url??'')));
    if(full.diagnostics.pageErrors.length||unexpectedHttp.length||unexpectedConsole.length)full.errors.push('unexpected page/console/HTTP errors: '+JSON.stringify({page:full.diagnostics.pageErrors.length,http:unexpectedHttp.length,console:unexpectedConsole.length}));
    full.diagnostics.allowedAssetMisses=full.diagnostics.httpErrors.filter(r=>/^\/assets(?:_lite)?\//.test(r.path));
  }catch(error){full.errors.push(error.stack||String(error));console.error(error.stack||error);}
  finally{
    clearTimeout(deadline);process.off('SIGINT',stop);process.off('SIGTERM',stop);
    if(context)await context.close().catch(e=>full.errors.push('context close '+e.message));
    if(browser){await browser.close().catch(e=>full.errors.push('browser close '+e.message));full.gpuLease.browserClosed=!browser.isConnected();}
    if(server)await new Promise(resolve=>server.close(resolve));
    if(release){release();held=false;full.gpuLease.released=true;}
    if(temp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=temp;
    if(assets&&!full.assets)full.assets=assets.save();
  }
  full.flags=[...new Set(full.flags)].sort();full.finishedAt=new Date().toISOString();full.elapsedMs=Date.now()-started;
  full.complete=full.errors.length===0&&profiles.every(p=>full.profiles[p]?.views.length===22)&&full.gpuLease.released&&full.gpuLease.browserClosed&&!full.flags.includes('leak');
  const runtimeCosts=path.join(ROOT,'js/gfx/cityx/costs.js');
  if(fs.existsSync(runtimeCosts)){const {cityxGfxBudget}=await import(pathToFileURL(runtimeCosts));for(const p of profiles){const replica=xb8b2AdmitReplica({profile:p,envUsed:{calls:0,tris:0,bytes:0},cells:[]}).budget;if(!isDeepStrictEqual(cityxGfxBudget(p),replica))throw Error('cityxGfxBudget differs from replica '+p);}full.runtimeBudgetCheck='equal';}else full.runtimeBudgetCheck='absent on pinned base';
  write(path.join(out,'full/ring_frame_full.json'),full);await writeArtifacts(full,out,input);return full;
}

function k1Evidence(full){
  const inRing=p=>(full.profiles[p]?.views??[]).filter(v=>v.inRing);
  const deltas=(p,r)=>inRing(p).flatMap(v=>v.states.filter(s=>s.radius===r).map(s=>s.delta));
  const stat=(values,key)=>({max:values.length?Math.max(...values.map(v=>v[key])):null,p95:values.length?p95(values.map(v=>v[key])):null});
  const small=deltas('T3',315),current=deltas('T3',450),t2=deltas('T2',400),off=inRing('T3').map(v=>v.states[0].summary),t2on=inRing('T2').map(v=>v.states[2].summary);
  const c={triggered:small.length?Math.max(...small.map(s=>s.MiB))>60||Math.max(...small.map(s=>s.tris))>150000:null,dMiB:stat(small,'MiB').max,dTris:stat(small,'tris').max,dCalls:stat(small,'calls').max};
  const d={triggered:off.length?Math.max(...off.map(s=>s.tris))>6000000||Math.max(...off.map(s=>s.MiB))>1536:null,tris:stat(off,'tris').max,MiB:stat(off,'MiB').max};
  const k7={triggered:t2on.length?Math.max(...t2on.map(s=>s.MiB))>1024:null,onMiB:stat(t2on,'MiB').max,limitMiB:1024,delta:{MiB:stat(t2,'MiB'),tris:stat(t2,'tris'),calls:stat(t2,'calls')}};
  return {c,d,a:'n/a (RHITCH)',b:'n/a (RHITCH)',k7,supports:c.triggered==null||d.triggered==null?'undetermined (K views unavailable)':([...(c.triggered?['c']:[]),...(d.triggered?['d']:[])].join(',')||'none'),statistics:{T3r315:{MiB:stat(small,'MiB'),tris:stat(small,'tris'),calls:stat(small,'calls')},T3r450:{MiB:stat(current,'MiB'),tris:stat(current,'tris'),calls:stat(current,'calls')}}};
}
async function writeArtifacts(full,out,input){
  const k1=k1Evidence(full),radmit={};
  const compact={schema:'hp.gfx.ring-frame/1',measurementLabel:LABEL,base:full.base,complete:full.complete,sources:full.sources,flags:full.flags,errors:full.errors,gpuLease:full.gpuLease,evidence:{directory:out,full:'full/ring_frame_full.json',sha256:sha(fs.readFileSync(path.join(out,'full/ring_frame_full.json')))},poses:input.poses.map(({target,...p})=>p),worstNeedCells:input.worstNeedCells,memoryExplanation:full.memoryExplanation,k1,profiles:{},rowColumns:['view','state','radius','cells','calls','tris','MiB','envMiB','HLOD_r0_calls_tris','HLOD_r1_calls_tris','HLOD_r2_calls_tris','HLOD_r3_calls_tris','delta_calls_tris_MiB']};
  for(const [p,result]of Object.entries(full.profiles)){
    const rows=result.views.flatMap(v=>v.states.map(s=>[v.id,s.state,s.radius,s.cells.length,s.summary.calls,s.summary.tris,s.summary.MiB,s.summary.envMiB,...[0,1,2,3].map(r=>[s.summary.hlodByRing['r'+r].calls,s.summary.hlodByRing['r'+r].tris]),s.delta?[s.delta.calls,s.delta.tris,s.delta.MiB]:null]));
    compact.profiles[p]={tier:result.tier,gpu:result.gpu??result.control?.gpu??null,gfx2:result.k?.gfx2??null,control:result.control,auditCuts:result.auditCuts,rows};
    const states=result.views.filter(v=>v.inRing).flatMap(v=>v.states.filter(s=>s.admission));
    radmit[p]={environmentUsed:{calls:states.length?Math.max(...states.map(s=>s.admission.envUsed.calls)):null,tris:states.length?Math.max(...states.map(s=>s.admission.envUsed.tris)):null,bytes:states.length?Math.max(...states.map(s=>s.admission.envUsed.bytes)):null},budget:states[0]?.admission.budget??xb8b2AdmitReplica({profile:p,envUsed:{calls:0,tris:0,bytes:0},cells:[]}).budget,byPose:result.views.filter(v=>v.inRing).map(v=>({view:v.id,radii:v.states.filter(s=>s.admission).map(s=>({radius:s.radius,cells:s.cells.length,admittedBudgetOnly:s.admission.admittedBudgetOnly,admittedCombined:s.admission.admittedCombined,binding:s.admission.binding}))})),admittedCountsMeasured:states.length>0,perCellP95:states.length?{calls:p95(states.flatMap(s=>s.cellCosts.map(c=>c.calls))),tris:p95(states.flatMap(s=>s.cellCosts.map(c=>c.tris))),bytes:p95(states.flatMap(s=>s.cellCosts.map(c=>c.bytes)))}:null,ledgerFallback:states.some(s=>s.cellCosts.some(c=>c.ledgerFallback))};
  }
  compact.radmit=radmit;
  let bytes=Buffer.byteLength(JSON.stringify(compact)+'\n');
  if(bytes>65536){for(const p of Object.keys(compact.profiles))compact.profiles[p].control={...compact.profiles[p].control,views:compact.profiles[p].control?.views?.map(v=>({id:v.id,calls:v.summary.calls,tris:v.summary.tris,reference:v.reference,drift:v.drift}))};bytes=Buffer.byteLength(JSON.stringify(compact)+'\n');}
  if(bytes>65536)throw Error('compact ring_frame.json exceeds 64 KiB: '+bytes);
  write(path.join(ROOT,'docs/gfx/ring_frame.json'),compact);
  const fmt=(n,d=3)=>n==null?'unmeasured':Number(n).toFixed(d),pipe=s=>String(s??'').replaceAll('|','/').replaceAll('\n',' ');
  const poseLines=input.poses.map(p=>`| ${p.key} | ${p.ring} | ${p.x} | ${p.z} | ${input.masks.T3?.[p.id+'_walk']?.[315].keys.length??'—'}/${input.worstNeedCells[315]} | ${input.masks.T3?.[p.id+'_walk']?.[450].keys.length??'—'}/${input.worstNeedCells[450]} | ${input.masks.T2?.[p.id+'_walk']?.[220].keys.length??'—'}/${input.worstNeedCells[220]} | ${input.masks.T2?.[p.id+'_walk']?.[400].keys.length??'—'}/${input.worstNeedCells[400]} |`).join('\n');
  const viewLines=Object.entries(full.profiles).flatMap(([p,r])=>r.views.map(v=>{const [a,b,c,d]=v.states;return `| ${p} | ${v.id} | ${a.summary.calls}/${a.summary.tris}/${fmt(a.summary.MiB)} | ${b.cells.length}; ${b.summary.calls}/${b.summary.tris}/${fmt(b.summary.MiB)} | ${b.delta.calls}/${b.delta.tris}/${fmt(b.delta.MiB)} | ${c.cells.length}; ${c.summary.calls}/${c.summary.tris}/${fmt(c.summary.MiB)} | ${c.delta.calls}/${c.delta.tris}/${fmt(c.delta.MiB)} | ${fmt(v.leakMiB)} |`;})).join('\n');
  const hlodLines=Object.entries(full.profiles).flatMap(([p,r])=>r.views.filter(v=>v.inRing).map(v=>{const s=v.states[2];return `| ${p} | ${v.id} | ${[0,1,2,3].map(i=>s.summary.hlodByRing['r'+i].tris).join(' / ')} | ${[0,1,2,3].map(i=>s.overlap?.byRing['r'+i]??0).join(' / ')} | ${s.overlap?.total??0} |`;})).join('\n');
  const postLines=Object.entries(full.profiles).flatMap(([p,r])=>(r.views.length?r.views:(r.control?.views??[]).map(v=>({...v,states:[{summary:v.summary}]}))).filter(v=>['C8','compass_0','compass_1','compass_2','compass_3','aerial','ring_1_walk','ring_5_walk'].includes(v.id)).map(v=>{const q=v.states[0].summary.postUi;return `| ${p} | ${v.id} | ${q.byPass.shadow?.calls??0} | ${q.byPass.main?.calls??0} | ${q.byPass.post?.calls??0} | ${q.calls} | ${pipe(JSON.stringify(q.byGfxSys))} |`;})).join('\n');
  const controlLines=Object.entries(full.profiles).flatMap(([p,r])=>(r.control?.views??[]).map(v=>`| ${p} | ${v.id} | ${v.summary.calls} | ${v.summary.tris} | ${fmt(v.summary.MiB)} | ${fmt(v.drift.calls*100)}% / ${fmt(v.drift.tris*100)}% |`)).join('\n');
  const unavailable=full.complete?'':`## Capture blocker\n\nThe K runtime failed before the first synchronized in-ring OFF frame. The inherited card/LOD2 shader exceeds MAX_TEXTURE_IMAGE_UNITS(16) on this Metal backend. No synthetic mesh was present. See full/<profile>_K_failure.json and the pinned-base reproduction retained beside the run. K OFF/ON, overlap, leak, and per-pose measured admission rows are **unmeasured**. No K1(c/d), K7, RADMIT or device-fit conclusion follows. The implementation below describes the intended measurement path; it is not a claim that blocked stages executed.\n\nThe exact RB1 controls did run (four frames each), with these measurements and calls/tris drift ratios:\n\n| Profile | Control | Calls | Triangles | Logical MiB | Calls / tris drift |\n|---|---|---:|---:|---:|---|\n${controlLines}\n`;
  const unsizedAnswers=Object.entries(full.profiles).flatMap(([p,r])=>{const ref=r.views.find(v=>v.id==='C8')?.states[0]?.textureAudit??r.control?.views?.find(v=>v.id==='C8')?.textureAudit;if(!ref)return [];return read(path.join(out,ref.file)).unsized.map(t=>`- ${p}, ${r.views.length?'K OFF':'RB1 control only'}: ${t.name||t.id}, ${t.ctor}, subsystem ${t.subsystem}; image ${t.image.kind}; GL ${t.gl?.width??'?'}×${t.gl?.height??'?'}, internal format ${t.gl?.internalFormat??'?'}, ${t.gl?.levels??'?'} levels; ${t.bytes??'unresolved'} bytes (${fmt(t.bytes==null?null:t.bytes/MIB,6)} MiB), ${t.method}.`);}).join('\n');
  const memoryLines=Object.values(full.memoryExplanation).map(m=>`| ${m.profile} | ${fmt(m.allowanceMiB,6)} | ${fmt(m.environmentMiB,6)} | ${fmt(m.residentMiB,6)} | ${fmt(m.differenceMiB,9)} | ${m.binding} |`).join('\n');
  const frameDoc=`# RFRAME — inside-ring synthetic OFF/ON evidence\n\n${LABEL}. Pinned base: ${full.base}. ${full.complete?'':'**Missing K rows are unmeasured; no K1/RADMIT or fit conclusion is available.** '}This is evidence only; the ring remains O0/OFF. Complete capture: ${full.complete}. Flags: ${full.flags.join(', ')||'none'}.\n\n${unavailable}\nThe harness copies RB1 installSplit (SHA-256 ${full.sources.installSplitCopied}); the extended function is ${full.sources.installSplitExtended}. Only absolute in-ring placement, finite terrain fallback, kit-queue settlement, draw taps and placement receipts extend that copy. Control URLs preserve every RB1 query parameter; K adds kits. Viewport 512×384, device scale 1, deterministic seed 314159. Four synchronized main+shadow+post frames follow the original 3-second/3-idle-frame settlement, with kits queue also idle.\n\nSynthetic FULL/lod1 source topology follows STREAM k=1 construction. Packed attributes match the borrowed core card/LOD2 shader ABI, with reserved fade identity 0. Materials and arrays are borrowed without disposal; a single LOD2 factory instance is allowed if no borrowed LOD2 instance exists. Geometries are disposed after every state. No card catalogue is generated or loaded for the ring. This measures counts/allocation, not ring appearance approval or live runtime admission.\n\nPose eye locations are 15 m grid points at least 3 m from all halo footprints, nearest the selected cell centre; walk yaw targets the nearest building centroid. High views use C8's 300 m eye/pitch/yaw/FOV at the same x,z. Ground uses groundHeightNoDeck; any nonfinite value is 0 and flagged. Player coordinates/clamp distances are retained per row.\n\n| Cell | Ring | x | z | T3 r315 / worst | T3 r450 / worst | T2 r220 / worst | T2 r400 / worst |\n|---|---|---:|---:|---:|---:|---:|---:|\n${poseLines}\n\nCounts below are calls / triangles / logical unique MiB. HLOD remains present beneath synthetic cells. All full frames retain subsystem main/shadow splits, renderer.info, tier, GPU and gfx2 flags. OFF-again must return within ±1 MiB.\n\n| Profile | View | OFF | Small cells; ON | Small Δ | Current cells; ON | Current Δ | OFF-again ΔMiB |\n|---|---|---|---|---|---|---|---|\n${viewLines}\n\n## (1) HLOD overlap\n\nResident world-space triangle centroids in the ON-current cell squares, counted once per triangle. Drawn HLOD and resident-under-cell counts are distinct; the latter can include off-frustum triangles. Method per row is retained.\n\n| Profile | View | Drawn r0/r1/r2/r3 tris | Under cells r0/r1/r2/r3 | Under total |\n|---|---|---|---|---:|\n${hlodLines}\n\n## (2) Unsized reachable textures (Q8) and (6) texture/target audit\n\nEvery OFF texture inventory records constructor, Data/Compressed/Cube/Video/Depth/RenderTarget flags, image class/dimensions, mip levels, format/type, three-hop owner chains, source basename, sharers, stats.js estimate and observed GL storage. Recovered estimates and unresolved allocations stay explicit. Full inventories: full/<profile>_<view>_textures.json.\n\n${unsizedAnswers}\n\nRecovered bytes must be added to the RB1 logical frame lower bound for a complete allocation estimate. See T2_TEX_AUDIT.md for resource tables and proposal-only cuts. Logical frame MiB retains RB1's estimator for control comparability; recovered unknown texture bytes are reported separately, not silently treated as zero.\n\n## (3) post_ui decomposition\n\nObject callbacks observe actual renderer deltas for shadow/main/post. Their sums equal both renderer.info and SPLIT post_ui in all four frames. post_ui includes ui, unclassified scene objects and fullscreen post passes. Full receipts retain grouping by gfxSys, object family and material type.\n\n| Profile | View | Shadow calls | Main calls | Post calls | Sum | gfxSys breakdown |\n|---|---|---:|---:|---:|---:|---|\n${postLines}\n\n## (4) Why the old memory-left column is negative\n\nThe formula is 0.10 × gpuMemMiB minus the measured ENV allocation. Window cards do not alter either term. Cards are checked later, independently; changing whole to window cards cannot repair this negative column.\n\n| Profile | 10% MiB | RB1 ENV MiB | Recomputed left MiB | Difference from O0 | Binding term |\n|---|---:|---:|---:|---:|---|\n${memoryLines}\n\nFresh per-view environment inventories itemize HLOD, water, sky, PMREM/cube and shared render/depth targets in full/*_environment.json and each state's environment receipt. The conservative environment reservation includes shared targets; it is not an incremental ring allocation.\n\n## (5) XB8b2 admission replica (Q7)\n\nLegacy cells/radius/sliceMs are preserved. Ring calls/tris are min(legacy, floor(environment share × whole-frame budget × 0.5)); bytes are 10% of whole-frame memory. Nearest-first selection skips misfits. Combined selection also includes measured OFF environment calls/tris/bytes against the unsplit environment allocation. Per-cell costs use synchronized rendered main+shadow costs and actual resident geometry; fallback is explicitly flagged. Runtime cost API: ${full.runtimeBudgetCheck}. No RADMIT decision is made. Static budgets are 32 calls/300000 tris at T3 and 25/200000 at T2. The 395 MiB fixture admits zero combined cells; blocked K profiles retain null measured environment/cost fields, not inferred in-ring values.\n\nRADMIT_INPUT ${JSON.stringify(radmit)}\n\nControls and all drift ratios are in ring_frame.json. Regeneration compares both main and FULL SHA against RB1 ring_9; regenDrift=${full.cells.regenDrift}. Existing cells/policies/asset pins are read-only.\n\nGPU lease: ${JSON.stringify(full.gpuLease)}. Diagnostics: ${JSON.stringify({page:full.diagnostics.pageErrors.length,console:full.diagnostics.consoleErrors.length,http:full.diagnostics.httpErrors.length,allowedAssetMisses:full.diagnostics.allowedAssetMisses?.length??0})}. Errors: ${pipe(full.errors.join('; '))||'none'}.\n\nGaps: logical allocation excludes driver overhead; synthetic material/face identity is borrowed and is not a fidelity check. Metal results do not establish laptop D3D11 or phone fit. RHITCH owns K1(a)/(b). No owner approval, activation, deployment or RADMIT decision.\n`;
  fs.writeFileSync(path.join(ROOT,'docs/gfx/RING_FRAME.md'),frameDoc);
  const auditParts=[];
  for(const [p,result]of Object.entries(full.profiles)){
    const kViews=result.views.filter(v=>v.states[0]?.textureAudit),controlScope=!kViews.length;const measured=controlScope?(result.control?.views??[]).filter(v=>v.textureAudit).map(v=>({...v,states:[{textureAudit:v.textureAudit}]})):kViews;if(!measured.length)continue;
    const peak=measured.slice().sort((a,b)=>b.states[0].textureAudit.bytes-a.states[0].textureAudit.bytes)[0],audit=read(path.join(out,peak.states[0].textureAudit.file));
    auditParts.push(`## ${p}: largest measured texture/target inventory, ${controlScope?'RB1 control only (K unavailable), ':''}${peak.id}\n\nGPU: ${result.gpu}. Sampled texture plus target storage ${fmt(audit.totalBytes/MIB)} MiB; unresolved ${audit.unresolved.length}. Logical frame allocation remains separately reported in RING_FRAME.md.\n\n| Subsystem | Unique MiB |\n|---|---:|\n${Object.entries(audit.bySubsystem).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`| ${k} | ${fmt(v/MIB)} |`).join('\n')}\n\n| Format/type | Unique MiB |\n|---|---:|\n${Object.entries(audit.byFormat).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`| ${k} | ${fmt(v/MIB)} |`).join('\n')}\n\n| Resource (largest 30; full table in evidence) | MiB | Subsystem / sharers | Format/type | Dimensions | Mips | Source basename |\n|---|---:|---|---|---|---:|---|\n${audit.textures.filter(t=>!t.attachment).sort((a,b)=>(b.bytes??0)-(a.bytes??0)).slice(0,30).map(t=>`| ${pipe(t.name||t.id)} | ${fmt(t.bytes==null?null:t.bytes/MIB)} | ${pipe(t.subsystem+' / '+t.sharers.join(','))} | ${t.format}/${t.type} | ${pipe(JSON.stringify(t.image))} | ${t.mips.length||'generated:'+t.generateMipmaps} | ${pipe(t.sourceBasename)} |`).join('\n')}\n\n| Target/depth allocation (largest 12) | MiB | Subsystem / sharers | Format and dimensions |\n|---|---:|---|---|\n${audit.targets.slice().sort((a,b)=>b.bytes-a.bytes).slice(0,12).map(t=>`| ${pipe(t.detail?.name||t.id)} | ${fmt(t.bytes/MIB)} | ${pipe(t.subsystem+' / '+t.owners.join(','))} | ${pipe(JSON.stringify(t.detail))} |`).join('\n')}\n\nUnsized descriptors: ${JSON.stringify(audit.unsized)}\n\nCut candidates (proposal only): ${JSON.stringify(result.auditCuts??result.control?.auditCuts)}\n`);
  }
  fs.writeFileSync(path.join(ROOT,'docs/gfx/T2_TEX_AUDIT.md'),`# T2/T3 texture and target audit\n\nhp.gfx.t2-tex-audit/1\n\n${LABEL}. Unique sampled texture identities exclude target attachments. All observed live target/depth/PMREM GL identities are charged once. Renderbuffer storage uses queried dimensions/format/samples. The full evidence retains every OFF-view inventory, including three-hop ownership chains and all sharers. Candidate cuts are estimates for a future quality review; none are applied.\n\n${auditParts.join('\n')}\n\nThe 130 MiB proposal goal is distinct from a verified saving. Reducing texture dimensions or target resolution requires A/B review, especially signs, facades, water and post effects. Mandatory targets and shared environment resources cannot simply be removed. T2 remains OFF; no phone or laptop fit claim.\n`);
  const measurement=`# RFRAME evidence report\n\n${LABEL}. Base ${full.base}; measured HEAD ${full.head}; branch mac/RFRAME.\n\nCapture complete: ${full.complete}. Full evidence: ${out}/full/ring_frame_full.json. Source hashes: ${JSON.stringify(full.sources)}.\n\n${frameDoc.slice(frameDoc.indexOf('Pose eye locations'))}\n\n## RFRAME (2026-11-13)\n\nA negative environment allowance is independent of the card plan. Measure the inside-ring frame and report shared target storage separately before proposing new admission rules. Preserve copied harness provenance and compare controls because generator and renderer inputs can drift. KNOWLEDGE.md remains read-only.\n\n## Validation\n\nA0 source/input admission and A1 failing-first/final receipts are outside the checkout. A3 regressions and A4 final write fence are pending final review.\n\n## K1\n\nT3 r315 max/p95 deltas: ${JSON.stringify(k1.statistics.T3r315)}. T3 r450: ${JSON.stringify(k1.statistics.T3r450)}. T3 OFF in-ring max: ${k1.d.tris} tris / ${fmt(k1.d.MiB)} MiB versus 6M/1536. T2 r400 deltas and ON MiB versus 1024: ${JSON.stringify(k1.k7)}. Supported K1 branches: ${k1.supports}.\n\nK1_RFRAME ${JSON.stringify(k1)}\nSTATUS: NO-GO: final regressions and self review pending\n`;
  fs.writeFileSync(path.join(ROOT,'docs/RFRAME_REPORT.md'),measurement);fs.writeFileSync(path.join(path.dirname(out),'RFRAME_REPORT.md'),measurement);
}

const {isMainThread,parentPort,workerData}=await import('node:worker_threads');
if(!isMainThread&&workerData?.rframeCell){parentPort.on('message',async({key})=>{try{const measurement=await processCell({...workerData.options,key,workDir:path.join(workerData.options.cellDir,key),retain:true});parentPort.postMessage({ok:true,measurement});}catch(error){parentPort.postMessage({ok:false,error:error.stack||String(error)});}});}
if(isMainThread&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const options={};for(let i=2;i<process.argv.length;i++){const arg=process.argv[i];if(!['--out','--profiles','--scale-dir'].includes(arg)||!process.argv[i+1]||process.argv[i+1].startsWith('--'))throw Error('usage: ring_frame.mjs --out <dir> [--profiles T3,T2] [--scale-dir <dir>]');const value=process.argv[++i];if(arg==='--profiles')options.profiles=value.split(',');else options[arg==='--scale-dir'?'scaleDir':'out']=value;}
  try{const result=await runRingFrame(options);console.log(JSON.stringify({stage:'finished',complete:result.complete,flags:result.flags,errors:result.errors,elapsedMs:result.elapsedMs}));if(!result.complete)process.exitCode=1;}catch(error){console.error(error.stack||error);process.exitCode=1;}
}
