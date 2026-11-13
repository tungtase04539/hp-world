import * as THREE from 'three';
import {KIT_RENDER} from '/js/gfx/kits/render_consts.js';
let session={THREE};
function packGeometry(g,kind){
 if(g.userData.kitLayout===kind||g.hasAttribute('kitIdentity'))return g;
 const T=session.THREE,n=g.getAttribute('position').count;
 const get=(name,i,j=0)=>g.getAttribute(name)?.getComponent(i,j)??0;
 const pack=(name,fields)=>{const data=new Float32Array(n*4);for(let i=0;i<n;i++)fields.forEach(([key,j=0],k)=>data[i*4+k]=get(key,i,j));g.setAttribute(name,new T.BufferAttribute(data,4));};
 if(kind==='emit'||kind==='card'||kind==='lod2'){
  pack('kitIdentity',[['kitBld'],['kitWin'],['kitWinFB',0],['kitWinFB',1]]);
  for(const name of ['kitBld','kitWin','kitWinFB','gfxLayer','gfxAux'])g.deleteAttribute(name);
  if(kind==='card'){
   pack('kitCard',[['cardLayer'],['cardUV',0],['cardUV',1]]);
   for(const name of ['cardLayer','cardUV','cardRect','kitFX'])g.deleteAttribute(name);
  }else{
   for(const name of ['cardLayer','cardUV','cardRect'])g.deleteAttribute(name);
   if(kind==='emit')g.deleteAttribute('cardMetric');else g.deleteAttribute('kitFX');
  }
 }else for(const name of ['kitWin','kitWinFB','kitNight','kitGlow','kitFX','cardLayer','cardUV','cardRect','cardMetric'])g.deleteAttribute(name);
 g.userData.kitLayout=kind;
 return g;
}
function packedMaterial(material,kind){
 if(material.userData.kitPacked===kind)return material;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
 material.customProgramCacheKey=()=>key()+':xb2cff:packed:'+kind;
 material.userData.kitPacked=kind;
 material.onBeforeCompile=function(shader,...args){
  compile.call(this,shader,...args);
  let source=shader.vertexShader;
  const aliases={kitBld:'kitIdentity.x',kitWin:'kitIdentity.y',kitWinFB:'kitIdentity.zw'};
  if(kind==='card')Object.assign(aliases,{cardLayer:'kitCard.x',cardUV:'kitCard.yz',cardRect:'vec4(0.0)'});
  if(kind==='lod2')Object.assign(aliases,{cardLayer:'0.0',cardUV:'uv',cardRect:'vec4('+KIT_RENDER.cardWindowRect.join(',')+')'});
  for(const [name,value]of Object.entries(aliases)){
   source=source.replace(new RegExp('attribute\\s+(?:float|vec[234])\\s+'+name+'\\s*;','g'),'');
   source=source.replace(new RegExp('\\b'+name+'\\b','g'),'('+value+')');
  }
  shader.vertexShader='attribute vec4 kitIdentity;\n'+(kind==='card'?'attribute vec4 kitCard;\n':'')+source;
 };
 return material;
}
function geometry(chunk,lease){
 const g=new THREE.BufferGeometry(),names={positions:['position',3],normals:['normal',3],uvs:['uv',2],colors:['color',3],gfxTint:['gfxTint',3],gfxAux:['gfxAux',4],kitBld:['kitBld',1],cardLayer:['cardLayer',1],cardUV:['cardUV',2],cardRect:['cardRect',4],cardMetric:['cardMetric',4],kitWin:['kitWin',1],kitWinFB:['kitWinFB',2],kitNight:['kitNight',4],kitGlow:['kitGlow',4],kitFX:['kitFX',4]};
 for(const [key,[name,size]]of Object.entries(names))if(chunk.arrays[key])g.setAttribute(name,new THREE.BufferAttribute(chunk.arrays[key],size,key==='colors'||key==='normals'&&chunk.arrays[key] instanceof Int8Array));
 g.setIndex(new THREE.BufferAttribute(chunk.arrays.index,1));if(!['card','lod2','emit'].includes(chunk.kind)){const slots=new Map((lease?.slots??[]).map(s=>[s.uid,s])),n=chunk.arrays.positions.length/3,layer=new Float32Array(n);for(let i=0;i<n;i++){const uid=chunk.uids[chunk.arrays.gfxMat[i]],slot=slots.get(uid);if(!slot||slot.kind!==chunk.kind||g.userData.gfxPoolKey&&g.userData.gfxPoolKey!==slot.poolKey)throw Error('RHITCH roof lease mismatch '+uid);g.userData.gfxPoolKey=slot.poolKey;layer[i]=slot.layer;}g.setAttribute('gfxLayer',new THREE.BufferAttribute(layer,1));g.userData.gfxMaterialId=chunk.uids[0];}return g;
}
const now=()=>performance.now(),epoch=()=>performance.timeOrigin+now(),frame=()=>new Promise(requestAnimationFrame),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const quantile=(a,q)=>a.length?a.slice().sort((x,y)=>x-y)[Math.ceil(q*a.length)-1]:0;
const sha=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
let hp,renderer,journal,corePrograms,facade,banks,lod2Material,sharedUniforms,ownedBanks=[],observers=[],timeline=[],raf=[],lastRaf,activeFirst=null,originalRender,profile,baseline,bankSource,serial=0,cardDepth,lod2Depth,generalDepth,library,coreKitError;
const identity=()=>({tier:hp.tier,gpu:hp.gpu,profile,coreKitError});
function observe(){
 for(const type of ['longtask','long-animation-frame'])if(PerformanceObserver.supportedEntryTypes?.includes(type)){const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())timeline.push({type,start:e.startTime,duration:e.duration,blockingDuration:e.blockingDuration??null});});observer.observe({type,buffered:false});observers.push(observer);}
 function tick(t){if(lastRaf!==undefined)raf.push({at:t,ms:t-lastRaf});lastRaf=t;requestAnimationFrame(tick);}requestAnimationFrame(tick);
}
function observations(begin,end){const rs=raf.filter(r=>r.at>=begin&&r.at<=end).map(r=>r.ms),events=timeline.filter(r=>r.start<end&&r.start+r.duration>=begin);return {raf:{maxMs:Math.max(0,...rs),p95Ms:quantile(rs,.95),frames:rs.length},longtaskMaxMs:Math.max(0,...events.filter(r=>r.type==='longtask').map(r=>r.duration)),loafMaxMs:Math.max(0,...events.filter(r=>r.type==='long-animation-frame').map(r=>r.duration)),events};}
function programs(){return journal.events('post-Start').filter(e=>e.phase==='create').map(e=>({...e,inCore:corePrograms.has(e.cacheKeySha256)}));}
export async function place(pose,movePlayer=true){
 const [{LM},{groundHeightNoDeck}]=await Promise.all([import('/js/mapdata.js'),import('/js/terrain.js')]);const anchor=LM[pose.lm],x=anchor[0]+pose.dx,z=anchor[1]+pose.dz,y=groundHeightNoDeck(x,z)+pose.eyeAboveGround;
 hp.aerialOff();if(movePlayer)hp.teleport(x,z,pose.yaw,pose.pitch,.1);const c=hp.camera;c.fov=pose.fov;c.position.set(x,y,z);c.lookAt(x+Math.sin(pose.yaw)*100,y-Math.tan(pose.pitch)*100,z+Math.cos(pose.yaw)*100);c.updateProjectionMatrix();c.updateMatrixWorld(true);hp._aerialCam=c;
 return {position:c.position.toArray(),matrix:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray(),aerialOffCalled:true};
}
export async function initialize(p){
 hp=window.__hp;renderer=hp.renderer;profile=p;
 const [{programJournal},{default:catalog},cards,facadeModule,kits]=await Promise.all([import('/js/gfx/warmup.js'),import('/js/gfx/kits/cards_data.js'),import('/js/gfx/kits/cards.js'),import('/js/gfx/materials/facade_card.js'),import('/js/gfx/kits/runtime.js')]);
 await kits.kitsReady();library=await kits.kitsLibrary();coreKitError=kits.kitsState().error??null;
 facade=facadeModule;banks=new Map();const live=new Map();let liveUniforms;
 hp.scene.traverse(o=>{for(const m of [o.material].flat().filter(Boolean)){if(m.userData.kitPacked==='lod2')lod2Material??=m;if(o.customDepthMaterial?.userData?.kitPacked==='card')cardDepth??=o.customDepthMaterial;if(o.customDepthMaterial?.userData?.kitPacked==='lod2')lod2Depth??=o.customDepthMaterial;if(o.name?.startsWith('gfx_kit_')&&o.customDepthMaterial&&!o.customDepthMaterial.userData?.kitPacked)generalDepth??=o.customDepthMaterial;const u=m.userData.uniforms;if(!u)continue;if(u.cardAlbedo)liveUniforms??=u;for(const suffix of ['','1','2','3']){const a=u['cardAlbedo'+suffix]?.value,n=u['cardNumeric'+suffix]?.value,key=a?.userData?.cardLayers?.[0]?.key;if(key&&n)live.set(key,{albedoA:a,nrao:n});}}});
 const groups=new Map();for(const set of catalog.sets)for(const l of set.layers){const key=JSON.stringify([l.wallClass,l.albedo,l.windowRects,l.tint]);if(!groups.has(key))groups.set(key,{id:'fallback'+groups.size,meta:l});}
 for(const g of groups.values())if(live.has(g.meta.key))banks.set(g.id,live.get(g.meta.key));
 bankSource=banks.size?'live core':'one core preload';if(!banks.size){const runtime=cards.loadCardCatalog({catalog,profile,textures:{createDataArrayTexture:(d,w,h,l)=>new THREE.DataArrayTexture(d,w,h,l)}});const loaded=await runtime.arrays;for(const [id,b]of Object.entries(loaded)){banks.set(id,b);ownedBanks.push(...Object.values(b));}}
 if(!banks.size)throw Error('RHITCH no core card banks');
 for(const b of banks.values())for(const t of Object.values(b))renderer.initTexture(t);
 sharedUniforms={hourUniform:liveUniforms?.cardHour??{value:17+20/60},wetUniform:liveUniforms?.cardWet??{value:0},fadeTexture:liveUniforms?.kitFade?.value};
 if(!lod2Material)lod2Material=packedMaterial(facade.createLod2Material({profile,...sharedUniforms}),'lod2');
 generalDepth??=facade.createKitLodDepthMaterial({profile,fadeTexture:sharedUniforms.fadeTexture});cardDepth??=packedMaterial(facade.createKitLodDepthMaterial({profile,fadeTexture:sharedUniforms.fadeTexture}),'card');lod2Depth??=packedMaterial(facade.createKitLodDepthMaterial({profile,fadeTexture:sharedUniforms.fadeTexture}),'lod2');
 // The journal is installed before the mark; existing core program hashes are
 // taken from the renderer, including programs created before this observer.
 journal=programJournal(renderer);corePrograms=new Set(await Promise.all(renderer.info.programs.map(p=>sha(new TextEncoder().encode(p.cacheKey??String(p.id))))));journal.mark('post-Start');
 originalRender=renderer.render;renderer.render=function(scene,camera,...args){const sample=activeFirst&&scene===hp.scene?activeFirst:null,t=now();const result=originalRender.call(this,scene,camera,...args);if(sample){const ms=now()-t;sample.phases.firstFrame+=ms;sample.slices.push({ms,withoutCompileMs:ms,phases:{firstFrame:ms}});activeFirst=null;sample.resolve();}return result;};
 observe();return {...identity(),bankSource,coreBankCount:banks.size,corePrograms:corePrograms.size,loafSupported:PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')??false,longtaskSupported:PerformanceObserver.supportedEntryTypes?.includes('longtask')??false,fromBase64Available:typeof Uint8Array.fromBase64==='function'};
}
export async function mark(){corePrograms=new Set(await Promise.all(renderer.info.programs.map(p=>sha(new TextEncoder().encode(p.cacheKey??String(p.id))))));journal.mark('post-Start');}
export async function idle(ms=10000){const begin=now();await sleep(ms);baseline=observations(begin,now());return baseline;}
function resolveBanks(ids,substitutions){return ids.map(id=>{if(banks.has(id))return banks.get(id);const fallback=[...banks.entries()].find(([,b])=>b.albedoA.image?.width===KIT_RENDER.cardFallbackSize&&b.albedoA.image?.height===KIT_RENDER.cardFallbackSize&&b.albedoA.image?.depth===1);if(!fallback)throw Error('No same-layout core bank for '+id);substitutions.push({requested:id,served:fallback[0],width:fallback[1].albedoA.image.width,height:fallback[1].albedoA.image.height,depth:1});return fallback[1];});}
async function hashes(chunks){return Promise.all(chunks.map(async c=>({entry:c.entry,lod:c.lod,kind:c.kind,arrays:Object.fromEntries(await Promise.all(Object.entries(c.arrays).map(async([key,a])=>[key,{type:a.constructor.name,bytes:a.byteLength,sha256:await sha(new Uint8Array(a.buffer,a.byteOffset,a.byteLength))}])))})));}
async function build(decoded,options,workerMeta,legacy=false){
 const begin=now(),phases={receipt:0,wrap:0,bounds:0,pack:0,material:0,compileSync:0,upload1x1:0,attach:0,firstFrame:0,dispose:0},chunks=legacy?decoded.chunks:decoded.chunks.filter(c=>c.lod===options.lod),group=new THREE.Group(),ownedGeometries=[],ownedMaterials=[],substitutions=[],slices=[];let compileWaitMs=0,receiptTaskMs=0,geometryRise=0;
 const mark=(name,fn)=>{const t=now(),value=fn();phases[name]+=now()-t;return value;};
 const liveTarget=hp.post?.scenePass?.sceneRT;const target=new THREE.WebGLRenderTarget(1,1,{type:liveTarget?.texture.type??THREE.UnsignedByteType,format:liveTarget?.texture.format??THREE.RGBAFormat}),camera=hp._aerialCam||hp.camera;group.matrixAutoUpdate=legacy;let complete=false,lease=null,materialWaitMs=0;const programDiagnostics=[];
 async function compile(meshOrGroup){const temp=new THREE.Scene();temp.fog=hp.scene.fog;temp.environment=hp.scene.environment;temp.environmentIntensity=hp.scene.environmentIntensity;const parent=meshOrGroup.parent;temp.add(meshOrGroup);meshOrGroup.updateMatrixWorld(true);const old=renderer.getRenderTarget();renderer.setRenderTarget(hp.post?.scenePass?.sceneRT??null);let promise;const t=now();try{promise=renderer.compileAsync(temp,camera,hp.scene);}catch(e){renderer.setRenderTarget(old);throw e;}finally{phases.compileSync+=now()-t;}const wait=now();try{await promise;}finally{compileWaitMs+=now()-wait;renderer.setRenderTarget(old);temp.remove(meshOrGroup);parent?.add(meshOrGroup);}const check=now();meshOrGroup.traverse(o=>{if(!o.isMesh)return;for(const material of [o.material].flat()){const ps=renderer.properties.get(material)?.programs;for(const p of ps?.values?.()??[]){const attributes=p.getAttributes(),locations=Object.values(attributes??{}).reduce((n,a)=>n+(a.locationSize??1),0),linked=renderer.getContext().getProgramParameter(p.program,renderer.getContext().LINK_STATUS);programDiagnostics.push({name:p.name,runnable:linked===true&&locations<=16&&p.diagnostics?.runnable!==false,locations});}}});const checkMs=now()-check;phases.compileSync+=checkMs;slices.push({ms:checkMs,withoutCompileMs:0,phases:{compileSync:checkMs}});return temp;}
 function create(c){let legacySource;const geo=mark('wrap',()=>{if(!legacy)return geometry(c,lease);const g=new THREE.BufferGeometry();for(const [key,a]of Object.entries(c.attrs)){const attr=new THREE.BufferAttribute(a.array,a.size,key==='color'||key==='normal');key==='index'?g.setIndex(attr):g.setAttribute(key,attr);}const b=c.bounds;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...b.center),b.radius);return g;});ownedGeometries.push(geo);
  if(!legacy){mark('bounds',()=>{geo.computeBoundingBox();geo.computeBoundingSphere();});mark('pack',()=>{if(!['card','lod2','emit'].includes(c.kind))library.prepare(geo);packGeometry(geo,c.kind);});}
  const material=mark('material',()=>{if(legacy){let found;hp.scene.traverse(o=>{if(!found&&o.name==='cityx_'+c.kind){found=o.material;legacySource=o;}});if(!found)throw Error('Live CITYX material missing '+c.kind);return found;}if(c.kind==='lod2')return lod2Material;if(c.kind!=='card')return library.material(geo.userData.gfxPoolKey??c.poolKey,c.kind);const m=facade.createFacadeCardMaterial({profile,cards:{banks:resolveBanks(c.cardSets,substitutions)},faces:c.cardFaces,...sharedUniforms});ownedMaterials.push(m);return packedMaterial(m,c.kind);});const mesh=new THREE.Mesh(geo,material);mesh.matrixAutoUpdate=legacy;if(legacySource?.customDepthMaterial)mesh.customDepthMaterial=legacySource.customDepthMaterial;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=!legacy&&c.lod<2||legacy&&['buildings','mall'].includes(c.kind);if(!legacy)mesh.customDepthMaterial=c.lod===2?lod2Depth:c.kind==='card'?cardDepth:generalDepth;group.add(mesh);return mesh;}
 function upload(object){const temp=new THREE.Scene();temp.fog=hp.scene.fog;temp.environment=hp.scene.environment;temp.environmentIntensity=hp.scene.environmentIntensity;const parent=object.parent;temp.add(object);object.updateMatrixWorld(true);hp.scene.traverseVisible(o=>{if(o.isLight){const l=o.clone();l.position.setFromMatrixPosition(o.matrixWorld);l.quaternion.copy(o.getWorldQuaternion(new THREE.Quaternion()));if(o.target)l.target=o.target;if(o.shadow)l.shadow=o.shadow;temp.add(l);}});const old=renderer.getRenderTarget(),before=renderer.info.memory.geometries,shadowAuto=renderer.shadowMap.autoUpdate,shadowNeeds=renderer.shadowMap.needsUpdate;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.setRenderTarget(target);try{mark('upload1x1',()=>renderer.render(temp,camera));}finally{renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=shadowAuto;renderer.shadowMap.needsUpdate=shadowNeeds;temp.remove(object);parent?.add(object);}const rise=renderer.info.memory.geometries-before;if(!(rise>0))throw Error('RHITCH 1x1 did not upload geometry');geometryRise+=rise;}
 function addSlice(t,before){const detail=Object.fromEntries(Object.keys(phases).map(k=>[k,phases[k]-before[k]])),ms=now()-t;slices.push({ms,withoutCompileMs:Math.max(0,ms-detail.compileSync),phases:detail});}
 try{
  phases.receipt=now()-begin;const ids=[...new Set(chunks.filter(c=>!['card','lod2'].includes(c.kind)).flatMap(c=>c.uids??[]))];if(!legacy&&ids.length){const t=now(),pending=library.acquire(ids);phases.material+=now()-t;receiptTaskMs=now()-begin;const wait=now();lease=await pending;materialWaitMs=now()-wait;const uploadStart=now();while(library.tick(1)){}phases.material+=now()-uploadStart;}
  if(options.schedule==='paced')receiptTaskMs||=now()-begin;
  if(options.schedule==='paced')for(const c of chunks){await frame();let t=now(),before={...phases};const mesh=create(c),promise=compile(mesh);addSlice(t,before);await promise;t=now();before={...phases};upload(mesh);addSlice(t,before);}
  else{let t=now(),before={...phases};for(const c of chunks)create(c);const promise=compile(group);addSlice(t,before);receiptTaskMs||=now()-begin;await promise;t=now();before={...phases};if(chunks.length)upload(group);addSlice(t,before);}
  let t=now(),before={...phases};mark('attach',()=>{hp.scene.add(group);group.updateMatrixWorld(true);});addSlice(t,before);
  if(chunks.length)await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{activeFirst=null;reject(Error('RHITCH first live frame timeout'));},5000);activeFirst={phases,slices,resolve:()=>{clearTimeout(timer);resolve();}};});
  t=now();before={...phases};mark('dispose',()=>{hp.scene.remove(group);for(const g of ownedGeometries)g.dispose();for(const m of ownedMaterials)m.dispose();if(lease){library.release(lease);lease=null;}target.dispose();});addSlice(t,before);complete=true;
  const end=now();phases.unattributed=Math.max(0,slices.reduce((n,s)=>n+s.ms,0)-Object.values(phases).reduce((n,v)=>n+v,0));await frame();await frame();const obs=observations(begin,end),hash=await hashes(chunks),ps=programs();return {...options,...identity(),status:'ok',valid:!coreKitError&&programDiagnostics.every(p=>p.runnable),programDiagnostics,phases,slices,materialWaitMs,receiptTaskMs,compileWaitMs,geometryRise,wallMs:end-begin,...obs,idle:baseline?.raf??null,programsAfterStart:ps.length,programs:ps,bankSource,substitutedBanks:substitutions,bufferHashes:hash,...workerMeta};
 }finally{if(!complete){hp.scene.remove(group);for(const g of ownedGeometries)g.dispose();for(const m of ownedMaterials)m.dispose();if(lease){library.release(lease);lease=null;}target.dispose();}activeFirst=null;}
}
export async function ring(options){
 const worker=new Worker('/__rhitch/ring_hitch_worker.js',{type:'module'}),start=now(),id=++serial;
 try{return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('RHITCH worker timeout')),30000);worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message));};worker.onmessage=({data:m})=>{if(m.id!==id)return;clearTimeout(timer);if(m.error){if(m.code==='BASE64_UNAVAILABLE')resolve({...options,...identity(),status:'unavailable',reason:m.error});else reject(Error(m.error));return;}const received=epoch();build(m.decoded,options,{workerMs:m.workerMs,workerPhases:m.phases,transferLatencyMs:received-m.postAt,workerRoundTripMs:now()-start}).then(resolve,reject);};worker.postMessage({id,url:'/__rhitch/raw/'+options.id,fullUrl:'/__rhitch/raw/'+options.id+'/full',profile,base64:options.base64});});}finally{worker.terminate();}
}
export async function legacy(options){
 const worker=new Worker('/js/cityx_worker.js',{type:'module'}),start=now(),id=++serial;
 try{return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('RHITCH legacy worker timeout')),30000);worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message));};worker.onmessage=({data:m})=>{if(m.id!==id||m.progress!==undefined)return;clearTimeout(timer);if(m.error){reject(Error(m.error));return;}const chunks=Object.entries(m.tile.meshes).map(([kind,attrs])=>({entry:kind,kind,attrs,bounds:m.tile.bounds[kind],arrays:Object.fromEntries(Object.entries(attrs).map(([k,v])=>[k,v.array]))}));build({chunks},{...options,schedule:'burst'}, {workerMs:now()-start,workerTiming:'real CITYX round trip (worker is unchanged)'},true).then(resolve,reject);};worker.postMessage({id,url:'/__rhitch/raw/'+options.id});});}finally{worker.terminate();}
}
export async function drive(options){
 const [tx,tz]=options.key.split(',').map(Number),size=450,x=(tx+.5)*size,z=(tz+.5)*size,name='cityx_'+options.key;hp.aerialOff();
 // Choose the opposite world edge so the existing cell must retire. Inspect
 // actual clamped player coordinates rather than assuming teleport succeeded.
 hp.teleport(x>0?-9000:9000,z>0?-9000:9000);const away={x:hp.pState.pos.x,z:hp.pState.pos.z};if(Math.hypot(away.x-x,away.z-z)<600)throw Error('RHITCH drive did not move 600m away');
 let frames=0;const retireStart=now();while(hp.scene.getObjectByName(name)&&now()-retireStart<5000){await frame();frames++;}const prior=hp.scene.getObjectByName(name),begin=now();hp.teleport(x,z);const centre={x:hp.pState.pos.x,z:hp.pState.pos.z};let loaded=null,loadedAt=null,after=0;
 const ringNotPublished=options.kind==='ring'&&!options.published;
 while(now()-begin<20000){await frame();const group=hp.scene.getObjectByName(name);if(group&&!loaded){loaded=group;loadedAt=now();}if(loaded&&++after>=30)break;if(ringNotPublished&&++after>=30)break;}
 const end=now(),centreErrorM=Math.hypot(centre.x-x,centre.z-z);await frame();await frame();return {...options,...identity(),requestedCentre:{x,z},centreErrorM,centreClamped:centreErrorM>.01,status:ringNotPublished?(loaded?'published-unexpectedly':'not-published'):loaded?'ok':'not-loaded',authoritative:options.kind==='legacy',away,centre,awayDistanceM:Math.hypot(away.x-x,away.z-z),notReloaded:!!prior||!!loaded&&loaded===prior,loadedMs:loadedAt===null?null:loadedAt-begin,framesAfterPublish:loaded?after:0,wallMs:end-begin,...observations(begin,end),programsAfterStart:programs().length};
}
export function finish(){for(const o of observers)o.disconnect();observers=[];if(renderer)renderer.render=originalRender;for(const t of ownedBanks)t.dispose();return {programs:programs(),...identity()};}
