// Street-owned lettering faces/cards only. No registry, placement producer or world hook.
import * as THREE from 'three';
import {createStreetSignAtlas, validateStreetSign, STREET_SIGN_PALETTES as PALETTES} from './sign_atlas.js';
import {STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {registerWarm} from '../warmup.js';
import {disposeStreetGeometry} from './residency.js';

export const STREET_SIGN_PALETTES = PALETTES;
let factorySerial=0;
const indices=[0,1,2,0,2,3];
function corners(sign){
  const [w,h]=sign.size, yaw=sign.pose.yaw+(sign.blade?Math.PI/2:0), c=Math.cos(yaw),s=Math.sin(yaw), offset=.002;
  return [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>[sign.pose.x+c*x+s*offset,sign.pose.y+y,sign.pose.z-s*x+c*offset]);
}
export function streetSignBounds(sign){
  const rows=corners(sign);return Object.freeze({min:Object.freeze([0,1,2].map(i=>Math.min(...rows.map(r=>r[i])))),max:Object.freeze([0,1,2].map(i=>Math.max(...rows.map(r=>r[i]))))});
}

export function buildStreetSigns(plan, options = {}) {
  if(!plan||!Array.isArray(plan.signs))throw Error('A COMMON sign plan is required');
  const profile=options.profile??plan.profile??'T3', radii=STREET_RULES.caps.lod_radius_m[profile];
  if(!radii)throw Error('Unknown sign profile');
  const signs=plan.signs.map(validateStreetSign).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0), ids=new Set(signs.map(s=>s.id));
  if(ids.size!==signs.length)throw Error('Duplicate sign descriptor ID');
  const meshes=[], batches=new Map(), mounts=new Map(), records=new Map(), night={value:0};
  const prefix=options.id??`street.sign-lettering.${++factorySerial}`, warm=options.registerWarm??registerWarm;
  let disposed=false,lost=false,visible=true,camera={x:0,y:0,z:0},revision=0,generation=0;
  const reservedBufferBytes=signs.length*6*11*Float32Array.BYTES_PER_ELEMENT*(options.maxPages??4)*2;
  const atlas=createStreetSignAtlas({...options,profile,reservedBufferBytes,contextTarget:undefined});
  const kindsFor=sign=>options.kindsFor?.(sign)??(profile==='T0'||options.cardOnly?['card']:['near','card']);
  if(signs.reduce((n,s)=>n+kindsFor(s).length,0)>atlas.frameStats().capacity){atlas.dispose();throw Error('Sign plan exceeds bounded atlas admission capacity');}
  function material(texture,page,geometry){
    const m=new THREE.MeshLambertMaterial({map:texture,color:0xffffff,side:THREE.DoubleSide,emissive:0x000000});
    m.name='street-owned-lettering';
    m.onBeforeCompile=shader=>{
      shader.uniforms.streetNight=night;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float streetGlow;\nattribute vec2 streetRect;\nvarying float vStreetGlow;\nvarying vec2 vStreetRect;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvStreetGlow = streetGlow;\nvStreetRect = streetRect;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float streetNight;\nvarying float vStreetGlow;\nvarying vec2 vStreetRect;')
        // Mirror inside this atlas entry, sharing the corrected UV with the night glow.
        .replace('#include <map_fragment>','#ifdef USE_MAP\nvec2 streetUv = vMapUv;\nif (!gl_FrontFacing) streetUv.x = vStreetRect.x + vStreetRect.y - streetUv.x;\n#endif\n'+THREE.ShaderChunk.map_fragment.replaceAll('vMapUv','streetUv'))
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += texture2D(map, streetUv).rgb * vStreetGlow * streetNight;');
    };
    m.customProgramCacheKey=()=> 'street-owned-lettering/2';
    const mesh=new THREE.Mesh(geometry,m);
    let unregister;
    try { unregister=warm({id:prefix+'.page'+page,material:m,object:mesh,targets:['scene'],profiles:[profile]});
      if(typeof unregister!=='function')throw Error('Sign warm registration requires an owner disposer'); }
    catch(error){m.dispose();throw error;}
    return {mesh,unregister};
  }
  function clearBatches(){
    for(const {mesh,unregister} of batches.values()){unregister();disposeStreetGeometry(mesh);mesh.material.dispose();}
    batches.clear();meshes.length=0;
  }
  function availableRecord(rec){return !disposed&&!lost&&rec.kinds.every(kind=>!!rec.leases[kind]?.entry);}
  function readyRecord(rec){return availableRecord(rec)&&rec.kinds.every(kind=>!rec.leases[kind].entry.pending);}
  function choose(rec){
    if(!visible||!availableRecord(rec))return null;
    const dx=rec.sign.pose.x-camera.x,dz=rec.sign.pose.z-camera.z,distance=Math.hypot(dx,dz);
    if(distance>radii[2])return null;
    return rec.kinds.includes('near')&&distance<=radii[0]?'near':'card';
  }
  function render(){
    if(disposed||lost)return;
    const groups=new Map();
    // Every resident page gets its real material before ready resolves, including currently distant faces.
    for(const rec of records.values())for(const kind of rec.kinds){
      const entry=rec.leases[kind].entry;if(!entry||batches.has(entry.page))continue;
      const geometry=new THREE.BufferGeometry(), capacity=signs.length*6;
      geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(capacity*3),3));
      geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(capacity*3),3));
      geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(capacity*2),2));
      geometry.setAttribute('streetRect',new THREE.BufferAttribute(new Float32Array(capacity*2),2));
      geometry.setAttribute('streetGlow',new THREE.BufferAttribute(new Float32Array(capacity),1));
      let owned;
      try { owned=material(entry.texture,entry.page,geometry); }catch(error){geometry.dispose();throw error;}
      const {mesh}=owned;
      mesh.name='street-sign-faces-'+entry.page;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;
      mesh.userData={gfxSys:'street',gfx2:true,dyn:true,noCull:true,streetCast:false,palettes:STREET_SIGN_PALETTES};
      batches.set(entry.page,{mesh,unregister:owned.unregister,key:null,count:0});meshes.push(mesh);mounts.get(entry.page)?.add(mesh);
    }
    for(const rec of records.values()){
      rec.published=readyRecord(rec)&&rec.kinds.every(kind=>batches.has(rec.leases[kind].entry.page));
      rec.shown=choose(rec);if(!rec.shown)continue;
      const entry=rec.leases[rec.shown].entry,rows=groups.get(entry.page)??[];rows.push({rec,entry});groups.set(entry.page,rows);
    }
    for(const batch of batches.values()){batch.mesh.visible=false;batch.mesh.geometry.setDrawRange(0,0);}
    for(const [page,rows] of groups){
      const batch=batches.get(page);
      const {mesh}=batch,g=mesh.geometry;
      // Descriptors are immutable; only the shown IDs/kinds/rects can change buffer contents.
      const key=JSON.stringify(rows.map(({rec,entry})=>[rec.sign.id,rec.shown,entry.uv]));
      if(batch.key!==key){
        const p=g.getAttribute('position'),n=g.getAttribute('normal'),u=g.getAttribute('uv'),rect=g.getAttribute('streetRect'),glow=g.getAttribute('streetGlow');
        let vertex=0;
        for(const {rec,entry} of rows){
          const s=rec.sign,points=corners(s),[u0,v0,u1,v1]=entry.uv,uvs=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],yaw=s.pose.yaw+(s.blade?Math.PI/2:0);
          const authored=s.lit&&(['lightbox','cube'].includes(s.frame)||(s.frame==='blade'&&s.substrate==='xd3_t_sign_acrylic'));
          for(const i of indices){p.setXYZ(vertex,...points[i]);n.setXYZ(vertex,Math.sin(yaw),0,Math.cos(yaw));u.setXY(vertex,...uvs[i]);rect.setXY(vertex,u0,u1);glow.setX(vertex,authored?1:0);vertex++;}
        }
        for(const attr of [p,n,u,rect,glow])attr.needsUpdate=true;
        batch.key=key;batch.count=vertex;
      }
      g.setDrawRange(0,batch.count);mesh.visible=batch.count>0;
    }
    revision++;
  }
  try {
    for(const sign of signs){
      const kinds=kindsFor(sign), leases={};
      for(const kind of kinds)leases[kind]=atlas.request(sign,{kind});
      records.set(sign.id,{sign,kinds,leases,shown:null,published:false,bounds:streetSignBounds(sign)});
    }
  } catch(error){for(const rec of records.values())for(const lease of Object.values(rec.leases))lease.release();atlas.dispose();throw error;}
  const target=options.contextTarget;
  function contextLost(){
    if(disposed||lost)return;lost=true;generation++;
    for(const [page,{mesh}] of batches)if(mesh.parent)mounts.set(page,mesh.parent);
    for(const rec of records.values()){rec.shown=null;rec.published=false;}clearBatches();atlas.contextLost();
  }
  function restore(){if(disposed)return Promise.reject(Error('Sign renderer disposed'));if(!lost)contextLost();lost=false;
    const gen=generation,promise=atlas.restore().then(()=>{if(disposed||lost||gen!==generation)throw Error('Stale sign renderer restore');render();return api;});promise.catch(()=>{});return promise;}
  const onLost=event=>{event.preventDefault?.();contextLost();},onRestored=()=>{restore().catch(()=>{});};
  target?.addEventListener('webglcontextlost',onLost);target?.addEventListener('webglcontextrestored',onRestored);
  const api={meshes,atlas,
    get ready(){
      const gen=generation;
      const p=Promise.all([atlas.ready,...[...records.values()].flatMap(rec=>Object.values(rec.leases).map(lease=>lease.ready))])
        .then(()=>{if(disposed||lost||gen!==generation)throw Error('Stale sign renderer');render();return api;});p.catch(()=>{});return p;
    },
    update(nextCamera,view={}){
      if(disposed||lost)return;
      if(nextCamera){const p=nextCamera.position??nextCamera;if(![p.x,p.y??0,p.z].every(Number.isFinite))throw Error('Nonfinite sign camera');camera={x:p.x,y:p.y??0,z:p.z};}
      if(view.night!==undefined){if(!Number.isFinite(view.night))throw Error('Nonfinite sign night');night.value=Math.max(0,Math.min(1,view.night));}
      atlas.update(nextCamera,view);render();
    },
    setVisible(value){visible=!!value;render();},
    isReady(id){const rec=records.get(id);return !!rec&&readyRecord(rec)&&rec.published;},
    coverage(){return [...records.values()].filter(rec=>readyRecord(rec)&&rec.published).map(r=>r.sign.id);},
    visibility(id){const rec=records.get(id),kind=rec?choose(rec):null;return {near:kind==='near',card:kind==='card'};},
    bounds(id){return records.get(id)?.bounds??null;},
    frameStats(){
      const a=atlas.frameStats(),active=meshes.filter(m=>m.visible),triangles=active.reduce((n,m)=>n+m.geometry.drawRange.count/3,0);
      const bufferBytes=meshes.reduce((n,m)=>n+Object.values(m.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0),0);
      return {...a,planned:signs.length,readyIds:api.coverage().length,near:[...records.values()].filter(r=>choose(r)==='near').length,
        cards:[...records.values()].filter(r=>choose(r)==='card').length,callsMain:active.length,callsShadow:0,
        trianglesActive:triangles,trianglesSubmitted:triangles,trianglesShadow:0,perPass:{3:{callsMain:active.length,trianglesSubmitted:triangles}},
        bufferBytes,cpuBackingBytes:a.cpuBytes+bufferBytes,gpuBytes:a.textureBytes+bufferBytes,residentBytes:a.cpuBytes+a.textureBytes+2*bufferBytes,
        budgetFits:a.cpuBytes+a.textureBytes+2*bufferBytes<=a.budgetBytes,materials:batches.size,warmRegistrations:batches.size,night:night.value,revision,
        fontSynthesis:'Be Vietnam Pro 800 synthesized from bundled 700',shopTypes:Object.keys(STREET_SIGN_SYSTEM.shop_types).length};
    },contextLost,restore,
    dispose(){if(disposed)return;disposed=true;generation++;for(const rec of records.values())for(const lease of Object.values(rec.leases))lease.release();
      clearBatches();atlas.dispose();records.clear();mounts.clear();target?.removeEventListener('webglcontextlost',onLost);target?.removeEventListener('webglcontextrestored',onRestored);}};
  if(options.placeholders)render();
  return api;
}
