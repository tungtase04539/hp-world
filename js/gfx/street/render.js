// Inactive composition boundary. No planner registration or legacy suppression.
import * as THREE from 'three';
import {buildKitMeshes,buildWireMeshes,buildBoundedKitMeshes,dressingRows,streetGeometryBytes} from './meshes.js';
import {streetMaterials} from './materials.js';
import {buildStreetSigns} from './sign_render.js';
import {buildParkedRows} from './parked_render.js';
import {buildStreetDecals} from './decal_render.js';
import {registerWarm,warmAll} from '../warmup.js';
import {budgetFor} from '../budget.js';
import {dressingAdmission,dressingCosts,itemLod,wireCellVisible} from './cull.js';
import {updateWireMaterial} from './wire_material.js';

let serial=0;
const meshBytes=m=>streetGeometryBytes(m.geometry)+(m.instanceMatrix?.array.byteLength??0)+(m.instanceColor?.array.byteLength??0);
function viewOf(camera){
 const position=camera.position??camera;
 const direction=camera.direction??(camera.getWorldDirection?camera.getWorldDirection(new THREE.Vector3()):undefined);
 if(![position.x,position.z].every(Number.isFinite))throw Error('Invalid street camera');
 return {position,direction,isOrthographicCamera:!!camera.isOrthographicCamera};
}
function zeroFactory(){return {meshes:[],ready:Promise.resolve(),update(){},dispose(){}};}

/** COMMON visual ABI. Passes remain inert until an external owner calls this. */
export function buildStreetVisuals(plan,options={}){
 const profile=options.profile??plan?.profile,budget=budgetFor(profile),parts=dressingRows(plan),admission=dressingAdmission(plan,profile);
 if(!admission.ok)throw Error('Street cell cap exceeded: '+JSON.stringify(admission.violations));
 const shadowPasses=options.shadowPasses??0;
 if(!Number.isSafeInteger(shadowPasses)||shadowPasses<0)throw Error('Invalid street shadowPasses');
 const meshes=[],mounts=new Map(),prefix='street.composed.'+(++serial),warm=options.registerWarm??registerWarm;
 const maxBytes=Math.min(options.maxBufferBytes??Infinity,budget.gfx2TexMiB*1048576);
 if(!Number.isFinite(maxBytes)||maxBytes<=0)throw Error('Invalid street owned buffer bound');
 let renderer=options.renderer,library=options.library,tokens=options.tokens,texManifest=options.texManifest;
 let disposed=false,lost=false,epoch=0,ready,initialized=false,last=null,lastCamera=options.camera??{position:{x:0,y:2,z:0}},lastView={};
 let kit,legacy,wire=[],signs,bikes,decals,unwarm=[],costModel,signPages=new Map(),ownedShadow=[],shadowWarmTarget=null;
 // Pass 3 emits the final face yaw. The standalone lettering factory accepts
 // the pre-blade yaw, so adapt only matching admitted faces, on a private copy.
 const faces=new Map(parts.signFaces.map(row=>[row.sign.id,row]));
 const signInput=parts.signs.map(sign=>{const face=faces.get(sign.id);return face?{...sign,size:[face.scale[0],face.scale[1]],pose:{...face.pose,yaw:face.pose.yaw-(sign.blade?Math.PI/2:0)}}:sign;});
 let rendererResolve,rendererReject;
 const rendererReady=new Promise((resolve,reject)=>{rendererResolve=resolve;rendererReject=reject;});rendererReady.catch(()=>{});if(renderer)rendererResolve(renderer);
 const contextTarget=options.contextTarget??renderer?.domElement;
 let target=contextTarget;
 function listen(next){if(target===next&&listening)return;unlisten();target=next;target?.addEventListener('webglcontextlost',contextLost);target?.addEventListener('webglcontextrestored',contextRestored);listening=!!target;}
 let listening=false;
 function unlisten(){if(!listening)return;target?.removeEventListener('webglcontextlost',contextLost);target?.removeEventListener('webglcontextrestored',contextRestored);listening=false;}
 function cleanup(remember=false){
  initialized=false;last=null;costModel=null;
  if(remember)for(const mesh of meshes)if(mesh.parent)mounts.set(mesh.name,mesh.parent);
  for(const off of unwarm.splice(0))off();
  signs?.dispose();bikes?.dispose();decals?.dispose();signs=bikes=decals=null;
  signPages.clear();for(const material of ownedShadow.splice(0))material.dispose();
  shadowWarmTarget?.dispose();shadowWarmTarget=null;
  kit?.dispose();kit=null;
  for(const b of [...(legacy?.batches??[]),...wire]){b.mesh.removeFromParent();b.mesh.geometry.dispose();b.mesh.dispose?.();}
  legacy=null;wire=[];meshes.length=0;
 }
 function resources(){
  const s=signs?.frameStats?.(),b=bikes?.frameStats?.(),d=decals?.frameStats?.();
  const geometryBytes=meshes.reduce((n,m)=>n+meshBytes(m),0),bikeGeometry=(bikes?.meshes??[]).reduce((n,m)=>n+meshBytes(m),0);
  const textureBytes=(s?.textureBytes??0)+((b?.resources.gpuBytes??0)-bikeGeometry)+(shadowWarmTarget?4:0);
  const cpuBytes=geometryBytes+(s?.cpuBytes??0)+Math.max(0,(b?.resources.cpuBytes??0)-bikeGeometry);
  const shared=library?.stats?.();
  return {meshes:meshes.length,geometryBytes,textureBytes,cpuBackingBytes:cpuBytes,gpuBytes:geometryBytes+textureBytes,
   textures:(s?.pages??0)+(b?.resources.textures??0)+(shadowWarmTarget?1:0),canvases:s?.canvasCount??0,shadowWarmTargetBytes:shadowWarmTarget?4:0,
   warmRegistrations:unwarm.length+(s?.warmRegistrations??0)+(b?.resources.warmRegistrations??0),
   leaseSlots:d?.leaseSlots??0,sharedTextureBytes:shared?.allocated??null,sharedCpuBytes:shared?.cpuBytes??null,
   sharedLibrary:library?'injected-page-library':'not-required',maxOwnedBytes:maxBytes,
   textureBudgetBytes:budget.gfx2TexMiB*1048576,perPass:{3:{textureBytes:s?.textureBytes??0,canvasCount:s?.canvasCount??0,cpuBackingBytes:s?.cpuBackingBytes??0},6:{textureBytes:Math.max(0,(b?.resources.gpuBytes??0)-bikeGeometry),canvasCount:0,cpuBackingBytes:b?.resources.cpuBytes??0},8:{textureBytes:0,canvasCount:0,leaseSlots:d?.leaseSlots??0}}};
 }
 function checkMemory(){
  const r=resources(),other=options.otherTextureBytes??0;
  if(!Number.isFinite(other)||other<0)throw Error('Invalid whole-profile texture usage');
  if(r.gpuBytes>maxBytes||r.cpuBackingBytes>maxBytes||r.textureBytes+(r.sharedTextureBytes??0)+other>r.textureBudgetBytes)throw Error('Street owned resource budget exceeded: '+JSON.stringify(r));
 }
 function reachable(mesh){
  if(profile!=='T0')return true;
  const old=legacy?.batches.find(batch=>batch.mesh===mesh);if(old)return old.lod===1;
  return !mesh.userData.streetRanges||mesh.userData.streetRanges.some(range=>range.lod===1);
 }
 function registerVariants(){
  const registered=new Set();
  for(const mesh of meshes){if(!reachable(mesh))continue;
   const variants=[['lit',mesh.material],...(mesh.castShadow?[['depth',mesh.customDepthMaterial],['point',mesh.customDistanceMaterial]]:[])];
   for(const [kind,material] of variants){
    if(!material)throw Error('Missing actual street '+kind+' material');
    if(kind!=='lit'){
     // WebGLShadowMap applies these values at draw time. Warm that same
     // back/double-sided program, not a front-sided placeholder variant.
     const source=mesh.material;
     material.side=source.shadowSide??(source.side===THREE.FrontSide?THREE.BackSide:source.side===THREE.BackSide?THREE.FrontSide:THREE.DoubleSide);
     material.map=source.map;material.alphaMap=source.alphaMap;material.alphaTest=source.alphaTest;
    }
    const key=kind+'|'+material.uuid+'|'+!!mesh.isInstancedMesh+'|'+Object.keys(mesh.geometry.attributes).sort().join(',');if(registered.has(key))continue;registered.add(key);
    if(kind!=='lit')shadowWarmTarget??=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
    const off=warm({id:prefix+'.'+epoch+'.'+registered.size,material,object:mesh,targets:[kind==='lit'?'scene':'post'],profiles:[profile]});if(typeof off!=='function')throw Error('Street warm registration must return an owner disposer');unwarm.push(off);
   }
  }
 }
 async function materialResources(){
  if(!renderer)return;
  // The same deferred public boundary as the merged decal consumer. Loading
  // XB3 is part of renderer readiness, never the synchronous warm factory slot.
  if(!library){const {sharedMaterialLibrary}=await import(new URL('../materials/shared.js',import.meta.url));library=await sharedMaterialLibrary({...options.materialInputs,profile,renderer});}
  await library.ready;
  if(library.profile!==profile)throw Error('Street shared library/profile mismatch');
  if(!tokens){const {createTokens}=await import(new URL('../materials/tokens.js',import.meta.url));tokens=createTokens(library.catalog);}if(tokens.catalog!==library.catalog)throw Error('Street shared token identity mismatch');
  texManifest??=options.materialInputs?.texManifest;
 }
 function costView(camera=lastCamera,view=lastView){
  if(!initialized)throw Error('Await live buildStreetVisuals.ready');
  const factories={};if(signs?.frameStats)factories.signs=signs.frameStats();if(bikes?.frameStats)factories.bikes=bikes.frameStats();if(decals?.frameStats)factories.decals=decals.frameStats();
  const signCells=new Map();for(const sign of parts.signs){const visible=signs.visibility(sign.id),kind=visible.near?'near':visible.card?'card':null;if(!kind)continue;
   if(!signCells.has(sign.cell))signCells.set(sign.cell,{cell:sign.cell,pages:new Set(),activeTriangles:0,submittedTriangles:0,visible:0});
   const cell=signCells.get(sign.cell);cell.pages.add(signPages.get(sign.id)[kind]);cell.activeTriangles+=2;cell.submittedTriangles+=2;cell.visible++;
  }
  const decalCells=(decals?.meshes??[]).filter(m=>m.visible).map(m=>({cell:m.userData.cell,calls:1,activeTriangles:2*m.count,submittedTriangles:2*m.count,visible:m.count}));
  const measured=viewOf(lastCamera).position;
  return {...viewOf(camera),factoryPosition:{x:measured.x,z:measured.z},factories,signCells:[...signCells.values()].map(({pages,...c})=>({...c,calls:pages.size})),decalCells,kitModel:costModel,shadowPasses,castShadow:options.castShadow!==false,worldSample:view.worldSample??options.worldSample};
 }
 function update(camera,view={}){
  lastCamera=camera??lastCamera;lastView=view;
  if(view.renderer){if(renderer&&renderer!==view.renderer)throw Error('Street renderer identity is fixed');renderer=view.renderer;rendererResolve(renderer);listen(options.contextTarget??renderer.domElement);}
  if(disposed||lost||!initialized)return;
  try{
   const c=viewOf(lastCamera);kit.update(c);
   const m=new THREE.Matrix4(),q=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(1,1,1),pos=new THREE.Vector3();
   for(const b of legacy.batches){b.mesh.count=0;b.activeTriangles=0;}
   for(const row of parts.legacy){const lod=itemLod(row,c,profile);if(lod<0)continue;pos.set(row.x,row.y,row.z);q.setFromAxisAngle(axis,row.yaw);m.compose(pos,q,scale);
    for(const b of legacy.batches)if(b.lod===lod&&b.variants.has(row.item)){const i=b.mesh.count++;b.mesh.setMatrixAt(i,m);b.mesh.geometry.attributes.aVariant.setX(i,b.variants.get(row.item));b.activeTriangles+=legacy.costs[row.item][lod][b.key];}
   }
   for(const b of legacy.batches){b.mesh.visible=b.mesh.count>0;b.mesh.instanceMatrix.needsUpdate=true;b.mesh.geometry.attributes.aVariant.needsUpdate=true;}
   for(const b of wire)b.mesh.visible=wireCellVisible(b.cell,c,profile,b.bounds);
   if(lastCamera.isCamera)updateWireMaterial(profile,lastCamera,renderer?.domElement?.height??360);
   const night=view.night??0;if(!Number.isFinite(night))throw Error('Invalid street night value');kit.materials.night.value=Math.max(0,Math.min(1,night));
   streetMaterials().emit.emissiveIntensity=((options.sharedMats?.lampGlow??options.lampGlow)?.emissiveIntensity||0)/1.6*1.9;
   signs?.update(lastCamera,{...view,renderer});bikes?.update(lastCamera,view);decals?.update(lastCamera,view);
   checkMemory();last=dressingCosts(plan,costView(lastCamera,view),profile);
   if(last.budget.failures.length)throw Error('Street call/triangle budget exceeded: '+JSON.stringify(last.budget.failures));
  }catch(error){cleanup();unlisten();throw error;}
 }
 function schedule(){
  const generation=++epoch;
  ready=Promise.resolve().then(async()=>{
   if(disposed||lost||generation!==epoch)return;
   if(parts.signs.length||parts.bikes.length||parts.decals.length){if(!renderer)renderer=await rendererReady;}
   if(disposed||lost||generation!==epoch)return;
   await materialResources();if(disposed||lost||generation!==epoch)return;
   const legacyPlan={items:parts.legacy,wires:plan.wires??[]};
   kit=buildBoundedKitMeshes(plan,{profile,castShadow:options.castShadow!==false,maxBufferBytes:maxBytes});legacy=buildKitMeshes(legacyPlan);wire=buildWireMeshes(legacyPlan);
   if(options.castShadow===false)for(const b of legacy.batches){b.mesh.castShadow=false;b.mesh.userData.streetCast=false;}
   signs=parts.signs.length?buildStreetSigns({...plan,signs:signInput},{...options.signs,profile,renderer,contextTarget:undefined,registerWarm:warm,id:prefix+'.signs.'+generation}):zeroFactory();
   bikes=parts.bikes.length?buildParkedRows({...plan,bikes:parts.bikes,bikeRows:parts.bikeRows},{profile,renderer,castShadow:options.castShadow!==false,shadowPasses,maxBufferBytes:maxBytes}):zeroFactory();
   decals=parts.decals.length?buildStreetDecals({...plan,decals:parts.decals},{profile,renderer,library,tokens,texManifest}):zeroFactory();
   const children=[signs,bikes,decals],pending=children.map(child=>child.ready);
   try{await Promise.all(pending);}catch(error){
    // A rejected bake must also cancel sibling paint/acquire work. Wait for
    // their stale generations to release any leases before rejecting ready.
    for(const child of children)child.dispose();await Promise.allSettled(pending);throw error;
   }
   if(disposed||lost||generation!==epoch)return;
   for(const sign of signInput){const pages={};for(const kind of profile==='T0'?['card']:['near','card']){const lease=signs.atlas.request(sign,{kind});try{if(!lease.entry)throw Error('Unready sign page');pages[kind]=lease.entry.page;}finally{lease.release();}}signPages.set(sign.id,pages);}
   const distances=new Map();for(const mesh of bikes.meshes)if(mesh.castShadow){const depth=mesh.customDepthMaterial;if(!depth)throw Error('Missing parked depth material');
    if(!distances.has(depth)){const distance=new THREE.MeshDistanceMaterial();distance.defines={...depth.defines};distance.onBeforeCompile=depth.onBeforeCompile;distance.customProgramCacheKey=()=>depth.customProgramCacheKey()+'|point';distances.set(depth,distance);ownedShadow.push(distance);}
    mesh.customDistanceMaterial=distances.get(depth);
   }
   if(library?.stats&&library?.tick){const pending=library.stats().pendingUploads;for(let i=0;i<pending;i++)library.tick(1);if(library.stats().pendingUploads)throw Error('Street shared uploads are not ready');}
   meshes.push(...kit.batches.map(b=>b.mesh),...legacy.batches.map(b=>b.mesh),...wire.map(b=>b.mesh),...signs.meshes,...bikes.meshes,...decals.meshes);
   for(const mesh of meshes){mesh.userData.gfxSys='street';mesh.userData.gfx2=true;mesh.userData.dyn=true;mesh.userData.noCull=true;mesh.receiveShadow=false;mesh.raycast=()=>{};mounts.get(mesh.name)?.add(mesh);}
   costModel={records:kit.records,batches:kit.batches};initialized=true;
   update(lastCamera,lastView);registerVariants();checkMemory();return api;
  }).catch(error=>{if(generation===epoch){cleanup();unlisten();}throw error;});ready.catch(()=>{});return ready;
 }
 function contextLost(event){event.preventDefault?.();if(disposed)return;lost=true;epoch++;cleanup(true);}
 function contextRestored(){if(disposed||!lost)return;lost=false;schedule();}
 function dispose(){if(disposed)return;disposed=true;epoch++;rendererReject(Error('Street disposed before renderer readiness'));cleanup();unlisten();mounts.clear();}
 async function warmPrograms(camera,{lightingScene=null,sceneRT=null}={}){
  await ready;if(!initialized||!renderer)throw Error('Street warming needs a live injected renderer');
  const generation=epoch,previous=renderer.getRenderTarget();
  try{
   await warmAll(renderer,camera,{profile,lightingScene,sceneRT,postRT:shadowWarmTarget});
   // r186 draws shadow buffers with an empty scene (no fog) while retaining
   // the main light counts. warmAll's single lightingScene cannot describe
   // both paths; compile the registered shadow objects in that exact context.
   if(shadowWarmTarget){
    const lighting=new THREE.Scene();lightingScene?.traverseVisible(object=>{if(object.isLight)lighting.add(object.clone());});
    const scene=new THREE.Scene();
    for(const mesh of meshes)if(mesh.castShadow&&reachable(mesh))for(const material of [mesh.customDepthMaterial,mesh.customDistanceMaterial]){const object=mesh.clone(false);object.material=material;object.visible=true;object.castShadow=false;scene.add(object);}
    renderer.setRenderTarget(shadowWarmTarget);await renderer.compileAsync(scene,camera,lighting);
    scene.clear();lighting.clear();
   }
   if(disposed||lost||generation!==epoch)throw Error('Stale street warm generation');
  }finally{renderer.setRenderTarget(previous);}
 }
 function frameStats(){
  const memory=resources();
  return {...(last??{profile,calls:0,activeTriangles:0,triangles:0,submittedTriangles:0,shadowCalls:0,shadowTriangles:0,shadowSubmittedTriangles:0,pipelineTriangles:0,perPass:{},budget:{ok:false,complete:false,pending:['renderer readiness']}}),
   ready:initialized,disposed,contextLost:lost,resources:memory,
   perPass:Object.fromEntries(Object.entries(last?.perPass??{}).map(([pass,cost])=>[pass,{...cost,textureBytes:memory.perPass[pass]?.textureBytes??0,canvasCount:memory.perPass[pass]?.canvasCount??0}])),
   factories:{signs:signs?.frameStats?.()??null,bikes:bikes?.frameStats?.()??null,decals:decals?.frameStats?.()??null},
   materialPolicy:'source token classes; unpublished XD3 texture rows remain unavailable'};
 }
 const api={meshes,get ready(){return ready;},update,frameStats,costView,dispose,
  warm:warmPrograms,
  coverage(){return signs?.coverage?.()??[];},get library(){return library;}};
 listen(target);schedule();return api;
}
