import * as THREE from 'three';
import { TIER } from './device.js';
import { ASSET_SRC, ASSETS_SHA } from './assets.js';
import { horizonTiles, horizonAssetURL, horizonBudget } from './horizon_policy.js';
import { mergeHorizonSilhouettes } from './horizon_silhouette.js';

const enabled=new URLSearchParams(globalThis.location?.search||'').get('hlod')!=='0';
// One persistent terrain/impostor + <=64 building meshes. Lowest ring exists on every tier.
export function createHorizonCity(scene,world) {
  const budget=horizonBudget(TIER);
  const stats={enabled,state:'idle',resident:0,pending:0,bytes:0,errors:[],limit:budget.limit};
  let manifest,worker,ground,texture,coreMesh,started=false,tick=0,serial=0,inflight=null,wantsCore=false,coreOverview=false;
  const nightU={value:0},fadeU={value:1},overviewU={value:0};
  const detailOn=new URLSearchParams(globalThis.location?.search||'').get('tiles')==='1';
  const detailBoundsU={value:Array.from({length:25},()=>new THREE.Vector4())},detailCountU={value:0};
  const meshes=new Map(),wanted=new Set(),jobs=[],failures=new Map();
  const overviewHidden=[],coreHidden=[];let overview=false;
  // At multi-kilometre QA/orbit distances, street furniture and tiny facade
  // accessories are subpixel. Keep the real fabric, ground, bridges and trees.
  scene.traverse(o=>{
    if(o.isMesh&&/^(fab_main_|ground_)/.test(o.name))coreHidden.push({o,visible:o.visible});
    if((o.isMesh||o.isPoints)&&! /^(ground|water|sky|fab_main_|bridge|br_|lm_|landmark|roads|sidewalk)/.test(o.name))overviewHidden.push({o,visible:o.visible});
  });
  const variant=budget.variant;
  const url=path=>horizonAssetURL(path,ASSET_SRC,ASSETS_SHA,document.baseURI);
  const material=new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  const fadeMaterial=(mat,terrain=false,core=false)=>{
    mat.onBeforeCompile=s=>{
      s.uniforms.uHorizonNight=nightU;s.uniforms.uHorizonFade=fadeU;
      s.uniforms.uHorizonOverview=overviewU;
      s.vertexShader='varying vec2 vHorizonXZ;\n'+s.vertexShader;
      s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvHorizonXZ=(modelMatrix*vec4(transformed,1.)).xz;');
      s.fragmentShader='varying vec2 vHorizonXZ; uniform float uHorizonNight; uniform float uHorizonFade; uniform float uHorizonOverview;\n'+s.fragmentShader;
      s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        float hf=${core?'1.':`smoothstep(${terrain?'1598.,1680.':'1598.,1620.'},length(vHorizonXZ))`};
        ${terrain?'hf=mix(hf,1.,uHorizonOverview);':''}
        if(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)>hf*uHorizonFade)discard;`);
      // HLOD terrain can sit above the analytic detail-road surface. Hand off
      // terrain as well as buildings, or a resident street is hidden under it.
      if(detailOn&&!core) {
        s.uniforms.uDetailBounds=detailBoundsU;s.uniforms.uDetailCount=detailCountU;
        s.fragmentShader='uniform vec4 uDetailBounds[25];uniform int uDetailCount;\n'+s.fragmentShader;
        s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
          for(int di=0;di<25;di++) {
            if(di>=uDetailCount)break;
            vec4 db=uDetailBounds[di];
            if(length(vHorizonXZ)>=1600.&&vHorizonXZ.x>=db.x&&vHorizonXZ.y>=db.y&&vHorizonXZ.x<db.z&&vHorizonXZ.y<db.w)discard;
          }`);
      }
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
    mat.customProgramCacheKey=()=>core?'horizon-core-v1':terrain?'horizon-terrain-v1':'horizon-buildings-v1';
  };
  fadeMaterial(material);
  function pump() {if(inflight||!jobs.length||!worker)return;inflight=jobs.shift();worker.postMessage({...inflight,id:++serial});stats.pending=jobs.length+1;}
  let attempts=0,retryAt=0,workerCrashes=0;
  function startupFailed(message) {
    if(stats.errors.length<20)stats.errors.push(message);
    stats.state='error';started=false;
    if(worker){worker.onmessage=null;worker.onerror=null;worker.terminate();worker=null;}
    texture?.dispose();texture=null;manifest=null;inflight=null;jobs.length=0;stats.pending=0;
    retryAt=performance.now()+2000*2**attempts;
  }
  async function start() {
    if(started||!enabled||attempts>=3||performance.now()<retryAt)return;started=true;attempts++;stats.state='loading';
    try {
      const r=await fetch('content/horizon/manifest.json');if(!r.ok)throw Error(`HLOD manifest ${r.status}`);manifest=await r.json();
      texture=await new THREE.TextureLoader().loadAsync(url(`${variant}/horizon/land.png`));texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=2;
      worker=new Worker(new URL('./horizon_worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data:m})=>{
        const job=inflight;inflight=null;
        if(m.error){
          if(!ground){startupFailed(m.error);return;}
          if(stats.errors.length<20)stats.errors.push(m.error);
          stats.state=ground?'ready-with-errors':'error';
          if(job?.key){const n=(failures.get(job.key)?.n||0)+1;failures.set(job.key,{n,at:performance.now()+2000*2**n});}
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
        } else if(wanted.has(job.key)||(job.key==='core'&&wantsCore)) {
          const geo=new THREE.BufferGeometry(),n=m.n,b=m.b;
          geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(b,4,n*3),3));geo.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(b,4+n*12,n*3),3,true));geo.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(b,4+n*15,n*3),3,true));
          // Separate material identities refresh the per-tile fade uniform on
          // consecutive draws; all clones still share one compiled program.
          const isCore=job.key==='core',tileMaterial=material.clone();fadeMaterial(tileMaterial,false,isCore);
          geo.computeBoundingSphere();const mesh=new THREE.Mesh(geo,tileMaterial);mesh.position.set(m.x*1000,0,m.z*1000);mesh.name=`horizon_${job.key}`;mesh.updateMatrixWorld(true);scene.add(mesh);
          if(isCore)coreMesh=mesh;else meshes.set(job.key,mesh);
          const born=performance.now();mesh.onBeforeRender=()=>{fadeU.value=isCore?1:Math.min(1,(performance.now()-born)/900);};
          stats.bytes+=manifest.files.find(f=>f.path===`${variant}/horizon/${isCore?'core':`${job.x}_${job.z}`}.bin.gz`)?.bytes||0;
        }
        stats.resident=meshes.size;stats.pending=jobs.length;pump();
      };
      worker.onerror=e=>{
        if(!ground){startupFailed(e.message);return;}
        if(stats.errors.length<20)stats.errors.push(e.message);
        stats.state='ready-with-errors';
        // Replace the failed worker and release its active job for bounded tile retry.
        if(inflight?.key){const n=(failures.get(inflight.key)?.n||0)+1;failures.set(inflight.key,{n,at:performance.now()+2000*2**n});}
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
    if(!started&&attempts>0&&attempts<3&&performance.now()>=retryAt)void start();
    if(!manifest||!ground)return;nightU.value=night;
    const distant=camera.position.y>1200;
    wantsCore=distant&&!!manifest.core;
    const replaceCore=wantsCore&&!!coreMesh;
    if(replaceCore&&!coreOverview)for(const e of coreHidden)e.visible=e.o.visible;
    if(replaceCore)for(const e of coreHidden)e.o.visible=false;
    else if(coreOverview)for(const e of coreHidden)e.o.visible=e.visible;
    coreOverview=replaceCore;overviewU.value=replaceCore?1:0;stats.coreProxy=replaceCore;
    if(coreMesh&&!wantsCore){scene.remove(coreMesh);coreMesh.geometry.dispose();coreMesh.material.dispose();coreMesh=null;}
    if(distant&&!overview)for(const e of overviewHidden)e.visible=e.o.visible;
    if(distant)for(const e of overviewHidden)e.o.visible=false;
    else if(overview)for(const e of overviewHidden)e.o.visible=e.visible;
    overview=distant;stats.overviewCulled=distant?overviewHidden.length:0;
    if(!worker)return;
    tick+=dt;if(tick<.5)return;tick=0;
    const tiles=horizonTiles(manifest.tiles,camera.position.x,camera.position.z,camera.position.y,TIER);
    wanted.clear();for(const t of tiles)wanted.add(t.key);
    for(const [key,mesh]of meshes)if(!wanted.has(key)){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();meshes.delete(key);}
    jobs.splice(0,jobs.length,...jobs.filter(j=>j.kind==='terrain'||wanted.has(j.key)||(j.key==='core'&&wantsCore)));
    if(wantsCore&&!coreMesh&&inflight?.key!=='core'&&!jobs.some(j=>j.key==='core')&&(!failures.has('core')||(failures.get('core').n<3&&failures.get('core').at<=performance.now())))jobs.unshift({kind:'tile',key:'core',x:0,z:0,url:url(`${variant}/horizon/${manifest.core.file}`)});
    for(const t of tiles){
      const fail=failures.get(t.key);if(fail&&(fail.n>=3||fail.at>performance.now()))continue;
      if(!meshes.has(t.key)&&inflight?.key!==t.key&&!jobs.some(j=>j.key===t.key))jobs.push({kind:'tile',key:t.key,x:t.x,z:t.z,url:url(`${variant}/horizon/${t.file}`)});
    }
    stats.resident=meshes.size;stats.pending=jobs.length+(inflight?1:0);pump();
  }
  return {start,update,setDetailTiles(ids) {
    if(!detailOn)return;
    detailCountU.value=Math.min(25,ids.length);
    ids.slice(0,25).forEach((id,i)=>{const [x,z]=id.split('_').map(Number);detailBoundsU.value[i].set(x*250,z*250,(x+1)*250,(z+1)*250);});
  },stats:()=>({...stats,
    geometryBytes:[...meshes.values(),...(coreMesh?[coreMesh]:[])].reduce((s,m)=>s+m.geometry.attributes.position.count*18,0),
    terrainGeometryBytes:ground?[...Object.values(ground.geometry.attributes),ground.geometry.index].reduce((s,a)=>s+a.array.byteLength,0):0,
    textureBytesEstimate:texture?.image?.width?texture.image.width*texture.image.height*4*4/3:0,
    terrainTriangles:ground?.geometry.index.count/3||0}),get ready(){return !!ground;}};
}
