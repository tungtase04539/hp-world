// One process per TIER: the production world and its terrain registries are module singletons.
await import('../../../tests/net/register.mjs');
import {registerHooks} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root = path.resolve(process.env.LOWEND2_ROOT || fileURLToPath(new URL('../../../',import.meta.url)));
const file = p => pathToFileURL(path.join(root,p)).href;
const tier = Number(process.env.HP_TIER);
if (![0,1,2,3].includes(tier)) throw Error('set HP_TIER=0..3');
const partitions = [], roads = [], ground = [];
const hash = () => createHash('sha256');
function buffer(hash, attr, name) {
  const a = attr.array ?? attr;
  hash.update(JSON.stringify([name,a.constructor.name,attr.itemSize??1,a.length,!!attr.normalized]));
  hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
}
function geometry(g) {
  const h = hash();
  if(g.index) buffer(h,g.index,'index'); else h.update('non-indexed');
  for(const [name,attr] of Object.entries(g.attributes)) buffer(h,attr,name);
  h.update(JSON.stringify([g.groups,g.drawRange]));
  return h.digest('hex');
}
globalThis.lowendPartition = (result) => {
  partitions.push([result.replaced,geometry(result.inside),geometry(result.outside)]);
  return result;
};
globalThis.lowendRoad = tiles => {
  for(const [key,tile] of tiles) for(const kind of ['roads','sidewalk']){
    const g = tile[kind]; if(!g) continue;
    const h=hash();
    for(const [name,a] of Object.entries(g)) if(ArrayBuffer.isView(a)) buffer(h,a,name);
    roads.push([key,kind,h.digest('hex')]);
  }
};
registerHooks({load(url,context,next){
  const result=next(url,context);
  const taps={
    [file('js/lm/centralstrip.js')]: ['return {inside:geometry(inside,attrs),outside:geometry(outside,attrs),replaced};',
      'return globalThis.lowendPartition({inside:geometry(inside,attrs),outside:geometry(outside,attrs),replaced});'],
    [file('js/road_clearance.js')]: ['net.surfaceAt.clipPaving=clip;', 'net.surfaceAt.clipPaving=clip; globalThis.lowendRoad(net.tiles);'],
  };
  if(!taps[url])return result;
  const [old,line]=taps[url],source=Buffer.from(result.source).toString();
  if(source.split(old).length!==2)throw Error('cannot observe '+url);
  return {...result,source:source.replace(old,line)};
}});
let seed=911;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
location.search='?server=off&nq2011=1&nq2011ceremony=flag&nq2011date=2026-11-20T21:02';
globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
globalThis.matchMedia=()=>({matches:true});
globalThis.fetch=async input=>{
  const u=new URL(input,'http://localhost/');
  if(u.protocol!=='file:'&&u.origin!=='http://localhost')throw Error('offline fixture');
  try{return new Response(await fs.promises.readFile(u.protocol==='file:'?fileURLToPath(u):path.join(root,u.pathname)));}
  catch{return new Response('',{status:404});}
};
const create=document.createElement;
document.createElement=tag=>({...create(tag),setAttribute(){},addEventListener(){},removeEventListener(){},append(){},remove(){}});
document.body={append(){}};
document.createElementNS=(_ns,tag)=>document.createElement(tag);
const T=await import('three');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
MeshoptDecoder.useWorkers=()=>{};
const {buildWorld,BUILD_RADIUS}=await import(file('js/world.js')+'?lowend2-world');
const {buildLandmarkSigns}=await import(file('js/landmarks.js'));
const {installPlaceSigns}=await import(file('js/lm/place_signs.js'));
const scene=new T.Scene(),add=scene.add;
scene.add=function(...objects){
  for(const o of objects) if(o.isMesh && /^(ground($|_)|water($|_)|riverbank|lakebank)/.test(o.name)) ground.push([o.name,geometry(o.geometry)]);
  return add.apply(this,objects);
};
const world=await buildWorld(scene);
world.lmProc.releaseIdle?.();
await world.lmProc.done;
if(!world.lmProc.complete || world.lmProc.error)throw Error('incomplete landmark build');
const radius=BUILD_RADIUS-12;
const legacy=buildLandmarkSigns(scene,world);
const signs=legacy.filter(({lm})=>lm.x*lm.x+lm.z*lm.z<=(radius-2)**2);
scene.updateMatrixWorld(true);
let reads=0;
const get=T.BufferAttribute.prototype.getX;
T.BufferAttribute.prototype.getX=function(i){reads++;return get.call(this,i);};
const game={scene,world,signs,tier,renderer:{domElement:{}},ui:{registerModal(){return ()=>{};}}};
const installed=installPlaceSigns(game,{radius,ground:world.footSurfaceY});
T.BufferAttribute.prototype.getX=get;
const matrix=new T.Matrix4();
const placed=installed.audit.map((r,i)=>{
  installed.mesh.getMatrixAt(i,matrix);
  return {id:r.id,position:[r.position[0],r.y,r.position[1]],yaw:Math.atan2(r.normal[0],r.normal[1]),matrix:matrix.toArray()};
});
const landmarks=Object.entries(world.lmProc.planned).map(([id,{frame:f}])=>({id,x:f.ox,y:f.y0,z:f.oz,yaw:f.th}));
const landmarkMeshes=[];
scene.traverse(o=>{
  if(o.isMesh && /^(lm_|lmp_)/.test(o.name))landmarkMeshes.push([o.name,o.matrixWorld.toArray()]);
});
landmarkMeshes.sort((a,b)=>a[0].localeCompare(b[0]) || JSON.stringify(a[1]).localeCompare(JSON.stringify(b[1])));
const landmarkMasses=world.lmMasses.map(m=>[m.key,m.h,m.ring]);
const labels=legacy.map(({lm,sprite})=>({id:lm.id,position:sprite.position.toArray(),rotation:sprite.quaternion.toArray()}));
// Preserve signed zero as well as ordinary Float64 coordinates before JSON encoding.
const positions=hash(),number=Buffer.alloc(8);
function visit(value){
  if(typeof value==='number'){
    if(!Number.isFinite(value))throw Error('non-finite placement');
    number.writeDoubleLE(value);positions.update(number);
  }else if(value&&typeof value==='object')Object.values(value).forEach(visit);
}
[placed,landmarks,landmarkMeshes,landmarkMasses,labels].forEach(visit);
const placementBits=positions.digest('hex');
// Also observe the published surfaces after apron clipping, bank trimming and
// sidewalk replacement. The earlier taps see the road tiles and partition inputs.
const surfaces=[];
scene.traverse(o=>{
  if(o.isMesh && (o.userData.roadclear2 || /^(ground($|_)|water($|_)|riverbank|lakebank|road_|sidewalk_|centralstrip_paving|parterre_r4_flowers)/.test(o.name)))
    surfaces.push([o.name,geometry(o.geometry)]);
});
surfaces.sort((a,b)=>a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
const {sampleWork}=await import('./work.mjs');
// The synthetic partition belongs only to the allocation count.
const worldPartitions=partitions.slice();
const work=await sampleWork(T,await import(file('js/lm/centralstrip.js')),await import(file('js/terrain.js')));
const result={tier,work,placed,unplaced:installed.unplaced,landmarks,landmarkMeshes,landmarkMasses,labels,placementBits,
  partitions:worldPartitions,roads,ground,surfaces,signAttributeReads:reads};
process.stdout.write('LOWEND2_WORLD '+JSON.stringify(result)+'\n',()=>process.exit(0));
