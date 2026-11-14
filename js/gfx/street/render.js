// Inert COMMON composition. Placement and the game registry have separate owners.
import * as THREE from 'three';
import {buildKitMeshes,buildWireMeshes,buildDressingMeshes,dressingItems,dressingMatrix,buildDressingGeometry,updateDressingMeshes,dressingLod,dressingCamera as cameraView} from './meshes.js';
import {dressingMaterials} from './materials.js';
import {poleContacts} from './parts.js';
import {buildStreetSigns,streetSignBounds} from './sign_render.js';
import {createStreetResidency,streetResidencyCells,streetWireCells,disposeStreetGeometry} from './residency.js';
import {WIRE_RADIUS} from './wires.js';
import {buildParkedRows} from './parked_render.js';
import {buildStreetDecals} from './decal_render.js';
import {STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {itemLod,wireCellVisible,validateDressingCaps,bindDressingCosts,dressingAdmission} from './cull.js';
import {wireMaterial,updateWireMaterial} from './wire_material.js';
// The existing XB3 boundary is lazy, and is crossed only for an injected
// renderer. Pure plan/cost imports must not initialize a material library.
const materialAPI=()=>Promise.all([import(new URL('../materials/shared.js',import.meta.url).href),import(new URL('../materials/tokens.js',import.meta.url).href)]);
import {registerWarm,warmAll} from '../warmup.js';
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
export async function streetTexManifest(options,shared){
 if(options.texManifest!==undefined)return options.texManifest;
 if(options.library)return undefined;
 return (await shared.loadMaterialInputs()).texManifest??null;
}

// Fourteen existing atlas pages share one geometry/material submission and one
// array sampler. Lit lettering also receives XB4 patches, so page samplers must
// leave room for those patches on devices with sixteen fragment units.
const SIGN_PAGE_BATCH=14;
export const streetSignBatch = page => Math.floor(page / SIGN_PAGE_BATCH);
export function streetSignChunks(signs,profile,options={}){
 const A=STREET_SIGN_SYSTEM.lettering.atlas,[long,short]=A.band_px[profile],size=['T0','T1'].includes(profile)?512:A.page_px;
 const unit=profile==='T0'?short:short/2,grid=size/unit,chunks=[],entries=new Map();let pages=[],rows=[],offset=0;
 const requested=options.maxPages??4,L=budgetFor(profile).gfx2TexMiB*1048576,budget=Math.min(options.budgetBytes??L/2,L-(options.wholeUsedBytes??0));
 if(!Number.isInteger(requested)||requested<1||requested>4||!Number.isFinite(budget)||budget<=0)throw Error('Invalid atlas page/budget bound');
 let pageLimit=requested;
 for(;pageLimit>0;pageLimit--){
  const cardArea=(profile==='T0'?long*short:long*short/4),capacity=Math.floor(pageLimit*size*size/cardArea),reserve=Math.floor(capacity/(profile==='T0'||options.cardOnly?1:2))*6*44*requested*2;
  if(pageLimit*(size*size*8+grid*grid*4)+long*long*4+reserve<=budget)break;
 }
 if(!pageLimit)throw Error('Sign atlas cannot fit whole/profile budget');
 const put=(bins,w,h)=>{
  for(let i=0;i<pageLimit;i++){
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
  const kinds=options.kindsFor?.(sign)??(profile==='T0'||options.cardOnly?['card']:['near','card']);
  const trySign=()=>{const trial=pages.map(p=>p.slice()),slots=kinds.map(kind=>{const s=kind==='card'&&profile!=='T0'?.5:1;return put(trial,dims[0]*s/unit,dims[1]*s/unit);});return {trial,slots};};
  let next=trySign();if(next.slots.includes(-1)){flush();next=trySign();}
  if(next.slots.includes(-1))throw Error('Sign cannot fit bounded atlas '+sign.id);
  pages=next.trial;rows.push(sign);kinds.forEach((k,i)=>entries.set(sign.id+'|'+k,offset+next.slots[i]));
 }
 flush();return {chunks,entries,pages:offset,textureBytes:offset*size*size*4};
}
export function createStreetPageArray(textures){
 const first=textures[0],image=first?.image,w=image?.width,h=image?.height;
 if(!w||!h||!textures.length||textures.length>SIGN_PAGE_BATCH||(first.format!==undefined&&first.format!==THREE.RGBAFormat)||(first.type!==undefined&&first.type!==THREE.UnsignedByteType)||textures.some(t=>t.image?.width!==w||t.image?.height!==h||t.format!==first.format||t.type!==first.type||t.colorSpace!==first.colorSpace))throw Error('Street array pages must share RGBA8 size and format');
 const array=new THREE.DataArrayTexture(new Uint8Array(w*h*textures.length*4),w,h,textures.length);
 array.format=THREE.RGBAFormat;array.type=THREE.UnsignedByteType;array.colorSpace=first.colorSpace??THREE.SRGBColorSpace;
 array.minFilter=first.minFilter??THREE.LinearFilter;array.magFilter=first.magFilter??THREE.LinearFilter;array.generateMipmaps=false;array.flipY=false;array.unpackAlignment=1;
 array.userData.streetPages={textures,versions:textures.map(()=>-1),images:textures.map(()=>null)};
 // The canvases retain the authoritative pixels. Release only the staging
 // bytes after upload; the next edit/restore repacks the changed layers.
 array.onUpdate=()=>{array.image.data=null;};
 syncStreetPageArray(array);return array;
}
export function syncStreetPageArray(array,renderer){
 const {textures,versions,images}=array.userData.streetPages,{width:w,height:h,depth}=array.image;
 const restore=!!renderer?.properties&&!renderer.properties.get(array).__webglTexture;
 const changed=textures.map((t,i)=>restore||(t.version??0)!==versions[i]||t.image!==images[i]);
 if(!changed.some(Boolean))return;
 array.image.data??=new Uint8Array(w*h*depth*4);
 for(let layer=0;layer<depth;layer++)if(changed[layer]){
  const t=textures[layer],image=t.image,context=image.getContext?.('2d'),pixels=image.data??context?.getImageData?.(0,0,w,h)?.data;
  if(pixels){if(pixels.length!==w*h*4)throw Error('Street array requires RGBA8 pages');for(let y=0;y<h;y++)array.image.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(layer*h+(t.flipY?h-y-1:y))*w*4);}
  else if(t.isTexture)throw Error('Street array page pixels unavailable');
  // A metadata-only canvas double has no raster bytes and is never GPU proof.
  versions[layer]=t.version??0;images[layer]=image;array.addLayerUpdate(layer);
 }
 array.needsUpdate=true;
}
function bindStreetMaterialPages(material,textures){
 if(!material.userData.streetPageUniform)return;
 const old=material.userData.streetArray,previous=old.userData.streetPages.textures;
 if(previous.length===textures.length&&previous.every((t,i)=>t===textures[i]))return;
 const shared=material.userData.streetPlaceholderArray,array=textures.length===1&&textures[0]===shared?.userData.streetPages.textures[0]?shared:createStreetPageArray(textures);
 material.userData.streetArray=array;material.userData.streetPageUniform.value=array;if(old!==shared)old.dispose();
}
function letteringMaterial(pages,night,placeholderArray){
 const textures=Array.isArray(pages)?pages:[pages],texture=textures[0],array=placeholderArray??createStreetPageArray(textures),m=new THREE.MeshLambertMaterial({map:texture,side:THREE.DoubleSide,color:0xffffff});
 m.userData.streetMaps=Array.from({length:SIGN_PAGE_BATCH},(_,i)=>({value:textures[i]??texture}));m.userData.streetArray=array;m.userData.streetPlaceholderArray=placeholderArray;m.userData.streetPageUniform={value:array};
 m.onBeforeRender=renderer=>syncStreetPageArray(m.userData.streetArray,renderer);m.addEventListener('dispose',()=>{if(m.userData.streetArray!==placeholderArray)m.userData.streetArray.dispose();});
   m.customProgramCacheKey=()=> 'street-owned-lettering/array14-v1';
   m.onBeforeCompile=shader=>{
    shader.uniforms.streetNight=night;shader.uniforms.streetPages=m.userData.streetPageUniform;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float streetGlow; attribute vec2 streetRect; attribute float streetPage; varying float vStreetGlow; varying vec2 vStreetRect; varying float vStreetPage;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreetGlow=streetGlow; vStreetRect=streetRect; vStreetPage=streetPage;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float streetNight; varying float vStreetGlow; varying vec2 vStreetRect; varying float vStreetPage;')
     .replace('#include <map_pars_fragment>','#include <map_pars_fragment>\nuniform highp sampler2DArray streetPages;\nvec4 streetRead(vec2 p){return texture(streetPages,vec3(p,vStreetPage));}')
     .replace('#include <map_fragment>','vec2 streetUv=vMapUv; if(!gl_FrontFacing)streetUv.x=vStreetRect.x+vStreetRect.y-streetUv.x; vec4 streetInk=streetRead(streetUv); diffuseColor *= streetInk;')
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += streetInk.rgb*vStreetGlow*streetNight;');
   };
 return m;
}
export function buildBatchedStreetSigns(plan,options={}){
 const layout=streetSignChunks(plan.signs,plan.profile,options),children=[],meshes=[],owned=[],warmRemovers=[],byId=new Map(),night=options.night??{value:0},arrayMode=!options.materials||options.materials.every(m=>m.userData.streetPageUniform);
 const prefix=options.id??'street.batched.'+(++serial);let disposed=false;
 // Each factory retains its four-page admission; the composition budget below
 // includes every child, source buffer and combined buffer.
 try{for(const [i,chunk]of layout.chunks.entries()){
  // Source canvases paint normally, but the composed array owns their GPU
  // upload and warm registration. Avoid allocating a second GPU page set.
  const child=buildStreetSigns({...plan,signs:chunk.signs},{...options,...(arrayMode?{upload:options.upload??(()=>{}),registerWarm:()=>()=>{}}:{}),autoSchedule:options.serialPaint?false:options.autoSchedule,id:prefix+'.atlas'+i});children.push(child);
  for(const s of chunk.signs)byId.set(s.id,{child,offset:chunk.offset});
 }}catch(e){for(const c of children)c.dispose();throw e;}
 function dispose(){if(disposed)return;disposed=true;for(const remove of warmRemovers)remove();for(const m of owned){disposeStreetGeometry(m);if(!options.materials)m.material.dispose();}for(const c of children)c.dispose();meshes.length=0;}
 function compose(){
  if(disposed)throw Error('Stale batched signs');
  const pages=[];for(let i=0;i<children.length;i++)for(const m of children[i].meshes){const page=layout.chunks[i].offset+Number(m.name.split('-').at(-1));pages[page]=m;}
  for(let start=0;start<pages.length;start+=SIGN_PAGE_BATCH){
   const sources=pages.slice(start,start+SIGN_PAGE_BATCH);if(sources.some(m=>!m))throw Error('Missing sign atlas page');
   const capacity=plan.signs.filter(sign=>['near','card'].some(kind=>streetSignBatch(layout.entries.get(sign.id+'|'+kind))===streetSignBatch(start))).length*6,g=new THREE.BufferGeometry();
   for(const [name,a]of Object.entries(sources[0].geometry.attributes))g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(capacity*a.itemSize),a.itemSize));
   g.setAttribute('streetPage',new THREE.BufferAttribute(new Float32Array(capacity),1));
   const m=options.materials?.[streetSignBatch(start)]??letteringMaterial(sources.map(s=>s.material.map),night);
   m.map=sources[0].material.map;for(let i=0;i<SIGN_PAGE_BATCH;i++)m.userData.streetMaps[i].value=(sources[i]??sources[0]).material.map;
   bindStreetMaterialPages(m,sources.map(s=>s.material.map));
   const mesh=new THREE.Mesh(g,m);mesh.name='street-sign-faces-'+streetSignBatch(start);mesh.frustumCulled=false;mesh.userData={...sources[0].userData};mesh.visible=false;g.setDrawRange(0,0);meshes.push(mesh);owned.push(mesh);
   if(arrayMode){options.renderer?.initTexture?.(m.userData.streetArray);if(!options.materials){const remove=(options.registerWarm??registerWarm)({id:prefix+'.batch'+streetSignBatch(start),material:m,object:mesh,targets:['scene'],profiles:[plan.profile]});if(typeof remove==='function')warmRemovers.push(remove);}}
  }
 }
 let ready;
 const api={meshes,get ready(){return ready;},atlas:{get(id,kind){const owner=byId.get(id),entry=owner?.child.atlas.get(id,kind);return entry?{...entry,page:entry.page+owner.offset}:null;}},
  bounds:id=>byId.get(id)?.child.bounds(id),coverage:()=>children.flatMap(c=>c.coverage()),
  update(camera,view={}){if(view.night!==undefined)night.value=view.night;if(!options.serialPaint)for(const c of children)c.update(camera,view);},
  frameStats(){const rows=children.map(c=>c.frameStats()),out={};for(const row of rows)for(const [k,v]of Object.entries(row))if(typeof v==='number')out[k]=(out[k]??0)+v;
   const buffers=owned.reduce((n,m)=>n+bytes(m.geometry),0);out.sourceBufferBytes=out.bufferBytes??0;out.bufferBytes=(out.bufferBytes??0)+buffers;
   const arrays=[...new Set(owned.map(m=>m.material.userData.streetArray).filter(Boolean))],staging=arrays.reduce((n,t)=>n+(t.image.data?.byteLength??0),0),extraGpu=options.upload?arrays.reduce((n,t)=>n+t.image.width*t.image.height*t.image.depth*4,0):0;
   out.arrayStagingBytes=staging;out.cpuBytes=(out.cpuBytes??0)+staging;out.textureBytes=(out.textureBytes??0)+extraGpu;
   out.cpuBackingBytes=(out.cpuBackingBytes??0)+buffers+staging;out.gpuBytes=(out.gpuBytes??0)+buffers+extraGpu;out.residentBytes=out.cpuBackingBytes+out.gpuBytes;if(arrayMode)out.warmRegistrations=warmRemovers.length;out.callsMain=meshes.filter(m=>m.visible).length;return out;},dispose};
 if(options.placeholders)compose();
 const painting=options.serialPaint?(async()=>{
  for(const child of children){
   await child.atlas.fontsReady;
   while(true){
    if(disposed)throw Error('Stale batched signs');child.update(null);options.checkResources?.();
    const s=child.frameStats();if(!s.queued&&!s.painting&&!s.uploading)break;
    await new Promise(resolve=>setTimeout(resolve,0));
   }
   await child.ready;child.atlas.releaseIdleScratch();
  }
 })():Promise.all(children.map(c=>c.ready));
 ready=painting.then(()=>{if(!options.placeholders)compose();return api;}).catch(e=>{dispose();throw e;});ready.catch(()=>{});
 return api;
}

function selectedSign(local,sign,camera,profile){
 const bounds=local.children.signs.bounds(sign.id);if(!bounds)return null;const box=new THREE.Box3(new THREE.Vector3(...bounds.min),new THREE.Vector3(...bounds.max));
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
 for(const sign of local.residentSignPlan.signs){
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

// Bounds/byte metadata may outlive a cell; attribute arrays may not. Union all
// existing LODs before selecting cells, including transformed canopies/cards.
function dressingResidencyRecords(plan){
 return dressingItems(plan).map(record=>{
  const matrix=dressingMatrix(record),bounds=new THREE.Box3();let geometryBytes=0;
  for(let lod=0;lod<3;lod++)for(const key of ['opaque','emit']){
   const g=buildDressingGeometry(record.row,lod,plan.profile,key);
   try{
    g.applyMatrix4(matrix);g.computeBoundingBox();bounds.union(g.boundingBox);
    geometryBytes+=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+g.attributes.position.count*4;
   }finally{g.dispose();}
  }
  return {...record,bounds,geometryBytes};
 }).filter(r=>!r.bounds.isEmpty());
}

// buildWireMeshes chooses one open lead per pole in whole-plan cell order.
// Preserve that decision as metadata when individual cells are realized later.
function wireLeadPolicy(plan){
 const groups=new Map(),poles=new Map(plan.items.filter(p=>p.kind==='pole').map(p=>[p.id,p])),points=new Map(),seen=new Set(),collapsed=new Map();
 for(const wire of plan.wires){const rows=groups.get(wire.cell)??[];rows.push(wire);groups.set(wire.cell,rows);}
 for(const rows of groups.values())for(const wire of rows){
  const pole=poles.get(wire.pole);if(!pole||!['coil','tangle'].includes(wire.kind))continue;
  if(!points.has(pole.id)){
   const contacts=poleContacts(pole.item),p=contacts[0];
   points.set(pole.id,contacts.length<2?null:[pole.x+Math.cos(pole.yaw)*p[0]+Math.sin(pole.yaw)*p[2],pole.y+p[1],pole.z-Math.sin(pole.yaw)*p[0]+Math.cos(pole.yaw)*p[2]]);
  }
  const point=points.get(pole.id);if(!point)continue;
  if(seen.has(pole.id))collapsed.set(wire,point);else seen.add(pole.id);
 }
 return collapsed;
}
function residentWireMeshes(plan,cell,collapsed){
 let changed=false;
 const wires=cell.rows.map(wire=>{const point=collapsed.get(wire);if(!point)return wire;changed=true;
  return {...wire,kind:'resident-collapsed-lead',pts:Array.from({length:wire.pts.length},(_,i)=>point[i%3])};});
 const batches=buildWireMeshes({...plan,wires});
 if(changed){
  const authored=new THREE.Box3(),point=new THREE.Vector3();for(const wire of cell.rows)for(let i=0;i<wire.pts.length;i+=3)authored.expandByPoint(point.set(Math.fround(wire.pts[i]),Math.fround(wire.pts[i+1]),Math.fround(wire.pts[i+2])));
  for(const batch of batches){batch.bounds=[...cell.bounds];batch.mesh.geometry.boundingBox.union(authored);}
 }
 return batches;
}

export function buildStreetVisuals(plan,options={}){
 const profile=options.profile??plan?.profile;
 if(!plan||plan.profile!==profile||!STREET_RULES.caps.instances[profile])throw Error('Street profile must match finished plan');
 validateDressingCaps(plan);
 const id=options.id??'street.visuals.'+(++serial),meshes=[],renderer=options.renderer,warm=options.registerWarm??registerWarm;
 const target=options.contextTarget??renderer?.domElement,mounts=new Map();
 let disposed=false,lost=false,generation=0,current=null,work,cancelWork,lastCamera=options.camera??null,lastView={},last=null,failure=null;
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
  local.residency?.dispose();
  local.collapsedWireLeads?.clear();
  local.unbind?.();for(const off of local.warm.splice(0))off();
  resetSignMaterials(local);
  for(const child of Object.values(local.children))child.dispose();
  for(const batch of [...local.kit.batches,...local.wires,...local.dressing.batches]){
   batch.mesh.removeFromParent();batch.mesh.geometry.dispose();batch.mesh.dispose?.();
  }
  for(const material of local.ownedMaterials)material.dispose();local.ownedMaterials.length=0;
  for(const mesh of local.variants??[])disposeStreetGeometry(mesh);
  local.placeholder?.dispose();if(local.placeholder)local.placeholder.image.data=null;
  local.placeholderArray?.dispose();
  if(local.lease)local.library.release(local.lease);local.lease=null;
  if(current===local){current=null;meshes.length=0;last=null;}
 }
 function registerVariants(local){
  let number=0;
  const register=entry=>{const off=warm(entry);if(typeof off!=='function')throw Error('Street warm registration requires a disposer');local.warm.push(off);};
  for(const {mesh}of [...collect(local).filter(r=>!['wire','signs','dressing'].includes(r.kind)),...(local.variants??[]).map(mesh=>({mesh}))]){
   if(Array.isArray(mesh.material))throw Error('Street batch must have one material');
   register({id:id+'.'+local.generation+'.lit.'+(number++),material:mesh.material,object:mesh,profiles:[profile]});
   if(mesh.castShadow){
    if(!mesh.customDepthMaterial||!mesh.customDistanceMaterial)throw Error('Missing actual street depth/distance variant '+mesh.name);
    register({id:id+'.'+local.generation+'.depth.'+number,material:mesh.customDepthMaterial,object:mesh,profiles:[profile]});
    register({id:id+'.'+local.generation+'.distance.'+number,material:mesh.customDistanceMaterial,object:mesh,profiles:[profile]});
   }
  }
 }
 function resetSignMaterials(local){
  for(const material of local.signMaterials??[]){material.map=local.placeholder;for(const binding of material.userData.streetMaps)binding.value=local.placeholder;bindStreetMaterialPages(material,[local.placeholder]);}
 }
 function publishMeshes(local){
  if(local.closed||current!==local)return;
  local.mount??=meshes.find(m=>m.parent)?.parent??null;
  meshes.splice(0,meshes.length,...collect(local).map(({mesh})=>mesh));
  for(const {kind,mesh}of collect(local))if(!mesh.parent)(mounts.get(kind+'|'+mesh.name)??local.mount)?.add(mesh);
 }
 function prepareResidency(local){
  local.variants=[];local.signMaterials=[];local.signNight={value:0};local.signRevision=0;local.signPending=false;
  local.peakTextureBytes=0;local.peakCpuBytes=0;
  local.collapsedWireLeads=wireLeadPolicy(legacyPlan);
  const dressingRecords=dressingResidencyRecords(plan);
  if(dressingRecords.length){
   const materials=dressingMaterials(),emit=materials.emit.clone();emit.onBeforeCompile=materials.emit.onBeforeCompile;emit.customProgramCacheKey=materials.emit.customProgramCacheKey;
   local.dressingEmit=emit;local.emitMaterials.push(emit);local.ownedMaterials.push(emit);
   for(const key of ['opaque','emit']){
    const geometry=new THREE.BufferGeometry();for(const [name,size]of [['position',3],['normal',3],['color',3],['aMat',1],['uv',2]])geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(0),size));
    const mesh=new THREE.Mesh(geometry,key==='emit'?emit:materials.opaque);mesh.castShadow=key==='opaque'&&!['T0','T1'].includes(profile);mesh.customDepthMaterial=materials.depth;mesh.customDistanceMaterial=materials.distance;local.variants.push(mesh);
   }
  }
  if(legacyPlan.wires.length){
   const geometry=new THREE.BufferGeometry();
   for(const [name,size]of [['position',3],['aOther',3],['aSide',1],['aEdge',1],['aDiameter',1],['aFar',1],['color',3]])geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(0),size));
   local.variants.push(new THREE.Mesh(geometry,wireMaterial()));
  }
  if(local.signPlan?.signs.length){
   local.placeholder=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);local.placeholder.colorSpace=THREE.SRGBColorSpace;local.placeholder.needsUpdate=true;
   local.placeholderArray=createStreetPageArray([local.placeholder]);local.placeholderArray.image.data=local.placeholder.image.data;
   const pageSize=['T0','T1'].includes(profile)?512:STREET_SIGN_SYSTEM.lettering.atlas.page_px;
   const count=Math.ceil(budgetFor(profile).gfx2TexMiB*1048576*.85/(pageSize*pageSize*4*SIGN_PAGE_BATCH));
   for(let i=0;i<count;i++){
    const material=letteringMaterial(local.placeholder,local.signNight,local.placeholderArray),geometry=new THREE.BufferGeometry();
    for(const [name,size]of [['position',3],['normal',3],['uv',2],['streetRect',2],['streetGlow',1],['streetPage',1]])geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(0),size));
    local.signMaterials.push(material);local.ownedMaterials.push(material);local.variants.push(new THREE.Mesh(geometry,material));
   }
  }
  const signCells=streetResidencyCells(local.signPlan?.signs??[],sign=>{const b=streetSignBounds(sign);return [b.min[0],b.min[2],b.max[0],b.max[2]];});
  local.residency=createStreetResidency({categories:{wires:{cells:streetWireCells(legacyPlan.wires),radius:WIRE_RADIUS[profile][1]},
   signs:{cells:signCells,radius:STREET_RULES.caps.lod_radius_m[profile][2]},
   dressing:{cells:streetResidencyCells(dressingRecords,r=>[r.bounds.min.x,r.bounds.min.z,r.bounds.max.x,r.bounds.max.z]),radius:STREET_RULES.caps.lod_radius_m[profile][2]}},
   onAdmit(kind){if(kind==='signs')local.signDirty=true;return null;},
   onEvict(kind,cell,batches){if(kind==='wires'){for(const batch of batches??[])disposeStreetGeometry(batch.mesh);local.wires=local.wires.filter(b=>!(batches??[]).includes(b));}
    else if(kind==='dressing'){for(const batch of batches?.batches??[])disposeStreetGeometry(batch.mesh);local.dressing.batches=local.dressing.batches.filter(b=>!batches?.batches.includes(b));local.dressing.records=local.dressing.records.filter(r=>!batches?.records.includes(r));}
    else{local.signDirty=true;resetSignMaterials(local);local.children.signs?.dispose();delete local.children.signs;}}});
  local.initialized=true;
 }
 function chooseSignKinds(local,camera){
  const p=camera?.position??camera,r=STREET_RULES.caps.lod_radius_m[profile][0],kinds=new Map();
  for(const sign of local.residency.resident('signs').flatMap(r=>r.cell.rows).sort((a,b)=>a.id<b.id?-1:1)){
   const b=streetSignBounds(sign),distance=p?Math.hypot(Math.max(b.min[0]-p.x,0,p.x-b.max[0]),Math.max(b.min[2]-p.z,0,p.z-b.max[2])):Infinity;
   const near=!['T0','T1'].includes(profile)&&(distance<r||local.signKinds?.get(sign.id)?.includes('near')&&distance<=r+Math.max(10,.1*r));
   kinds.set(sign.id,near?['near','card']:['card']);
  }
  const key=JSON.stringify([...kinds]);if(key!==local.signKindKey){local.signDirty=true;local.signKindKey=key;}local.signKinds=kinds;
 }
 function replaceSigns(local){
  if(!local.signDirty)return;local.signDirty=false;const revision=++local.signRevision;
  resetSignMaterials(local);local.children.signs?.dispose();delete local.children.signs;
  const signs=local.residency.resident('signs').flatMap(r=>r.cell.rows);
  local.residentSignPlan={...local.signPlan,profile,signs};local.signPending=false;
  if(!signs.length){local.signWork=Promise.resolve();return;}
  const kinds=local.signKinds;
  const child=buildBatchedStreetSigns(local.residentSignPlan,{...options.signs,cardOnly:['T0','T1'].includes(profile),kindsFor:s=>kinds.get(s.id),serialPaint:true,renderer:childRenderer,profile,placeholders:true,
   checkResources(){const r=resourceStats(local);residencyStats(local);if(!r.fits)throw residentError(r);checkResidencyMargin(r);},
   materials:local.signMaterials,night:local.signNight,registerWarm:()=>()=>{},contextTarget:childrenTarget,id:id+'.'+local.generation+'.signs.'+revision});
  local.children.signs=child;local.signPending=true;
  const promise=child.ready.then(()=>{
   if(local.closed||revision!==local.signRevision)return;
   local.signPending=false;if(local.ready&&lastCamera)update(lastCamera,lastView);options.onResidencySettled?.();
  }).catch(error=>{
   if(local.closed||revision!==local.signRevision)return;
   local.signPending=false;local.signError=error;
   if(local.ready){error.resources??=copy(resourceStats(local));failure={message:error.message,phase:'residency',resources:error.resources};unlisten();cleanup(local);options.onResidencySettled?.();}
   throw error;
  });promise.catch(()=>{});local.signWork=promise;
 }
 function syncResidency(local,camera){
  local.mount??=meshes.find(m=>m.parent)?.parent??null;
  local.residency.update(camera);chooseSignKinds(local,camera);
  const fits=local.residency.trim(()=>projectedFits(local));
  if(!fits&&local.residency.frameStats().cells){const resources=resourceStats(local);resources.admission={fits:false,reason:'In-radius street residency exceeds headroom'};throw residentError(resources);}
  chooseSignKinds(local,camera);
  // Retained lettering is released before a new cell can allocate wire arrays.
  if(local.signDirty){resetSignMaterials(local);local.children.signs?.dispose();delete local.children.signs;}
  for(const record of local.residency.resident('wires'))if(!record.resource){record.resource=residentWireMeshes(legacyPlan,record.cell,local.collapsedWireLeads);local.wires.push(...record.resource);}
  for(const record of local.residency.resident('dressing'))if(!record.resource){
   const part={...plan,items:[],facades:[],seats:[]};for(const r of record.cell.rows)part[r.collection].push(r.row);
   record.resource=buildDressingMeshes(part);for(const batch of record.resource.batches)if(batch.key==='emit')batch.mesh.material=local.dressingEmit;
   local.dressing.batches.push(...record.resource.batches);local.dressing.records.push(...record.resource.records);
  }
  replaceSigns(local);publishMeshes(local);
 }
 function projectedFits(local){
  const signs=local.residency.resident('signs').flatMap(r=>r.cell.rows),layout=streetSignChunks(signs,profile,{...options.signs,cardOnly:['T0','T1'].includes(profile),kindsFor:s=>local.signKinds.get(s.id)});
  const A=STREET_SIGN_SYSTEM.lettering.atlas,[long,short]=A.band_px[profile],size=['T0','T1'].includes(profile)?512:A.page_px,unit=profile==='T0'?short:short/2;
  const texture=layout.textureBytes,source=layout.chunks.reduce((n,c)=>n+c.pages*c.signs.length*6*44,0),combined=signs.reduce((n,s)=>n+new Set(local.signKinds.get(s.id).map(k=>streetSignBatch(layout.entries.get(s.id+'|'+k)))).size*6*48,0);
  const scratch=Math.max(0,...signs.map(s=>s.frame==='standee'?long*long/2:s.frame==='cube'?long*long/4:long*short))*4;
  const wire=local.residency.resident('wires').reduce((n,r)=>n+r.cell.rows.reduce((m,w)=>m+(w.pts.length/3-1)*6*52,0),0),resources=resourceStats(local);
  const dressing=local.residency.resident('dressing').reduce((n,r)=>n+r.cell.rows.reduce((m,row)=>m+row.geometryBytes,0),0),tiny=local.placeholder?4:0;
  return resources.textureBytes-resources.owners.signs.textureBytes+texture+tiny+resources.sharedTextureBytes<=.85*resources.limitBytes&&
   resources.cpuBackingBytes-resources.owners.wires.geometryBytes-resources.owners.signs.cpuBackingBytes-resources.owners.dressing.geometryBytes+wire+dressing+texture+scratch+source+combined+layout.pages*(size/unit)**2*4+tiny+resources.sharedCpuBackingBytes<=.85*resources.limitBytes;
 }
 function residencyStats(local=current){
  const base=local?.residency?.frameStats()??{cells:0,admitted:0,evicted:0},sign=local?.children.signs?.frameStats();
  const textureBytes=(sign?.textureBytes??0)+(local?.placeholder?4:0),cpuBytes=[...(local?.wires??[]),...(local?.dressing.batches??[])].reduce((n,b)=>n+bytes(b.mesh.geometry),0)+(sign?.cpuBackingBytes??0)+(local?.placeholder?4:0);
  const pendingPages=sign?.pendingPages??0;
  const pendingCells=local?.signPending?(local.residency.resident('signs').length):0;
  if(local){local.peakTextureBytes=Math.max(local.peakTextureBytes??0,textureBytes);local.peakCpuBytes=Math.max(local.peakCpuBytes??0,cpuBytes);}
  return {...base,pendingCells,pendingPages,textureBytes,cpuBytes,peakTextureBytes:local?.peakTextureBytes??0,peakCpuBytes:local?.peakCpuBytes??0};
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
    local.kit=buildKitMeshes(legacyPlan);local.night=0;local.emitMaterials=[];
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
    }
    prepareResidency(local);syncResidency(local,lastCamera&&cameraView(lastCamera,lastView));
    if(lastCamera)updateSignRanges(local,cameraView(lastCamera,lastView),profile);
    if(plan.bikes?.length||plan.bikeRows?.length)local.children.bikes=buildParkedRows(plan,{...options.bikes,renderer:childRenderer,profile,
     castShadow:options.castShadow===true&&!['T0','T1'].includes(profile),shadowPasses:shadowCount({},options)});
    if(plan.decals?.length){
     if(!local.library||!renderer)throw Error('Street decals require the injected shared library and renderer');
     const tokens=options.tokens??local.createTokens(local.library.catalog);
     local.children.decals=buildStreetDecals(plan,{...options.decals,library:local.library,tokens,renderer:childRenderer,profile,texManifest:await streetTexManifest(options,(await materialAPI())[0])});
    }
    await Promise.all(Object.entries(local.children).filter(([kind])=>kind!=='signs').map(([,child])=>child.ready));
    while(local.signPending){await local.signWork;if(stale())throw Error('Stale street readiness');}
    if(local.signError)throw local.signError;
    local.childrenReady=true;
    if(stale())throw Error('Stale street readiness');
    if(local.children.decals)policyError(local.children.decals.frameStats());
    // Submission is controlled by the same explicit bounds test as costs,
    // rather than an additional implicit sphere test inside WebGLRenderer.
    for(const mesh of local.children.decals?.meshes??[]){mesh.frustumCulled=false;mesh.userData.noCull=true;mesh.userData.dyn=true;}
    parkedDistance(local);registerVariants(local);
    const resources=resourceStats(local);if(!resources.fits)throw residentError(resources);
    checkResidencyMargin(resources);
    if(renderer?.compileAsync)await warmAll(renderer,lastCamera??new THREE.PerspectiveCamera(),{profile,sceneRT:options.sceneRT,lightingScene:options.scene??local.mount});
    if(stale())throw Error('Stale street readiness');
    syncResidency(local,lastCamera&&cameraView(lastCamera,lastView));
    while(local.signPending){await local.signWork;if(stale())throw Error('Stale street readiness');}
    if(local.signError)throw local.signError;
    const settledResources=resourceStats(local);if(!settledResources.fits)throw residentError(settledResources);checkResidencyMargin(settledResources);
    local.unbind=bindDressingCosts(plan,{measure:measure});local.ready=true;
    publishMeshes(local);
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
  if(local.children.signs)for(const sign of local.residentSignPlan.signs){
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
  const local=current;if(!local?.initialized)return;
  try{
   const V=cameraView(camera,view),n=shadowCount(view,options);
   syncResidency(local,V);
   if(view.night!==undefined){if(!Number.isFinite(view.night))throw Error('Nonfinite street night');local.night=Math.max(0,Math.min(1,view.night));}
   for(const material of local.emitMaterials)material.emissiveIntensity=local.night;
   updateLegacy(local,V);updateDressingMeshes(local.dressing,V,profile);
   for(const child of Object.values(local.children))child.update(V,{...view,intersectsBox:V.intersectsBox,shadowPasses:n});
   updateSignRanges(local,V,profile);
   if(renderer)updateWireMaterial(profile,camera,renderer.domElement?.height??360);
   const retained=resourceStats(local);residencyStats(local);if(!retained.fits)throw residentError(retained);checkResidencyMargin(retained);
   if(!local.ready)return;
   local.signature=signature(V);last=measure({...view,camera:V,shadowPasses:n});
   if(!last.budget.ok)throw Error('Street dressing view exceeds literal budget: '+JSON.stringify(last.budget));
   const resources=resourceStats(local);
   if(!resources.fits)throw residentError(resources);
   checkResidencyMargin(resources);
  }catch(error){failure={message:error.message,phase:'update',costs:last,resources:error.resources??null};unlisten();cleanup(local);throw error;}
 }
 function residentError(resources){
  return Object.assign(Error('Street dressing resident resources exceed whole-profile budget'),{resources:copy(resources)});
 }
 function checkResidencyMargin(resources){
  if(resources.textureBytes+resources.sharedTextureBytes>.85*resources.limitBytes||resources.cpuBackingBytes+resources.sharedCpuBackingBytes>.85*resources.limitBytes)throw residentError(resources);
 }
 function resourceStats(local=current){
  const external=local&&!local.closed?(options.additionalBatches?.()??[]):[],owned=local&&!local.closed?[...collect(local),...external.map(b=>({kind:'legacy',mesh:b.mesh}))]:[];
  const externalGeometryBytes=external.reduce((n,b)=>n+bytes(b.mesh.geometry)+(b.mesh.instanceMatrix?.array.byteLength??0),0);
  const sign=local?.children.signs?.frameStats(),bike=local?.children.bikes?.frameStats(),decal=local?.children.decals?.frameStats();
  const geometryBytes=owned.reduce((n,{mesh})=>n+bytes(mesh.geometry)+(mesh.instanceMatrix?.array.byteLength??0),0)+(sign?.sourceBufferBytes??0);
  const bikeGeometryBytes=bike?local.children.bikes.meshes.reduce((n,m)=>n+bytes(m.geometry),0):0;
  const textureBytes=(sign?.textureBytes??0)+(bike?.resources.gpuBytes??0)-bikeGeometryBytes+(local?.placeholder?4:0);
  const cpuBackingBytes=geometryBytes+(sign?.cpuBytes??0)+(bike?.resources.cpuBytes??0)-bikeGeometryBytes+(local?.placeholder?4:0);
  const rangeMetadataRows=local?.dressing.batches.reduce((n,b)=>n+b.ranges.length,0)??0;
  const shared=local?.library?.stats?.()??null,limit=budgetFor(profile).gfx2TexMiB*1048576,sharedBytes=shared?.allocated??0;
  const textures=owned.reduce((set,{kind,mesh})=>{if(kind!=='signs'&&mesh.material.map)set.add(mesh.material.map);return set;},new Set());
  const batchBytes=({mesh,...batch})=>({name:mesh.name,material:batch.key??null,cell:batch.cell??null,lod:batch.lod??null,
   attributeBytes:Object.values(mesh.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0),indexBytes:mesh.geometry.index?.array.byteLength??0,
   instanceMatrixBytes:mesh.instanceMatrix?.array.byteLength??0,geometryBytes:bytes(mesh.geometry)+(mesh.instanceMatrix?.array.byteLength??0)});
  const owner=batches=>{const rows=batches.map(batchBytes);return {geometryBytes:rows.reduce((n,b)=>n+b.geometryBytes,0),batches:rows};};
  const kit=owner([...(local?.kit.batches??[]),...external]),wires=owner(local?.wires??[]),dressing=owner(local?.dressing.batches??[]);
  const signs=owner((local?.children.signs?.meshes??[]).map(mesh=>({mesh}))),bikes=owner((local?.children.bikes?.meshes??[]).map(mesh=>({mesh}))),decals=owner((local?.children.decals?.meshes??[]).map(mesh=>({mesh})));
  Object.assign(signs,{pages:sign?.pages??0,textureBytes:(sign?.textureBytes??0)+(local?.placeholder?4:0),cpuBytes:(sign?.cpuBytes??0)+(local?.placeholder?4:0),sourceBufferBytes:sign?.sourceBufferBytes??0,
   cpuBackingBytes:signs.geometryBytes+(sign?.sourceBufferBytes??0)+(sign?.cpuBytes??0)+(local?.placeholder?4:0)});
  Object.assign(bikes,{gpuBytes:bike?.resources.gpuBytes??0,cpuBytes:bike?.resources.cpuBytes??0,textureBytes:(bike?.resources.gpuBytes??0)-bikeGeometryBytes,
   cpuBackingBytes:bikes.geometryBytes+(bike?.resources.cpuBytes??0)-bikeGeometryBytes});
  const checks=Object.fromEntries([['texture',textureBytes+sharedBytes],['cpuBacking',cpuBackingBytes+(shared?.cpuRetainedBytes??0)]].map(([key,usedBytes])=>
   [key,{usedBytes,limitBytes:limit,marginBytes:limit-usedBytes,marginPercent:100*(limit-usedBytes)/limit,excessBytes:Math.max(0,usedBytes-limit),fits:usedBytes<=limit}]));
  return {complete:!!local?.childrenReady,geometryBytes,externalGeometryBytes,textureBytes,cpuBackingBytes,sharedTextureBytes:sharedBytes,sharedCpuBackingBytes:shared?.cpuRetainedBytes??0,
   owners:{kit,wires,dressing,signs,bikes,decals},shared:shared?{...shared,pools:(shared.pools??[]).map(p=>({...p,owner:'sharedMaterialLibrary'}))}:null,
   checks,failedInequalities:Object.entries(checks).filter(([,v])=>!v.fits).map(([key,v])=>({key,excessBytes:v.excessBytes})),
   rangeMetadataRows,gpuBytes:geometryBytes+textureBytes,limitBytes:limit,fits:textureBytes+sharedBytes<=limit&&cpuBackingBytes+(shared?.cpuRetainedBytes??0)<=limit,
   textures:textures.size+(sign?.pages??0)+(bike?.resources.textures??0)+(local?.placeholder?1:0),canvases:sign?.canvasCount??0,renderTargets:bike?.resources.renderTargets??0,
   warmRegistrations:(local?.warm.length??0)+(sign?.warmRegistrations??0)+(bike?.resources.warmRegistrations??0),leaseSlots:(local?.lease?.slots.length??0)+(decal?.leaseSlots??0),
   bakePeakBytes:bike?.resources.bakePeakBytes??0};
 }
 function frameStats(){
  const costs=last??{profile,...blank(),callsTotal:0,trianglesPipeline:0,perPass:Object.fromEntries([1,2,3,4,5,6,7,8].map(p=>[p,blank()])),street:blank(),cells:[],budget:null,complete:false};
  const signStats=current?.children.signs?.frameStats();
  if(signStats&&current.signSelection){
   signStats.near=current.signSelection.filter(s=>s.kind==='near').length;signStats.cards=current.signSelection.filter(s=>s.kind==='card').length;
  }
  return copy({...costs,resources:resourceStats(),residency:residencyStats(),ready:!!current?.ready,disposed,contextLost:lost,failure,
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
 const api={meshes,get ready(){if(current?.ready&&current.signPending)return current.signWork.then(()=>api);return work;},update,frameStats,dispose,contextLost,restore,get library(){return current?.library??null;}};
 listen();
 init();return api;
}
