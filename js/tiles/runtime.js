import * as THREE from 'three';
import { TileEngine } from './engine.js';
import { createTileRegistries } from './registries.js';
import { resolveTileCollisions } from './collision.js';
import { createTileRoadnet } from './roadnet.js';
import { tileId } from './policy.js';

export const tilesEnabled = (search=globalThis.location?.search||'') => new URLSearchParams(search).get('tiles')==='1';

export function mountTile(scene,id,data,coreRadius=1600, atlasMaterial=null) {
  const group=new THREE.Group();group.name=`detail_tile_${id}`;
  const resources=new Set();
  const own=r=>{resources.add(r);return r;};
  const clipCore=material=>{
    const previous=material.onBeforeCompile;
    material.onBeforeCompile=(shader,renderer)=>{
      previous.call(material,shader,renderer);
      shader.uniforms.uDetailCore={value:coreRadius};
      shader.vertexShader='varying vec2 vDetailXZ;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`vec4 detailPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          detailPosition=instanceMatrix*detailPosition;
        #endif
        vDetailXZ=(modelMatrix*detailPosition).xz;
        #include <project_vertex>`);
      shader.fragmentShader='varying vec2 vDetailXZ;uniform float uDetailCore;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(length(vDetailXZ)<uDetailCore)discard;');
    };
    material.customProgramCacheKey=()=>`detail-core-${coreRadius}`;
    return material;
  };
  const dispose=()=>{scene.remove(group);group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});for(const r of resources)r.dispose();resources.clear();group.clear();};
  try {
    for(const m of data.meshes) {
      const geometry=own(new THREE.BufferGeometry());geometry.setAttribute('position',new THREE.BufferAttribute(m.positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(m.normals,3));
      const base=new THREE.MeshLambertMaterial({color:m.material==='road'?0x55595c:m.material==='sidewalk'?0xaaa69d:0xb7afa0,side:THREE.DoubleSide});
      if(m.material==='facade'){
        geometry.setAttribute('uv',new THREE.BufferAttribute(m.uv,2));geometry.setAttribute('aModule',new THREE.BufferAttribute(m.modules,1));
        base.color.setHex(0xffffff);base.map=atlasMaterial?.map||null;
        base.onBeforeCompile=shader=>{
          shader.vertexShader='attribute float aModule; varying float vModule; varying vec2 vTileUV;\n'+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvModule=aModule;vTileUV=uv;');
          shader.fragmentShader='varying float vModule;varying vec2 vTileUV;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
            float moduleId=floor(vModule+0.5);
            vec2 cell=vec2(mod(moduleId,8.0),floor(moduleId/8.0));
            vec2 tileUV=(cell+clamp(fract(vTileUV),vec2(0.02),vec2(0.98)))/vec2(8.0,14.0);
            diffuseColor *= texture2D(map,tileUV);
          #endif`);
        };
      }
      const material=own(clipCore(base));
      const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;if(m.material==='facade')mesh.onBeforeRender=()=>{if(atlasMaterial&&material.map!==atlasMaterial.map){material.map=atlasMaterial.map;material.needsUpdate=true;}};group.add(mesh);
    }
    for(const batch of data.instances) {
      const geometry=own(new THREE.BoxGeometry(batch.kind==='trees'?2:.3,batch.kind==='trees'?5:3,batch.kind==='trees'?2:.3));geometry.translate(0,batch.kind==='trees'?2.5:1.5,0);
      const material=own(clipCore(new THREE.MeshLambertMaterial({color:batch.kind==='trees'?0x536d3b:0x747474})));
      const mesh=new THREE.InstancedMesh(geometry,material,batch.matrices.length/16);mesh.instanceMatrix.array.set(batch.matrices);mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
    }
    scene.add(group);return {dispose};
  } catch(e){dispose();throw e;}
}

// No worker, fetch or scene ownership unless explicitly opted in.
export function createDetailTiles({scene,tier,indexURL=new URL('../../tiles/index.json',import.meta.url),coreRadius=1600,groundHeight=()=>2,atlasMaterial=null,landmarks=false}) {
  const api={enabled:tilesEnabled(),state:'disabled',registry:createTileRegistries(),engine:null,error:null};
  api.roadnet=createTileRoadnet(api.registry.stores,groundHeight);
  api.canEnter=(x,z,radius=2)=>{
    if(!api.enabled||!api.engine)return false;
    for(const [dx,dz]of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]]) {
      if(Math.hypot(x+dx,z+dz)<coreRadius)continue;
      if(!api.engine.resident.has(tileId(x+dx,z+dz)))return false;
    }
    return true;
  };
  api.resolveCollisions=(p,r)=>{if(Math.hypot(p.x,p.z)>=coreRadius)resolveTileCollisions(api.registry.stores,p,r);};
  let disposed=false,last=null,elapsed=0,worker=null,jobSerial=0;
  const abort=new AbortController();
  const load=(id,meta,signal)=>new Promise((resolve,reject)=>{
    if(signal.aborted){reject(new Error('Tile aborted'));return;}
    const token=++jobSerial;
    worker ||= new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    const current=worker;
    let timer;
    const finish=(e,value)=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);current.onmessage=null;current.onerror=null;if(e){current.terminate();if(worker===current)worker=null;}e?reject(e):resolve(value);};
    const cancel=()=>finish(new Error('Tile aborted'));
    signal.addEventListener('abort',cancel,{once:true});
    timer=setTimeout(()=>finish(new Error('Tile worker timeout')),30000);
    current.onerror=e=>finish(new Error(e.message||'Tile worker failed'));
    current.onmessage=({data})=>{
      if(data.id!==token)return;
      if(data.result?.id!==id&&!data.error){finish(new Error('Tile payload ID mismatch'));return;}
      finish(data.error?new Error(data.error):null,data.result);
    };
    current.postMessage({tier,landmarks,id:token,url:new URL(meta.url||`../assets_tiles/${id}.bin`,indexURL).href,sha256:meta.sha256,maxBytes:Math.min(8*1048576,meta.bytes)});
  });
  api.start=async()=>{
    if(!api.enabled||api.state!=='disabled'||disposed)return;
    api.state='loading';
    try {
      const response=await fetch(indexURL,{signal:abort.signal});if(!response.ok)throw Error(`Tile index HTTP ${response.status}`);
      const index=await response.json();
      // Skip only tiles wholly inside the permanent core. Boundary tiles are shader-clipped.
      const filtered={};
      for(const [id,meta]of Object.entries(index.tiles||index)) {
        if(!/^-?\d+_-?\d+$/.test(id)||!Number.isSafeInteger(meta.bytes)||meta.bytes<=0||!/^[a-f0-9]{64}$/.test(meta.sha256))throw Error('Invalid tile index');
        const [x,z]=id.split('_').map(v=>Number(v)*250);
        const fx=Math.max(Math.abs(x),Math.abs(x+250)),fz=Math.max(Math.abs(z),Math.abs(z+250));
        if(Math.hypot(fx,fz)>=coreRadius)filtered[id]=meta;
      }
      if(disposed)return;
      api.engine=new TileEngine({index:filtered,tier,load,mount:(id,data)=>mountTile(scene,id,data,coreRadius,atlasMaterial),registries:api.registry.registries,onError:e=>{api.error=e.message;}});
      api.state='ready';
    }catch(e){if(!disposed){api.state='error';api.error=e.message;}}
  };
  api.update=(pose,dt)=>{
    if(!api.engine||disposed)return;
    elapsed+=dt;
    if(elapsed<.25)return;
    const velocity=last?{vx:(pose.x-last.x)/elapsed,vz:(pose.z-last.z)/elapsed}:{vx:0,vz:0};
    api.engine.update({...pose,...velocity});last={x:pose.x,z:pose.z};elapsed=0;
  };
  api.dispose=()=>{disposed=true;abort.abort();api.engine?.dispose();worker?.terminate();worker=null;last=null;api.state='disposed';};
  return api;
}
