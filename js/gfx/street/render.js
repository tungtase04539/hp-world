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

// Fourteen existing atlas pages share one geometry/material submission. Textures
// keep their authored resolution; 14 samplers leave two of WebGL2's minimum
// 16 units free. Lettering receives no shadow/environment maps.
const SIGN_PAGE_BATCH=14;
export const streetSignBatch = page => Math.floor(page / SIGN_PAGE_BATCH);
export function streetSignChunks(signs,profile){
 const A=STREET_SIGN_SYSTEM.lettering.atlas,[long,short]=A.band_px[profile],size=['T0','T1'].includes(profile)?512:A.page_px;
 const unit=profile==='T0'?short:short/2,grid=size/unit,chunks=[],entries=new Map();let pages=[],rows=[],offset=0;
 const put=(bins,w,h)=>{
  for(let i=0;i<4;i++){
   bins[i]??=new Uint8Array(grid*grid);
   for(let y=0;y<=grid-h;y++)for(let x=0;x<=grid-w;x++){
    let free=true;for(let yy=y;free&&yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)if(bins[i][yy*grid+xx]){free=false;break;}
    if(!free)continue;
    for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)bins[i][yy*grid+xx]=1;
    return i;
   }
  }return -1;
 };
 const flush=()=>{if(rows.length){chunks.push({signs:rows,offset,pages:pages.length});offset+=pages.length;rows=[];pages=[];}};
 for(const sign of [...signs].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
  const dims=sign.frame==='blade'?[short,long]:sign.frame==='standee'?[long/2,long]:sign.frame==='cube'?[long/2,long/2]:[long,short];
  const kinds=profile==='T0'?['card']:['near','card'];
  const trySign=()=>{const trial=pages.map(p=>p.slice()),slots=kinds.map(kind=>{const s=kind==='card'&&profile!=='T0'?.5:1;return put(trial,dims[0]*s/unit,dims[1]*s/unit);});return {trial,slots};};
  let next=trySign();if(next.slots.includes(-1)){flush();next=trySign();}
  if(next.slots.includes(-1))throw Error('Sign cannot fit bounded atlas '+sign.id);
  pages=next.trial;rows.push(sign);kinds.forEach((k,i)=>entries.set(sign.id+'|'+k,offset+next.slots[i]));
 }
 flush();return {chunks,entries,pages:offset,textureBytes:offset*size*size*4};
}
export function buildBatchedStreetSigns(plan,options={}){
 const layout=streetSignChunks(plan.signs,plan.profile),children=[],meshes=[],owned=[],byId=new Map(),night={value:0};
 const prefix=options.id??'street.batched.'+(++serial);let disposed=false;
 // Each factory retains its four-page admission; the composition budget below
 // includes every child, source buffer and combined buffer.
 try{for(const [i,chunk]of layout.chunks.entries()){
  const child=buildStreetSigns({...plan,signs:chunk.signs},{...options,id:prefix+'.atlas'+i});children.push(child);
  for(const s of chunk.signs)byId.set(s.id,{child,offset:chunk.offset});
 }}catch(e){for(const c of children)c.dispose();throw e;}
 function dispose(){if(disposed)return;disposed=true;for(const m of owned){m.removeFromParent();m.geometry.dispose();m.material.dispose();}for(const c of children)c.dispose();meshes.length=0;}
 const ready=Promise.all(children.map(c=>c.ready)).then(()=>{
  if(disposed)throw Error('Stale batched signs');
  const pages=[];for(let i=0;i<children.length;i++)for(const m of children[i].meshes){const page=layout.chunks[i].offset+Number(m.name.split('-').at(-1));pages[page]=m;}
  for(let start=0;start<pages.length;start+=SIGN_PAGE_BATCH){
   const sources=pages.slice(start,start+SIGN_PAGE_BATCH);if(sources.some(m=>!m))throw Error('Missing sign atlas page');
   const capacity=sources.reduce((n,m)=>n+m.geometry.attributes.position.count,0),g=new THREE.BufferGeometry();
   for(const [name,a]of Object.entries(sources[0].geometry.attributes))g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(capacity*a.itemSize),a.itemSize));
   g.setAttribute('streetPage',new THREE.BufferAttribute(new Float32Array(capacity),1));
   const m=new THREE.MeshLambertMaterial({map:sources[0].material.map,side:THREE.DoubleSide,color:0xffffff});
   m.customProgramCacheKey=()=> 'street-owned-lettering/batch14-v1';
   m.onBeforeCompile=shader=>{
    shader.uniforms.streetNight=night;for(let i=1;i<SIGN_PAGE_BATCH;i++)shader.uniforms['streetMap'+i]={value:(sources[i]??sources[0]).material.map};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float streetGlow; attribute vec2 streetRect; attribute float streetPage; varying float vStreetGlow; varying vec2 vStreetRect; varying float vStreetPage;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreetGlow=streetGlow; vStreetRect=streetRect; vStreetPage=streetPage;');
    const samplers=Array.from({length:SIGN_PAGE_BATCH-1},(_,i)=>'uniform sampler2D streetMap'+(i+1)+';').join('\n');
    const branches=Array.from({length:SIGN_PAGE_BATCH-1},(_,i)=>`if(vStreetPage < ${i+1}.5) return texture2D(streetMap${i+1},p);`).join('\n');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float streetNight; varying float vStreetGlow; varying vec2 vStreetRect; varying float vStreetPage;')
     .replace('#include <map_pars_fragment>','#include <map_pars_fragment>\n'+samplers+'\nvec4 streetRead(vec2 p){if(vStreetPage<0.5)return texture2D(map,p);'+branches+'return texture2D(map,p);}')
     .replace('#include <map_fragment>','vec2 streetUv=vMapUv; if(!gl_FrontFacing)streetUv.x=vStreetRect.x+vStreetRect.y-streetUv.x; vec4 streetInk=streetRead(streetUv); diffuseColor *= streetInk;')
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += streetInk.rgb*vStreetGlow*streetNight;');
   };
   const mesh=new THREE.Mesh(g,m);mesh.name='street-sign-faces-'+streetSignBatch(start);mesh.frustumCulled=false;mesh.userData={...sources[0].userData};mesh.visible=false;g.setDrawRange(0,0);meshes.push(mesh);owned.push(mesh);
  }
  return api;
 }).catch(e=>{dispose();throw e;});ready.catch(()=>{});
 const api={meshes,ready,atlas:{get(id,kind){const owner=byId.get(id),entry=owner?.child.atlas.get(id,kind);return entry?{...entry,page:entry.page+owner.offset}:null;}},
  bounds:id=>byId.get(id)?.child.bounds(id),coverage:()=>children.flatMap(c=>c.coverage()),
  update(camera,view={}){if(view.night!==undefined)night.value=view.night;for(const c of children)c.update(camera,view);},
  frameStats(){const rows=children.map(c=>c.frameStats()),out={};for(const row of rows)for(const [k,v]of Object.entries(row))if(typeof v==='number')out[k]=(out[k]??0)+v;
   const buffers=owned.reduce((n,m)=>n+bytes(m.geometry),0);out.sourceBufferBytes=out.bufferBytes??0;out.bufferBytes=(out.bufferBytes??0)+buffers;
   out.cpuBackingBytes=(out.cpuBackingBytes??0)+buffers;out.gpuBytes=(out.gpuBytes??0)+buffers;out.callsMain=meshes.filter(m=>m.visible).length;return out;},dispose};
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
  const rows=groups.get(streetSignBatch(selected.entry.page))??[];rows.push(selected);groups.set(streetSignBatch(selected.entry.page),rows);local.signSelection.push(selected);
 }
 for(const mesh of child.meshes){
  const page=Number(mesh.name.slice(mesh.name.lastIndexOf('-')+1)),rows=groups.get(page)??[],g=mesh.geometry;
  const position=g.attributes.position,normal=g.attributes.normal,uv=g.attributes.uv,rect=g.attributes.streetRect,glow=g.attributes.streetGlow,layer=g.attributes.streetPage;
  if(!position||!normal||!uv||!rect||!glow)throw Error('Unsupported lettering buffer ABI');
  let vertex=0;
  for(const {sign,entry}of rows){
   const [w,h]=sign.size,yaw=sign.pose.yaw+(sign.blade?Math.PI/2:0),c=Math.cos(yaw),s=Math.sin(yaw),[u0,v0,u1,v1]=entry.uv;
   const points=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>[sign.pose.x+c*x+s*.002,sign.pose.y+y,sign.pose.z-s*x+c*.002]);
   const uvs=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],lit=sign.lit&&(['lightbox','cube'].includes(sign.frame)||(sign.frame==='blade'&&sign.substrate==='xd3_t_sign_acrylic'));
   for(const i of [0,1,2,0,2,3]){
    position.setXYZ(vertex,...points[i]);normal.setXYZ(vertex,Math.sin(yaw),0,Math.cos(yaw));uv.setXY(vertex,...uvs[i]);rect.setXY(vertex,u0,u1);glow.setX(vertex,lit?1:0);layer.setX(vertex,entry.page%SIGN_PAGE_BATCH);vertex++;
   }
  }
  for(const attribute of [position,normal,uv,rect,glow,layer])attribute.needsUpdate=true;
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
     local.children.signs=buildBatchedStreetSigns(local.signPlan,{...options.signs,renderer:childRenderer,profile,registerWarm:warm,contextTarget:childrenTarget,id:id+'.'+token+'.signs'});
    }
    if(plan.bikes?.length||plan.bikeRows?.length)local.children.bikes=buildParkedRows(plan,{...options.bikes,renderer:childRenderer,profile,
     castShadow:options.castShadow===true&&!['T0','T1'].includes(profile),shadowPasses:shadowCount({},options)});
    if(plan.decals?.length){
     if(!local.library||!renderer)throw Error('Street decals require the injected shared library and renderer');
     const tokens=options.tokens??local.createTokens(local.library.catalog);
     local.children.decals=buildStreetDecals(plan,{...options.decals,library:local.library,tokens,renderer:childRenderer,profile,texManifest:options.texManifest});
    }
    await Promise.all(Object.values(local.children).map(child=>child.ready));
    local.childrenReady=true;
    if(stale())throw Error('Stale street readiness');
    if(local.children.decals)policyError(local.children.decals.frameStats());
    // Submission is controlled by the same explicit bounds test as costs,
    // rather than an additional implicit sphere test inside WebGLRenderer.
    for(const mesh of local.children.decals?.meshes??[]){mesh.frustumCulled=false;mesh.userData.noCull=true;mesh.userData.dyn=true;}
    parkedDistance(local);registerVariants(local);
    const resources=resourceStats(local);if(!resources.fits)throw residentError(resources);
    if(stale())throw Error('Stale street readiness');
    local.unbind=bindDressingCosts(plan,{measure:measure});local.ready=true;
    for(const {kind,mesh}of collect(local)){meshes.push(mesh);mounts.get(kind+'|'+mesh.name)?.add(mesh);}
    if(lastCamera)update(lastCamera,lastView);
    else for(const mesh of meshes)mesh.visible=false;
    return api;
   }catch(error){if(token===generation&&!disposed&&!lost){error.resources??=copy(resourceStats(local));failure={message:error.message,phase:'ready',resources:error.resources};unlisten();}cleanup(local);throw error;}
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
   group('signs|'+streetSignBatch(selected.entry.page),sign.cell,3,2,2,false);visible[sign.id]=selected.kind;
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
   if(!resources.fits)throw residentError(resources);
  }catch(error){failure={message:error.message,phase:'update',costs:last,resources:error.resources??null};unlisten();cleanup(local);throw error;}
 }
 function residentError(resources){
  return Object.assign(Error('Street dressing resident resources exceed whole-profile budget'),{resources:copy(resources)});
 }
 function resourceStats(local=current){
  const owned=local&&!local.closed?collect(local):[];
  const sign=local?.children.signs?.frameStats(),bike=local?.children.bikes?.frameStats(),decal=local?.children.decals?.frameStats();
  const geometryBytes=owned.reduce((n,{mesh})=>n+bytes(mesh.geometry)+(mesh.instanceMatrix?.array.byteLength??0),0)+(sign?.sourceBufferBytes??0);
  const bikeGeometryBytes=bike?local.children.bikes.meshes.reduce((n,m)=>n+bytes(m.geometry),0):0;
  const textureBytes=(sign?.textureBytes??0)+(bike?.resources.gpuBytes??0)-bikeGeometryBytes;
  const cpuBackingBytes=geometryBytes+(sign?.cpuBytes??0)+(bike?.resources.cpuBytes??0)-bikeGeometryBytes;
  const rangeMetadataRows=local?.dressing.batches.reduce((n,b)=>n+b.ranges.length,0)??0;
  const shared=local?.library?.stats?.()??null,limit=budgetFor(profile).gfx2TexMiB*1048576,sharedBytes=shared?.allocated??0;
  const textures=owned.reduce((set,{kind,mesh})=>{if(kind!=='signs'&&mesh.material.map)set.add(mesh.material.map);return set;},new Set());
  const batchBytes=({mesh,...batch})=>({name:mesh.name,material:batch.key??null,cell:batch.cell??null,lod:batch.lod??null,
   attributeBytes:Object.values(mesh.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0),indexBytes:mesh.geometry.index?.array.byteLength??0,
   instanceMatrixBytes:mesh.instanceMatrix?.array.byteLength??0,geometryBytes:bytes(mesh.geometry)+(mesh.instanceMatrix?.array.byteLength??0)});
  const owner=batches=>{const rows=batches.map(batchBytes);return {geometryBytes:rows.reduce((n,b)=>n+b.geometryBytes,0),batches:rows};};
  const kit=owner(local?.kit.batches??[]),wires=owner(local?.wires??[]),dressing=owner(local?.dressing.batches??[]);
  const signs=owner((local?.children.signs?.meshes??[]).map(mesh=>({mesh}))),bikes=owner((local?.children.bikes?.meshes??[]).map(mesh=>({mesh}))),decals=owner((local?.children.decals?.meshes??[]).map(mesh=>({mesh})));
  Object.assign(signs,{pages:sign?.pages??0,textureBytes:sign?.textureBytes??0,cpuBytes:sign?.cpuBytes??0,sourceBufferBytes:sign?.sourceBufferBytes??0,
   cpuBackingBytes:signs.geometryBytes+(sign?.sourceBufferBytes??0)+(sign?.cpuBytes??0)});
  Object.assign(bikes,{gpuBytes:bike?.resources.gpuBytes??0,cpuBytes:bike?.resources.cpuBytes??0,textureBytes:(bike?.resources.gpuBytes??0)-bikeGeometryBytes,
   cpuBackingBytes:bikes.geometryBytes+(bike?.resources.cpuBytes??0)-bikeGeometryBytes});
  const checks=Object.fromEntries([['texture',textureBytes+sharedBytes],['cpuBacking',cpuBackingBytes+(shared?.cpuRetainedBytes??0)]].map(([key,usedBytes])=>
   [key,{usedBytes,limitBytes:limit,marginBytes:limit-usedBytes,marginPercent:100*(limit-usedBytes)/limit,excessBytes:Math.max(0,usedBytes-limit),fits:usedBytes<=limit}]));
  return {complete:!!local?.childrenReady,geometryBytes,textureBytes,cpuBackingBytes,sharedTextureBytes:sharedBytes,sharedCpuBackingBytes:shared?.cpuRetainedBytes??0,
   owners:{kit,wires,dressing,signs,bikes,decals},shared:shared?{...shared,pools:(shared.pools??[]).map(p=>({...p,owner:'sharedMaterialLibrary'}))}:null,
   checks,failedInequalities:Object.entries(checks).filter(([,v])=>!v.fits).map(([key,v])=>({key,excessBytes:v.excessBytes})),
   rangeMetadataRows,gpuBytes:geometryBytes+textureBytes,limitBytes:limit,fits:textureBytes+sharedBytes<=limit&&cpuBackingBytes+(shared?.cpuRetainedBytes??0)<=limit,
   textures:textures.size+(sign?.pages??0)+(bike?.resources.textures??0),canvases:sign?.canvasCount??0,renderTargets:bike?.resources.renderTargets??0,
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
