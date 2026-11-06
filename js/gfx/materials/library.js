/** Inert opt-in composition. No game or X0d imports; the hook owner supplies shared state. */
import {Scene,Mesh,InstancedMesh,BatchedMesh,BoxGeometry,PlaneGeometry,InstancedBufferAttribute,Matrix4,Vector4,DataTexture,RGBAFormat,FloatType,NearestFilter} from 'three';
import {BUDGET,budgetFor} from '../budget.js';
const {pickVariant,predictFormat}=await import(new URL('../tex_formats.js',import.meta.url));
import {createTokens,srgbLinear} from './tokens.js';
import {createPool,prepare as prepareFeed} from './pool.js';
import {createChunks} from './chunks.js';
import {createCityMaterial} from './city_pbr.js';
import {createDecalBatch} from './decal.js';
import {textureBytes} from '../stats.js';
const encode=v=>Math.round(255*Math.max(0,Math.min(1,v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)));
export function createMaterialLibrary({renderer,profile,catalog,residency,capacities,texManifest,textures,wetUniform={value:0},msaa=false,registerWarm}={}){
 const budget=budgetFor(profile),tokens=createTokens(catalog),chunks=createChunks(),policy=catalog.render.policy,context={profiles:BUDGET,rules:policy};
 if(texManifest&&(!Array.isArray(texManifest.rows)||!Array.isArray(texManifest.files)))throw new TypeError('texManifest must be a parsed X0e manifest');
 const pools=new Map(),groups=new Map(),placements=new Map(),materials=new Map(),leases=new Set(),decalMeshes=new Set(),uniformSets=new Map();
 const batches=new Map();
 let textureSystem=textures,ownTextures=false,caps={},closed=false,warmed=false,noted=false;
 const debugUniform={value:0};
 function assertOpen(){if(closed)throw Error('Material library disposed');}
 function sourceRow(row){return {...row,w:row.srcW,h:row.srcH};}
 const manifestById=new Map((texManifest?.rows??[]).map(r=>[r.uid,r])),published=new Set((texManifest?.files??[]).map(f=>f.path));
 function variant(row){return pickVariant(profile,sourceRow(row),context);}
 function colourKind(row){return ['rgba','poster'].includes(row.kind)?'decal':row.kind==='mask'?'mask':row.alphaMeaning!=='none'?'albedoA':'albedo';}
 function allowed(row){return row.kind!=='poster'||!['T1','T0'].includes(profile);}
 function addGroup(key,mapKind,v,row){if(!groups.has(key))groups.set(key,{key,mapKind,...v,rows:[],fallback:!texManifest,table:!['nrao','mask'].includes(mapKind)});groups.get(key).rows.push(row);}
 for(const row of [...catalog.materials,...catalog.decals]){
  if(!allowed(row)||profile==='T0'&&['rgba','poster','mask'].includes(row.kind))continue;
  const v=variant(row),kind=colourKind(row),key=kind+':'+v.w+'x'+v.h;
  addGroup(key,kind,v,row);placements.set(row.uid,{poolKey:key,kind:kind==='decal'?'decal':row.renderClass==='cut'||row.alphaMeaning==='cutout'?(['T1','T0'].includes(profile)?'opaque':'cut'):'opaque',layer:null,row});
  if(profile!=='T0'&&!['decal','mask'].includes(kind))addGroup('nrao:'+v.w+'x'+v.h,'nrao',v,row);
 }
 // One nrao key per size, with a common slot domain for RGB and alpha colour pools.
 for(const group of groups.values())for(const row of group.rows){const m=manifestById.get(row.uid),map=group.mapKind==='mask'?'mask':group.mapKind==='nrao'?'nrao':'albedo',entry=m?.maps?.[map];if(!entry?.[group.file]||!published.has(entry[group.file]))group.fallback=true;}
 for(const group of groups.values())if(group.mapKind==='nrao'){
  const siblings=[...groups.values()].filter(g=>g.w===group.w&&g.h===group.h&&['albedo','albedoA','nrao'].includes(g.mapKind));if(siblings.some(g=>g.fallback))siblings.forEach(g=>g.fallback=true);
 }
 function configuredCapacity(g){const capRows=residency?.profiles?.[profile]?.[caps.bptc?'desktop':'phone']?.pools??residency?.profiles?.[profile]?.pools??[],record=Array.isArray(capRows)?capRows.find(p=>p.key===g.key):capRows[g.key];return capacities?.[g.key]??record?.capacity??capacities?.default;}
 function capacity(g){const n=configuredCapacity(g);if(n==null)throw Error('Missing fixed residency capacity '+profile+'/'+g.key);return n;}
 function ensurePool(key){assertOpen();if(pools.has(key))return pools.get(key);const g=groups.get(key);if(!g)throw Error('Unknown material pool '+key);
  const pool=createPool({key,capacity:capacity(g),profile,mapKind:g.mapKind,w:g.w,h:g.h,levels:g.levels,target:predictFormat(g.mapKind==='decal'?'albedoA':g.mapKind,caps),renderer,fallback:g.fallback,ownsTable:g.table,flatSlots:catalog.tokens.length,anisotropy:Math.min(policy.runtime.anisotropy[profile],renderer?.capabilities?.getMaxAnisotropy?.()??1)});
  pools.set(key,pool);
  if(pool.table)catalog.tokens.forEach((t,i)=>pool.writeTable(pool.capacity+i,tokens.layerParams(tokens.resolve(t.id),profile)));
  if(g.fallback&&!noted){noted=true;console.info('XB3: unpublished texture pool uses token colours');}
  return pool;
 }
 const ready=(async()=>{
  if(texManifest&&!textureSystem&&renderer){const gfx=typeof window!=='undefined'?window.__hp?.gfx:null,previous=gfx?.tex;
   // Load the optional X0e entry only when a published library needs it.
   const {createTextureSystem}=await import(new URL('../textures.js',import.meta.url));
   textureSystem=createTextureSystem({renderer,profile,budget:context,manifest:texManifest});ownTextures=true;
   // X0e owns a separate diagnostic; creating this composition preserves the host's existing keys.
   if(gfx){if(previous===undefined)delete gfx.tex;else gfx.tex=previous;}
  }
  if(textureSystem){await textureSystem.ready;caps=textureSystem.info?.().caps??{};}
  assertOpen();
  // mask arrays are explicitly requested by XB4d, everything drawable has fixed storage now.
  // T0 residency intentionally has only ground pools: XB2 owns its distant
  // cards separately. Other catalogue pools stay unavailable until a caller
  // explicitly supplies a capacity, rather than making ready() fail.
  for(const [key,g]of groups)if(g.mapKind!=='mask'&&configuredCapacity(g)!=null)ensurePool(key);
 })();
 function place(id){assertOpen();const row=tokens.resolve(id);if(row.noTex){const key=[...pools.keys()].find(k=>k.startsWith('albedo:'))??[...pools.keys()].find(k=>k.startsWith('albedoA:'));if(!key)throw Error('Await ready(): no configured opaque pool for flat slot');const p=ensurePool(key);return {poolKey:key,kind:'opaque',layer:p.capacity+catalog.tokens.findIndex(t=>t.id===row.tok)};}
  const p=placements.get(row.uid);if(!p)throw Error('Material unavailable '+profile+'/'+row.uid);const pool=pools.get(p.poolKey),slot=pool?.layer(row.uid);return {poolKey:p.poolKey,kind:p.kind,layer:slot!=null&&pool.slots[slot].refs>0?slot:null};
 }
 let acquiring=Promise.resolve();
 function acquire(ids){assertOpen();const next=acquiring.then(()=>acquireRows(ids));acquiring=next.catch(()=>{});return next;}
 async function acquireRows(ids){assertOpen();await ready;const held=[],slots=[],uploads=[];const lease={slots,ready:null,released:false};
  try{for(const id of ids){const row=tokens.resolve(id);if(row.noTex){slots.push({id:row.uid,...place(row)});continue;}
    const p=placements.get(row.uid);if(!p)throw Error('Material unavailable '+profile+'/'+row.uid);const pool=ensurePool(p.poolKey),g=groups.get(p.poolKey),hasNrao=profile!=='T0'&&!['decal','mask'].includes(g.mapKind),twin=hasNrao?ensurePool('nrao:'+g.w+'x'+g.h):null;
    const cachedSlot=pool.layer(row.uid),twinCachedSlot=twin?.layer(row.uid);
    let layer;if(twin){layer=twin.acquire(row.uid);held.push([twin,row.uid]);layer=pool.acquire(row.uid,tokens.layerParams(row,profile),layer);}else layer=pool.acquire(row.uid,['mask','decal'].includes(g.mapKind)?decalParams(row):tokens.layerParams(row,profile));
    held.push([pool,row.uid]);p.layer=layer;slots.push({id:row.uid,...place(row)});
    const wasCached=cachedSlot===layer&&(!twin||twinCachedSlot===layer)&&p.uploadReady;
    if(wasCached)uploads.push(p.uploadReady);
    if(!wasCached){
     const start=uploads.length;
     if(g.fallback){const tok=tokens.token(row.tok??catalog.tokens[0].id),typ=tok.albedo_srgb.typ;pool.fill(layer,g.mapKind==='mask'?[255,255,255,255]:[...typ.map(v=>Math.round(v*255)),255]);if(twin){const rough=(tok.roughness[0]+tok.roughness[1])/2;twin.fill(layer,[128,128,Math.round(rough*255),255]);}}
     else{
      if(!textureSystem)throw Error('Published pool needs X0e texture system');const m=manifestById.get(row.uid),src=await textureSystem.load(m,g.mapKind==='mask'?'mask':'albedo');if(closed){src.dispose();throw Error('Material library disposed during load');}uploads.push(pool.enqueue(layer,src));
      if(twin){const nr=await textureSystem.load(m,'nrao');if(closed){nr.dispose();throw Error('Material library disposed during load');}uploads.push(twin.enqueue(layer,nr));}
     }
     p.uploadReady=Promise.all(uploads.slice(start));p.uploadReady.catch(()=>{p.uploadReady=null;});
    }
   }
   lease.ready=Promise.all(uploads);lease.ready.catch(()=>{});lease.held=held;leases.add(lease);return lease;
  }catch(e){if(!closed)for(const [p,id]of held.reverse())p.release(id);throw e;}
 }
 function decalParams(row){const t=tokens.resolve(catalog.tokens[0].id),a=tokens.layerParams({...t,noTex:false,tint:false,tiling:false,detail:false},profile);a[0]=a[1]=1;a[3]=0;a[8]=a[9]=1;a[13]=0;a[16]=a[17]=a[18]=a[19]=0;return a;}
 function release(lease){assertOpen();if(!leases.has(lease)||lease.released)throw Error('Unknown/released material lease');for(const [p,id]of lease.held)p.release(id);lease.released=true;leases.delete(lease);}
 function tick(n=catalog.render.uploadSlice.value[profile]){assertOpen();let done=0;
  // A material layer includes its paired numeric layer. Count each id once per call.
  const seen=new Set();for(const p of pools.values()){if(p.stats().queued&&done<n){const count=p.tick(n-done);done+=count;seen.add(p.key);}}
  return done;
 }
 function uniforms(poolKey,kind){const p=ensurePool(poolKey),g=groups.get(poolKey),d=catalog.render.detail.value;
  if(!uniformSets.has(poolKey))uniformSets.set(poolKey,{gfxBatchParams:{value:null},gfxTable:{value:p.table},gfxAlbedo:{value:p.texture},gfxNrao:{value:profile!=='T0'&&kind!=='decal'?ensurePool('nrao:'+g.w+'x'+g.h).texture:null},gfxWet:wetUniform,gfxDebug:debugUniform,gfxDetail:{value:new Vector4(d.frequency,...d.fadeM,d.strength)},gfxNear:{value:catalog.render.t1NearM.value}});
  return uniformSets.get(poolKey);
 }
 function material(poolKey,program,opts={}){assertOpen();const g=groups.get(poolKey);if(!g||g.mapKind==='nrao'||g.mapKind==='mask')throw Error('Pool is not drawable '+poolKey);
  const key=poolKey+'/'+program;if(!materials.has(key)){
   const u=uniforms(poolKey,program),mat=createCityMaterial({profile,kind:program,chunks,uniforms:u,msaa,catalog});
   mat.onBeforeRender=(r,_scene,_camera,_geometry,object)=>{if(object.isBatchedMesh){const feed=batches.get(object);if(!feed)throw Error('Call batchParams() for each BatchedMesh');if(u.gfxBatchParams.value!==feed.texture){u.gfxBatchParams.value=feed.texture;
    // Standard uploads custom uniforms on material/program changes. Two batches can share
    // both; reset the active binding so r186 refreshes uniforms, without cloning materials.
    r.state.useProgram(null);
   }}};
   materials.set(key,mat);
  }
  const m=materials.get(key);const fixed=['vertexColors','side','flatShading','transparent','alphaTest','alphaToCoverage','premultipliedAlpha','fog','toneMapped','depthWrite'];
  for(const [name,value]of Object.entries(opts))if(!fixed.includes(name)||m[name]!==value)throw Error('Program-splitting or unsupported material opt '+name);
  return m;
 }
 function prepare(target,placement=target.userData?.gfxPlacement){assertOpen();if(target.instanceColor||target._colorsTexture||target.isSkinnedMesh||Object.keys((target.geometry??target).morphAttributes??{}).length)throw Error('XB3 fixed programs exclude instance/batch colour, morph and skin');return prepareFeed(target,placement);}
 function setInstance(target,index,id,{paintHex,shelter=0,mode=0,offset=[0,0]}={}){assertOpen();const row=tokens.resolve(id),p=place(row);if(p.layer==null)throw Error('Acquire material before setInstance '+id);prepare(target,p);const g=target.geometry??target,n=target.isInstancedMesh?target.instanceMatrix.count:g.attributes.position.count;
  if(!Number.isInteger(index)||index<0||index>=n)throw Error('Invalid instance index');const tint=paintHex==null?[0,0,0]:tokens.tintFor(paintHex,row),aux=[Math.max(0,Math.min(1,shelter)),mode,...offset];
  if(!Number.isFinite(shelter)||!Number.isInteger(mode)||mode<0||mode>4||offset.length!==2||offset.some(v=>!Number.isFinite(v)))throw Error('Invalid shelter/mapping mode/offset');
  const write=i=>{g.getAttribute('gfxLayer').setX(i,p.layer);g.getAttribute('gfxTint').setXYZ(i,...tint);g.getAttribute('gfxAux').setXYZW(i,...aux);};
  if(target.isInstancedMesh)write(index);else for(let i=0;i<n;i++)write(i);
  for(const name of ['gfxLayer','gfxTint','gfxAux'])g.getAttribute(name).needsUpdate=true;return p;
 }
 function programKeys(){const base=kind=>'gfx2:xb3:v1:'+kind+':'+profile+':'+chunks.hash();return [...['opaque',...(['T1','T0'].includes(profile)?[]:['cut'])].flatMap(k=>['plain','instanced','batched'].map(v=>base(k)+':'+v)),...(profile==='T0'?[]:[base('decal')+':instanced'])];}
 function batchParams(mesh){assertOpen();if(!mesh?.isBatchedMesh)throw Error('batchParams needs BatchedMesh');if(batches.has(mesh))return batches.get(mesh);prepare(mesh);
  const count=mesh.maxInstanceCount,width=Math.max(4,Math.ceil(Math.sqrt(count*2)/2)*2),height=Math.ceil(count*2/width),data=new Float32Array(width*height*4),texture=new DataTexture(data,width,height,RGBAFormat,FloatType);texture.internalFormat='RGBA32F';texture.minFilter=texture.magFilter=NearestFilter;texture.generateMipmaps=false;texture.needsUpdate=true;texture.userData.gfx2=true;
  for(let i=0;i<count;i++)data[i*8+7]=1;
  const feed={texture,set(i,id,{paintHex,shelter=0,mode=0,offset=[0,0]}={}){assertOpen();mesh.validateInstanceId(i);if(mesh._colorsTexture||mesh.instanceColor)throw Error('XB3 batchingColor/instanceColor forbidden');const row=tokens.resolve(id),p=place(row);if(p.layer==null)throw Error('Acquire before batchParams.set '+id);if(!Number.isFinite(shelter)||!Number.isInteger(mode)||mode<0||mode>4||offset.length!==2||offset.some(v=>!Number.isFinite(v)))throw Error('Invalid batch shelter/mapping');if(mesh.material!==material(p.poolKey,p.kind))throw Error('Batch material pool/program mismatch');const tint=paintHex==null?[0,0,0]:tokens.tintFor(paintHex,row);data.set([p.layer,...tint,Math.max(0,Math.min(1,shelter)),mode,...offset],i*8);texture.needsUpdate=true;return p;},dispose(){texture.dispose();batches.delete(mesh);}};batches.set(mesh,feed);return feed;
 }
 async function warm(r=renderer,camera,target){assertOpen();await ready;chunks.freeze();warmed=true;if(!r?.compileAsync||!camera)throw Error('warm needs renderer.compileAsync and camera');
  const scene=target?.isScene?target:new Scene(),dispose=[],warmObjects=[];
  const keys=programKeys();let wi=0;
  for(const kind of ['opaque',...(['T1','T0'].includes(profile)?[]:['cut']),...(profile==='T0'?[]:['decal'])]){
   const poolKey=[...pools.keys()].find(k=>kind==='decal'?k.startsWith('decal:'):k.startsWith('albedo:'))??[...pools.keys()].find(k=>k.startsWith('albedoA:'));if(!poolKey)continue;
   const mat=material(poolKey,kind),variants=kind==='decal'?['instanced']:['plain','instanced','batched'];
   for(const v of variants){let object;const g=kind==='decal'?new PlaneGeometry():new BoxGeometry();prepareFeed(g,{layer:ensurePool(poolKey).capacity});
    if(v==='plain')object=new Mesh(g,mat);
    else if(v==='instanced'){for(const name of ['gfxLayer','gfxTint','gfxAux','color'])g.deleteAttribute(name);object=new InstancedMesh(g,mat,1);prepareFeed(object,{layer:ensurePool(poolKey).capacity});object.setMatrixAt(0,new Matrix4());if(kind==='decal')g.setAttribute('gfxDecal',new InstancedBufferAttribute(new Float32Array([.8,1,0,0]),4));}
    else {object=new BatchedMesh(1,g.attributes.position.count,g.index?.count??0,mat);const gi=object.addGeometry(g),id=object.addInstance(gi);object.perObjectFrustumCulled=false;const feed=batchParams(object);const flat=tokens.resolve(catalog.tokens[0].id),p=place(flat);feed.texture.image.data.set([p.layer,0,0,0,0,0,0,0],id*8);feed.texture.needsUpdate=true;dispose.push(()=>feed.dispose());}
    object.frustumCulled=false;object.castShadow=false;object.receiveShadow=true;scene.add(object);warmObjects.push(object);dispose.push(()=>{object.isBatchedMesh?object.dispose():g.dispose();});
    registerWarm?.({id:keys[wi++],material:mat,targets:['scene'],profiles:[profile]});
   }
  }
  // Changing to an offscreen target changes OUTPUT_COLOR_SPACE and doubles programs.
  const viewport=r.getViewport(new Vector4()),scissor=r.getScissor(new Vector4()),scissorTest=r.getScissorTest();
  try{await r.compileAsync(scene,camera);r.setViewport(0,0,1,1);r.setScissor(0,0,1,1);r.setScissorTest(true);r.render(scene,camera);}finally{r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(scissorTest);warmObjects.forEach(o=>scene.remove(o));dispose.forEach(f=>f());}
  return programKeys();
 }
 function stats(){assertOpen();const rows=[...pools.values()].map(p=>p.stats()),batchBytes=[...batches.values()].reduce((n,p)=>n+textureBytes(p.texture),0),bytes=rows.reduce((n,p)=>n+p.allocated,0)+batchBytes;return {profile,pools:rows,bytes,batchBytes,MiB:bytes/1048576,budgetMiB:budget.gfx2TexMiB,budgetBytes:budget.gfx2TexMiB*1048576,fits:bytes<=budget.gfx2TexMiB*1048576,cpuBytes:rows.reduce((n,p)=>n+p.cpuBytes,0),tableCpuBytes:rows.reduce((n,p)=>n+p.tableCpuBytes,0),programs:programKeys().length};}
 function info(){assertOpen();return {profile,caps:{...caps},pools:[...pools.values()].map(p=>{const s=p.stats();return {key:p.key,target:s.target,capacity:p.capacity,w:s.w,h:s.h,levels:s.levels};}),fallbackPools:[...pools.values()].filter(p=>p.stats().fallback).map(p=>p.key),programKeys:programKeys(),warmed};}
 const diagnostic={info,stats};if(typeof window!=='undefined'&&window.__hp?.gfx)window.__hp.gfx.mat=diagnostic;
 const library={profile,tokens,ready,place,acquire,release,tick,material,prepare,setInstance,batchParams,decalBatch(kind,n){assertOpen();const m=createDecalBatch(library,kind,n);if(m)decalMeshes.add(m);return m;},maskArray(){assertOpen();return [...groups.keys()].filter(k=>k.startsWith('mask:')).map(k=>({key:k,texture:ensurePool(k).texture}));},registerChunk(slot,def){assertOpen();chunks.registerChunk(slot,def);for(const m of materials.values())m.needsUpdate=true;},programKeys,warm,wet:{uniform:wetUniform,set(w){assertOpen();if(!Number.isFinite(w))throw Error('Invalid wetness');wetUniform.value=Math.max(0,Math.min(1,w));}},debug:{uniform:debugUniform,set(value){debugUniform.value=value;}},stats,info,dispose(){if(closed)return;for(const m of decalMeshes)m.disposeDecals();for(const feed of [...batches.values()])feed.dispose();for(const lease of [...leases])release(lease);closed=true;for(const m of materials.values())m.dispose();for(const p of pools.values())p.dispose();if(ownTextures)textureSystem.dispose();if(typeof window!=='undefined'&&window.__hp?.gfx?.mat===diagnostic)delete window.__hp.gfx.mat;}};
 return library;
}
