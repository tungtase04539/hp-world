import {Matrix4,ShaderLib} from 'three';

// Optional caller-owned bridge. The page supplies its existing material library.
export const HOME_MATERIAL_PORT_ADAPTER_VERSION = 1;
export const HOME_MATERIAL_IDS = Object.freeze({metal:'flat:metal'});
const PROFILES=['T0','T1','T2','T2M','T3'];
const CLASSES=new Set(['matte','wood','fabric','plastic','metal','glass','emit','decal','finish']);
const STATE=['type','opacity','transparent','depthWrite','side','forceSinglePass','blending','toneMapped','alphaTest','roughness','metalness','envMapIntensity'];
const thenable=value=>value!=null&&typeof value.then==='function';
const abortError=()=>new DOMException('Home material acquisition aborted','AbortError');
const checked=(source,anchor,value)=>{
  if(source.indexOf(anchor)<0||source.indexOf(anchor)!==source.lastIndexOf(anchor))throw Error('NX54 missing/ambiguous shader anchor: '+anchor);
  return source.replace(anchor,value);
};
const metres=(kind,finish)=>kind==='fabric'?.5:finish?.includes('gach_bong')?.8:finish?.includes('gach_the')?.48:finish?.includes('men_60')?.6:1;
function validateDescriptor(mesh,d,profile){
  if(!mesh?.isInstancedMesh||!mesh.geometry?.isBufferGeometry||mesh.parent||Array.isArray(mesh.material)||!mesh.material?.isMaterial||mesh.instanceColor)throw TypeError('NX54 bind requires an unparented final G7 mesh without instanceColor');
  if(!d||thenable(d)||typeof d.cellId!=='string'||!d.cellId||!CLASSES.has(d.materialClass)||!Number.isInteger(d.tier)||`T${d.tier}`!==(profile==='T2M'?'T2':profile))throw TypeError('NX54 invalid descriptor cell/class/tier');
  if(!['b','c','p'].includes(d.primitive)||mesh.geometry.type!==({b:'BoxGeometry',c:'CylinderGeometry',p:'PlaneGeometry'})[d.primitive]||d.finish!==null&&(typeof d.finish!=='string'||!d.finish)||typeof d.cutaway!=='boolean')throw TypeError('NX54 invalid primitive/finish/cutaway');
  const count=mesh.count,g=mesh.geometry,a=g.getAttribute('g7Radii');
  if(!Number.isInteger(count)||count<1||!Array.isArray(d.paint)||d.paint.length!==count||d.paint.some(p=>!Array.isArray(p)||p.length!==3||p.some(v=>!Number.isFinite(v)||v<0||v>1)))throw TypeError('NX54 invalid final sRGB paint');
  if(!a||d.g7Radii!==a||!a.isInstancedBufferAttribute||a.itemSize!==2||a.count!==count||a.array.length!==count*2||a.normalized||a.meshPerAttribute!==1||!Array.from(a.array).every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw TypeError('NX54 invalid g7Radii identity/layout');
  if(d.map!==(mesh.material.map??null)||d.map&&!d.map.isTexture||d.uvMetres!==(d.map&&d.materialClass!=='decal'?metres(d.materialClass,d.finish):null))throw TypeError('NX54 invalid map identity/metre scale');
  const s=d.state,m=mesh.material;
  if(!s||thenable(s)||!STATE.every(k=>s[k]===m[k])||!['transparent','depthWrite','forceSinglePass','toneMapped'].every(k=>typeof s[k]==='boolean')||!Number.isInteger(s.side)||s.side<0||s.side>2||!Number.isInteger(s.blending))throw TypeError('NX54 mismatched material state');
  for(const key of ['opacity','alphaTest','roughness','metalness'])if((key in m)&&(!Number.isFinite(s[key])||s[key]<0||s[key]>1))throw TypeError('NX54 invalid state '+key);
  if('envMapIntensity' in m&&(!Number.isFinite(s.envMapIntensity)||s.envMapIntensity<0))throw TypeError('NX54 invalid environment intensity');
  const matrix=new Matrix4();
  const determinant=mesh.matrix.determinant();
  if(![...mesh.position,...mesh.quaternion,...mesh.scale].every(Number.isFinite)||!mesh.matrix.elements.every(Number.isFinite)||!Number.isFinite(determinant)||determinant<=0||!mesh.instanceMatrix||mesh.instanceMatrix.itemSize!==16||mesh.instanceMatrix.count!==count||mesh.instanceMatrix.array.length!==count*16||!Array.from(mesh.instanceMatrix.array).every(Number.isFinite))throw TypeError('NX54 invalid final transforms');
  for(let i=0;i<count;i++){
    const det=matrix.fromArray(mesh.instanceMatrix.array,i*16).determinant();
    if(!Number.isFinite(det)||det<=0)throw TypeError('NX54 invalid instance transform');
  }
}
function localReason(d){
  if(d.cutaway)return 'cutaway';
  if(d.map)return 'textured';
  if(d.materialClass!=='metal')return 'unmapped_class';
  if(d.state.transparent||d.state.opacity!==1)return 'non_opaque';
  return null;
}
function sourceMaterial(library){
  const p=library.place('flat:metal');
  if(!Number.isInteger(p.layer)||p.layer<0||p.kind!=='opaque')throw TypeError('NX54 flat:metal requires an acquired opaque placement');
  const src=library.material(p.poolKey,p.kind);
  if(!src?.isMeshStandardMaterial||src.transparent||!src.vertexColors||src.userData?.gfx?.poolKey!==p.poolKey||src.userData.gfx.kind!=='opaque'||!src.userData.gfx.uniforms||typeof src.onBeforeCompile!=='function'||typeof src.onBeforeRender!=='function'||typeof src.customProgramCacheKey!=='function')throw TypeError('NX54 incompatible material source');
  return src;
}

export async function createHomeMaterialPort({library,profile,materialIds=HOME_MATERIAL_IDS,signal}={}){
  if(!materialIds||typeof materialIds!=='object'||Array.isArray(materialIds)||thenable(materialIds)||![Object.prototype,null].includes(Object.getPrototypeOf(materialIds))||Reflect.ownKeys(materialIds).length!==1||materialIds.metal!=='flat:metal'||!Object.hasOwn(materialIds,'metal'))throw TypeError('NX54 v1 mapping must be exactly metal:flat:metal');
  if(!library||!PROFILES.includes(profile)||library.profile!==profile||!['acquire','release','place','material','prepare','setInstance'].every(k=>typeof library[k]==='function'))throw TypeError('NX54 invalid material library/profile');
  if(signal&&(!['addEventListener','removeEventListener'].every(k=>typeof signal[k]==='function')))throw TypeError('NX54 invalid abort signal');
  let lease,acquired=false,closing=false,leaseReleased=false,inProgress=0;
  const live=new Set(),bound=new WeakSet(),totals={bindings:0,converted:0,local:0};
  const finish=()=>{
    if(!closing||live.size||inProgress||!acquired||leaseReleased)return;
    leaseReleased=true;
    try{library.release(lease);}catch(error){leaseReleased=/library.*disposed|disposed.*library/i.test(error?.message??'')?'library_disposed':'release_failed';}
  };
  const abort=()=>{closing=true;signal?.removeEventListener('abort',abort);finish();};
  if(signal?.aborted)throw abortError();
  signal?.addEventListener('abort',abort,{once:true});
  try{
    await library.ready;if(closing||signal?.aborted)throw abortError();
    lease=await library.acquire(['flat:metal']);acquired=true;
    if(closing||signal?.aborted)throw abortError();
    sourceMaterial(library);
  }catch(error){abort();throw error;}

  function bind(mesh,d){
    if(closing)throw Error('NX54 material port disposed/aborted');
    validateDescriptor(mesh,d,profile);if(bound.has(mesh))throw Error('NX54 mesh already bound');
    const reason=localReason(d),old=mesh.material,hadId=Object.hasOwn(mesh.userData,'gfxMaterialId'),oldId=mesh.userData.gfxMaterialId;
    let clone,cloneReleased=false;
    const originalAttributes=new Map(Object.entries(mesh.geometry.attributes));
    const releaseClone=()=>{if(clone&&!cloneReleased){cloneReleased=true;clone.dispose();}};
    inProgress++;
    try{
      if(!reason){
        if(!old.isMeshStandardMaterial)throw TypeError('NX54 converted metal requires MeshStandardMaterial');
        const src=sourceMaterial(library),srcKey=src.customProgramCacheKey(),primitive=d.primitive;
        // Material.copy serializes userData. Exclude borrowed texture payloads
        // through a read-only facade, leaving the shared source untouched.
        const facade=Object.create(src);facade.userData={};clone=new src.constructor();clone.copy(facade);
        const scoped=Object.fromEntries(Object.entries(src.userData.gfx.uniforms).map(([k,u])=>[k,k==='gfxWet'?u:{...u,value:Array.isArray(u.value)?[...u.value]:u.value?.clone&&!u.value.isTexture?u.value.clone():u.value}]));
        const uniforms={nx54Roughness:{value:d.state.roughness},nx54Metalness:{value:d.state.metalness}};
        clone.userData={...src.userData,gfx:{...src.userData.gfx,uniforms:scoped},nx54:{uniforms,primitive,route:'converted'}};
        clone.onBeforeRender=src.onBeforeRender;
        for(const key of STATE)if(key!=='type'&&key in d.state)clone[key]=d.state[key];
        clone.onBeforeCompile=function(shader,...args){
          try{
          src.onBeforeCompile.call(clone,shader,...args);Object.assign(shader.uniforms,scoped,uniforms);
          shader.vertexShader='attribute vec2 g7Radii;\n'+shader.vertexShader;
          shader.vertexShader=checked(shader.vertexShader,'#include <begin_vertex>','#include <begin_vertex>\ntransformed.xz *= mix(g7Radii.y, g7Radii.x, position.y + 0.5);');
          shader.vertexShader=checked(shader.vertexShader,'#include <beginnormal_vertex>','#include <beginnormal_vertex>\nif (abs(objectNormal.y) < 0.5) objectNormal.y += g7Radii.y - g7Radii.x;');
          // Restore authored absolute colour after XB3's metal luminance clamp,
          // immediately before its sheltered wet response.
          shader.fragmentShader=checked(shader.fragmentShader,'float gfxExposure=','gfxAlbedoLin = vGfxTint;\nfloat gfxExposure=');
          shader.fragmentShader='uniform float nx54Roughness;\nuniform float nx54Metalness;\n'+shader.fragmentShader;
          shader.fragmentShader=checked(shader.fragmentShader,'float roughnessFactor=gfxNumeric.b;','float roughnessFactor=nx54Roughness;');
          shader.fragmentShader=checked(shader.fragmentShader,'roughnessFactor=vGfx0.z;','roughnessFactor=nx54Roughness;');
          shader.fragmentShader=checked(shader.fragmentShader,'float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;','float metalnessFactor=nx54Metalness;');
          }catch(cause){
            const error=new Error('NX54 material compilation failed: '+(cause?.message??String(cause)),{cause});error.code='HOME_MATERIAL_COMPILE_FAILED';throw error;
          }
        };
        clone.customProgramCacheKey=()=>srcKey+'|nx54-v1:metal:'+primitive;
        // Check the complete source/hook composition synchronously. A changed
        // anchor fails during construction/rebuild, before a renderer sees it.
        clone.onBeforeCompile({vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}});
        mesh.material=clone;mesh.userData.gfxMaterialId='flat:metal';library.prepare(mesh);
        if(closing)throw abortError();
        for(let i=0;i<mesh.count;i++){
          library.setInstance(mesh,i,'flat:metal',{paintHex:d.paint[i],shelter:1,mode:0,offset:[0,0]});
          if(closing)throw abortError();
        }
      }
      if(closing)throw abortError();
      const route=reason?'local':'converted';let active=true;
      const binding={material:clone??old,route,...(reason?{reason}:{}),release(){
        if(!active)return;active=false;live.delete(record);try{releaseClone();}finally{finish();}
      }};
      const record={binding,route,reason,materialClass:d.materialClass};
      live.add(record);bound.add(mesh);totals.bindings++;totals[route]++;
      return binding;
    }catch(error){
      mesh.material=old;
      if(hadId)mesh.userData.gfxMaterialId=oldId;else delete mesh.userData.gfxMaterialId;
      for(const name of Object.keys(mesh.geometry.attributes))if(!originalAttributes.has(name))mesh.geometry.deleteAttribute(name);
      try{releaseClone();}finally{throw error;}
    }finally{inProgress--;finish();}
  }
  function stats(){
    let converted=0,local=0;const byClass={},byReason={};
    for(const r of live){if(r.route==='converted')converted++;else local++;
      const cls=byClass[r.materialClass]??={converted:0,local:0};cls[r.route]++;
      if(r.reason)byReason[r.reason]=(byReason[r.reason]??0)+1;
    }
    return {profile,closing,leaseReleased,bindings:live.size,converted,local,byClass,byReason,totals:{...totals}};
  }
  return Object.freeze({version:1,bind,stats,dispose:abort});
}
