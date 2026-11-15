/** Serialized XB4-H bridge. Importing it never mutates Three or starts I/O. */
import * as THREE from 'three';
import { qaAllowed } from '../qagate.js';
import * as WORLD_API from '../world.js';
import { installSky2 } from './sky/index.js';
import { sunDirectionAt, keyBlend, lightAt, weatherLight, fogDensityMul } from './sky/tod.js';
import { xd6TextureBudget } from './sky/clouds.js';
import { installShadows } from './shadow/index.js';
import { installLightGrid } from './light/index.js';
import { POOL_MESH_NAMES } from './light/lamps.js';
import { installWeather2 } from './weather/index.js';
import { WEATHER_DATA } from './weather/weather_data.js';
import { SKY_DATA } from './sky/sky_data.js';
import { createTextureSystem } from './textures.js';
import { BUDGET } from './budget.js';
import { tagRoots, subsystemOf } from './subsys.js';
import { setXb4WetState } from './surfaces/wet_input.js';
import { setWaterReflectionSource } from './water/water2.js';

const litClasses=['MeshLambertMaterial','MeshPhongMaterial','MeshStandardMaterial','MeshPhysicalMaterial'];
const installations=new WeakMap();
const compileGates=new WeakMap();
const endInclude='#include <lights_fragment_end>';
const rank=p=>/^xb4b/.test(p.id)?0:/^xb4a/.test(p.id)?1:/^xb4c/.test(p.id)?2:3;
const active=flags=>['sky','light','weather'].some(n=>flags?.has?.(n));
const lit=m=>litClasses.some(n=>m?.['is'+n]);
const dynamic=o=>['traffic','npc','actors'].includes(subsystemOf(o));
const contact=o=>!!(o.userData?.contactShadow||o.geometry?.getAttribute?.('aSA')||['traffic_shadow','mp_shadow','blobShadow'].includes(o.name)||(o.geometry?.type==='CircleGeometry'&&o.material?.transparent&&o.material?.depthWrite===false&&o.material?.color?.getHex()===0));

/** X0d's early resize sees the renderer before buildWorld. Tour previews and
 * streamed assets can request compileAsync before the later install anchor.
 * Hold only those requests, retaining their target, until patches are installed.
 * Off never reads or changes the renderer. release restores its own descriptor. */
export function deferXb4Compiles(renderer,flags) {
 if(!active(flags))return null;
 const descriptor=Object.getOwnPropertyDescriptor(renderer,'compileAsync'),compile=renderer.compileAsync,queue=[];
 let released=false,completed=0,ready,sceneTarget,prepareMaterials;
 function compileAtTarget(receiver,args,target){
  const previous=receiver.getRenderTarget();
  try{prepareMaterials?.(args[0]);receiver.setRenderTarget(sceneTarget&&args[0]===sceneTarget.scene&&target===null?sceneTarget.target:target);return compile.apply(receiver,args);}
  finally{receiver.setRenderTarget(previous);}
 }
 renderer.compileAsync=function(...args){
  const target=this.getRenderTarget();
  return new Promise((resolve,reject)=>queue.push({receiver:this,args,target,resolve,reject}));
 };
 const api={prepareMaterials(fn){prepareMaterials=fn;},sceneTarget(scene,target){if(!released&&target)sceneTarget={scene,target};},info:()=>({released,queued:queue.length,completed}),release(){
  if(released)return ready;released=true;
  if(descriptor)Object.defineProperty(renderer,'compileAsync',descriptor);else delete renderer.compileAsync;
  // Tour previews compile the full world with no explicit target. Under core
  // that world is drawn into sceneRT, including on T1. Warming the screen too
  // doubles most lit programs. Partial/explicit-target requests retain theirs.
  if(sceneTarget)renderer.compileAsync=function(...args){return compileAtTarget(this,args,this.getRenderTarget());};
  ready=Promise.all(queue.map(item=>{
   let result;
   try{result=compileAtTarget(item.receiver,item.args,item.target);}
   catch(error){result=Promise.reject(error);}
   return Promise.resolve(result).then(value=>{completed++;item.resolve(value);},error=>{item.reject(error);throw error;});
  }));
  // Owners also observe their original promise; warm() propagates gate errors.
  ready.catch(()=>{});return ready;
 }};compileGates.set(renderer,api);return api;
}

/** Retain the pre-cull static instance matrices. Main-view culling compresses
 * the live buffers; the shadow cache must never retain that partial roster.
 * childadded observes streamed groups synchronously, before the next cull. */
export function createXb4ShadowRoster(scene,onChange=()=>{}) {
 const rows=new Map(),observed=new WeakSet();let swaps=0;
 function observe(root){root.traverse(o=>{
  if(observed.has(o))return;observed.add(o);o.addEventListener('childadded',added);o.addEventListener('childremoved',removed);
  if(o.isInstancedMesh&&o.count&&!o.userData?.dyn&&!dynamic(o))rows.set(o,{matrix:o.instanceMatrix.clone(),count:o.count,sphere:null});
 });}
 function forget(root){root.traverse(o=>{o.removeEventListener('childadded',added);o.removeEventListener('childremoved',removed);observed.delete(o);rows.delete(o);});}
 function added(event){observe(event.child);onChange();}
 function removed(event){forget(event.child);onChange();}
 observe(scene);
 return {withFull(fn){
  const saved=[];
  try{
   scene.traverse(o=>{
    if(!o.isInstancedMesh||!o.castShadow||o.userData?.dyn||dynamic(o))return;
    let row=rows.get(o);if(!row&&o.count){row={matrix:o.instanceMatrix.clone(),count:o.count,sphere:null};rows.set(o,row);onChange();}if(!row)return;
    saved.push([o,o.instanceMatrix,o.count,o.boundingSphere,o.boundingBox,o.visible]);
    o.instanceMatrix=row.matrix;o.count=row.count;if(!row.sphere){o.boundingSphere=null;o.computeBoundingSphere();row.sphere=o.boundingSphere;}
    o.boundingSphere=row.sphere;o.boundingBox=null;
    // instcull hides an empty compacted batch. Explicitly hidden nonempty
    // batches and ancestor visibility still follow the owning subsystem.
    if(saved.at(-1)[2]===0)o.visible=true;
   });
   swaps+=saved.length;return fn();
  }finally{for(const [o,matrix,count,sphere,box,visible]of saved){o.instanceMatrix=matrix;o.count=count;o.boundingSphere=sphere;o.boundingBox=box;o.visible=visible;}}
 },info:()=>({groups:rows.size,instances:[...rows.values()].reduce((n,r)=>n+r.count,0),swaps}),dispose(){forget(scene);rows.clear();}};
}

// Each subsystem inserts immediately after the same include. Keep invocation
// AND resulting statement order, instead of reversing cloud/grid in the GLSL.
function transformInOrder(shader,renderer,patch,state) {
 const at=shader.fragmentShader.indexOf(endInclude),tail=at<0?null:shader.fragmentShader.slice(at+endInclude.length);
 patch.transform(shader,renderer);
 if(tail===null)return;
 const next=shader.fragmentShader.indexOf(endInclude),after=shader.fragmentShader.slice(next+endInclude.length);
 if(next<0||!after.endsWith(tail)||!tail.startsWith(state.end))return;
 const inserted=after.slice(0,after.length-tail.length);
 if(!inserted)return;
 shader.fragmentShader=shader.fragmentShader.slice(0,next+endInclude.length)+state.end+inserted+tail.slice(state.end.length);
 state.end+=inserted;
}

/** Covers existing/future lit instances, including hooks assigned after install.
 * A captured composed hook keeps its captured owner, so the usual prev.call()
 * pattern cannot recurse into a newly assigned hook. Patches run at outer depth.
 * XB7 supplies the optional owner adapter when that package is available. */
export function installMaterialPatches(Three,patches,{exclude=()=>false,isActorMaterial=()=>false,registerActorPatch,shareOpaquePrograms=false}={}) {
 const root=Three.MeshLambertMaterial.prototype;
 if(installations.has(root))throw Error('XB4H material patches already installed');
 const classes=shareOpaquePrograms?[...litClasses,'MeshBasicMaterial']:litClasses;
 const covered=m=>classes.some(n=>m?.['is'+n]);
 const ordered=[...patches].sort((a,b)=>rank(a)-rank(b)),states=new WeakMap(),touched=new Set(),bypasses=[],saved=[];
 const alphaKey=shareOpaquePrograms?'gfx4h:alpha:v1':null;
 const patchKeys=[...ordered.map(p=>p.cacheKey),...(alphaKey?[alphaKey]:[])].sort((a,b)=>b.length-a.length);
 function ownerKey(value){
  // Existing owners often capture key() as a STRING before adding their own
  // suffix. Remove only our known tokens, retaining their subsequent suffix.
  return String(value).replace(/\|xb4:([^\n]*)/g,(whole,tail)=>{
   let rest=tail,matched=false;
   while(true){const key=patchKeys.find(k=>rest.startsWith(k));if(!key)break;matched=true;rest=rest.slice(key.length);if(rest[0]!=='|'||!patchKeys.some(k=>rest.startsWith('|'+k)))break;rest=rest.slice(1);}
   return matched?rest:whole;
  });
 }
 const defaults=new Map(classes.map(name=>{
  const proto=Three[name].prototype;
  return [proto,{hook:proto.onBeforeCompile,key:proto.customProgramCacheKey}];
 }));
 let disposed=false,compileCount=0;
 function stateFor(material) {
  let s=states.get(material);if(s)return s;
  const proto=classes.map(n=>Three[n].prototype).find(p=>Object.getPrototypeOf(material)===p)??Three.MeshStandardMaterial.prototype;
  const base=defaults.get(proto);s={hook:base.hook,key:base.key,depth:0,keyDepth:0,wrapper:null,ownHook:false,ownKey:false,blend:Three.NormalBlending};
  states.set(material,s);touched.add(new WeakRef(material));return s;
 }
 function originalKey(material,s,fn=s.key) {
  s.keyDepth++;try{return ownerKey(fn.call(material));}finally{s.keyDepth--;}
 }
 function selectedPatches(material,key) {
  if(isActorMaterial(material))return [];
  // Both the port clone and its local G7 control belong to the indoor metal
  // program. Neither may inherit the page's outdoor sky/light/weather hooks.
  const homeMetal=material.userData?.nx54?.route==='converted'||key.startsWith('g7-taper-metal-');
  const s=stateFor(material);s.keyDepth++;
  try{return ordered.filter(p=>p.appliesTo(material)&&!((homeMetal||key.startsWith('gfx2:xb3:'))&&rank(p)!==0)&&!exclude(material,p));}finally{s.keyDepth--;}
 }
 function compileGetter() {
  const material=this,s=stateFor(material);
  if(s.keyDepth)return s.hook;
  if(!s.wrapper){
   const own=s.hook;
   s.wrapper=function(shader,renderer){
    const receiver=stateFor(this);receiver.depth++;let result;
    try{
     result=own.call(this,shader,renderer);
     if(receiver.depth===1){
      if(shareOpaquePrograms){
       shader.opaque=false;const owner=this;
       shader.uniforms.gfx4h_opaque={get value(){return receiver.blend===Three.NormalBlending&&!owner.transparent&&!owner.alphaToCoverage?1:0;}};
       // CITYX cell hooks can re-enter through a different material receiver.
       if(!shader.fragmentShader.includes('uniform float gfx4h_opaque;'))shader.fragmentShader='uniform float gfx4h_opaque;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','if(gfx4h_opaque>0.5) diffuseColor.a=1.0;\n#include <opaque_fragment>');
      }
      const sequence={end:''};for(const p of selectedPatches(this,originalKey(this,receiver)))transformInOrder(shader,renderer,p,sequence);
      compileCount++;
     }
     return result;
    }
    finally{receiver.depth--;}
   };
   // Third-party keys also read onBeforeCompile.toString() outside a key call.
   s.wrapper.toString=()=>own.toString();
  }
  return s.wrapper;
 }
 function compileSetter(fn){if(typeof fn!=='function')throw TypeError('XB4H onBeforeCompile must be a function');const s=stateFor(this);s.hook=fn;s.wrapper=null;s.ownHook=true;}
 function keyGetter(){
  const material=this,s=stateFor(material);if(s.keyDepth)return s.key;
  if(!s.keyWrapper){const own=s.key;s.keyWrapper=function(){const receiver=stateFor(this),nested=receiver.keyDepth>0,original=originalKey(this,receiver,own);if(nested)return original;const selected=selectedPatches(this,original);return original+((selected.length||alphaKey)?'|xb4:'+[...selected.map(p=>p.cacheKey),...(alphaKey?[alphaKey]:[])].join('|'):'');};}
  return s.keyWrapper;
 }
 function keySetter(fn){if(typeof fn!=='function')throw TypeError('XB4H customProgramCacheKey must be a function');const s=stateFor(this);s.key=fn;s.keyWrapper=null;s.ownKey=true;}
 for(const name of classes){
  const proto=Three[name].prototype;
  for(const [key,get,set]of [['onBeforeCompile',compileGetter,compileSetter],['customProgramCacheKey',keyGetter,keySetter]]){
   saved.push({proto,key,descriptor:Object.getOwnPropertyDescriptor(proto,key)});
   Object.defineProperty(proto,key,{configurable:true,enumerable:false,get,set});
  }
 }
 // Opaque NormalBlending already draws with blending disabled in Three.
 // Use that same state explicitly; alpha is then a material uniform instead
 // of an OPAQUE shader define. Transparent owners share the class program,
 // while their render list, depth writes, blend factors and alpha stay intact.
 if(shareOpaquePrograms)for(const name of classes){
  const proto=Three[name].prototype,copy=proto.copy;
  for(const key of ['blending','copy'])saved.push({proto,key,descriptor:Object.getOwnPropertyDescriptor(proto,key)});
  Object.defineProperty(proto,'blending',{configurable:true,get(){const s=stateFor(this);return s.blend===Three.NormalBlending&&!this.transparent&&!this.alphaToCoverage?Three.NoBlending:s.blend;},set(v){stateFor(this).blend=v;}});
  Object.defineProperty(proto,'copy',{configurable:true,writable:true,value:function(source){const blend=states.get(source)?.blend??source.blending;const result=copy.call(this,source);stateFor(this).blend=blend;return result;}});
 }
 const actorOrder=new WeakMap();
 const actorRemovers=[];
 if(registerActorPatch)for(const p of ordered){
  const remove=registerActorPatch({...p,transform(shader,renderer){let s=actorOrder.get(shader);if(!s||rank(p)===0){s={end:''};actorOrder.set(shader,s);}transformInOrder(shader,renderer,p,s);}});
  if(typeof remove==='function')actorRemovers.push(remove);
 }
 function sweep(scene) {
  scene?.traverse?.(object=>{for(const material of [object.material].flat()){
   if(!covered(material))continue;
   if(shareOpaquePrograms){const descriptor=Object.getOwnPropertyDescriptor(material,'blending');if(descriptor?.configurable&&'value'in descriptor){stateFor(material).blend=descriptor.value;delete material.blending;}}
   const own=['onBeforeCompile','customProgramCacheKey'].map(key=>({key,descriptor:Object.getOwnPropertyDescriptor(material,key)})).filter(x=>x.descriptor);
   if(!own.length)continue;
   for(const {key,descriptor}of own)if(!descriptor.configurable)throw Error(`XB4H cannot cover nonconfigurable ${key}: ${material.name||material.uuid}`);
   const s=stateFor(material);
   const hook=own.some(e=>e.key==='onBeforeCompile')?material.onBeforeCompile:s.hook;
   const key=own.some(e=>e.key==='customProgramCacheKey')?material.customProgramCacheKey:s.key;
   // Capture both before deleting either: the original key may read the hook.
   for(const entry of own){bypasses.push({material:material.name||material.uuid,type:material.type,property:entry.key});delete material[entry.key];}
   s.hook=hook;s.key=key;s.keyWrapper=null;s.wrapper=null;s.ownHook=true;s.ownKey=true;material.needsUpdate=true;
  }});
 }
 const api={sweep,info:()=>({order:ordered.map(p=>p.id),classes:[...classes],bypasses:[...bypasses],compiled:compileCount,actorAdapter:!!registerActorPatch}),
  dispose(){if(disposed)return;disposed=true;for(const remove of actorRemovers)remove();for(const {proto,key,descriptor}of saved.reverse()){if(descriptor)Object.defineProperty(proto,key,descriptor);else delete proto[key];}
   for(const ref of touched){const m=ref.deref();if(!m)continue;const s=states.get(m);if(shareOpaquePrograms)Object.defineProperty(m,'blending',{value:s.blend,writable:true,configurable:true,enumerable:true});if(s.ownHook)Object.defineProperty(m,'onBeforeCompile',{value:s.hook,writable:true,configurable:true});if(s.ownKey)Object.defineProperty(m,'customProgramCacheKey',{value:s.key,writable:true,configurable:true});}touched.clear();installations.delete(root);}
 };
 installations.set(root,api);return api;
}

// XB4d's T1 patch predates its XB3 chunks. Derive the declarations and vertex
// work from that patch, without copying/tuning its fog maths. XB3's only fog
// slot is after output conversion; retain its ordinary distance fog there.
function weatherChunks(patch) {
 if(patch.xb3Chunks?.length||patch.id!=='xb4d-river-fog-vertex')return patch.xb3Chunks??[];
 const vertexCommon='#include <common>',vertexEnd='#include <fog_vertex>',opaque='#include <opaque_fragment>';
 const shader={uniforms:{},vertexShader:vertexCommon+'\n// xb4h declarations end\nvoid main(){\n'+vertexEnd+'\n// xb4h vertex end\n}',fragmentShader:vertexCommon+'\n// xb4h fragment declarations end\nvoid main(){\n'+opaque+'\n}'};
 patch.transform(shader);
 const between=(source,a,b)=>source.slice(source.indexOf(a)+a.length,source.indexOf(b)).trim();
 return [
  ['vertex_pars',between(shader.vertexShader,vertexCommon,'// xb4h declarations end')],
  ['vertex_end',between(shader.vertexShader,vertexEnd,'// xb4h vertex end')],
  ['frag_pars',between(shader.fragmentShader,vertexCommon,'// xb4h fragment declarations end')],
  ['fog',between(shader.fragmentShader,'void main(){',opaque).replaceAll('outgoingLight','gl_FragColor.rgb')+'\n#include <fog_fragment>'],
 ].map(([slot,code])=>({slot,id:patch.id,code,uniforms:shader.uniforms}));
}

/** IDs must also sort in XB3's registry, not just in this returned array. */
export function xb4Xb3Chunks(systems={}) {
 const result=[];
 for(const [prefix,entries]of [
  ['10',systems.sky?.patches?.flatMap(p=>p.xb3Chunks??[])??[]],
  ['20',systems.light?.patches?.flatMap(p=>p.xb3Chunks??[])??[]],
  ['30',[...(systems.weatherFx?.puddles?.xb3Chunks??[]),...(systems.weatherFx?.patches?.flatMap(weatherChunks)??[])]],
 ])for(const entry of entries)result.push({...entry,id:prefix+'-xb4h-'+entry.id,outdoorOnly:true});
 return result;
}

/** Real calendar uses the same synchronized UTC instant as G1, never game hour. */
export function xb4Date({qa=false,params=new URLSearchParams(),world,hp,nowMs=Date.now()}={}) {
 if(qa&&(params.has('date')||hp?.golden)){
  const date=world?.trees?.getDate?.();if(Number.isFinite(date?.doy))return {...date,source:'QA trees.getDate (date/golden)'};
 }
 const date=new Date(nowMs+7*3600000),year=date.getUTCFullYear(),month=date.getUTCMonth()+1,day=date.getUTCDate();
 return {year,month,day,doy:Math.floor((Date.UTC(year,month-1,day)-Date.UTC(year,0,1))/86400000)+1,source:'real calendar UTC+7 (G1 clockNow)'};
}
function beforeLit(renderer) {
 const programs=(renderer.info?.programs??[]).map(p=>({id:p.id,name:p.name??'',cacheKey:p.cacheKey??''}));
 const found=programs.filter(p=>/^(lambert|phong|physical),/.test(p.cacheKey)||/Mesh(Lambert|Phong|Standard|Physical)Material/.test(p.name));
 if(found.length)throw Error('XB4H must install before the first lit program: '+JSON.stringify(found));
 return {passed:true,count:programs.length,programs};
}

/** Only the three XB4 flags can touch prototypes, shadows or legacy daynight. */
export function installXb4(options={}) {
 if(!active(options.flags))return null;
 const {flags,renderer,scene,camera,composer,scenePass,finalPass,hp={},profile='T0',registerWarm}=options;
 const firstCompile=beforeLit(renderer),id=typeof profile==='string'?profile:profile.id;
 compileGates.get(renderer)?.sceneTarget(scene,scenePass?.sceneRT);
 const dayNight=options.dayNight??hp.dayNight,world=options.world??hp.world??{},weather=options.weather??hp.weather;
 const gfxWorld=Object.assign(Object.create(world),{groundHeight:world.groundHeight??WORLD_API.groundHeight,surfaceY:world.surfaceY??WORLD_API.surfaceY});
 const params=new URLSearchParams(globalThis.location?.search??''),qa=qaAllowed(),propsLists=globalThis.window?.__hpProps?.lists??{};
 const now=()=>dayNight?.clockNow?.()??Date.now(),date=()=>xb4Date({qa,params,world,hp,nowMs:now()});
 const texManifest=options.texManifest??hp.gfx?.textureManifest??null;
 let textures=null,disposed=false,warmState='install';
 // The published manifest is not present on this base. Do not request a known
 // missing file or the attached design sources. Future publishers inject rows.
 const texturesReady=new THREE.FileLoader().setResponseType('json').loadAsync(new URL('../../content/gfx/materials.json',import.meta.url).href).then(catalog=>{
  if(disposed)return;
  textures=createTextureSystem({renderer,profile:id,budget:xd6TextureBudget({profiles:BUDGET,rules:catalog.render.texturePolicy}),manifest:texManifest});return textures.ready;
 });
 const textureAccess={loadArray:async(...args)=>{await texturesReady;return textures.loadArray(...args);}};
 const systems={sky:null,shadows:null,light:null,weatherFx:null};
 // Environment is baked by dayNight on its real cube target before Start.
 // Warming it again as a post quad creates a program that is never drawn.
 const skyWarm=registerWarm?entry=>entry.id.endsWith('.env')?()=>{}:registerWarm(entry):undefined;
 if(flags.has('sky'))systems.sky=installSky2({renderer,scene,profile:id,textures:textureAccess,texManifest,registerWarm:skyWarm});
 if(flags.has('light')){
  tagRoots(scene,hp);
  systems.shadows=installShadows({renderer,scene,camera,sun:dayNight.sun,profile:id,propsLists,world:gfxWorld,registerWarm});
  const shadowEnabled=systems.shadows.layout.samplers>0;
  Object.defineProperty(renderer.shadowMap,'enabled',{configurable:true,enumerable:true,get:()=>shadowEnabled,set(){}});
  // A public native map is never refreshed alongside the owned packed cache.
  renderer.shadowMap.autoUpdate=false;
  systems.light=installLightGrid({renderer,scene,world:gfxWorld,profile:id,propsLists,registerWarm});
 }
 const uvScale=new THREE.Vector2(1,1);
 let shoreTexture=null;scene.traverse(o=>{for(const m of [o.material].flat())if(m?.userData?.shore)shoreTexture=m.userData.shore;});
 if(flags.has('weather'))systems.weatherFx=installWeather2({renderer,scene,camera,profile:id,lightGrid:systems.light?.grid,lampIndex:systems.light?.lampIndex,textures:textureAccess,texManifest,shoreTexture,uvScale,registerWarm});
 const {sky,shadows,light,weatherFx}=systems;
 const roster=shadows?.layout.samplers?createXb4ShadowRoster(scene,()=>shadows.cache.invalidate()):null;
 if(weatherFx)setXb4WetState(weatherFx.wet);
 const patches=[...(shadows?.patches??[]),...(sky?.patches??[]),...(light?.patches??[]),...(weatherFx?.patches??[])];
 const materialPatches=installMaterialPatches(THREE,patches,{shareOpaquePrograms:id==='T1'});materialPatches.sweep(scene);
 compileGates.get(renderer)?.prepareMaterials(materialPatches.sweep);
 scene.userData.gfx4hSharedWarm=id==='T1';
 // The replacement owns the sky. Retire the hidden legacy dome so the
 // all-visible warm pass does not retain its unused view program.
 if(sky)dayNight.skyDome?.removeFromParent();
 // Resolve the lazy ground-edge owner before the first lit compile. Its
 // original key is replaced permanently; warming both retains an idle program.
 scene.traverse(o=>{for(const m of [o.material].flat())if(m?.name==='landuse_ground')m.onBeforeRender(renderer,scene,camera,o.geometry,o,null);});
 // Build representatives through their owners, outside gameplay/population.
 // The legacy 1.5s warmer can expire before these lazy activity/NPC families.
 // Register real objects so skinning and custom attributes survive warmAll.
 const warmOwners=[],ownedWarmEntries=[];
 function registerOwned(root,family){root.traverse(object=>{
  if(!object.isMesh||!lit([object.material].flat()[0]))return;
  const entry={id:`xb4h.${id}.${family}.${ownedWarmEntries.length}`,object,targets:family==='activity'?['scene','screen']:['scene'],profiles:[id]};
  registerWarm?.(entry);ownedWarmEntries.push({id:entry.id,name:object.name,key:[object.material].flat().map(m=>m.customProgramCacheKey())});
 });}
 const ownedReady=(async()=>{
  const [{createFishMeshes},{createWarmRandom,withWarmRandom}]=await Promise.all([import('../hobby/fish_mesh.js'),import('../warmup.js')]);
  const random=createWarmRandom();
  const fish=withWarmRandom(random,()=>createFishMeshes({...hp,scene,camera,renderer,tier:hp.tier??(Number(id.slice(1))||0)}));
  warmOwners.push(fish);registerOwned(fish.root,'activity');registerOwned(fish.rod,'activity');
  const groups=await hp.npc4?.warmupVariants({active:()=>true,sync:fn=>withWarmRandom(random,fn),frame:()=>Promise.resolve()})??[];
  for(const group of groups){warmOwners.push(group);registerOwned(group,'npc');}
 })().catch(error=>{console.error('[XB4H owned warm]',error);});
 const chunks=xb4Xb3Chunks(systems),library=options.library??hp.gfx?.materialLibrary;
 if(library)for(const entry of chunks)library.registerChunk(entry.slot,entry);
 const objects=[weatherFx?.lightning.object,weatherFx?.fog2Pass?.wisps?.object].filter(Boolean);for(const object of objects)scene.add(object);
 const bloom=hp.bloomPass??composer?.passes?.find(p=>p.isUnrealBloomPass||p.constructor?.name==='UnrealBloomPass');
 const hiddenPools=new Set(),shadowViews=new Map(),shadowPrograms=new Set();let current=null,lastMs=null,lastRainEnd=null,wasRaining=false,draws=0,shadowProjection=null,warmPromise;
 const legacyFlash={xb4h_skyAdd:{value:0},xb4h_flashAz:{value:0}};
 let keys=lightAt(keyBlend({hours:dayNight.hours??12,doy:date().doy})),wx=weatherLight({state:'clear'});
 const hidePools=()=>{if(light)scene.traverse(o=>{if(POOL_MESH_NAMES.some(re=>re.test(o.name))){o.visible=false;hiddenPools.add(o);}});};
 const snapshotWeather=w=>({...w,now:Number.isFinite(w?.now)?w.now:now()});
 const hooks={...systems,date,hidePools,
  bindLegacySky(materials){
   // setXb4 replaces the cube mesh's material immediately after this callback.
   // The old view mesh is detached too; release their idle program references.
   if(sky){if(id==='T1')for(const material of materials)material.dispose();return;}
   if(!weatherFx)return;for(const material of materials){Object.assign(material.uniforms,legacyFlash);material.fragmentShader='uniform float xb4h_skyAdd, xb4h_flashAz;\n'+material.fragmentShader.replace('col *= uGain;',`col += vec3(xb4h_skyAdd*step(cos(radians(${WEATHER_DATA.lightning.skyAngleDeg.toFixed(1)})),dot(v.xz,vec2(sin(xb4h_flashAz),-cos(xb4h_flashAz)))/max(length(v.xz),1e-8)));\ncol *= uGain;`);material.name+=' XB4H.weather';material.needsUpdate=true;}
  },
  sunDirection(hours,out){return sunDirectionAt(hours,date().doy,out);},
  weatherLight(w,hours){wx=weatherLight(snapshotWeather(w));keys=lightAt(keyBlend({hours,doy:date().doy}));return {...wx,sun:wx.sunMul+(1-wx.sunMul)*wx.shadowMode,saturation:1-wx.skyDesat};},
  ambient(irradiance,w){const lum=.2126*irradiance[0]+.7152*irradiance[1]+.0722*irradiance[2];for(let c=0;c<3;c++)irradiance[c]=(lum+(irradiance[c]-lum)*(1-w.skyDesat))*w.skyMul*w.ambMul;},
  fogMul:()=>fogDensityMul(keys,wx),exposureMul:()=>keys.exposureMul,
  syncSky(s,w){sky?.update({...s,doy:date().doy,weather:snapshotWeather(w),camera:current?.camera??camera,dt:0,gameDt:0,timefreeze:dayNight.frozen});if(sky&&scene.fog)sky.sky2.uniforms.uFog.value.copy(scene.fog.color);},
 };
 dayNight.setXb4?.(hooks);
 weather?.setXb4?.({grid:light?.grid,wet:weatherFx?.wet});
 function update(s,w={}) {
  const nowMs=Number.isFinite(w.now)?w.now:now(),realDt=lastMs===null?0:Math.max(0,(nowMs-lastMs)/1000);lastMs=nowMs;
  const rainy=w.state==='showers'||w.state==='thunderstorm';if(wasRaining&&!rainy)lastRainEnd=nowMs;wasRaining=rainy;
  const renderCamera=scenePass?.camera??camera;renderCamera.updateMatrixWorld();
  const d=date(),hours=s.hours??dayNight.hours;
  current={...s,hours,doy:d.doy,rising:hours<SKY_DATA.solar.noon,dt:realDt,realDt,gameDt:dayNight.frozen?0:realDt,nowMs,timefreeze:dayNight.frozen,
   weather:{...w,now:nowMs},camera:renderCamera,playerPos:hp.pState?.pos??hp.player?.group?.position??renderCamera.position,
   minutesSinceRainEnd:lastRainEnd===null?Infinity:(nowMs-lastRainEnd)/60000,clearAirFogDensity:dayNight.clearAirFogDensity};
  keys=lightAt(keyBlend(current));wx=weatherLight(current.weather);
  sky?.update(current);light?.update(current);
  const flash=weatherFx?.update(current);
  if(flash){dayNight.hemi.intensity*=flash.hemiMul;sky?.sky2.setFlash(flash.skyAdd/WEATHER_DATA.lightning.skyAdd,flash.azimuth);legacyFlash.xb4h_skyAdd.value=flash.skyAdd;legacyFlash.xb4h_flashAz.value=flash.azimuth;}
  hidePools();return current;
 }
 function prepareRender() {
  if(disposed)return;
  if(!current)update({hours:dayNight.hours,night:dayNight.night,sunEl:Math.asin(dayNight.sun.position.clone().sub(dayNight.sun.target.position).normalize().y)*180/Math.PI},weather?.rendered??weather?.current??{state:'clear'});
  const cam=scenePass?.camera??camera;cam.updateMatrixWorld();current.camera=cam;
  if(scenePass?.sceneRT){const rt=scenePass.sceneRT;uvScale.set(rt.viewport.z/rt.width,rt.viewport.w/rt.height);weatherFx?.fog2Pass?.setSceneInputs({depthTexture:rt.depthTexture,camera:cam});}
  weatherFx?.ssr.setCamera(cam);
  if(shadows){tagRoots(scene,hp);scene.traverse(o=>{if(dynamic(o)&&o.isMesh&&!contact(o))o.castShadow=['T3','T2'].includes(id);if(id==='T0'&&contact(o))o.visible=false;});if(id==='T0'&&hp.player?.blob)hp.player.blob.visible=false;
   if(!shadowProjection||!shadowProjection.equals(cam.projectionMatrix)){shadows.cache.invalidate();(shadowProjection??=new THREE.Matrix4()).copy(cam.projectionMatrix);}
   const sunDir=dayNight.sun.position.clone().sub(dayNight.sun.target.position).normalize(),drawShadows=()=>shadows.update({...current,softDeg:keys.shadowSoftDeg,sunDir}),prior=new Set(renderer.info.programs),render=renderer.render;
   renderer.render=function(sc,cam){const target=renderer.getRenderTarget();if(target?.texture?.name?.startsWith('gfx4b.'))shadowViews.set(sc,{camera:cam,target});return render.call(this,sc,cam);};
   try{if(roster)roster.withFull(drawShadows);else drawShadows();}finally{renderer.render=render;for(const p of renderer.info.programs)if(!prior.has(p))shadowPrograms.add(p.cacheKey);}
   renderer.shadowMap.needsUpdate=false;
  }
  if(sky&&bloom&&['T3','T2'].includes(id)){
   // UnrealBloomPass adds five mip weights (sum 3) with another 3x gain.
   // Normalize that ninefold screen contribution in daylight so the bright
   // sky cannot veil nearby railings. Retain authored low-sun/night bloom.
   const daylight=THREE.MathUtils.smoothstep(current.sunEl,6,15);
   bloom.enabled=keys.bloom>0;bloom.strength=keys.bloom*(1-daylight+daylight/9);
   bloom.threshold=keys.bloomThr/renderer.toneMappingExposure;
  }
  hidePools();materialPatches.sweep(scene);draws++;
 }
 const passes=[];
 if(weatherFx?.fog2Pass&&composer){const index=composer.passes.indexOf(finalPass);if(index<0)throw Error('XB4H fog needs the final pass');composer.insertPass(weatherFx.fog2Pass,index);passes.push(weatherFx.fog2Pass);}
 const capturePass=weatherFx?.ssr.enabled&&composer?{enabled:true,needsSwap:false,clear:false,renderToScreen:false,setSize(){},render(){const rt=scenePass.sceneRT;weatherFx.ssr.capture(rt.texture,rt.depthTexture,scenePass.camera,uvScale);setWaterReflectionSource(weatherFx.ssr.historyTexture);}}:null;
 if(capturePass){composer.insertPass(capturePass,composer.passes.indexOf(scenePass)+1);passes.push(capturePass);}
 const previousRender=composer?.render;
 if(composer)composer.render=function(...args){prepareRender();return previousRender.apply(this,args);};
 else {const render=renderer.render;renderer.render=function(sc,cam){if(sc===scene)prepareRender();return render.call(this,sc,cam);};}
 const ready=Promise.all([texturesReady,sky?.ready,weatherFx?.ready,ownedReady]).then(async()=>{await library?.ready;while(library?.stats().pendingUploads>0)library.tick();hidePools();warmState='resources ready';});
 // Eagerly observe a rejected asynchronous input; warm() still propagates it.
 ready.catch(error=>console.error('[XB4H ready]',error));
 function warm(){return warmPromise??=(async()=>{
  warmState='await resources';await ready;
  // The bounded legacy warmer may time out before horizon publication or the
  // first material callback. Complete those boot inputs before compiling them.
  if(hp.horizonCity){const until=performance.now()+90000;warmState='await horizon';
   do{hp.horizonCity.update(camera,dayNight.night,.5);const s=hp.horizonCity.stats();if(!s.enabled||s.state.includes('error')||(hp.horizonCity.ready&&!s.pending))break;await new Promise(resolve=>setTimeout(resolve,20));}while(performance.now()<until);
   if(hp.horizonCity.stats().pending)throw Error('XB4H horizon warm inputs did not settle');
  }
  scene.traverse(o=>{for(const m of [o.material].flat())if(m?.name==='landuse_ground')m.onBeforeRender(renderer,scene,camera,o.geometry,o,null);});
  warmState='prepare shadow views';prepareRender();const previous=renderer.getRenderTarget(),prior=new Set(renderer.info.programs);
  try{
   // compileAsync visits the complete proxy roster, including culled variants.
   for(const [root,view]of shadowViews){warmState='compile shadow roster';renderer.setRenderTarget(view.target);await renderer.compileAsync(root,view.camera);}
   for(const p of renderer.info.programs)if(!prior.has(p))shadowPrograms.add(p.cacheKey);
   warmState='compile lit scene';renderer.setRenderTarget(scenePass?.sceneRT??null);await renderer.compileAsync(scene,camera);warmState='done';
   // A11 publishes bronze only after boot-ready. Use its existing material
   // factory now; the worker's hydrated equivalent has the identical program.
   // Keep the factory owner alive, so publishing/disposal cannot evict the key.
   if(world.lmProc?.pending){
    warmState='compile deferred landmark family';const {material}=await import('../lm/kit.js');
    const geometry=new THREE.BoxGeometry(),root=new THREE.Scene(),mesh=new THREE.Mesh(geometry,material('bronze'));
    mesh.receiveShadow=true;root.add(mesh);
    try{await renderer.compileAsync(root,camera,scene);}finally{geometry.dispose();}
    // The station alpha-cut sign and museum bump-mapped Phong are the two
    // remaining late worker families. These retained compile-only owners use
    // no image/look data; only their shader-defining flags are represented.
    const map=new THREE.Texture(),late=[new THREE.MeshLambertMaterial({map,alphaTest:.5}),new THREE.MeshPhongMaterial({vertexColors:true,map,bumpMap:map})];
    for(const [i,m]of late.entries()){m.name='XB4H.warm.landmark.'+i;registerWarm?.({id:'xb4h.landmark.'+id+'.'+i,material:m,targets:['scene'],profiles:[id]});}
    const g=new THREE.BoxGeometry(),proxies=new THREE.Scene();for(const m of late){const proxy=new THREE.Mesh(g,m);proxy.receiveShadow=true;proxies.add(proxy);}
    try{await renderer.compileAsync(proxies,camera,scene);}finally{g.dispose();}
   }
   warmState='done';
  }finally{renderer.setRenderTarget(previous);}
 })();}
 const info=()=>({profile:id,flags:['sky','light','weather'].filter(n=>flags.has(n)),firstCompile,warmState,ownedWarmEntries,date:date(),materialPatches:materialPatches.info(),shadowRoster:roster?.info()??null,shadowProgramKeys:[...shadowPrograms].sort(),textures:{instances:textures?1:0,manifest:texManifest?'published rows supplied':'unpublished; subsystem fallbacks'},xb3Chunks:chunks.map(({slot,id})=>({slot,id})),sharedLibrary:!!library,XB7:'absent: actor adapter/classFor reserved for XB7/XB10',hiddenPools:[...hiddenPools].map(o=>({name:o.name,visible:o.visible})),draws,sky:sky?.info()??null,shadow:shadows?.info()??null,light:light?.info()??null,weather:weatherFx?.info()??null});
 const api={...systems,ready,warm,chunks,date,update,beforeRender:prepareRender,frameEnd(){},info};
 (hp.gfx||={}).xb4={info};
 return api;
}
