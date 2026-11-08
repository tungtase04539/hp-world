// This entry is imported by URL only after the cheap lm/index flag guard.
import { parseGfx2 } from '../flags.js';
export async function landmarkMaterialPass({scene,world,state,THREE,scheduler}){
 if(!parseGfx2(globalThis.location?.search??'').has('materials'))return null;
 const [shared,codec,warm,kit,workerAPI,tokensAPI]=await Promise.all([
  import(new URL('../materials/shared.js',import.meta.url).href),import('./convert.js'),import('../warmup.js'),
  import('../../lm/kit.js'),import('../../lm/idle_build.js'),import(new URL('../materials/tokens.js',import.meta.url).href)]);
 const inputs=await shared.loadMaterialInputs(),{catalog,mapping}=inputs;
 const selected=shared.landmarkRows(mapping,catalog,inputs.texManifest),tokens=tokensAPI.createTokens(catalog);
 const cladding=shared.facadeCladdingRows(catalog,inputs.texManifest);
 const catalogSha=await workerAPI.sourceHash(JSON.stringify(catalog));
 const pending=new Map(),localRaw=new Map(),published=new Map();let library=null,active=false,activation=null;
 let resolveReady,rejectReady;const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});ready.catch(()=>{});
 const diagnostic={on:true,profile:null,rows:Object.fromEntries(Object.entries(selected.modules).map(([name,rows])=>[name,Object.fromEntries(Object.entries(rows).map(([key,r])=>[key,r.uid]))])),groups:[],converted:{verts:0,tris:0},decals:{count:0,reason:'not-initialized'}};
 const expose=()=>{const hp=globalThis.window?.__hp??globalThis.__hp;if(hp?.gfx)hp.gfx.lm=diagnostic;};
 function descriptor(name,deferred=false){
  const rows={};for(const [key,row] of Object.entries(selected.modules[name]??{})){
   const placement=deferred?{poolKey:'deferred:xb9',kind:'opaque',layer:0}:library.place(row.uid);
   rows[key]={row:row.uid,pool:placement.poolKey,kind:placement.kind,layer:placement.layer,
    typLin:tokensAPI.paintLinear(tokens.token(row.tok).albedo_srgb.typ),tile:kit.materialTile(key.split(':')[1])};
  }
  return {v:1,profile:deferred?'deferred':library.profile,rows,catalogSha};
 }
 function record(name,meshes){
  published.set(name,meshes);diagnostic.groups=[];diagnostic.converted={verts:0,tris:0};
  for(const [module,list] of published)for(const mesh of list)if(mesh.userData.gfxLandmark){
   const verts=mesh.geometry.attributes.position.count,tris=mesh.geometry.index.count/3;
   diagnostic.groups.push({module,name:mesh.name,pool:mesh.material.userData.gfx.poolKey,kind:mesh.material.userData.gfx.kind,band:mesh.userData.farHide?'near':'core',verts,tris});
   diagnostic.converted.verts+=verts;diagnostic.converted.tris+=tris;
  }
  expose();
 }
 const hydrate=packet=>scheduler.run(workerAPI.hydrateGeometry(packet,THREE,new Map(),world,library));
 async function activate(){
  if(activation)return activation;
  return activation=(async()=>{
   const hp=globalThis.window?.__hp??globalThis.__hp;
   if(!hp?.renderer||!hp.gfx?.profile)throw Error('XB9 activation needs installed X0d profile and renderer');
   library=await shared.sharedMaterialLibrary({...inputs,renderer:hp.renderer,profile:hp.gfx.profile,rows:selected.ids,registerWarm:warm.registerWarm});
   library.landmarkLease=await library.acquire(selected.ids);while(library.tick());
   if(cladding.length){
    const [{fabricMaterial},{MOD}]=await Promise.all([import('../../citygen.js'),import('../../facade_atlas.js')]);
    library.claddingLease=await library.acquire(cladding);while(library.tick());
    const {uid,cell,poolKey,layer}=library.bindFacadeCladding(fabricMaterial(),MOD.U_ACP);
    diagnostic.cladding={uid,cell,poolKey,layer};
   }
   // X0d's factory contract is synchronous. The explicit async warmMaterials
   // hook is also exposed for the main owner; never display an unwarmed mesh.
   const target=hp.post?.scenePass?.sceneRT??null,previous=hp.renderer.getRenderTarget();
   try {hp.renderer.setRenderTarget(target);await library.warm(hp.renderer,hp._aerialCam||hp.camera,{scene,renderTarget:target});}
   finally {hp.renderer.setRenderTarget(previous);}
   diagnostic.profile=library.profile;diagnostic.decals={count:0,reason:'deferred-mixed-pools'};
   for(const [name,item] of pending){
    let packet;
    if(item.worker){packet=await item.worker.build(name,descriptor(name));for(const m of packet.materials)for(const t of Object.values(m.textures))t.bitmap?.close();}
    else {const result=codec.convertLandmarkBuffers(localRaw.get(name)??[],descriptor(name));packet={name,buffers:[],materials:[],gfx:result.gfx};localRaw.delete(name);}
    const meshes=await hydrate({...packet,buffers:[],materials:[]});
    workerAPI.publishLandmark(scene,meshes,world,{late:true});const previous=published.get(name)??[];record(name,[...previous,...meshes]);
    const entry=state.built[name];if(entry){entry.meshes=previous.length+meshes.length;entry.calls=[...previous.map(m=>m.name),...meshes.map(m=>m.name)];}
   }
   pending.clear();active=true;expose();resolveReady(library);return library;
  })().catch(error=>{state.error=String(error.stack||error);rejectReady(error);console.error('[XB9]',error);throw error;});
 }
 state.gfxReady=ready;state.warmMaterials=activate;
 // A genuine factory entry reaches the installed context without a new import
 // or hook in main/world/assets. Its async work is tracked separately above.
 const sentinel=new THREE.MeshBasicMaterial();sentinel.name='XB9 bootstrap';
 warm.registerWarm({id:'gfx2:xb9:bootstrap',factory(){activate().catch(()=>{});return sentinel;},targets:['scene']});
 return {
  library:()=>active?library:null,
  async configureWorker(worker){const r=await worker.enableGfx();state.sourceHash=r.signature;},
  async build(worker,name,initial){
   if(initial&&!active){pending.set(name,{worker});return worker.build(name,descriptor(name,true));}
   await ready;return worker.build(name,descriptor(name));
  },
  local(name,builders){
   const raw=[];for(const B of builders)for(const [key,b] of B.bufs){const id=(B.custom.has(b.mk)?name:'kit')+':'+b.mk;
    if(selected.modules[name]?.[id]&&b.i.length){raw.push({...b,key:id,frame:B.f,nearR:B.nearR});B.bufs.delete(key);}}
   localRaw.set(name,raw);return codec.convertLandmarkBuffers(raw,descriptor(name,true)).gfx;
  },
  async localMeshes(name,meshes,initial){
   if(initial&&!active){pending.set(name,{local:true});return meshes;}
   await ready;const result=codec.convertLandmarkBuffers(localRaw.get(name)??[],descriptor(name));localRaw.delete(name);
   return [...meshes,...await hydrate({name,buffers:[],materials:[],gfx:result.gfx})];
  },
  published:record,complete:()=>ready,
 };
}
