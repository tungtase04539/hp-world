// NX04: explicit, caller-owned XB3 adapter. Nothing registers or constructs it at boot.
export const SPECIAL_MATERIAL_PORT_ADAPTER_VERSION = 1;
const CLASSES=new Set(['floor','wood','fabric','plastic','metal','glass','matte','emit','emitSeat','decal','lightPool']);
const CONVERT=new Set(['floor','wood','fabric','plastic','metal']);
const PROFILES=['T0','T1','T2','T2M','T3'];
const thenable=value=>value!=null&&typeof value.then==='function';
const abortError=()=>new DOMException('Special material acquisition aborted','AbortError');
const checked=(source,anchor,value)=>{
  if(source.indexOf(anchor)<0||source.indexOf(anchor)!==source.lastIndexOf(anchor))throw Error('NX04 missing/ambiguous shader anchor: '+anchor);
  return source.replace(anchor,value);
};
function validateDescriptor(mesh,d,profile){
  if(!mesh?.isMesh||!mesh.geometry?.isBufferGeometry||mesh.parent||Array.isArray(mesh.material)||!mesh.material?.isMaterial)throw TypeError('NX04 bind requires an unparented final mesh');
  if(!d||thenable(d)||typeof d.cellId!=='string'||!d.cellId||!CLASSES.has(d.materialClass)||!Number.isInteger(d.tier)||d.tier<0||d.tier>3||`T${d.tier}`!==(profile==='T2M'?'T2':profile))throw TypeError('NX04 invalid descriptor cell/class/tier');
  if(!['b','c','p','floor','stringer','curtain'].includes(d.primitive)||!['batch','fade','floor','stringer','curtain','cutaway','backdrop','stage-lamp','stage-beam','light-pool'].includes(d.feature))throw TypeError('NX04 invalid descriptor feature');
  const count=mesh.isInstancedMesh?mesh.count:mesh.geometry.attributes.position?.count;
  if(!count||!Array.isArray(d.paint)||![1,count].includes(d.paint.length)||d.paint.some(p=>typeof p!=='string'||!/^#[0-9a-f]{6}$/i.test(p)))throw TypeError('NX04 invalid authored paint');
  if(!d.state||thenable(d.state)||!['opacity','transparent','depthWrite','side','forceSinglePass','blending','toneMapped','alphaTest'].every(k=>d.state[k]===mesh.material[k])||!Number.isFinite(d.state.opacity)||d.state.opacity<0||d.state.opacity>1)throw TypeError('NX04 invalid fixed state');
  if(d.map!==(mesh.material.map??null)||d.normal!==(mesh.material.normalMap??null))throw TypeError('NX04 mismatched local maps');
  if([d.map,d.normal].some(t=>t&&!t.isTexture))throw TypeError('NX04 invalid local map');
  for(const [name,size]of [['g23Taper',1],['g23Uv',4],['g23Opacity',1]]){
    const a=mesh.geometry.getAttribute(name)??null;
    if(d[name]!==a||a&&(a.itemSize!==size||!a.isInstancedBufferAttribute||!mesh.isInstancedMesh||a.count<mesh.count))throw TypeError('NX04 invalid feature attribute '+name);
  }
  if((d.feature==='batch'||d.feature==='fade')&&(!d.g23Taper||!d.g23Uv)||d.feature==='fade'&&!d.g23Opacity)throw TypeError('NX04 missing G23 attributes');
  if(!Array.from(mesh.matrix.elements).every(Number.isFinite)||mesh.isInstancedMesh&&!Array.from(mesh.instanceMatrix.array).every(Number.isFinite))throw TypeError('NX04 invalid final transforms');
}

export async function createSpecialMaterialPort({library,profile,materialIds,signal}={}){
  if(!library||!['acquire','release','place','material','prepare','setInstance'].every(k=>typeof library[k]==='function')||!PROFILES.includes(profile)||library.profile!==profile||!library.catalog?.materials)throw TypeError('NX04 invalid material library/profile');
  if(!materialIds||typeof materialIds!=='object'||Array.isArray(materialIds)||thenable(materialIds))throw TypeError('NX04 explicit materialIds mapping required');
  const rows=new Map(library.catalog.materials.map(r=>[r.uid,r])),mapping=new Map();
  for(const [cls,id]of Object.entries(materialIds)){
    if(!CONVERT.has(cls)&&cls!=='glass'||typeof id!=='string')throw TypeError('NX04 invalid material mapping '+cls);
    const row=rows.get(id),flat=id==='flat:glass'||id==='flat:metal';
    if(!flat&&(!row||row.kind!=='mat'||row.renderClass==='cut'||row.renderClass==='glass'||!row.tint))throw TypeError('NX04 mapping requires a canonical opaque tint-enabled row: '+id);
    if(cls==='glass'&&id!=='flat:glass'||cls!=='glass'&&id==='flat:glass')throw TypeError('NX04 glass mapping must be flat:glass');
    mapping.set(cls,id);
  }
  for(const cls of [...CONVERT,...(['T0','T1'].includes(profile)?[]:['glass'])])if(!mapping.has(cls))throw TypeError('NX04 missing caller mapping: '+cls);
  let lease,closing=false,released=false,bindingInProgress=0;const live=new Set(),bound=new WeakSet(),totals={converted:0,local:0};
  const finish=()=>{if(closing&&!live.size&&!bindingInProgress&&!released&&lease){released=true;signal?.removeEventListener('abort',abort);library.release(lease);}};
  const abort=()=>{closing=true;finish();};
  if(signal?.aborted)throw abortError();
  signal?.addEventListener('abort',abort,{once:true});
  try{
    await library.ready;if(closing||signal?.aborted)throw abortError();
    lease=await library.acquire([...new Set(mapping.values())]);
    if(closing||signal?.aborted)throw abortError();
    for(const id of mapping.values()){
      const p=library.place(id);if(p.layer==null||p.kind!=='opaque')throw TypeError('NX04 mapping must acquire an opaque fixed state: '+id);
      const src=library.material(p.poolKey,p.kind);
      if(!src.isMeshStandardMaterial||!src.userData?.gfx||src.transparent||!src.vertexColors)throw TypeError('NX04 incompatible XB3 source');
    }
  }catch(error){closing=true;try{finish();}finally{signal?.removeEventListener('abort',abort);}throw error;}
  function bind(mesh,d){
    if(closing)throw Error('NX04 material port disposed/aborted');
    validateDescriptor(mesh,d,profile);if(bound.has(mesh))throw Error('NX04 mesh already bound');
    const converted=CONVERT.has(d.materialClass)||d.materialClass==='glass'&&d.tier>=2;
    const old=mesh.material;let clone,cloneReleased=false;
    const releaseClone=()=>{if(clone&&!cloneReleased){cloneReleased=true;clone.dispose();}};
    bindingInProgress++;
    try{
      if(converted){
        if(!old.isMeshStandardMaterial||!['roughness','metalness'].every(k=>Number.isFinite(d.state[k])&&d.state[k]>=0&&d.state[k]<=1&&d.state[k]===old[k]))throw TypeError('NX04 converted class must use finite MeshStandardMaterial state');
        if(mesh.instanceColor)throw TypeError('NX04 converted bindings forbid instanceColor');
        const id=mapping.get(d.materialClass);if(!id)throw TypeError('NX04 missing caller mapping: '+d.materialClass);
        const p=library.place(id),src=library.material(p.poolKey,p.kind),srcKey=src.customProgramCacheKey();
        // Material.copy serializes userData, including texture payloads. A
        // read-only facade excludes that payload without touching shared state.
        const copySource=Object.create(src);copySource.userData={};
        clone=new src.constructor();clone.copy(copySource);
        const scopedUniforms=Object.fromEntries(Object.entries(src.userData.gfx.uniforms).map(([k,u])=>[k,k==='gfxWet'?u:{value:Array.isArray(u.value)?[...u.value]:u.value}]));
        clone.userData={...src.userData,gfx:{...src.userData.gfx,uniforms:scopedUniforms}};
        clone.onBeforeRender=src.onBeforeRender;
        const feature=['nx04-v1',d.materialClass,d.feature,d.g23Taper?'taper':'',d.g23Uv?'uv':'',d.g23Opacity?'fade':'',d.map?'map':'',d.normal?'normal':''].filter(Boolean).join(':');
        const row=rows.get(id),token=row&&library.catalog.tokens.find(t=>t.id===row.tok);
        const srgbToLinear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
        const uniforms={nx04TintScale:{value:row?token.albedo_srgb.typ.map(srgbToLinear):[1,1,1]},nx04Map:{value:d.map},nx04Roughness:{value:d.state.roughness},nx04Metalness:{value:d.state.metalness}};
        clone.userData.nx04={feature,cellId:d.cellId,uniforms,route:'converted'};
        clone.transparent=d.state.transparent;clone.depthWrite=d.state.depthWrite;clone.side=d.state.side;clone.forceSinglePass=d.state.forceSinglePass;clone.opacity=d.state.opacity;
        clone.blending=d.state.blending;clone.toneMapped=d.state.toneMapped;
        clone.roughness=d.state.roughness;clone.metalness=d.state.metalness;
        // Fading and glass must reach their authored alpha even below XB3's
        // opaque alphaTest threshold. Their distinct feature keys scope state.
        if(clone.transparent)clone.alphaTest=0;
        clone.map=d.map;clone.normalMap=d.normal;
        clone.onBeforeCompile=function(shader,...args){
          src.onBeforeCompile.call(clone,shader,...args);
          Object.assign(shader.uniforms,scopedUniforms,uniforms);
          if(d.g23Taper){
            shader.vertexShader='attribute float g23Taper;\n'+shader.vertexShader;
            shader.vertexShader=checked(shader.vertexShader,'#include <begin_vertex>','#include <begin_vertex>\ntransformed.xz *= mix(1.0, g23Taper, clamp(position.y + 0.5, 0.0, 1.0));');
          }
          if(d.g23Uv){
            shader.vertexShader='attribute vec4 g23Uv;\n'+shader.vertexShader;
            shader.vertexShader=checked(shader.vertexShader,'vGfxUV = uv;','vGfxUV = g23Uv.xy + uv * g23Uv.zw;');
            if(d.map)shader.vertexShader=checked(shader.vertexShader,'#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = g23Uv.xy + vMapUv * g23Uv.zw;\n#endif');
          }
          if(d.g23Opacity){
            shader.vertexShader='attribute float g23Opacity;\nvarying float vG23Opacity;\n'+shader.vertexShader;
            shader.vertexShader=checked(shader.vertexShader,'#include <begin_vertex>','vG23Opacity = g23Opacity;\n#include <begin_vertex>');
            shader.fragmentShader='varying float vG23Opacity;\n'+shader.fragmentShader;
            shader.fragmentShader=checked(shader.fragmentShader,'#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a *= vG23Opacity;');
          }
          // The real setInstance feed carries authored paint. Preserve its
          // absolute G23 colour (including the hall's navigation contrast)
          // before XB3 wet response. Manifest token rows convert at vertex_end.
          const anchor='float gfxExposure=';
          shader.fragmentShader=checked(shader.fragmentShader,anchor,
            'gfxAlbedoLin = vGfxTint * (vGfx3.w>1.5 ? vec3(1.0) : nx04TintScale);\n'+
            (d.map?'gfxAlbedoLin *= texture2D(nx04Map, vMapUv).rgb;\n':'')+anchor);
          shader.fragmentShader='uniform vec3 nx04TintScale;\nuniform float nx04Roughness;\nuniform float nx04Metalness;\n'+(d.map?'uniform sampler2D nx04Map;\n':'')+shader.fragmentShader;
          // Class BRDF stays local; XB3 wet roughness, normals, AO,
          // environment and injected lighting/fog hooks remain active.
          shader.fragmentShader=checked(shader.fragmentShader,'float roughnessFactor=gfxNumeric.b;','float roughnessFactor=nx04Roughness;');
          shader.fragmentShader=checked(shader.fragmentShader,'roughnessFactor=vGfx0.z;','roughnessFactor=nx04Roughness;');
          shader.fragmentShader=checked(shader.fragmentShader,'float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;','float metalnessFactor=nx04Metalness;');
          if(d.normal)shader.fragmentShader=checked(shader.fragmentShader,'#include <clearcoat_normal_fragment_maps>','#include <normal_fragment_maps>\n#include <clearcoat_normal_fragment_maps>');
        };
        clone.customProgramCacheKey=()=>srcKey+'|'+feature;
        mesh.material=clone;mesh.userData.gfxMaterialId=id;
        library.prepare(mesh);
        if(closing)throw abortError();
        const count=mesh.isInstancedMesh?mesh.count:mesh.geometry.attributes.position.count;
        for(let i=0;i<count;i++)library.setInstance(mesh,i,id,{paintHex:d.paint[d.paint.length===1?0:i],shelter:0,mode:d.map?3:0,offset:[0,0]});
      }else if(old.isMeshStandardMaterial)throw TypeError('NX04 opaque standard surface cannot use local route');
      const route=converted?'converted':'local';let active=true;
      const binding={material:clone??old,route,release(){
        if(!active)return;active=false;live.delete(binding);try{releaseClone();}finally{finish();}
      }};
      live.add(binding);bound.add(mesh);totals[route]++;if(closing){binding.release();throw abortError();}return binding;
    }catch(error){mesh.material=old;releaseClone();throw error;}
    finally{bindingInProgress--;finish();}
  }
  return Object.freeze({version:1,bind,stats(){return {profile,closing,leaseReleased:released,bindings:live.size,converted:[...live].filter(b=>b.route==='converted').length,local:[...live].filter(b=>b.route==='local').length,totals:{...totals}};},
    dispose(){closing=true;signal?.removeEventListener('abort',abort);finish();}});
}
