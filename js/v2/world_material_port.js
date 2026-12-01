import { BufferAttribute, ShaderLib } from 'three';

export const WORLD_MATERIAL_PORT_VERSION = 1;
const classes = ['concrete','metal','soft','glass','sign','emit'];
const converted = new Set(['concrete','metal','soft']);
const profiles = ['T0','T1','T2','T2M','T3'];
const stateKeys = ['side','shadowSide','transparent','opacity','depthWrite','depthTest','alphaTest','alphaToCoverage','premultipliedAlpha','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','forceSinglePass','vertexColors','flatShading','fog','toneMapped'];
const surfaceFeature = 'nx05-world-surface-v1';
const fail = message => { throw new TypeError('NX05: '+message); };
function aborted(signal) {
  if(signal?.aborted)throw signal.reason ?? new DOMException('World material acquisition aborted','AbortError');
}
function replace(source, anchor, code) {
  if(!source.includes(anchor))throw new Error('NX05: missing shader anchor '+anchor);
  return source.replace(anchor,code);
}
function cloneMaterial(source, feature) {
  const clone=source.clone(), srcKey=source.customProgramCacheKey();
  // Material.copy does not preserve hooks/defines, and JSON-copies userData.
  // Keep the live XB3 pool/wet uniforms; only this clone gets our feature.
  clone.defines={...source.defines};clone.userData={...source.userData,nx05WorldClone:true};
  if(source.userData.gfx)clone.userData.gfx=source.userData.gfx;
  clone.onBeforeCompile=(shader,...args)=>{source.onBeforeCompile.call(clone,shader,...args);};
  clone.onBeforeRender=(...args)=>source.onBeforeRender.call(clone,...args);
  clone.customProgramCacheKey=()=>srcKey+'|'+feature;
  return clone;
}
function surfaceClone(source, descriptor) {
  const clone=cloneMaterial(source,surfaceFeature), prior=clone.onBeforeCompile;
  for(const key of stateKeys)clone[key]=descriptor.fixedState[key];
  // D7 has authored smooth geometry and scalar aSurface, without normal/detail
  // textures. The library's wet albedo/saturation/roughness response stays live.
  delete clone.defines.GFX_DETAIL;
  clone.name=`g15.street.${descriptor.class}.xb3`;
  clone.onBeforeCompile=(shader,...args)=>{
    prior(shader,...args);
    shader.vertexShader=replace(shader.vertexShader,'#include <common>',`#include <common>
attribute vec3 nx05Paint;
attribute vec2 aSurface;
varying vec3 vNx05Paint;
varying vec2 vNx05Surface;`);
    shader.vertexShader=replace(shader.vertexShader,'#include <begin_vertex>',`#include <begin_vertex>
vNx05Paint=nx05Paint;
vNx05Surface=aSurface;`);
    shader.fragmentShader=replace(shader.fragmentShader,'#include <common>',`#include <common>
varying vec3 vNx05Paint;
varying vec2 vNx05Surface;`);
    // The checked insertion is AFTER XB3's texture/tint/luminance selection,
    // BEFORE its wet response. Canonical non-tint rows must not erase D7 paint.
    shader.fragmentShader=replace(shader.fragmentShader,'float gfxExposure=',`gfxAlbedoLin=gfxHasTint
  ? (vGfx3.w>1.5?vGfxTint:vGfxTint*max(vGfx5.rgb,vec3(0.000001)))
  : vNx05Paint;
gfxNumeric=vec4(0.5,0.5,vNx05Surface.x,1.0);
float gfxExposure=`);
    shader.fragmentShader=replace(shader.fragmentShader,'roughnessFactor=vGfx0.z;','roughnessFactor=vNx05Surface.x;');
    shader.fragmentShader=replace(shader.fragmentShader,'float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;','float metalnessFactor=vNx05Surface.y;');
  };
  return clone;
}
function localClone(source,key){
  const clone=cloneMaterial(source,`nx05-world-local-${key}-v1`),prior=clone.onBeforeCompile;
  clone.onBeforeCompile=(shader,...args)=>{
    prior(shader,...args);
    // D7's literal replacements run before Three expands shader chunks. Keep
    // the no-port path intact; enforce authored surfaces on this scoped clone
    // at the includes that actually exist at onBeforeCompile time in r186.
    for(const [chunk,field,component]of [['roughnessmap_fragment','roughnessFactor','x'],['metalnessmap_fragment','metalnessFactor','y']]){
      const anchor=`#include <${chunk}>`;shader.fragmentShader=replace(shader.fragmentShader,anchor,anchor+`\n${field}=vSurface.${component};`);
    }
  };
  return clone;
}
function validateDescriptor(mesh,d,profile) {
  const geometry=mesh?.geometry, count=geometry?.attributes?.position?.count;
  if(!mesh?.isMesh||mesh.isInstancedMesh||mesh.isBatchedMesh||mesh.parent||!geometry?.isBufferGeometry||!count)fail('bind needs a detached final Mesh');
  if(!d||!Object.isFrozen(d)||!d.owner?.isGroup||typeof d.cell!=='string'||!classes.includes(d.class)||d.profile!==(['T0','T1'].includes(profile)?'T1':'T3'))fail('invalid descriptor owner/cell/class/profile');
  if(mesh.userData.cell!==d.cell||mesh.userData.materialClass!==d.class||d.legacyMaterial!==mesh.material||!d.legacyMaterial?.isMeshStandardMaterial)fail('descriptor does not identify this mesh');
  const layouts={position:3,normal:3,uv:2,color:3,aSurface:2};
  for(const [key,size]of Object.entries(layouts)){
    const attr=geometry.attributes[key];
    if(!attr||attr.itemSize!==size||attr.count!==count||attr.isInstancedBufferAttribute)fail('invalid final attribute '+key);
  }
  if(d.uv!==geometry.attributes.uv||d.aSurface!==geometry.attributes.aSurface||!geometry.boundingBox||!geometry.boundingSphere)fail('missing final UV/surface/bounds');
  if(!Array.isArray(d.paint)||!Object.isFrozen(d.paint)||d.paint.length!==count||d.paint.some(p=>typeof p!=='string'||!/^#[a-f0-9]{6}$/i.test(p)))fail('invalid immutable sRGB paint');
  if(!Array.isArray(d.surface)||!Object.isFrozen(d.surface)||d.surface.length!==count*2||d.surface.some((v,i)=>!Number.isFinite(v)||v<0||v>1||v!==d.aSurface.array[i]))fail('invalid immutable surface');
  const atlas=d.atlas;
  if(!atlas||!Object.isFrozen(atlas)||(atlas.texture!==null&&!atlas.texture?.isTexture)||!Array.isArray(atlas.rects)||!Object.isFrozen(atlas.rects))fail('invalid atlas');
  let at=0;
  for(const row of atlas.rects){
    if(!Object.isFrozen(row)||row.start!==at||!Number.isInteger(row.count)||row.count<=0||typeof row.key!=='string'||typeof row.sourceId!=='string'||typeof row.sourceClass!=='string'||!Object.isFrozen(row.rect)||row.rect.length!==4||row.rect.some(v=>!Number.isFinite(v)||v<0||v>1))fail('invalid atlas rect');
    at+=row.count;
  }
  if(at!==count)fail('incomplete atlas rect coverage');
  if(!Object.isFrozen(d.fixedState)||stateKeys.some(k=>d.fixedState[k]!==d.legacyMaterial[k])||d.feature!==(d.class==='glass'?'glass':['sign','emit'].includes(d.class)?'atlas':'surface'))fail('invalid fixed state/feature');
}

/** A ready, opt-in producer adapter. The caller supplies the session library
 * and its capacity plan; this module never imports or disposes a session. */
export async function createWorldMaterialPort({library,profile,materialIds,signal}={}) {
  if(!library||profiles.indexOf(profile)<0||library.profile!==profile||['acquire','release','place','material','prepare','setInstance','stats'].some(k=>typeof library[k]!=='function')||library.catalog?.schema!=='hp.gfx.materials/1')fail('invalid library/profile');
  if(signal!=null&&(typeof signal.aborted!=='boolean'||typeof signal.addEventListener!=='function'))fail('invalid signal');
  aborted(signal);
  const rows=new Map(library.catalog.materials.map(r=>[r.uid,r]));
  if(!materialIds||Object.keys(materialIds).length!==classes.length||Object.keys(materialIds).some(k=>!classes.includes(k)))fail('materialIds must map all six classes');
  const ids=Object.freeze(Object.fromEntries(classes.map(key=>{
    const id=materialIds[key], row=rows.get(id);
    if(typeof id!=='string'||!row||row.kind==='mask'||['cut','decal'].includes(row.renderClass))fail('expected canonical opaque row for '+key);
    return [key,id];
  })));
  let lease;
  try {
    await library.ready;aborted(signal);
    lease=await library.acquire([...new Set(Object.values(ids))]);aborted(signal);
    for(const id of Object.values(ids)){
      const p=library.place(id);
      if(p.kind!=='opaque'||!Number.isInteger(p.layer)||p.layer<0)fail('incompatible acquired pool/program '+id);
      const source=library.material(p.poolKey,p.kind);
      if(source.userData.gfx?.poolKey!==p.poolKey||source.userData.gfx?.kind!==p.kind||!source.isMeshStandardMaterial||source.transparent||!source.depthWrite)fail('incompatible library fixed state '+id);
    }
  }catch(error){if(lease)library.release(lease);throw error;}
  const active=new Set(), counters={converted:0,local:0}, totals={converted:0,local:0};
  let closing=false,ownedLease=lease,attributeBytes=0,released=0;
  function finish(){if(closing&&!active.size&&ownedLease){library.release(ownedLease);ownedLease=null;}}
  function bind(mesh,d) {
    if(closing)fail('port disposed');
    validateDescriptor(mesh,d,profile);
    const route=converted.has(d.class)?'converted':'local',g=mesh.geometry,original=mesh.material,oldColor=g.attributes.color;
    const oldHint=g.userData.gfxMaterialId,oldAttributes=new Map(Object.entries(g.attributes));
    let material,bytes=0;
    function restore(){
      mesh.material=original;
      for(const key of Object.keys(g.attributes))if(!oldAttributes.has(key))g.deleteAttribute(key);
      for(const [key,value]of oldAttributes)g.setAttribute(key,value);
      if(oldHint===undefined)delete g.userData.gfxMaterialId;else g.userData.gfxMaterialId=oldHint;
    }
    try {
      if(route==='converted'){
        if(['gfxLayer','gfxTint','gfxAux','nx05Paint'].some(k=>g.attributes[k]))fail('geometry is already prepared/owned');
        const id=ids[d.class],p=library.place(id),source=library.material(p.poolKey,p.kind);
        material=surfaceClone(source,d);mesh.material=material;
        g.userData.gfxMaterialId=id;
        // Keep authored linear THREE.Color floats exactly. color now means AO;
        // paintHex below still receives the ORIGINAL sRGB source, never floats.
        g.setAttribute('nx05Paint',oldColor);
        g.setAttribute('color',new BufferAttribute(new Uint8Array(oldColor.count*3).fill(255),3,true));
        library.prepare(mesh);
        for(let i=0;i<d.paint.length;i++)library.setInstance(mesh,i,id,{paintHex:d.paint[i],shelter:0,mode:3,offset:[0,0]});
        for(const key of ['gfxLayer','gfxTint','gfxAux','color'])bytes+=g.attributes[key].array.byteLength;
        // Fail while still detached if upstream Three/XB3 anchors drift.
        material.onBeforeCompile({vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}});
      } else {
        material=localClone(original,d.class);mesh.material=material;
        material.onBeforeCompile({vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}});
      }
    }catch(error){restore();material?.dispose();throw error;}
    let live=true;
    const binding={material,route,update({hour}={}){
      if(!Number.isFinite(hour)||hour<0||hour>=24)fail('invalid hour');
      if(live&&d.class==='emit')material.emissiveIntensity=hour>=18||hour<6?1:0;
    },release(){
      if(!live)return;live=false;active.delete(binding);counters[route]--;released++;attributeBytes-=bytes;
      // Successful buffers belong to the final geometry. Three discovers GPU
      // buffers from its CURRENT attributes at geometry.dispose(); deleting or
      // restoring them here would orphan the uploaded gfx/AO buffers.
      mesh.material=original;try{material.dispose();}finally{finish();}
    }};
    active.add(binding);counters[route]++;totals[route]++;attributeBytes+=bytes;
    return Object.freeze(binding);
  }
  return Object.freeze({version:WORLD_MATERIAL_PORT_VERSION,bind,dispose(){closing=true;finish();},stats(){
    const shared=library.stats();
    return {profile,closing,materialIds:ids,routes:{...counters},totalRoutes:{...totals},bindings:active.size,clones:active.size,attributeBytes,released,leases:ownedLease?1:0,
      sharedTexturePoolBytes:shared.allocated,sharedTexturePoolUsed:shared.pools.reduce((n,p)=>n+p.used,0),pendingUploads:shared.pendingUploads};
  }});
}
