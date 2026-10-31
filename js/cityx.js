import * as THREE from 'three';
import {CITYX_TILE,cityxEnabled,cityxInBounds,cityxLodRecords} from './cityx_policy.js';
import {createCityxLoader} from './cityx_loader.js';
import {createCityxHandoff,patchCityxDetail,cloneCityxMaterial as clone,cityxDepthMaterial} from './cityx_handoff.js';
import {fabricMaterial} from './citygen.js';
import {pointInRing} from './cityx_collision.js';
import {cityxWalkingLevels} from './cityx_surface.js';
import {withBuildRandom} from './spatial_cull.js';
import {cityxDisposer} from './cityx_resources.js';
import {createCityxMaterials,createCityxPropAssets} from './cityx_materials.js';
import {t,onLangChange} from './i18n.js';
import {updateLandmarkLabels} from './landmarks.js';

export function cityxHasMall(values){
  for(const value of values)if(value.data.meshes.mall)return true;
  return false;
}
export async function createCityx({scene,world,horizon,tier,renderer,camera,renderTarget}){
  if(!cityxEnabled(globalThis.location?.search))return null;
  const response=await fetch('content/cityx/manifest.json');
  // A release build intentionally has no CITYX manifest. Treat that opt-in
  // miss as a clean no-op so ?cityx=1 cannot turn into an uncaught runtime
  // error on the normal Pages artifact.
  if(response.status===404)return null;
  if(!response.ok)throw Error(`CITYX manifest ${response.status}`);
  const manifest=await response.json();
  return withBuildRandom(()=>{
  const handoff=createCityxHandoff();
  horizon.setCityxHandoff(handoff);
  const worker=new Worker(new URL('./cityx_worker.js',import.meta.url),{type:'module'}),requests=new Map(),groups=new Map();
  const materials=createCityxMaterials(fabricMaterial()),props=createCityxPropAssets();
  let serial=0,lastSelect=-1,disposed=false;
  const state={ready:true,error:null,workerFailures:0,warmupMs:0};const warmMaterials=[];
  worker.onmessage=({data:m})=>{
    const r=requests.get(m.id);if(!r)return;
    if(m.progress!=null){r.onProgress(m.progress);return;}
    requests.delete(m.id);r.cleanup();if(m.error){const e=Error(m.error);e.code=m.code||null;r.reject(e);}else r.resolve(m.tile);
  };
  worker.onerror=e=>{state.workerFailures++;for(const r of requests.values()){r.cleanup();r.reject(Error(e.message));}requests.clear();};
  function load(tile,signal,onProgress){return new Promise((resolve,reject)=>{
    const id=++serial,abort=()=>{worker.postMessage({id,cancel:true});requests.delete(id);reject(new DOMException('cancelled','AbortError'));};
    requests.set(id,{resolve,reject,onProgress,cleanup:()=>signal.removeEventListener('abort',abort)});signal.addEventListener('abort',abort,{once:true});
    onProgress(0);
    worker.postMessage({id,url:new URL(`content/cityx/${tile.file}`,document.baseURI).href});
  });}
  function compileMesh(mesh){
    const previous=renderer.getRenderTarget();if(renderTarget)renderer.setRenderTarget(renderTarget);
    try{return renderer.compileAsync(mesh,camera,scene);}finally{renderer.setRenderTarget(previous);}
  }
  function materialFor(kind,tile){
    const mat=clone(kind==='buildings'?materials.facade:kind==='mall'?materials.mall:kind==='ground'?materials.surface:world.roadNet.material);
    patchCityxDetail(mat,handoff,tile,{ground:kind==='ground',
      minRadius:/^(roads|sidewalk)$/.test(kind)?manifest.roadAudit.roadSeam:0,
      maxRadius:/Band$/.test(kind)?manifest.roadAudit.roadSeam:0});return mat;
  }
  async function warmup(target){
    const begin=performance.now(),previous=renderer.getRenderTarget(),warmGeometry=[],warmInstances=[];
    if(target)renderer.setRenderTarget(target);
    try{
      const promises=withBuildRandom(()=>{
        const geometry=new THREE.BufferGeometry();warmGeometry.push(geometry);
        for(const [name,size]of Object.entries({position:3,normal:3,uv:2,color:3,aFac:4,aFp:4,aSurf:4,aZeb:2}))geometry.setAttribute(name,new THREE.Float32BufferAttribute(new Float32Array(size*3),size));
        const tile={key:'0,0',x:0,z:0},meshes=[];
        for(const kind of ['buildings','mall','ground','roads','roadsBand']){
          const material=materialFor(kind,tile);warmMaterials.push(material);const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;meshes.push(mesh);
          if(kind==='buildings'||kind==='mall'){
            const depth=cityxDepthMaterial(material,handoff,tile);warmMaterials.push(depth);
            meshes.push(new THREE.Mesh(geometry,depth));
          }
        }
        for(let k=0;k<props.geometries.length;k++){
          const material=clone(k===1?props.leafMaterial:k===4?props.poolMaterial:props.material);patchCityxDetail(material,handoff,tile,{anchorCell:true});warmMaterials.push(material);
          const mesh=new THREE.InstancedMesh(props.geometries[k],material,1);warmInstances.push(mesh);meshes.push(mesh);
          mesh.receiveShadow=k!==4;
          if(k!==4){
            const depth=cityxDepthMaterial(material,handoff,tile,{anchorCell:true});warmMaterials.push(depth);
            const shadow=new THREE.InstancedMesh(props.geometries[k],depth,1);warmInstances.push(shadow);meshes.push(shadow);
          }
        }
        return meshes.map(compileMesh);
      });
      await Promise.all(promises);
    }finally{for(const mesh of warmInstances)mesh.dispose();for(const g of warmGeometry)g.dispose();renderer.setRenderTarget(previous);state.warmupMs=performance.now()-begin;}
  }
  function* build(tile,data){
    const group=new THREE.Group();group.name=`cityx_${tile.key}`;const ownedGeo=[],ownedMat=[],facades=[];
    let complete=false;
    const value={group,data,dispose:cityxDisposer(group,ownedGeo,ownedMat)};
    try{
      for(const [kind,attrs]of Object.entries(data.meshes)){
        const geo=new THREE.BufferGeometry();ownedGeo.push(geo);
        for(const [key,a]of Object.entries(attrs)){const attr=new THREE.BufferAttribute(a.array,a.size,key==='color'||key==='normal');key==='index'?geo.setIndex(attr):geo.setAttribute(key,attr);}
        const bounds=data.bounds[kind];geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...bounds.center),bounds.radius);
        const mat=materialFor(kind,tile);ownedMat.push(mat);
        if(kind==='buildings'||kind==='mall')facades.push(mat);
        const mesh=new THREE.Mesh(geo,mat);mesh.name=`cityx_${kind}`;mesh.receiveShadow=true;group.add(mesh);
        if(kind==='buildings'||kind==='mall'){
          mesh.castShadow=true;mesh.customDepthMaterial=cityxDepthMaterial(mat,handoff,tile);ownedMat.push(mesh.customDepthMaterial);
        }
        yield compileMesh(mesh);
      }
      const lodProps=cityxLodRecords(data.props,tier,tile);
      const trees=lodProps.filter(p=>p[2]===0),lamps=lodProps.filter(p=>p[2]===1),furniture=lodProps.filter(p=>p[2]===2);
      const lampSurface=yield* cityxWalkingLevels(data.meshes,lamps);
      for(let k=0;k<props.geometries.length;k++){
        const records=k<2?trees:k===3?furniture:lamps;if(!records.length)continue;
        const mat=clone(k===1?props.leafMaterial:k===4?props.poolMaterial:props.material);ownedMat.push(mat);patchCityxDetail(mat,handoff,tile,{anchorCell:true});
        const g=props.geometries[k],mesh=new THREE.InstancedMesh(g,mat,records.length),dummy=new THREE.Object3D();
        for(let i=0;i<records.length;i++){
          const [x,z]=records[i];dummy.position.set(x,k===2||k===4?lampSurface.levels[i]:2,z);dummy.rotation.y=records[i][3]+(k===2||k===4?Math.PI:0);
          dummy.scale.setScalar(k<2?.9+((i*7)%9)/30:1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate=true;mesh.name=`cityx_props_${k}`;mesh.userData.noCull=true;mesh.computeBoundingSphere();group.add(mesh);
        if(k!==4){
          mesh.castShadow=true;mesh.receiveShadow=true;mesh.customDepthMaterial=cityxDepthMaterial(mat,handoff,tile,{anchorCell:true});ownedMat.push(mesh.customDepthMaterial);
        }
        if(k===4){value.pool=mesh;mesh.renderOrder=3;mesh.receiveShadow=false;}
        yield compileMesh(mesh);
      }
      group.updateMatrixWorld(true);
      const cost={triangles:0,calls:0,bytes:0};group.traverse(o=>{if(!o.isMesh)return;const count=o.isInstancedMesh?o.count:1;cost.calls++;cost.triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*count;
        for(const a of Object.values(o.geometry.attributes))cost.bytes+=a.array.byteLength;cost.bytes+=o.geometry.index?.array.byteLength||0;if(o.instanceMatrix)cost.bytes+=o.instanceMatrix.array.byteLength;});
      value.facades=facades;complete=true;return {value,cost};
    }finally{if(!complete)value.dispose();}
  }
  const loader=createCityxLoader({tier,tiles:manifest.tiles,load,build:(tile,data)=>{
    const iterator=build(tile,data);return {next:()=>withBuildRandom(()=>iterator.next()),return:()=>withBuildRandom(()=>iterator.return())};
  },
    publish(key,value){groups.set(key,value);scene.add(value.group);handoff.add(key);},
    retire(key,value,done){handoff.remove(key,done);},
    restore(key){handoff.add(key);},
    remove(key,value){handoff.forget(key);scene.remove(value.group);groups.delete(key);value.dispose();},
    onFatal(error){state.error=error.message;state.ready=false;}
  });
  // The mall name uses the same world sprite/update path as core landmarks:
  // depth-tested, distance/near-player limits, and HUD occluders all apply.
  const mallLabel={lm:{x:0,z:0,name:{vi:t('cityxMallLabel'),en:t('cityxMallLabel')}},sprite:null};
  const makeMallSprite=()=>{
    const text=t('cityxMallLabel'),ctx=document.createElement('canvas').getContext('2d');
    ctx.font="bold 44px 'Segoe UI', sans-serif";const size=Math.min(44,44*488/Math.max(1,ctx.measureText(text).width));
    const sprite=world.makeTextSprite(text,{color:'#ffe9b8',size});sprite.name='cityx_mall_label';return sprite;
  };
  mallLabel.sprite=makeMallSprite();mallLabel.sprite.visible=false;scene.add(mallLabel.sprite);
  onLangChange(()=>{if(disposed)return;const old=mallLabel.sprite,ns=makeMallSprite();ns.position.copy(old.position);ns.visible=old.visible;scene.remove(old);old.material.map.dispose();old.material.dispose();mallLabel.sprite=ns;scene.add(ns);});
  function update(player,camera,night,dt,occluders=[]){
    if(disposed)return;
    if(performance.now()-lastSelect>250){loader.update(player,camera.position);lastSelect=performance.now();}
    loader.pump();handoff.update(dt);
    for(const value of groups.values())for(const m of value.facades)m.emissiveIntensity=fabricMaterial().emissiveIntensity;
    for(const value of groups.values())if(value.pool){value.pool.visible=night>.03;value.pool.material.opacity=Math.min(1,night)*.2;}
    props.night.value=night;
    {const mall=manifest.mall[0];
      if(mall&&cityxHasMall(groups.values())){
        mallLabel.lm.x=mall.x;mallLabel.lm.z=mall.z;mallLabel.sprite.position.set(mall.x,23,mall.z);
        updateLandmarkLabels([mallLabel],camera,player,innerHeight,occluders);
      } else mallLabel.sprite.visible=false;
    }
  }
  function topAt(x,z){
    if(Math.hypot(x,z)<1590)return -1;
    const value=groups.get(`${Math.floor(x/CITYX_TILE)},${Math.floor(z/CITYX_TILE)}`);if(!value)return -1;
    for(const i of value.data.collision[`${Math.floor(x/24)},${Math.floor(z/24)}`]||[]){const b=value.data.buildings[i];if(pointInRing(b[0],x,z))return 2+b[1];}return -1;
  }
  function collide(p,r){
    if(Math.hypot(p.x,p.z)<1590||!cityxInBounds(p.x,p.z))return;
    const candidates=new Set();
    for(let x=Math.floor((p.x-r)/24);x<=Math.floor((p.x+r)/24);x++)for(let z=Math.floor((p.z-r)/24);z<=Math.floor((p.z+r)/24);z++){
      for(const value of groups.values())for(const i of value.data.collision[`${x},${z}`]||[])candidates.add(value.data.buildings[i]);
    }
    for(const b of candidates){
      const P=b[0];let best=Infinity,closest=null;
      for(let i=0;i<P.length;i++){
        const a=P[i],q=P[(i+1)%P.length],dx=q[0]-a[0],dz=q[1]-a[1],L2=dx*dx+dz*dz;if(!L2)continue;
        const t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/L2)),x=a[0]+dx*t,z=a[1]+dz*t,d=Math.hypot(p.x-x,p.z-z);
        if(d<best){best=d;const L=Math.sqrt(L2);closest={x,z,nx:-dz/L,nz:dx/L};}
      }
      const inside=pointInRing(P,p.x,p.z);if(closest&&(inside||best<r)){
        const k=inside?r+.01:r-best+.01;p.x=(inside?closest.x:p.x)+closest.nx*k;p.z=(inside?closest.z:p.z)+closest.nz*k;
      }
    }
  }
  function hideLabel(){mallLabel.sprite.visible=false;}
  function dispose(){if(disposed)return;disposed=true;loader.dispose();worker.terminate();for(const r of requests.values()){r.cleanup();r.reject(Error('CITYX disposed'));}requests.clear();handoff.dispose();horizon.setCityxHandoff(null);scene.remove(mallLabel.sprite);mallLabel.sprite.material.map.dispose();mallLabel.sprite.material.dispose();materials.dispose();props.dispose();for(const m of warmMaterials)m.dispose();}
  return {update,hideLabel,warmup,collide,topAt,dispose,stats:()=>({...state,...loader.stats(),handoff:handoff.stats(),night:props.night.value,sourceBuildings:manifest.buildings,mall:manifest.mall,roadAudit:manifest.roadAudit,alleys:manifest.alleys})};
  });
}
