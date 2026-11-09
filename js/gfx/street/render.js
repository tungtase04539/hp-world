// Inert COMMON composition. Placement and the game registry have separate owners.
import * as THREE from 'three';
import {buildKitMeshes,buildWireMeshes,buildDressingMeshes,updateDressingMeshes,dressingLod,dressingCamera as cameraView} from './meshes.js';
import {buildStreetSigns} from './sign_render.js';
import {buildParkedRows} from './parked_render.js';
import {buildStreetDecals} from './decal_render.js';
import {STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {itemLod,wireCellVisible,validateDressingCaps,bindDressingCosts,dressingAdmission} from './cull.js';
import {updateWireMaterial} from './wire_material.js';
// The existing XB3 boundary is lazy, and is crossed only for an injected
// renderer. Pure plan/cost imports must not initialize a material library.
const materialAPI=()=>Promise.all([import(new URL('../materials/shared.js',import.meta.url).href),import(new URL('../materials/tokens.js',import.meta.url).href)]);
import {registerWarm} from '../warmup.js';
import {budgetFor} from '../budget.js';

let serial=0;
const blank=()=>({calls:0,triangles:0,submittedTriangles:0,shadowCalls:0,shadowTriangles:0,shadowSubmittedTriangles:0,visible:0});
const sum=rows=>Object.fromEntries(Object.keys(blank()).map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
const copy=value=>JSON.parse(JSON.stringify(value));
const bytes=geometry=>Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(geometry.index?.array.byteLength??0);
const signature=camera=>JSON.stringify([camera.position?.x??camera.x,camera.position?.y??camera.y??0,camera.position?.z??camera.z,
 camera.direction?.x??null,camera.direction?.z??null,!!camera.isOrthographicCamera]);
const triangleCount=mesh=>{
 const g=mesh.geometry,total=g.index?.count??g.attributes.position.count;
 return Math.max(0,Math.min(total-g.drawRange.start,g.drawRange.count))/3*(mesh.isInstancedMesh?mesh.count:1);
};
function shadowCount(view,options){
 const n=view.shadowPasses??options.shadowPasses??0;
 if(!Number.isSafeInteger(n)||n<0)throw Error('Explicit nonnegative street shadowPasses required');
 return n;
}
function policyError(stats){
 if(stats.invalid||stats.orphaned||stats.capDisabled)throw Error('Street decal admission rejected required descriptors: '+JSON.stringify(stats));
 if(stats.missingArt)throw Error('Street decal art unavailable for '+stats.missingArt+' required descriptors');
 if(stats.poolSplits)throw Error('Street decals exceed one material pool per cell');
}

// Atlas pages retain the authored pixel size. One array layer per resident
// page lets a cell submit every sign with one material and one draw call.
export function streetSignPacking(plan){
 const profile=plan.profile,A=STREET_SIGN_SYSTEM.lettering.atlas,[long,short]=A.band_px[profile];
 const size=['T0','T1'].includes(profile)?512:A.page_px,unit=profile==='T0'?short:short/2,grid=size/unit;
 const cells=new Map(),entries=new Map(),shards=[];let pageCount=0;
 for(const sign of [...plan.signs].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
  // Nearby cells may share an array submission; ownership/costs still name
  // each sign's real cell. Bound each array to 64 source pages.
  let cell=[...cells.values()].at(-1);
  if(!cell||cell.shards.reduce((n,s)=>n+s.pages.length,0)>=60)cells.set(cells.size,cell={index:cells.size,pages:[],shards:[]});
  let shard=cell.shards.at(-1);if(!shard){shard={signs:[],pages:[]};cell.shards.push(shard);shards.push(shard);}
  // Use the exact allocation order and dimensions of createStreetSignAtlas.
  const allocate=(pages,kind)=>{
   const scale=kind==='card'&&profile!=='T0'?.5:1;
   const dims=sign.frame==='blade'?[short,long]:sign.frame==='standee'?[long/2,long]:sign.frame==='cube'?[long/2,long/2]:[long,short];
   const [w,h]=dims.map(n=>n*scale/unit);
   for(let i=0;;i++){
    pages[i]??=new Uint8Array(grid*grid);
    for(let y=0;y<=grid-h;y++)for(let x=0;x<=grid-w;x++){
     let free=true;for(let yy=y;free&&yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)if(pages[i][yy*grid+xx]){free=false;break;}
     if(!free)continue;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)pages[i][yy*grid+xx]=1;return i;
    }
   }
  };
  const trial=shard.pages.map(p=>p.slice());
  for(const kind of profile==='T0'?['card']:['near','card'])allocate(trial,kind);
  if(trial.length>4){shard={signs:[],pages:[]};cell.shards.push(shard);shards.push(shard);}
  shard.signs.push(sign);
  for(const kind of profile==='T0'?['card']:['near','card'])allocate(shard.pages,kind);
  for(const kind of profile==='T0'?['card']:['near','card'])entries.set(sign.id+'|'+kind,cell.index);
 }
 for(const c of cells.values()){c.pageCount=c.shards.reduce((n,s)=>n+s.pages.length,0);pageCount+=c.pageCount;}
 return {cells,shards,entries,size,pages:pageCount,textureBytes:pageCount*size*size*4};
}
function buildBatchedSigns(plan,options){
 const packing=streetSignPacking(plan),meshes=[],sources=[],records=new Map(),owned=[],night={value:0};
 let disposed=false,resource=null;
 const ready=Promise.resolve().then(async()=>{
  try{
   // A single owned readback canvas supports native/Offscreen atlas canvases
   // and adapters. Source shards are released as each cell is copied, so the
   // bake peak is bounded by four atlas pages rather than a city's canvases.
   const readback=document.createElement('canvas');readback.width=readback.height=packing.size;
   const reader=readback.getContext('2d',{willReadFrequently:true});
   let cpuBytes=packing.size*packing.size*4;owned.push({dispose(){readback.width=readback.height=0;}});
   const bounds=new Map();let sourceIndex=0;
   for(const [cell,c]of packing.cells){
    const rows=c.shards.flatMap(s=>s.signs),pages=[],stride=packing.size*packing.size*4;
    const data=new Uint8Array(c.pageCount*stride);let template=null;
    for(const shard of c.shards){
     const source=buildStreetSigns({...plan,signs:shard.signs},{...options,
      registerWarm:()=>()=>{},contextTarget:undefined,id:(options.id??'street')+'.source'+sourceIndex++});sources.push(source);
     await source.ready;if(disposed)throw Error('Disposed sign array');
     if(!template){
      const original=source.meshes[0].material;template=original.clone();
      // Three's Material.copy omits these hooks. Retain the real lettering
      // shader (entry mirroring and night glow) when owning the array material.
      template.onBeforeCompile=original.onBeforeCompile;
     }
     const byTexture=new Map();
     for(const sign of shard.signs){
      bounds.set(sign.id,source.bounds(sign.id));
      for(const kind of plan.profile==='T0'?['card']:['near','card']){
       const entry=source.atlas.get(sign.id,kind);if(!entry)throw Error('Missing array sign source '+sign.id);
       let layer=byTexture.get(entry.texture);
       if(layer===undefined){
        layer=pages.length;byTexture.set(entry.texture,layer);pages.push(true);
        const canvas=entry.texture.image;
        let pixels;
        if(options.readPagePixels)pixels=options.readPagePixels(canvas);
        else{reader.clearRect(0,0,packing.size,packing.size);reader.drawImage(canvas,0,0);pixels=reader.getImageData(0,0,packing.size,packing.size).data;}
        data.set(pixels,layer*stride);
       }
       records.set(sign.id+'|'+kind,{...entry,texture:null,page:c.index,layer});
      }
     }
     source.dispose();sources.pop();
    }
    const gl=options.renderer?.getContext?.(),limit=gl?.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)??256;
    if(pages.length>limit)throw Error('Street sign array exceeds device layers');
    const texture=new THREE.DataArrayTexture(data,packing.size,packing.size,pages.length);texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;owned.push(texture);cpuBytes+=data.byteLength;
    // Array uploads have flipY=false. Reverse the copied canvas rows so the
    // original atlas UV convention (bottom-left) remains exactly the same.
    const rowBytes=packing.size*4,tmp=new Uint8Array(rowBytes);
    for(let layer=0;layer<pages.length;layer++)for(let y=0;y<packing.size/2;y++){
     const a=layer*stride+y*rowBytes,b=layer*stride+(packing.size-1-y)*rowBytes;tmp.set(data.subarray(a,a+rowBytes));data.copyWithin(a,b,b+rowBytes);data.set(tmp,b);
    }
    const geometry=new THREE.BufferGeometry(),count=rows.length*6;
    for(const [key,n]of [['position',3],['normal',3],['uv',2],['streetRect',2],['streetGlow',1],['streetLayer',1]])geometry.setAttribute(key,new THREE.BufferAttribute(new Float32Array(count*n),n));
    const material=template,compile=template.onBeforeCompile;
    material.map=texture;material.onBeforeCompile=shader=>{
     compile(shader);shader.uniforms.streetNight=night;
     shader.uniforms.streetPages={value:texture};
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float streetLayer;\nvarying float vStreetLayer;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreetLayer=streetLayer;');
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform highp sampler2DArray streetPages;\nvarying float vStreetLayer;')
      .replaceAll('texture2D( map, streetUv )','texture(streetPages, vec3(streetUv, vStreetLayer))')
      .replaceAll('texture2D(map, streetUv)','texture(streetPages, vec3(streetUv, vStreetLayer))');
    };
    material.customProgramCacheKey=()=> 'street-owned-lettering/2/array/1';
    const mesh=new THREE.Mesh(geometry,material);mesh.name='street-sign-arrays-'+c.index;mesh.frustumCulled=false;mesh.receiveShadow=false;
    mesh.userData={gfxSys:'street',gfx2:true,dyn:true,noCull:true,streetCast:false};meshes.push(mesh);
   }
   api.bounds=id=>bounds.get(id);
   resource={textureBytes:packing.textureBytes,cpuBytes,canvasCount:1,pages:packing.pages,arrayTextures:meshes.length,bufferBytes:meshes.reduce((n,m)=>n+bytes(m.geometry),0)};
   for(const source of sources)source.dispose();sources.length=0;
   // Keep immutable entry rectangles/layers, release the source canvas textures.
   for(const [id,entry]of records)records.set(id,{...entry,texture:null});
   return api;
  }catch(error){api.dispose();throw error;}
 });ready.catch(()=>{});
 const api={meshes,ready,atlas:{get:(id,kind)=>records.get(id+'|'+kind)},bounds:()=>null,
  update(camera,view){if(view.night!==undefined)night.value=view.night;},
  frameStats:()=>({...resource,planned:plan.signs.length,readyIds:resource?plan.signs.length:0,canvases:resource?.canvasCount??0,warmRegistrations:0}),
  dispose(){if(disposed)return;disposed=true;for(const source of sources)source.dispose();sources.length=0;
   for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}for(const texture of owned)texture.dispose();owned.length=0;meshes.length=0;records.clear();}};
 return api;
}

function selectedSign(local,sign,camera,profile){
 const bounds=local.children.signs.bounds(sign.id),box=new THREE.Box3(new THREE.Vector3(...bounds.min),new THREE.Vector3(...bounds.max));
 const lod=dressingLod({bounds:box},camera,profile);if(lod<0)return null;
 const kind=lod===0&&!['T0','T1'].includes(profile)?'near':'card',entry=local.children.signs.atlas.get(sign.id,kind);
 if(!entry)throw Error('Sign cost before actual atlas readiness '+sign.id);
 return {sign,kind,entry};
}

// The real lettering factory owns atlas/material/font work. Composition packs
// its published buffers with the shared full-bounds and low-profile policies.
function updateSignRanges(local,camera,profile){
 const child=local.children.signs;if(!child)return;
 const groups=new Map();local.signSelection=[];
 for(const sign of local.signPlan.signs){
  const selected=selectedSign(local,sign,camera,profile);if(!selected)continue;
  const rows=groups.get(selected.entry.page)??[];rows.push(selected);groups.set(selected.entry.page,rows);local.signSelection.push(selected);
 }
 for(const mesh of child.meshes){
  const page=Number(mesh.name.slice(mesh.name.lastIndexOf('-')+1)),rows=groups.get(page)??[],g=mesh.geometry;
  const position=g.attributes.position,normal=g.attributes.normal,uv=g.attributes.uv,rect=g.attributes.streetRect,glow=g.attributes.streetGlow;
  const layer=g.attributes.streetLayer;
  if(!position||!normal||!uv||!rect||!glow)throw Error('Unsupported lettering buffer ABI');
  let vertex=0;
  for(const {sign,entry}of rows){
   const [w,h]=sign.size,yaw=sign.pose.yaw+(sign.blade?Math.PI/2:0),c=Math.cos(yaw),s=Math.sin(yaw),[u0,v0,u1,v1]=entry.uv;
   const points=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>[sign.pose.x+c*x+s*.002,sign.pose.y+y,sign.pose.z-s*x+c*.002]);
   const uvs=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],lit=sign.lit&&(['lightbox','cube'].includes(sign.frame)||(sign.frame==='blade'&&sign.substrate==='xd3_t_sign_acrylic'));
   for(const i of [0,1,2,0,2,3]){
    position.setXYZ(vertex,...points[i]);normal.setXYZ(vertex,Math.sin(yaw),0,Math.cos(yaw));uv.setXY(vertex,...uvs[i]);rect.setXY(vertex,u0,u1);glow.setX(vertex,lit?1:0);layer?.setX(vertex,entry.layer??0);vertex++;
   }
  }
  for(const attribute of [position,normal,uv,rect,glow,layer].filter(Boolean))attribute.needsUpdate=true;
  g.setDrawRange(0,vertex);mesh.visible=vertex>0;
 }
}

function kitActiveTriangles(mesh){
 const g=mesh.geometry,index=g.index,k=g.attributes.aKit,opt=g.attributes.aOpt,end=Math.min(index.count,g.drawRange.start+g.drawRange.count);
 const enabled=i=>{const gate=k.getY(i);if(!gate)return true;const on=(Math.floor(opt.getX(i)/2**(Math.abs(gate)-1))%2)===1;return gate>0?on:!on;};
 let total=0;for(let i=g.drawRange.start;i<end;i+=3)if([index.getX(i),index.getX(i+1),index.getX(i+2)].every(enabled))total++;return total;
}

export function buildStreetVisuals(plan,options={}){
 const profile=options.profile??plan?.profile;
 if(!plan||plan.profile!==profile||!STREET_RULES.caps.instances[profile])throw Error('Street profile must match finished plan');
 validateDressingCaps(plan);
 const id=options.id??'street.visuals.'+(++serial),meshes=[],renderer=options.renderer,warm=options.registerWarm??registerWarm;
 const target=options.contextTarget??renderer?.domElement,mounts=new Map();
 let disposed=false,lost=false,generation=0,current=null,work,cancelWork,lastCamera=null,lastView={},last=null,failure=null;
 const childrenTarget={addEventListener(){},removeEventListener(){}};
 function listen(){target?.addEventListener('webglcontextlost',contextLost);target?.addEventListener('webglcontextrestored',onRestored);}
 function unlisten(){target?.removeEventListener('webglcontextlost',contextLost);target?.removeEventListener('webglcontextrestored',onRestored);}
 // Child lifecycle is governed by this owner. Methods retain their real WebGL
 // renderer receiver; events cannot restart a disposed child on restore.
 const childRenderer=renderer?new Proxy(renderer,{get(object,key){if(key==='domElement')return childrenTarget;const value=Reflect.get(object,key,object);return typeof value==='function'?value.bind(object):value;},
  set(object,key,value){return Reflect.set(object,key,value,object);}}):undefined;
 const legacyPlan={...plan,items:(plan.items??[]).filter(row=>(row.pass??(['pole','lamp','attachment','meter'].includes(row.kind)?1:7))<=2),wires:plan.wires??[]};

 function collect(local){
  return [...local.kit.batches.map(b=>({kind:'legacy',mesh:b.mesh})),...local.wires.map(b=>({kind:'wire',mesh:b.mesh})),
   ...local.dressing.batches.map(b=>({kind:'dressing',mesh:b.mesh})),
   ...Object.entries(local.children).flatMap(([kind,child])=>child.meshes.map(mesh=>({kind,mesh})))];
 }
 function cleanup(local,remember=false){
  if(!local||local.closed)return;local.closed=true;
  if(remember)for(const {kind,mesh}of collect(local))if(mesh.parent)mounts.set(kind+'|'+mesh.name,mesh.parent);
  local.unbind?.();for(const off of local.warm.splice(0))off();
  for(const child of Object.values(local.children))child.dispose();
  for(const batch of [...local.kit.batches,...local.wires,...local.dressing.batches]){
   batch.mesh.removeFromParent();batch.mesh.geometry.dispose();batch.mesh.dispose?.();
  }
  for(const material of local.ownedMaterials)material.dispose();local.ownedMaterials.length=0;
  if(local.lease)local.library.release(local.lease);local.lease=null;
  if(current===local){current=null;meshes.length=0;last=null;}
 }
 function registerVariants(local){
  let number=0;
  const register=entry=>{const off=warm(entry);if(typeof off!=='function')throw Error('Street warm registration requires a disposer');local.warm.push(off);};
  for(const {mesh}of collect(local)){
   if(Array.isArray(mesh.material))throw Error('Street batch must have one material');
   register({id:id+'.'+local.generation+'.lit.'+(number++),material:mesh.material,object:mesh,profiles:[profile]});
   if(mesh.castShadow){
    if(!mesh.customDepthMaterial||!mesh.customDistanceMaterial)throw Error('Missing actual street depth/distance variant '+mesh.name);
    register({id:id+'.'+local.generation+'.depth.'+number,material:mesh.customDepthMaterial,object:mesh,profiles:[profile]});
    register({id:id+'.'+local.generation+'.distance.'+number,material:mesh.customDistanceMaterial,object:mesh,profiles:[profile]});
   }
  }
 }
 function parkedDistance(local){
  const patched=new Map();
  for(const mesh of local.children.bikes?.meshes??[])if(mesh.castShadow){
   const depth=mesh.customDepthMaterial;if(!depth)throw Error('Parked shadow lacks kit gate depth');
   let distance=patched.get(depth);
   if(!distance){
    distance=new THREE.MeshDistanceMaterial();distance.defines={...depth.defines};
    distance.onBeforeCompile=depth.onBeforeCompile;distance.customProgramCacheKey=()=>depth.customProgramCacheKey()+'|street-point-distance/1';
    local.ownedMaterials.push(distance);patched.set(depth,distance);
   }
   mesh.customDistanceMaterial=distance;
  }
 }
 function init(){
  const token=++generation,local={generation:token,kit:{batches:[],costs:{}},wires:[],dressing:{batches:[],records:[]},children:{},warm:[],ownedMaterials:[],closed:false,library:null,lease:null,unbind:null};
  current=local;failure=null;let cancel;
  const cancelled=new Promise((_,reject)=>{cancel=reject;});cancelled.catch(()=>{});cancelWork=cancel;
  const stale=()=>disposed||lost||token!==generation||local.closed;
  const build=(async()=>{
   try{
    if(renderer){
     const [shared,tokens]=await materialAPI();local.createTokens=tokens.createTokens;
     local.library=await (options.library??shared.sharedMaterialLibrary({...options.materialOptions,renderer,profile}));
     await local.library.ready;
     if(local.library.profile!==profile)throw Error('Shared street library profile mismatch');
    }else if(options.library)throw Error('Inject a renderer with the shared library');
    if(stale())throw Error('Stale street readiness');
    local.kit=buildKitMeshes(legacyPlan);local.wires=buildWireMeshes(legacyPlan);local.dressing=buildDressingMeshes(plan);local.night=0;local.emitMaterials=[];
    // One clone per material role and owner keeps distinct night values across
    // sibling renderers. WebGLRenderer may reuse uniforms for consecutive
    // meshes with the same material, so an onBeforeRender property write alone
    // is insufficient. The cached source and its program key stay untouched.
    const emitClones=new Map();
    for(const batch of [...local.kit.batches,...local.dressing.batches])if(batch.key==='emit'){
     const base=batch.mesh.material;let material=emitClones.get(base);
     if(!material){material=base.clone();material.onBeforeCompile=base.onBeforeCompile;material.customProgramCacheKey=base.customProgramCacheKey;
      material.emissiveIntensity=0;emitClones.set(base,material);local.emitMaterials.push(material);local.ownedMaterials.push(material);}
     batch.mesh.material=material;
    }
    if(plan.signs?.length){
     const actualFaces=new Set((plan.facades??[]).filter(r=>r.renderRole==='sign-face').map(r=>r.id));
     local.signPlan={...plan,signs:plan.signs.map(s=>s.blade&&actualFaces.has(s.id)?Object.freeze({...s,pose:Object.freeze({...s.pose,yaw:s.pose.yaw-Math.PI/2})}):s)};
     local.children.signs=buildBatchedSigns(local.signPlan,{...options.signs,renderer:childRenderer,profile,registerWarm:warm,contextTarget:childrenTarget,id:id+'.'+token+'.signs'});
    }
    if(plan.bikes?.length||plan.bikeRows?.length)local.children.bikes=buildParkedRows(plan,{...options.bikes,renderer:childRenderer,profile,
     castShadow:options.castShadow===true&&!['T0','T1'].includes(profile),shadowPasses:shadowCount({},options)});
    if(plan.decals?.length){
     if(!local.library||!renderer)throw Error('Street decals require the injected shared library and renderer');
     const tokens=options.tokens??local.createTokens(local.library.catalog);
     local.children.decals=buildStreetDecals(plan,{...options.decals,library:local.library,tokens,renderer:childRenderer,profile,texManifest:options.texManifest});
    }
    await Promise.all(Object.values(local.children).map(child=>child.ready));
    if(stale())throw Error('Stale street readiness');
    if(local.children.decals)policyError(local.children.decals.frameStats());
    // Submission is controlled by the same explicit bounds test as costs,
    // rather than an additional implicit sphere test inside WebGLRenderer.
    for(const mesh of local.children.decals?.meshes??[]){mesh.frustumCulled=false;mesh.userData.noCull=true;mesh.userData.dyn=true;}
    parkedDistance(local);registerVariants(local);
    if(!resourceStats(local).fits)throw Error('Street dressing resident resources exceed whole-profile budget');
    if(stale())throw Error('Stale street readiness');
    local.unbind=bindDressingCosts(plan,{measure:measure});local.ready=true;
    for(const {kind,mesh}of collect(local)){meshes.push(mesh);mounts.get(kind+'|'+mesh.name)?.add(mesh);}
    if(lastCamera)update(lastCamera,lastView);
    else for(const mesh of meshes)mesh.visible=false;
    return api;
   }catch(error){if(token===generation&&!disposed&&!lost){failure={message:error.message,phase:'ready'};unlisten();}cleanup(local);throw error;}
  })();build.catch(()=>{});work=Promise.race([build,cancelled]);work.catch(()=>{});return work;
 }
 function updateLegacy(local,camera){
  const matrix=new THREE.Matrix4(),axis=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),s=new THREE.Vector3(1,1,1),position=new THREE.Vector3();
  for(const b of local.kit.batches){b.mesh.count=0;b.activeTriangles=0;}
  for(const item of legacyPlan.items){
   const lod=itemLod(item,camera,profile);if(lod<0)continue;
   matrix.compose(position.set(item.x,item.y,item.z),q.setFromAxisAngle(axis,item.yaw),s);
   for(const b of local.kit.batches)if(b.lod===lod&&b.variants.has(item.item)){
    const index=b.mesh.count++;b.mesh.setMatrixAt(index,matrix);b.mesh.geometry.attributes.aVariant.setX(index,b.variants.get(item.item));
    b.activeTriangles+=local.kit.costs[item.item][lod][b.key];
   }
  }
  for(const b of local.kit.batches){b.mesh.visible=b.mesh.count>0;b.mesh.instanceMatrix.needsUpdate=true;b.mesh.geometry.attributes.aVariant.needsUpdate=true;}
  for(const b of local.wires)b.mesh.visible=wireCellVisible(b.cell,camera,profile,b.bounds);
 }
 function measure(view=lastView){
  const local=current;if(!local?.ready||local.closed||lost||disposed)throw Error('Await live buildStreetVisuals.ready before dressingCosts');
  const supplied=view.camera??view,camera=supplied?.position||Number.isFinite(supplied?.x)?cameraView(supplied,view):lastCamera&&cameraView(lastCamera,lastView);
  if(!camera)throw Error('Update the composed renderer for this view before measuring');
  if(local.children.bikes&&signature(camera)!==local.signature)throw Error('Update the composed renderer for this bike LOD view before measuring');
  const shadowPasses=shadowCount(view,options),perPass=Object.fromEntries([1,2,3,4,5,6,7,8].map(p=>[p,blank()]));
  const groups=new Map(),cells=new Map(),visible={};
  const group=(key,cell,pass,tri,active,cast,n=1)=>{
   let row=groups.get(key);if(!row){row={...blank(),cells:new Map(),passes:new Set()};groups.set(key,row);}
   row.passes.add(pass);row.triangles+=active;row.submittedTriangles+=tri;row.visible+=n;
   const p=perPass[pass];p.triangles+=active;p.submittedTriangles+=tri;p.visible+=n;
   if(cast){row.shadowTriangles+=active*shadowPasses;row.shadowSubmittedTriangles+=tri*shadowPasses;p.shadowTriangles+=active*shadowPasses;p.shadowSubmittedTriangles+=tri*shadowPasses;row.cast=true;}
   if(cell){
    const contribution=row.cells.get(cell)??{...blank(),passes:new Set()};contribution.passes.add(pass);
    contribution.triangles+=active;contribution.submittedTriangles+=tri;contribution.visible+=n;
    if(cast){contribution.shadowTriangles+=active*shadowPasses;contribution.shadowSubmittedTriangles+=tri*shadowPasses;}
    row.cells.set(cell,contribution);
   }
  };
  for(const item of legacyPlan.items){const lod=itemLod(item,camera,profile);if(lod>=0)perPass[1].visible++;}
  for(const b of local.kit.batches){
   const items=legacyPlan.items.filter(item=>itemLod(item,camera,profile)===b.lod&&b.variants.has(item.item));if(!items.length)continue;
   for(const item of items){
    const cell=item.cell??Math.floor(item.x/300)+':'+Math.floor(item.z/300);
    group('legacy|'+b.key+'|'+b.lod,cell,1,local.kit.costs.variants[b.lod][b.key],local.kit.costs[item.item][b.lod][b.key],b.mesh.castShadow,0);
   }
  }
  for(const b of local.wires)if(wireCellVisible(b.cell,camera,profile,b.bounds))group('wires|'+b.cell,b.cell,2,b.triangles,b.triangles,false,0);
  for(const record of local.dressing.records){const lod=dressingLod(record,camera,profile);if(lod>=0)visible[record.row.id]=lod;}
  for(const batch of local.dressing.batches)for(const range of batch.ranges)if(visible[range.record.row.id]===range.lod){
   group('dressing|'+batch.cell+'|'+batch.key+'|'+Number(batch.cast),batch.cell,range.record.pass,range.triangles,range.triangles,batch.cast,0);
  }
  for(const record of local.dressing.records)if(visible[record.row.id]!==undefined)perPass[record.pass].visible++;
  if(local.children.signs)for(const sign of local.signPlan.signs){
   const selected=selectedSign(local,sign,camera,profile);if(!selected)continue;
   group('signs|'+selected.entry.page,sign.cell,3,2,2,false);visible[sign.id]=selected.kind;
  }
  if(local.children.bikes){
   const stats=local.children.bikes.frameStats();
   const casting=local.children.bikes.meshes.filter(m=>m.visible&&m.castShadow);
   perPass[6]={calls:stats.calls,triangles:stats.activeTriangles,submittedTriangles:stats.submittedTriangles,
    shadowCalls:casting.length*shadowPasses,shadowTriangles:casting.reduce((n,m)=>n+kitActiveTriangles(m),0)*shadowPasses,
    shadowSubmittedTriangles:casting.reduce((n,m)=>n+triangleCount(m),0)*shadowPasses,
    visible:Object.values(stats.visible).reduce((n,rows)=>n+rows.length,0)};
   for(const c of stats.cells)if(c.calls){
    const shadows=casting.filter(m=>m.userData.cell===c.cell);
    cells.set(c.cell,{...blank(),cell:c.cell,calls:c.calls,bikeCalls:c.calls,kitCalls:0,decalCalls:0,triangles:c.activeTriangles,submittedTriangles:c.submittedTriangles,
     shadowCalls:shadows.length*shadowPasses,shadowTriangles:shadows.reduce((n,m)=>n+kitActiveTriangles(m),0)*shadowPasses,
     shadowSubmittedTriangles:shadows.reduce((n,m)=>n+triangleCount(m),0)*shadowPasses});
   }
  }
  if(local.children.decals){
   for(const mesh of local.children.decals.meshes){
    const b=mesh.userData.streetBounds,r=STREET_RULES.caps.lod_radius_m[profile][2],p=camera.position;
    const dx=Math.max(b[0]-p.x,0,p.x-b[3]),dz=Math.max(b[2]-p.z,0,p.z-b[5]);
    if(!camera.isOrthographicCamera&&dx*dx+dz*dz>=r*r)continue;
    if(camera.intersectsBox&&!camera.intersectsBox(mesh.boundingBox))continue;
    group('decal|'+mesh.name,mesh.userData.cell,8,mesh.count*2,mesh.count*2,false,mesh.count);
   }
  }
  for(const g of groups.values()){
   g.calls=1;g.shadowCalls=g.cast?shadowPasses:0;
   for(const pass of g.passes){perPass[pass].calls++;if(g.cast)perPass[pass].shadowCalls+=shadowPasses;}
   for(const [cell,part]of g.cells){
    const c=cells.get(cell)??{...blank(),cell,bikeCalls:0,kitCalls:0,decalCalls:0};
    c.calls++;c.triangles+=part.triangles;c.submittedTriangles+=part.submittedTriangles;c.shadowCalls+=g.shadowCalls;c.shadowTriangles+=part.shadowTriangles;c.shadowSubmittedTriangles+=part.shadowSubmittedTriangles;
    if(part.passes.has(8))c.decalCalls++;else c.kitCalls++;cells.set(cell,c);
   }
  }
  const street=sum([...groups.values(),perPass[6]]),session2=sum([...groups.values()].filter(g=>![...g.passes].some(p=>p<=2)).concat(perPass[6]));
  // Visibility counts represent identities, rather than one count per material.
  street.visible=Object.values(perPass).reduce((n,p)=>n+p.visible,0);session2.visible=Object.entries(perPass).filter(([p])=>+p>2).reduce((n,[,v])=>n+v.visible,0);
  const budget=dressingAdmission(profile,session2,street,view),cellRows=[...cells.values()].sort((a,b)=>a.cell.localeCompare(b.cell));
  const cellChecks=cellRows.map(c=>({cell:c.cell,kitCalls:c.kitCalls,bikeCalls:c.bikeCalls,decalCalls:c.decalCalls,
   ok:c.kitCalls<=13&&c.bikeCalls<=2&&c.decalCalls<=1}));
  budget.ok&&=cellChecks.every(c=>c.ok);budget.cellChecks=cellChecks;
  const signResources=local.children.signs?.frameStats(),bikeResources=local.children.bikes?.frameStats().resources;
  const bikeGeometryBytes=(local.children.bikes?.meshes??[]).reduce((n,m)=>n+bytes(m.geometry),0);
  for(const p of Object.values(perPass))Object.assign(p,{textureBytes:0,canvases:0,renderTargets:0});
  Object.assign(perPass[3],{textureBytes:signResources?.textureBytes??0,canvases:signResources?.canvasCount??0,
   canvasAndPixelBackingBytes:signResources?.cpuBytes??0});
  Object.assign(perPass[6],{textureBytes:bikeResources?(bikeResources.gpuBytes-bikeGeometryBytes):0,renderTargets:bikeResources?.renderTargets??0,
   cpuBackingBytes:bikeResources?.cpuBytes??0,bakePeakBytes:bikeResources?.bakePeakBytes??0});
  Object.assign(perPass[8],{leaseSlots:local.children.decals?.frameStats().leaseSlots??0,
   sharedLibraryTextureBytes:local.library?.stats?.().allocated??null});
  return {profile,...session2,callsTotal:session2.calls+session2.shadowCalls,trianglesPipeline:session2.submittedTriangles+session2.shadowSubmittedTriangles,
   perPass,visible,street,cells:cellRows,budget,complete:true};
 }
 function update(camera,view={}){
  if(disposed||lost)return;lastCamera=camera;lastView=view;
  const local=current;if(!local?.ready)return;
  try{
   const V=cameraView(camera,view),n=shadowCount(view,options);
   if(view.night!==undefined){if(!Number.isFinite(view.night))throw Error('Nonfinite street night');local.night=Math.max(0,Math.min(1,view.night));}
   for(const material of local.emitMaterials)material.emissiveIntensity=local.night;
   updateLegacy(local,V);updateDressingMeshes(local.dressing,V,profile);
   for(const child of Object.values(local.children))child.update(V,{...view,intersectsBox:V.intersectsBox,shadowPasses:n});
   updateSignRanges(local,V,profile);
   if(renderer)updateWireMaterial(profile,camera,renderer.domElement?.height??360);
   local.signature=signature(V);last=measure({...view,camera:V,shadowPasses:n});
   if(!last.budget.ok)throw Error('Street dressing view exceeds literal budget: '+JSON.stringify(last.budget));
   const resources=resourceStats(local);
   if(!resources.fits)throw Error('Street dressing resident resources exceed whole-profile budget');
  }catch(error){failure={message:error.message,phase:'update',costs:last};unlisten();cleanup(local);throw error;}
 }
 function resourceStats(local=current){
  const owned=local&&!local.closed?collect(local):[],geometryBytes=owned.reduce((n,{mesh})=>n+bytes(mesh.geometry)+(mesh.instanceMatrix?.array.byteLength??0),0);
  const sign=local?.children.signs?.frameStats(),bike=local?.children.bikes?.frameStats(),decal=local?.children.decals?.frameStats();
  const bikeGeometryBytes=bike?local.children.bikes.meshes.reduce((n,m)=>n+bytes(m.geometry),0):0;
  const textureBytes=(sign?.textureBytes??0)+(bike?.resources.gpuBytes??0)-bikeGeometryBytes;
  const cpuBackingBytes=geometryBytes+(sign?.cpuBytes??0)+(bike?.resources.cpuBytes??0)-bikeGeometryBytes;
  const rangeMetadataRows=local?.dressing.batches.reduce((n,b)=>n+b.ranges.length,0)??0;
  const shared=local?.library?.stats?.()??null,limit=budgetFor(profile).gfx2TexMiB*1048576,sharedBytes=shared?.allocated??0;
  const textures=owned.reduce((set,{mesh})=>{if(mesh.material.map)set.add(mesh.material.map);return set;},new Set());
  return {geometryBytes,textureBytes,cpuBackingBytes,sharedTextureBytes:sharedBytes,sharedCpuBackingBytes:shared?.cpuRetainedBytes??0,
   rangeMetadataRows,gpuBytes:geometryBytes+textureBytes,limitBytes:limit,fits:textureBytes+sharedBytes<=limit&&cpuBackingBytes+(shared?.cpuRetainedBytes??0)<=limit,
   textures:textures.size+(bike?.resources.textures??0),canvases:sign?.canvasCount??0,renderTargets:bike?.resources.renderTargets??0,
   warmRegistrations:(local?.warm.length??0)+(sign?.warmRegistrations??0)+(bike?.resources.warmRegistrations??0),leaseSlots:(local?.lease?.slots.length??0)+(decal?.leaseSlots??0),
   bakePeakBytes:bike?.resources.bakePeakBytes??0};
 }
 function frameStats(){
  const costs=last??{profile,...blank(),callsTotal:0,trianglesPipeline:0,perPass:Object.fromEntries([1,2,3,4,5,6,7,8].map(p=>[p,blank()])),street:blank(),cells:[],budget:null,complete:false};
  const signStats=current?.children.signs?.frameStats();
  if(signStats&&current.signSelection){
   signStats.near=current.signSelection.filter(s=>s.kind==='near').length;signStats.cards=current.signSelection.filter(s=>s.kind==='card').length;
  }
  return copy({...costs,resources:resourceStats(),ready:!!current?.ready,disposed,contextLost:lost,failure,
   diagnostics:{signs:signStats??null,bikes:current?.children.bikes?.frameStats()??null,decals:current?.children.decals?.frameStats()??null}});
 }
 function contextLost(event){event?.preventDefault?.();if(disposed||lost)return;lost=true;generation++;cancelWork?.(Error('Street context lost'));cleanup(current,true);}
 function restore(){
  if(disposed)return Promise.reject(Error('Street renderer disposed'));
  if(!lost)contextLost();lost=false;listen();return init();
 }
 const onRestored=()=>{restore().catch(()=>{});};
 function dispose(){if(disposed)return;disposed=true;generation++;cancelWork?.(Error('Street renderer disposed'));cleanup(current);mounts.clear();
  unlisten();}
 const api={meshes,get ready(){return work;},update,frameStats,dispose,contextLost,restore,get library(){return current?.library??null;}};
 listen();
 init();return api;
}
