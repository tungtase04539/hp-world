import * as THREE from 'three';
import { TIER } from './device.js';
import { ASSET_SRC, ASSETS_SHA } from './assets.js';
import { horizonResidentTiles, horizonLandmarkTiles, horizonAssetURL, horizonBudget, horizonSimplifyRings, qaAllowed, HORIZON_FOG_BAND } from './horizon_policy.js';
import { mergeHorizonSilhouettes } from './horizon_silhouette.js';

// HOTFIX J (18/11, đo Safari/WebKit: tắt thành phố chân trời bớt ~570 MB đỉnh lúc tải): iOS mặc định TẮT, ?hlod=1 bật lại.
const _hlod=new URLSearchParams(globalThis.location?.search||'').get('hlod');
const _nav=globalThis.navigator, _IOS=!!_nav&&(/iP(?:hone|ad|od)/i.test(_nav.userAgent||'')||(_nav.maxTouchPoints>1&&/Macintosh/.test(_nav.userAgent||'')));   // = device.js IS_IOS (không thêm import: test thay dòng import)
const enabled=_IOS?_hlod==='1':_hlod!=='0';
// One persistent terrain/impostor + <=32 merged ring-sector building meshes.
export function createHorizonCity(scene,world) {
  const budget=horizonBudget(TIER);
  // lite2 is a local QA opt-in; the tier-zero default also applies publicly.
  const hz=qaAllowed()?new URLSearchParams(globalThis.location?.search||'').get('hz'):null;
  const simplify={rings:horizonSimplifyRings(TIER,{hz})};
  const stats={enabled,state:'idle',resident:0,pending:0,bytes:0,errors:[],limit:budget.limit,drawLimit:32,groups:0,drawCalls:0};
  let manifest,worker,ground,texture,started=false,tick=0,serial=0,inflight=null,wantsCore=false,coreOverview=false,coreResident=false;
  const nightU={value:0},fadeU={value:1},overviewU={value:0},tier1U={value:TIER===1?1:0},cameraU={value:new THREE.Vector2()};
  let cityxHandoff=null;
  let groupMeshes=new Map();
  const wanted=new Set(),jobs=[],failures=new Map();
  let desiredSignature='',publishedSignature=null,residentEntries=[];
  const hlodGroup=new THREE.Group();hlodGroup.name='horizon_hlod';if(enabled)scene.add(hlodGroup);
  const overviewHidden=[],coreHidden=[];let overview=false;
  // At multi-kilometre QA/orbit distances, street furniture and tiny facade
  // accessories are subpixel. Keep the real fabric, ground, bridges and trees.
  scene.traverse(o=>{
    if(o.isMesh&&/^(fab_main_|ground_)/.test(o.name))coreHidden.push({o,visible:o.visible});
    if((o.isMesh||o.isPoints)&&! /^(ground|water|sky|fab_main_|bridge|br_|lm_|landmark|roads|sidewalk)/.test(o.name))overviewHidden.push({o,visible:o.visible});
  });
  const variant=budget.variant;
  const url=path=>horizonAssetURL(path,ASSET_SRC,ASSETS_SHA,document.baseURI);
  // One shared palette atlas keeps all ring-sector meshes on one material.
  // The authored vertex colours remain the source of the skyline appearance;
  // this atlas adds only a small, stable base tint and no external asset.
  const atlasData=new Uint8Array([
    255,255,255,255, 255,248,232,255, 236,244,250,255, 226,230,224,255
  ]);
  const baseAtlas=new THREE.DataTexture(atlasData,4,1,THREE.RGBAFormat,THREE.UnsignedByteType);
  baseAtlas.colorSpace=THREE.SRGBColorSpace;baseAtlas.magFilter=THREE.NearestFilter;baseAtlas.minFilter=THREE.NearestFilter;baseAtlas.needsUpdate=true;
  const material=new THREE.MeshLambertMaterial({map:baseAtlas,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  const fadeMaterial=(mat,terrain=false,core=false)=>{
    mat.onBeforeCompile=s=>{
      s.uniforms.uHorizonNight=nightU;s.uniforms.uHorizonFade=fadeU;
      s.uniforms.uHorizonOverview=overviewU;s.uniforms.uHorizonTier1=tier1U;s.uniforms.uHorizonCameraXZ=cameraU;
      s.vertexShader='attribute float aHorizonCore; varying float vHorizonCore; varying vec2 vHorizonXZ;\n'+s.vertexShader;
      s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvHorizonXZ=(modelMatrix*vec4(transformed,1.)).xz;\nvHorizonCore=aHorizonCore;');
      s.fragmentShader='varying float vHorizonCore; varying vec2 vHorizonXZ; uniform float uHorizonNight; uniform float uHorizonFade; uniform float uHorizonOverview; uniform float uHorizonTier1; uniform vec2 uHorizonCameraXZ;\n'+s.fragmentShader;
      if(cityxHandoff){
        s.uniforms.uCityxMask=cityxHandoff.uniform;
        s.fragmentShader=cityxHandoff.glsl+s.fragmentShader;
        s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(cityxNoise()<cityxFade(vHorizonXZ))discard;');
      }
      s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        // BUILD_RADIUS is centred on the world origin, never the camera.
        float hf=${core?'1.':`smoothstep(${terrain?'1598.,1680.':'1598.,1620.'},length(vHorizonXZ))`};
        hf=mix(hf,1.,vHorizonCore);
        ${terrain?'hf=mix(hf,1.,uHorizonOverview);':''}
        if(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)>hf*uHorizonFade)discard;`);
      // Only building detail ends at the tier cut. Keep the textured terrain
      // and its sparse roof lamps all the way to the physical horizon. Use the
      // scene's live fog colour, in the same colour space as Three's fog chunk.
      if(!terrain)s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
        #ifdef USE_FOG
          float horizonDistance=length(vHorizonXZ-uHorizonCameraXZ);
          float tierFog=1.-uHorizonTier1*smoothstep(${HORIZON_FOG_BAND.start.toFixed(1)},${HORIZON_FOG_BAND.end.toFixed(1)},horizonDistance)*(1.-vHorizonCore);
          gl_FragColor.rgb=mix(fogColor,gl_FragColor.rgb,tierFog);
        #endif`);
      if(!terrain)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec2 lamp=fract(vHorizonXZ/vec2(19.,23.));
        float point=smoothstep(.92,.97,lamp.x)*smoothstep(.91,.96,lamp.y);
        totalEmissiveRadiance+=vec3(.7,.38,.12)*point*uHorizonNight;`);
      else s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if(uHorizonNight>.001){
          float grayRoof=step(.20,diffuseColor.r)*step(.20,diffuseColor.g)*step(.20,diffuseColor.b);
          float redRoof=step(diffuseColor.g*1.25,diffuseColor.r)*step(.20,diffuseColor.r)*step(.05,diffuseColor.b);
          vec2 lamp=fract(vHorizonXZ/vec2(19.,23.));
          float point=smoothstep(.92,.97,lamp.x)*smoothstep(.91,.96,lamp.y);
          totalEmissiveRadiance+=vec3(.7,.38,.12)*point*max(grayRoof,redRoof)*uHorizonNight;
        }`);
    };
    mat.customProgramCacheKey=()=>(core?'horizon-core-v1':terrain?'horizon-terrain-v1':'horizon-buildings-v1')+(cityxHandoff?'-cityx':'');
  };
  fadeMaterial(material);
  let horizonLook=null,renderMaterial=material;
  const disposeLook=()=>{horizonLook?.dispose();horizonLook=null;renderMaterial=material;};
  function pump() {if(inflight||!jobs.length||!worker)return;inflight=jobs.shift();worker.postMessage({...inflight,...(horizonLook?{mode:'gfx2'}:{}),simplify,id:++serial});stats.pending=jobs.length+1;}
  let attempts=0,retryAt=0,workerCrashes=0;
  function startupFailed(message) {
    if(stats.errors.length<20)stats.errors.push(message);
    stats.state='error';started=false;
    if(worker){worker.onmessage=null;worker.onerror=null;worker.terminate();worker=null;}
    texture?.dispose();texture=null;manifest=null;inflight=null;jobs.length=0;stats.pending=0;
    disposeLook();
    retryAt=performance.now()+2000*2**attempts;
  }
  function updateCoreVisibility(){
    const replaceCore=wantsCore&&coreResident;
    if(replaceCore&&!coreOverview){for(const e of coreHidden)e.visible=e.o.visible;for(const e of coreHidden)e.o.visible=false;}
    else if(!replaceCore&&coreOverview)for(const e of coreHidden)e.o.visible=e.visible;
    coreOverview=replaceCore;overviewU.value=replaceCore?1:0;stats.coreProxy=replaceCore;
  }
  function disposeGroups(groups){
    for(const mesh of groups.values()){hlodGroup.remove(mesh);mesh.geometry.dispose();}
  }
  function swapGroups(message,job){
    const next=new Map();
    for(const group of message.groups||[]){
      const n=group.n,b=group.b;if(!b||!n)continue;
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(b,4,n*3),3));
      geo.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(b,4+n*12,n*3),3,true));
      const colors=new Uint8Array(b,4+n*15,n*3);
      geo.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
      const uv=new Float32Array(n*2);
      for(let i=0;i<n;i++){
        const r=colors[i*3],g=colors[i*3+1],bl=colors[i*3+2],slot=r<90&&g<100&&bl<110?3:r>bl+18?1:bl>r+18?2:0;
        uv[i*2]=(slot+.5)/4;uv[i*2+1]=.5;
      }
      geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      // Flags are literal 0/1, not normalized bytes (1 must stay 1, not 1/255).
      geo.setAttribute('aHorizonCore',new THREE.BufferAttribute(group.core||new Uint8Array(n),1));
      // Simplified skirts end below terrain; use the worker's visible bound.
      if(group.bounds)geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...group.bounds.center),group.bounds.radius);
      else geo.computeBoundingSphere();
      const mesh=new THREE.Mesh(geo,renderMaterial);mesh.name=`horizon_${group.key}`;
      mesh.userData.horizonRing=group.ring;mesh.userData.horizonSector=group.sector;mesh.updateMatrixWorld(true);
      hlodGroup.add(mesh);next.set(group.key,mesh);
    }
    disposeGroups(groupMeshes);groupMeshes=next;
    residentEntries=job?.entries||[];coreResident=residentEntries.some(entry=>entry.core);publishedSignature=job?.signature||'';
    stats.resident=residentEntries.filter(entry=>!entry.core&&!entry.landmarksOnly).length;
    stats.landmarkTiles=residentEntries.filter(entry=>entry.landmarksOnly).length;
    stats.groups=groupMeshes.size;stats.drawCalls=groupMeshes.size;
    stats.bytes=residentEntries.reduce((sum,entry)=>{
      const file=entry.core?manifest.core?.file:entry.file;
      return sum+(manifest.files?.find(f=>f.path===`${variant}/horizon/${file}`)?.bytes||0);
    },0);
    updateCoreVisibility();
  }
  function entryList(tiles){
    const entries=tiles.map(t=>({key:t.key,x:t.x,z:t.z,file:t.file,url:url(`${variant}/horizon/${t.file}`),ring:t.ring,sector:t.sector,group:t.group,landmarksOnly:!!t.landmarksOnly}));
    if(wantsCore&&manifest.core)entries.unshift({key:'core',x:0,z:0,file:manifest.core.file,url:url(`${variant}/horizon/${manifest.core.file}`),ring:0,sector:0,group:'r0s0',core:true});
    return entries;
  }
  function enqueueMerge(entries,fallbackKey='merge'){
    const signature=entries.map(entry=>`${entry.key}@${entry.group||''}${entry.landmarksOnly?':landmark':''}`).join('|');
    if(signature===desiredSignature&&signature===publishedSignature&&publishedSignature!==null)return;
    if(signature!==desiredSignature){desiredSignature=signature;jobs.splice(0,jobs.length,...jobs.filter(job=>job.kind==='terrain'));}
    const first=entries[0]?.key||fallbackKey,blocked=failures.get(signature)||failures.get(first);
    if(!jobs.some(job=>job.kind==='merge'&&job.signature===signature)&&inflight?.signature!==signature&&(!blocked||blocked.n<3&&blocked.at<=performance.now()))jobs.push({kind:'merge',key:first,entries,signature});
  }
  async function start() {
    if(started||!enabled||attempts>=3||performance.now()<retryAt)return;started=true;attempts++;stats.state='loading';
    try {
      const search=globalThis.location?.search||'',raw=new URLSearchParams(search).get('gfx2');
      if(raw==='1'||raw?.split(',').includes('lod')){const look=await import('./gfx/lod/horizon_look.js');if(look.horizonLookOn(search)){const profile=await look.horizonProfile();horizonLook=look.createHorizonLook({profile,nightU,fadeU,tier1U,cameraU,cityx:cityxHandoff});renderMaterial=horizonLook.material;}}
      const r=await fetch('content/horizon/manifest.json');if(!r.ok)throw Error(`HLOD manifest ${r.status}`);manifest=await r.json();
      texture=await new THREE.TextureLoader().loadAsync(url(`${variant}/horizon/land.png`));texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;globalThis.__hpTexCap?.texture(texture,false);
      worker=new Worker(new URL('./horizon_worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data:m})=>{
        const job=inflight;inflight=null;
        if(m.error){
          if(!ground){startupFailed(m.error);return;}
          if(stats.errors.length<20)stats.errors.push(m.error);
          stats.state=ground?'ready-with-errors':'error';
          if(job?.key){const failureKey=m.key||job.key,n=(failures.get(failureKey)?.n||0)+1,backoff={n,at:performance.now()+2000*2**n};failures.set(failureKey,backoff);if(job.signature)failures.set(job.signature,backoff);}
          stats.pending=jobs.length;pump();return;
        }
        if(m.kind==='terrain') {
          const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(m.pos,3));geo.setAttribute('uv',new THREE.BufferAttribute(m.uv,2));geo.setIndex(new THREE.BufferAttribute(m.index,1));geo.computeVertexNormals();
          const mat=new THREE.MeshLambertMaterial({map:texture,alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});fadeMaterial(mat,true);
          ground=new THREE.Mesh(geo,mat);ground.name='horizon_ground';ground.updateMatrixWorld(true);scene.add(ground);stats.state='ready';
          ground.onBeforeRender=()=>{fadeU.value=1;};
          // The old coarse land must not cover the real far water mask. Fine
          // downtown grids remain, including the entire 130 m transition band.
          const oldGround=scene.getObjectByName('ground');if(oldGround)oldGround.visible=false;
          const local=scene.getObjectByName('ground_local');
          if(local){
            const mat=local.material,patch=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey();
            mat.onBeforeCompile=(s,r)=>{
              patch.call(mat,s,r);s.vertexShader='varying vec2 vHorizonEdge;\n'+s.vertexShader;
              s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvHorizonEdge=(modelMatrix*vec4(transformed,1.)).xz;');
              s.fragmentShader='varying vec2 vHorizonEdge;\n'+s.fragmentShader;
              s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
                float edge=smoothstep(1598.,1680.,length(vHorizonEdge));
                if(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)<=edge)discard;`);
            };mat.customProgramCacheKey=()=>oldKey+'-horizon-edge-v1';mat.needsUpdate=true;
          }
          const water=scene.getObjectByName('water');
          if(water?.geometry?.parameters?.width>10000){
            const {width:w,height:d}=water.geometry.parameters;
            const extended=new THREE.PlaneGeometry(w+160000,d+160000),p=extended.attributes.position,uv=extended.attributes.uv;
            // Preserve the original world's wave UVs, including the downtown water.
            for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+w/2)/w,(p.getY(i)+d/2)/d);
            water.geometry.dispose();water.geometry=extended;water.updateMatrixWorld(true);
          }
          const silhouettes=mergeHorizonSilhouettes(world.horizonObjects||[]);
          if(silhouettes.mesh)scene.add(silhouettes.mesh);
          for(const object of silhouettes.remainder){object.castShadow=false;object.receiveShadow=false;object.updateMatrixWorld(true);scene.add(object);}
          stats.sourceSilhouetteMeshes=world.horizonObjects?.length||0;stats.silhouetteMeshes=(silhouettes.mesh?1:0)+silhouettes.remainder.length;
        } else if(m.kind==='merged'&&job?.signature===desiredSignature) {
          // Build every replacement before removing the old set. The scene
          // graph therefore observes either complete resident set in a frame;
          // there is no one-sector hole or per-tile pop while the worker merges.
          swapGroups(m,job);
        }
        stats.pending=jobs.length;pump();
      };
      worker.onerror=e=>{
        if(!ground){startupFailed(e.message);return;}
        if(stats.errors.length<20)stats.errors.push(e.message);
        stats.state='ready-with-errors';
        // Replace the failed worker and release its active job for bounded tile retry.
        if(inflight?.key){const failureKey=inflight.key,n=(failures.get(failureKey)?.n||0)+1,backoff={n,at:performance.now()+2000*2**n};failures.set(failureKey,backoff);if(inflight.signature)failures.set(inflight.signature,backoff);}
        const onmessage=worker.onmessage,onerror=worker.onerror;
        worker.onmessage=null;worker.onerror=null;worker.terminate();inflight=null;
        worker=null;
        if(++workerCrashes>=3){jobs.length=0;stats.pending=0;return;}
        try {
          worker=new Worker(new URL('./horizon_worker.js',import.meta.url),{type:'module'});
          worker.onmessage=onmessage;worker.onerror=onerror;stats.pending=jobs.length;pump();
        } catch(error) {jobs.length=0;stats.pending=0;if(stats.errors.length<20)stats.errors.push(error.message);}
      };
      jobs.push({kind:'terrain',url:url(`${variant}/horizon/classes.png`),bounds:manifest.bounds,step:budget.step});pump();
    }catch(e){startupFailed(e.message);}
  }
  function update(camera,night=0,dt=0) {
    cameraU.value.set(camera.position.x,camera.position.z);
    cityxHandoff?.setView?.(camera.position,enabled&&manifest&&ground?TIER:-1);
    if(!started&&attempts>0&&attempts<3&&performance.now()>=retryAt)void start();
    if(!manifest||!ground)return;nightU.value=night;
    const distant=camera.position.y>1200;
    wantsCore=distant&&!!manifest.core;
    updateCoreVisibility();
    if(distant&&!overview)for(const e of overviewHidden)e.visible=e.o.visible;
    if(distant)for(const e of overviewHidden)e.o.visible=false;
    else if(overview)for(const e of overviewHidden)e.o.visible=e.visible;
    overview=distant;stats.overviewCulled=distant?overviewHidden.length:0;
    if(!worker)return;
    tick+=dt;if(tick<.5)return;tick=0;
    const tiles=horizonResidentTiles(manifest.tiles,camera.position.x,camera.position.z,camera.position.y,TIER);
    wanted.clear();for(const t of tiles)wanted.add(t.key);
    const landmarks=horizonLandmarkTiles(manifest.tiles,camera.position.x,camera.position.z,TIER,tiles);
    const entries=entryList([...tiles,...landmarks]),fallbackKey=entries[0]?.key||manifest.tiles[0]?.key||`${manifest.tiles[0]?.x||0}_${manifest.tiles[0]?.z||0}`;
    enqueueMerge(entries,fallbackKey);
    stats.resident=residentEntries.filter(entry=>!entry.core&&!entry.landmarksOnly).length;stats.pending=jobs.length+(inflight?1:0);pump();
  }
  function setCityxHandoff(value){
    cityxHandoff=value;
    if(horizonLook){horizonLook.setCityxHandoff(value);renderMaterial=horizonLook.material;for(const mesh of groupMeshes.values())mesh.material=renderMaterial;}
    for(const mat of [material,ground?.material])if(mat)mat.needsUpdate=true;
  }
  return {start,update,setCityxHandoff,dispose:disposeLook,stats:()=>({...stats,...(horizonLook?{look:horizonLook.stats()}:{}),
    geometryBytes:[...groupMeshes.values()].reduce((s,m)=>s+m.geometry.attributes.position.count*18,0),
    terrainGeometryBytes:ground?[...Object.values(ground.geometry.attributes),ground.geometry.index].reduce((s,a)=>s+a.array.byteLength,0):0,
    textureBytesEstimate:texture?.image?.width?texture.image.width*texture.image.height*4*4/3:0,
    baseAtlas:'horizon-palette-v1',baseAtlasBytes:atlasData.byteLength,
    terrainTriangles:ground?.geometry.index.count/3||0}),get ready(){return !!ground;}};
}
