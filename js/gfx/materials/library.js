import { BufferAttribute,InstancedBufferAttribute,BoxGeometry,Mesh,InstancedMesh,BatchedMesh,Scene,Group,Matrix4 } from 'three';
import { BUDGET,budgetFor } from '../budget.js';
import { createTextureSystem } from '../textures.js';
import { pickVariant,predictFormat } from '../tex_formats.js';
import { createTokens,rowVariant,poolPlan } from './tokens.js';
import { createPool } from './pool.js';
import { createChunks } from './chunks.js';
import { createCityMaterial,fixedState,assertOptions } from './city_pbr.js';
import { createDecalBatch } from './decal.js';
import { lookOverrides } from '../look.js';
export { rowVariant,poolPlan } from './tokens.js';
export function createMaterialLibrary({renderer,profile,catalog,residency,capacities,texManifest,textures,wetUniform={value:0},msaa=false,registerWarm}={}){
 const overrides=lookOverrides('materials_render'),render={...catalog.render,...overrides};if(Object.keys(overrides).length)catalog={...catalog,render};
 const budget=budgetFor(profile),tokens=createTokens(catalog),chunks=createChunks(),policy=catalog.render.texturePolicy;
 const pairs=new Map(),rowPairs=new Map(),materials=new Map(),leases=new WeakSet(),uploads=[],decalMeshes=new Set(),warmObjects=[],batchTables=new Map();
 let disposed=false,warmed=false,textureSystem=textures,ownsTextures=false,caps=textures?.info?.().caps??{},diagnostic;
 let restorePromise,restoreEpoch=0,cancelRestore,restoreState={generation:0,running:false,pools:{},error:null};
 const restoreClosed=new Promise(resolve=>{cancelRestore=resolve;});
 const flatRows={glass:{id:'flat:glass',uid:'flat:glass',tok:'open.glass_window',renderClass:'glass',tileM:1,tiling:true,noTex:true,tint:true},metal:{id:'flat:metal',uid:'flat:metal',tok:'metal.stainless',renderClass:'metal',tileM:1,tiling:true,noTex:true,tint:true}};
 let flatPair,defaultId;
 function open(){if(disposed)throw Error('Material library disposed');}
 function rowOf(id){if(id==='flat:glass'||id==='flat:metal')return flatRows[id.slice(5)];return tokens.resolve(id);}
 function enabled(row){if(row.renderClass==='decal'&&(profile==='T0'||profile==='T1'&&(row.kind==='poster'||row.use?.startsWith('ground'))))return false;return true;}
 const all=[...catalog.materials,...catalog.decals].filter(enabled);
 function residencySet(){return residency?.profiles?.[profile]?.[(caps.astc||caps.etc2)?'phone':'desktop'];}
 function capacityFor(pair){
  if(Number.isInteger(capacities))return capacities;
  if(capacities?.[pair.key]!=null)return typeof capacities[pair.key]==='object'?capacities[pair.key].capacity:capacities[pair.key];
  const entry=residencySet()?.pools?.find(p=>p.key===pair.key);
  if(entry)return entry.capacity;
  if(residency)return 0;
  throw Error('Missing fixed pool capacity '+profile+':'+pair.key);
 }
 function initializePair(pair){
  if(pair.color)return;
  const capacity=capacityFor(pair);if(!capacity)throw Error('Texture pool overflow (no capacity reserved): '+pair.key);
  const fallback=pair.fallback,flatSlots=['albedo','albedoA'].includes(pair.mapKind)?2:0;
  const aniso=Math.min(policy.runtime.anisotropy[profile],renderer?.capabilities?.getMaxAnisotropy?.()??policy.runtime.anisotropy[profile]);
  pair.color=createPool({key:pair.key,capacity,profile,renderer,w:pair.w,h:pair.h,levels:pair.levels,target:predictFormat(pair.sourceKind,caps),mapKind:pair.mapKind,fallback,flatSlots,withTable:pair.mapKind!=='mask',anisotropy:aniso,releaseCpuAfterUpload:true});
  if(pair.nrao)pair.normal=createPool({key:pair.nraoKey,capacity,profile,renderer,w:pair.w,h:pair.h,levels:pair.levels,target:predictFormat('nrao',caps),mapKind:'nrao',fallback,withTable:false,anisotropy:aniso,releaseCpuAfterUpload:true});
  // Raw masks have no noTex branch. Their reserved token storage uses the
  // same slot indices; active leases must choose a single array per pool.
  if(pair.mapKind==='mask'&&!fallback&&pair.tokenRows.size)pair.tokenMask=createPool({key:pair.key,capacity,profile,renderer,mapKind:'mask',fallback:true,withTable:false,anisotropy:aniso,releaseCpuAfterUpload:true});
  if(flatSlots)for(const [i,row]of Object.values(flatRows).entries())pair.color.setParams(capacity+i,tokens.layerParams(row,profile));
  renderer?.initTexture?.(pair.color.texture);if(pair.normal)renderer?.initTexture?.(pair.normal.texture);
  if(pair.tokenMask)renderer?.initTexture?.(pair.tokenMask.texture);
 }
 function tokenFill(pair,row,layer){
  const params=tokens.layerParams(row,profile),t=tokens.token(row.tok),rgba=row.kind==='mask'?[0,0,0,255]:[...t.albedo_srgb.typ.map(c=>Math.round(c*255)),row.alphaMeaning==='metalMask'?Math.round(params.metal*255):255];
  pair.color.fill(layer,rgba);if(pair.normal)pair.normal.fill(layer,[128,128,Math.round(params.roughTyp*255),255]);
 }
 function replaceWithTokenPool(pair,reason){
  if(pair.fallback)return;
  pair.fallback=true;console.warn('XB3: '+pair.key+' '+reason+'; using token colours');
  for(let i=uploads.length-1;i>=0;i--)if(uploads[i].pair===pair)uploads.splice(i,1);
  // Keep slot/refcount/LRU and table identities; only the array storage changes.
  // Pool-wide residency mismatch restores the original all-token path.
  pair.color.useTokens();pair.normal?.useTokens();
  pair.tokenMask?.dispose();pair.tokenMask=null;
  pair.tokenRows.clear();
  pair.color.slots.forEach((slot,layer)=>{if(slot.id!==null){const row=rowOf(slot.id);if(pair.color.table)pair.color.setParams(layer,tokens.layerParams(row,profile));tokenFill(pair,row,layer);}});
  for(const material of materials.values())if(material.userData.gfx?.poolKey===pair.key){const u=material.userData.gfx.uniforms;u.gfxAlbedo.value=pair.color.texture;u.gfxNrao.value=pair.normal?.texture??null;}
 }
 function residencyMismatch(error){return /^(?:Residency source (?:mip|size) mismatch:|KTX2 (?:missing selected mip:|selected size mismatch ))/.test(error?.message??'');}
 const ready=(async()=>{
  if(typeof texManifest==='string'){const root=new URL('../../../',import.meta.url),url=new URL(texManifest,root);if(url.origin!==root.origin)throw Error('Texture manifest must have the module origin');const response=await fetch(url);if(response.ok)texManifest=await response.json();else if(response.status===404)texManifest=null;else throw Error('Texture manifest HTTP '+response.status);}
  open();const manifestRows=new Map((texManifest?.rows??[]).map(r=>[r.uid,r])),published=new Set((texManifest?.files??[]).map(f=>f.path));
  if(texManifest?.rows?.length&&!textureSystem){if(!renderer)throw Error('Renderer required for KTX2');textureSystem=createTextureSystem({renderer,profile,budget:{profiles:BUDGET,rules:policy},manifest:texManifest});ownsTextures=true;}
  if(textureSystem){await textureSystem.ready;caps=textureSystem.info().caps??{};}open();
  const extraMipSkip=residencySet()?.extraMipSkip??0;
  for(const row of all){const plan=poolPlan(row,profile,catalog,extraMipSkip);let pair=pairs.get(plan.key);if(!pair){pair={...plan,rows:[],resident:[],loading:new Map(),color:null,normal:null};pairs.set(plan.key,pair);}pair.rows.push(row);rowPairs.set(row.uid,pair);}
  if(![...pairs.values()].some(p=>p.mapKind==='albedo'||p.mapKind==='albedoA'))pairs.set('albedo:4x4',{key:'albedo:4x4',mapKind:'albedo',sourceKind:'albedo',w:4,h:4,levels:1,file:'lite',nrao:profile!=='T0',nraoKey:'nrao:albedo:4x4',rows:[],resident:[],loading:new Map()});
  for(const pair of pairs.values()){
   pair.publishedRows=new Set(pair.rows.filter(r=>{
    const m=manifestRows.get(r.uid);
    return !!m&&![pair.mapKind==='mask'?'mask':'albedo',...(pair.nrao&&r.kind!=='card'?['nrao']:[])].some(k=>!m.maps?.[k]?.[pair.file]||!published.has(m.maps[k][pair.file]));
   }).map(r=>r.uid));
   // The pool is token-backed only when no row in it can use the published
   // manifest. A missing row keeps its own layer in token/noTex mode below.
   pair.fallback=!texManifest||pair.publishedRows.size===0;
   pair.tokenRows=new Set(pair.fallback?[]:pair.rows.filter(r=>!pair.publishedRows.has(r.uid)).map(r=>r.uid));
   pair.manifestRows=manifestRows;if(pair.mapKind!=='mask'&&capacityFor(pair)>0)initializePair(pair);
  }
  flatPair=[...pairs.values()].find(p=>['albedo','albedoA'].includes(p.mapKind)&&p.color);
  if([...pairs.values()].some(p=>p.fallback))console.info('XB3: unpublished texture pools use token colours');
 })();
 function selectMips(source,pair){
  const skip=pair.extraMipSkip??0;if(!skip)return;
  if(source.mipmaps?.length!==pair.levels+skip)throw Error('Residency source mip mismatch: '+pair.key);
  source.mipmaps=source.mipmaps.slice(skip);const top=source.mipmaps[0];
  if(top.width!==pair.w||top.height!==pair.h)throw Error('Residency source size mismatch: '+pair.key);
  source.image.width=top.width;source.image.height=top.height;source.needsUpdate=true;
 }
 function place(id){open();const row=rowOf(id);if(row.noTex){if(!flatPair)throw Error('Await material library.ready');return {poolKey:flatPair.key,kind:'opaque',layer:flatPair.color.capacity+(row.renderClass==='glass'?0:1)};}
  const pair=rowPairs.get(row.uid);if(!pair)throw Error('Material unavailable '+profile+':'+row.uid);const slot=pair.color?.slot(row.uid),layer=slot!=null&&pair.color.slots[slot].refs>0?slot:null;
  return {poolKey:pair.key,kind:row.renderClass==='cut'&&!['T1','T0'].includes(profile)?'cut':row.renderClass==='decal'?'decal':row.kind==='mask'?'mask':'opaque',layer};
 }
 async function acquire(ids){open();await ready;open();const entries=[];
  try{
   // Reserve the whole lease before starting I/O: overflow rolls back every reference.
   if(!Array.isArray(ids))throw Error('acquire requires an id array');
   const maskRoutes=new Map();
   for(const pair of pairs.values())if(pair.tokenMask&&!pair.fallback)for(const slot of pair.color.slots)if(slot.refs)maskRoutes.set(pair,pair.tokenRows.has(slot.id));
   for(const id of ids){const row=rowOf(id);if(row.noTex){entries.push({uid:row.uid,...place(row.uid),flat:true});continue;}
    const pair=rowPairs.get(row.uid);if(!pair)throw Error('Material unavailable '+profile+':'+row.uid);
    if(pair.mapKind==='mask'&&!pair.fallback){const route=pair.tokenRows.has(row.uid);if(maskRoutes.has(pair)&&maskRoutes.get(pair)!==route)throw Error('Mask leases must use one acquired array: '+pair.key);maskRoutes.set(pair,route);}
    initializePair(pair);const layer=pair.color.acquire(row.uid),entry={uid:row.uid,poolKey:pair.key,layer,kind:place(row.uid).kind,normal:false};entries.push(entry);if(pair.normal){pair.normal.acquire(row.uid,layer);entry.normal=true;}
   }
   for(const e of entries){if(e.flat)continue;const pair=pairs.get(e.poolKey),row=rowOf(e.uid);if(pair.resident[e.layer]===e.uid)continue;
    if(!pair.loading.has(e.uid)){
     const pending=(async()=>{
      const params=tokens.layerParams(row,profile),tokenRow=pair.tokenRows?.has(e.uid);
      // Table-only tokens use the existing noTex shader branch, with no array
      // writes. Alpha is not sampled, so metalness comes from the token too.
      if(tokenRow){params.noTex=2;params.metalMask=false;}
      if(pair.color.table)pair.color.setParams(e.layer,params);
      if(pair.fallback)tokenFill(pair,row,e.layer);
      else if(tokenRow){if(pair.tokenMask)tokenFill({color:pair.tokenMask},row,e.layer);}
      else{
       const manifestRow=pair.manifestRows.get(e.uid);let src,nrao;
       try{
        src=await textureSystem.load(manifestRow,row.kind==='mask'?'mask':'albedo');
        if(pair.nrao&&row.kind!=='card')nrao=await textureSystem.load(manifestRow,'nrao');open();selectMips(src,pair);if(nrao)selectMips(nrao,pair);
        if(pair.fallback){src.dispose();nrao?.dispose();tokenFill(pair,row,e.layer);}else{
         // Validate both twins before enqueue: a bad numeric mip must not pin
         // the otherwise valid colour source in a queue with no upload ticket.
         pair.color.validate(e.layer,src);if(nrao)pair.normal.validate(e.layer,nrao);
         pair.color.enqueue(e.layer,src);if(nrao)pair.normal.enqueue(e.layer,nrao);uploads.push({pair,normal:!!nrao});
        }
       }catch(error){
        src?.dispose();nrao?.dispose();
        if(residencyMismatch(error)){replaceWithTokenPool(pair,error.message);tokenFill(pair,row,e.layer);}else throw error;
       }
      }
      pair.resident[e.layer]=e.uid;
     })().finally(()=>pair.loading.delete(e.uid));pair.loading.set(e.uid,pending);
    }
    await pair.loading.get(e.uid);
   }
   for(const e of entries)if(!e.flat)defaultId??=e.uid;
   const lease={slots:entries};leases.add(lease);return lease;
  }catch(error){for(const e of entries)if(!e.flat){const p=pairs.get(e.poolKey);p.color.release(e.uid);if(e.normal)p.normal.release(e.uid);}throw error;}
 }
 function release(lease){open();if(!leases.has(lease))throw Error('Unknown or already released material lease');leases.delete(lease);for(const e of lease.slots)if(!e.flat){const p=pairs.get(e.poolKey);p.color.release(e.uid);if(e.normal)p.normal.release(e.uid);}}
 function tick(n=catalog.render.uploadSlice[profile]){open();if(!Number.isInteger(n)||n<0)throw Error('Upload slice must be a non-negative integer');let done=0;while(uploads.length&&done<n){const {pair:p,color=true,normal}=uploads[0];if(color)p.color.tick(1);if(normal)p.normal.tick(1);uploads.shift();done++;}return done;}
 // Three can recover mirrored arrays itself. Storage-only arrays must reload
 // their cached residents, including released LRU slots, without reacquiring.
 function restore(){
  if(disposed)return Promise.resolve();
  if(restorePromise)return restorePromise;
  const epoch=restoreEpoch,current=()=>!disposed&&epoch===restoreEpoch;
  restoreState={generation:epoch,running:true,pools:{},error:null};
  const discard=source=>{source.dispose();source.mipmaps=[];if(source.image?.data)source.image.data=null;};
  const load=async(row,map)=>{
   const pending=textureSystem.load(row,map).then(source=>{if(!current()){discard(source);return null;}return source;});
   return Promise.race([pending,restoreClosed]);
  };
  restorePromise=(async()=>{
   await Promise.race([ready,restoreClosed]);if(!current())return;
   await Promise.race([Promise.all([...pairs.values()].flatMap(p=>[...p.loading.values()])),restoreClosed]);if(!current())return;
   const batch=Math.max(1,catalog.render.uploadSlice[profile]),yieldBatch=()=>new Promise(resolve=>setTimeout(resolve,0));
   for(const pair of pairs.values())for(const pool of [pair.color,pair.normal])if(pool&&!pool.cpuBacked){pool.texture.needsUpdate=true;renderer.initTexture(pool.texture);restoreState.pools[pool.key]=0;}
   while(current()&&uploads.length){tick(batch);await yieldBatch();}
   let completed=0;
   for(const pair of pairs.values()){
    const color=pair.color&&!pair.color.cpuBacked,normal=pair.normal&&!pair.normal.cpuBacked;
    if(!color&&!normal)continue;
    const residents=pair.resident.map((id,layer)=>({id,layer}));
    for(const {id,layer}of residents){
     if(!current())return;
     if(!id||pair.color.slots[layer].id!==id||pair.tokenRows?.has(id))continue;
     const row=rowOf(id),manifestRow=pair.manifestRows.get(id);let src,nrao;
     try{
      if(color)src=await load(manifestRow,row.kind==='mask'?'mask':'albedo');
      if(!current()){if(src)discard(src);return;}
      if(normal&&row.kind!=='card')nrao=await load(manifestRow,'nrao');
      if(!current()||pair.color.slots[layer].id!==id){if(src)discard(src);if(nrao)discard(nrao);continue;}
      if(src){selectMips(src,pair);pair.color.validate(layer,src);}
      if(nrao){selectMips(nrao,pair);pair.normal.validate(layer,nrao);}
      if(src)pair.color.enqueue(layer,src);if(nrao)pair.normal.enqueue(layer,nrao);
      const upload={pair,color:!!src,normal:!!nrao};uploads.push(upload);src=nrao=null;
      while(current()&&uploads.includes(upload)){tick(batch);await yieldBatch();}
      if(color)restoreState.pools[pair.color.key]++;
      if(normal&&row.kind!=='card')restoreState.pools[pair.normal.key]++;
     }catch(error){if(src)discard(src);if(nrao)discard(nrao);throw error;}
     if(++completed%batch===0)await yieldBatch();
    }
   }
  })().catch(error=>{if(current()){restoreState.error=error.message;throw error;}}).finally(()=>{if(current())restoreState.running=false;});
  return restorePromise;
 }
 const canvas=renderer?.domElement;
 function contextRestored(){restoreEpoch++;restorePromise=null;void restore().catch(()=>{});}
 canvas?.addEventListener?.('webglcontextrestored',contextRestored);
 function material(poolKey,kind='opaque',opts={}){open();const pair=pairs.get(poolKey);if(!pair||!pair.color||pair.mapKind==='mask')throw Error('Unknown/unready material pool '+poolKey);if((pair.mapKind==='decal')!==(kind==='decal'))throw Error('Pool/program mismatch '+poolKey+':'+kind);
  const state=fixedState(kind,profile,msaa,catalog.render);assertOptions(opts,state);const key=poolKey+'/'+kind;
  if(!materials.has(key)){
   const m=createCityMaterial({kind,profile,msaa,render:catalog.render,pool:pair.color,nrao:pair.normal,wetUniform,chunks});
   // All programs of this manifest-backed library use the same shader. noTex=2
   // keeps worker/setInstance/batch ratio tints intact; flat slots keep noTex=1
   // and their absolute paint. No new uniform or program key is introduced.
   if(texManifest){const compile=m.onBeforeCompile;m.onBeforeCompile=function(shader,...args){
    compile.call(this,shader,...args);
    const anchor='#include <fog_vertex>';
    if(!shader.vertexShader.includes(anchor))throw Error('Missing three chunk '+anchor);
    // The table and batching feed are ready after worldpos_vertex. Convert
    // before the existing vertex_end extensions, using a checked Three anchor.
    shader.vertexShader=shader.vertexShader.replace(anchor,'if(vGfx3.w>1.5)vGfxTint*=max(vGfx5.rgb,vec3(0.000001));\n'+anchor);
   };}
   materials.set(key,m);
  }const m=materials.get(key);if(opts.name)m.name=opts.name;return m;
 }
 function prepare(target){open();const g=target.geometry??target;if(!g?.isBufferGeometry)throw Error('prepare requires BufferGeometry or mesh');if(target.instanceColor||target._colorsTexture)throw Error('instanceColor/batchingColor is forbidden');if(target.isSkinnedMesh||Object.values(g.morphAttributes).some(a=>a.length))throw Error('XB3 morph/skin is forbidden');
  const instanced=!!target.isInstancedMesh,count=instanced?target.instanceMatrix.count:g.getAttribute('position')?.count;if(!count)throw Error('prepare requires positions');
  const targetPool=pairs.get(target.material?.userData?.gfx?.poolKey),firstLive=targetPool?.color?.slots.find(s=>s.refs>0)?.id,rowId=target.userData?.gfxMaterialId??g.userData?.gfxMaterialId??firstLive??defaultId,layer=rowId?place(rowId).layer??0:0;
  for(const [name,size,defaults]of [['gfxLayer',1,[layer]],['gfxTint',3,[0,0,0]],['gfxAux',4,[0,0,0,1]]]){
   const existing=g.getAttribute(name);if(existing){if(existing.itemSize!==size||existing.count<count||!!existing.isInstancedBufferAttribute!==instanced)throw Error('Wrong attribute layout '+name);continue;}
   const data=new Float32Array(count*size);for(let i=0;i<count;i++)data.set(defaults,i*size);g.setAttribute(name,new (instanced?InstancedBufferAttribute:BufferAttribute)(data,size));
  }
  const vertices=g.getAttribute('position').count,color=g.getAttribute('color');if(color&&(color.itemSize!==3||color.isInstancedBufferAttribute))throw Error('XB3 color is per-vertex RGB canyon AO');if(!color)g.setAttribute('color',new BufferAttribute(new Uint8Array(vertices*3).fill(255),3,true));
  if(!g.getAttribute('uv'))g.setAttribute('uv',new BufferAttribute(new Float32Array(vertices*2),2));if(!g.getAttribute('normal'))g.computeVertexNormals();return target;
 }
 function setInstance(target,index,id,{paintHex,shelter=0,mode=0,offset=[0,0]}={}){prepare(target);const g=target.geometry??target,p=place(id),row=rowOf(id);if(p.layer===null)throw Error('Acquire before setInstance '+id);if(!Number.isInteger(index)||index<0||index>=g.getAttribute('gfxLayer').count)throw Error('Instance/vertex index out of range');
  const contract=target.material?.userData?.gfx;if(contract&&(p.poolKey!==contract.poolKey||p.kind!==contract.kind))throw Error('Mesh material must use one acquired pool/program');
  if(!Number.isFinite(shelter)||shelter<0||shelter>1||!Number.isInteger(mode)||mode<0||mode>4||offset.length!==2||offset.some(x=>!Number.isFinite(x)))throw Error('Invalid material instance parameters');
  const tint=paintHex===undefined?[0,0,0]:tokens.tintFor(paintHex,row);g.getAttribute('gfxLayer').setX(index,p.layer);g.getAttribute('gfxTint').setXYZ(index,...tint);g.getAttribute('gfxAux').setXYZW(index,shelter,mode,...offset);for(const key of ['gfxLayer','gfxTint','gfxAux'])g.getAttribute(key).needsUpdate=true;return p;
 }
 function batchParams(mesh){
  open();if(!mesh?.isBatchedMesh)throw Error('batchParams requires BatchedMesh');if(mesh._colorsTexture)throw Error('batchingColor is forbidden');
  if(batchTables.has(mesh))return batchTables.get(mesh).api;
  const texture=mesh._matricesTexture,width=texture.image.width,originalHeight=texture.image.height,capacity=mesh.maxInstanceCount;
  if(originalHeight!==width||texture.image.data.length!==width*width*4)throw Error('Unexpected r186 batching texture layout');
  const extraRows=Math.ceil(capacity*2/width),height=originalHeight+extraRows;
  if(height>(renderer?.capabilities?.maxTextureSize??2048))throw Error('Batch parameters exceed texture dimensions');
  const data=new Float32Array(width*height*4);data.set(texture.image.data);const base=width*width*4;
  for(let i=0;i<capacity;i++){data[base+i*8]=defaultId?place(defaultId).layer??0:0;data[base+i*8+7]=1;}
  texture.image={data,width,height};texture.needsUpdate=true;
  const api={texture,set(instanceId,id,opts={}){
   open();if(mesh._matricesTexture!==texture||mesh.maxInstanceCount!==capacity)throw Error('Batch capacity changed; rebuild its parameter feed');
   if(!Number.isInteger(instanceId)||instanceId<0||instanceId>=capacity)throw Error('Batch instance id out of range');
   const p=place(id),row=rowOf(id),m=mesh.material.userData.gfx;
   if(p.layer==null||p.poolKey!==m.poolKey||p.kind!==m.kind)throw Error('Batched material must use one acquired pool/program');
   const {paintHex,shelter=0,mode=0,offset=[0,0]}=opts;
   if(!Number.isFinite(shelter)||shelter<0||shelter>1||!Number.isInteger(mode)||mode<0||mode>4||offset.length!==2||offset.some(v=>!Number.isFinite(v)))throw Error('Invalid batch parameters');
   const tint=paintHex===undefined?[0,0,0]:tokens.tintFor(paintHex,row);data.set([p.layer,...tint,shelter,mode,...offset],base+instanceId*8);texture.needsUpdate=true;return api;
  }};
  batchTables.set(mesh,{api,extraBytes:extraRows*width*16,width,height,capacity});
  mesh.addEventListener('dispose',()=>batchTables.delete(mesh));return api;
 }
 function programKeys(){const kinds=['opaque',...(['T1','T0'].includes(profile)?[]:['cut']),...(profile==='T0'?[]:['decal'])];return kinds.flatMap(k=>(k==='decal'?['InstancedMesh']:['Mesh','InstancedMesh','BatchedMesh']).map(v=>`gfx2:xb3:v1:${k}:${profile}:${chunks.hash()}:${v}`));}
 async function warm(render=renderer,camera,target){open();await ready;if(warmed)return programKeys();chunks.lock();while(tick());if(!render?.compileAsync||!camera)throw Error('warm requires renderer and camera');
  const scene=target?.isScene?target:target?.scene??new Scene(),group=new Group();group.name='XB3 warm';scene.add(group);
  const opaquePair=[...pairs.values()].find(p=>['albedo','albedoA'].includes(p.mapKind)&&p.color);
  let decalPair=[...pairs.values()].find(p=>p.mapKind==='decal'&&p.color);
  if(profile!=='T0'&&!decalPair){decalPair={key:'decal:albedoA:4x4',mapKind:'decal',sourceKind:'albedoA',w:4,h:4,levels:1,nrao:false,fallback:true,rows:[],resident:[],loading:new Map()};pairs.set(decalPair.key,decalPair);initializePair(decalPair);}
  try{
   for(const key of programKeys()){
    const parts=key.split(':'),variant=parts.at(-1),kind=parts[3],pair=kind==='decal'?decalPair:opaquePair,m=material(pair.key,kind),g=new BoxGeometry(.1,.1,.1);let object;
    if(variant==='Mesh'){object=new Mesh(g,m);prepare(g);}
    else if(variant==='InstancedMesh'){object=new InstancedMesh(g,m,1);object.setMatrixAt(0,new Matrix4());prepare(object);}
    else{prepare(g);object=new BatchedMesh(1,g.getAttribute('position').count,g.index.count,m);object.addInstance(object.addGeometry(g));batchParams(object);}
    if(kind==='decal')g.setAttribute('gfxDecal',new InstancedBufferAttribute(new Float32Array([.5,1,0,0]),4));
    object.frustumCulled=false;object.castShadow=kind!=='decal'&&variant==='Mesh';object.receiveShadow=true;group.add(object);warmObjects.push({object,g});
    if(registerWarm)registerWarm({id:key,material:m,targets:['scene'],profiles:[profile]});
   }
   await render.compileAsync(scene,camera);const old=render.getRenderTarget?.();if(target?.renderTarget)render.setRenderTarget(target.renderTarget);render.render(scene,camera);if(render.setRenderTarget)render.setRenderTarget(old??null);warmed=true;
  }finally{scene.remove(group);for(const {object,g}of warmObjects.splice(0)){object.dispose?.();g.dispose();}}
  return programKeys();
 }
 function poolBytes(pair,pool){
  const bytes=pool.bytes();if(pool===pair.color&&pair.tokenMask){const token=pair.tokenMask.bytes();bytes.tokenMaskBytes=token.allocated;for(const key of ['textureBytes','allocated','cpuBytes','cpuRetainedBytes','hudBytes','hudGap'])bytes[key]+=token[key];}return bytes;
 }
 function stats(){const pools=[...pairs.values()].flatMap(p=>[p.color,p.normal].filter(Boolean).map(x=>poolBytes(p,x))),batchParamBytes=[...batchTables.values()].reduce((s,b)=>s+b.extraBytes,0),allocated=pools.reduce((s,p)=>s+p.allocated,0)+batchParamBytes,limit=budget.gfx2TexMiB*1048576;return {profile,pools,batchParamBytes,batchTables:[...batchTables.values()].map(({width,height,capacity,extraBytes})=>({width,height,capacity,extraBytes})),allocated,MiB:allocated/1048576,limit,fits:allocated<=limit,cpuBytes:pools.reduce((s,p)=>s+p.cpuBytes,0),cpuTableBytes:pools.reduce((s,p)=>s+p.cpuTableBytes,0),cpuPendingBytes:pools.reduce((s,p)=>s+p.cpuPendingBytes,0),cpuRetainedBytes:pools.reduce((s,p)=>s+p.cpuRetainedBytes,0)+batchParamBytes,hudGap:pools.reduce((s,p)=>s+p.hudGap,0),pendingUploads:uploads.length};}
 function info(){return {profile,caps:{...caps},extraMipSkip:residencySet()?.extraMipSkip??0,warmed,...(restorePromise?{restore:{...restoreState,pools:{...restoreState.pools}}}:{}),pools:[...pairs.values()].map(p=>({key:p.key,capacity:p.color?.capacity??capacityFor(p),target:p.color?.target.name??predictFormat(p.sourceKind,caps).name,nrao:p.nrao,allocated:!!p.color,fallback:!!p.fallback,uploadPath:p.color?.bytes().uploadPath??null})),fallbackPools:[...pairs.values()].filter(p=>p.fallback).map(p=>p.key),programKeys:programKeys()};}
 function registerChunk(slot,def){chunks.register(slot,def);for(const m of materials.values())m.needsUpdate=true;}
 function maskArray(){open();return [...pairs.values()].filter(p=>p.mapKind==='mask'&&capacityFor(p)>0).map(p=>{initializePair(p);const useTokens=!p.fallback&&p.tokenMask&&p.color.slots.some(s=>s.refs&&p.tokenRows.has(s.id));return {poolKey:p.key,texture:useTokens?p.tokenMask.texture:p.color.texture};});}
 const library={ready,restore,profile,catalog,place,acquire,release,tick,material,prepare,setInstance,batchParams,registerChunk,programKeys,warm,stats,info,maskArray,wet:{uniform:wetUniform,set(w){if(!Number.isFinite(w))throw Error('Invalid wetness');wetUniform.value=Math.max(0,Math.min(1,w));}},decalBatch(kind,capacity){const mesh=createDecalBatch({library,tokens,kind,capacity,profile});if(mesh)decalMeshes.add(mesh);return mesh;},dispose(){if(disposed)return;disposed=true;cancelRestore();canvas?.removeEventListener?.('webglcontextrestored',contextRestored);for(const m of decalMeshes){m.geometry.dispose();m.dispose();}for(const p of pairs.values()){p.color?.dispose();p.normal?.dispose();p.tokenMask?.dispose();}uploads.length=0;materials.forEach(m=>m.dispose());for(const b of batchTables.values())b.api.texture.dispose();batchTables.clear();if(ownsTextures)textureSystem.dispose();if(typeof window!=='undefined'&&window.__hp?.gfx?.mat===diagnostic)delete window.__hp.gfx.mat;}};
 diagnostic={info,stats};if(typeof window!=='undefined'&&window.__hp?.gfx)window.__hp.gfx.mat=diagnostic;return library;
}
