import {register} from 'node:module';
import {createHash} from 'node:crypto';
if(process.argv[2]==='base')register('./pinned_loader.mjs',import.meta.url);
const THREE=await import('three');
const {installTransportVehicles,buildVehicleGeometry,V2_VEHICLE_KINDS}=await import('../../../../js/v2/vehicle_kit.js');
const {VEHICLE_KIT_DATA}=await import('../../../../js/v2/vehicle_kit_data.js');
const hash=array=>createHash('sha256').update(new Uint8Array(array.buffer,array.byteOffset,array.byteLength)).digest('hex');
function plain(value){
  if(value===undefined)return {undefined:true};
  if(typeof value==='function')return String(value);
  if(!value||typeof value!=='object')return value;
  if(ArrayBuffer.isView(value))return {length:value.length,hash:hash(value)};
  if(value.isVector3||value.isEuler||value.isQuaternion||value.isColor)return value.toArray();
  if(Array.isArray(value))return value.map(plain);
  return Object.fromEntries(Object.keys(value).filter(key=>key!=='uuid').sort().map(key=>[key,plain(value[key])]));
}
function geometry(g){
  if(!g)return null;
  return {attributes:Object.fromEntries(Object.entries(g.attributes).sort().map(([key,a])=>[key,
    {type:a.array.constructor.name,itemSize:a.itemSize,normalized:a.normalized,array:plain(a.array)}])),
    index:plain(g.index?.array),groups:plain(g.groups),userData:plain(g.userData),
    bounds:g.boundingBox&&{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()}};
}
function material(m){
  if(!m)return null;if(Array.isArray(m))return m.map(material);
  return Object.fromEntries(['type','name','color','emissive','roughness','metalness','opacity','transparent','alphaTest','depthWrite','side','flatShading','toneMapped','onBeforeCompile','customProgramCacheKey'].map(key=>[key,plain(m[key])]));
}
function mesh(root){
  root.updateMatrixWorld(true);const nodes=[];
  root.traverse(o=>nodes.push({type:o.type,name:o.name,position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray(),
    visible:o.visible,castShadow:o.castShadow,receiveShadow:o.receiveShadow,count:o.count??null,
    instanceMatrix:plain(o.instanceMatrix?.array),instanceColor:plain(o.instanceColor?.array),geometry:geometry(o.geometry),material:material(o.material)}));
  return nodes;
}
const fields=['type','visualKind','v2kind','speed','accel','brake','rev','wb','steer','yawCap','land','r','loadedSpeedMul','seatX','seatY','seatZ','heading','pos','vel','pitch','lean','heave','feel','maker','v2after','v2onBump'];
const state=v=>Object.fromEntries(fields.map(key=>[key,plain(v[key])]));
const out={legacy:[],transport:[],builders:[],data:plain(VEHICLE_KIT_DATA)};
{
  const V=await import('../../../../js/vehicles.js?nx34b=legacy'),scene=new THREE.Scene();
  V.setVehicleEnv({wet:0,probe:{at:()=>({kind:'road',top:0}),pothole:()=>0}});
  const engine=V.createVehicles(scene,()=>2,()=>-2,['motorbike','cyclo','boat','bike','car'].map((type,i)=>({type,x:i*8,z:20,heading:i*.3})),null);
  const capture=()=>out.legacy.push({vehicles:engine.vehicles.map(state),nodes:mesh(scene)});
  capture();for(let i=0;i<90;i++){
    for(const v of engine.vehicles){v.mounted=true;engine.update(v,1/30,i<40?1:i<70?-1:0,i<60?.4:-.7,i/30);}
    if([0,39,69,89].includes(i))capture();
  }
}
for(const profile of ['T3','T2','T2M','T1','T0','far']){
  const V=await import('../../../../js/vehicles.js?nx34b='+profile),scene=new THREE.Scene(),engine=V.createVehicles(scene,()=>2,()=>-2,[],null);
  const kit=installTransportVehicles({registerVehicleTemplate:V.registerVehicleTemplate,spawn:engine.spawn,profile});
  const made=['ba_gac','small_truck','small_truck_thung_bat','small_truck_thung_lung','container_tractor'].map((kind,i)=>kit.spawn(kind,i*8,0,.2,{tier:2,jobColour:1,livery:35}));
  const tractor=made.at(-1);kit.attachTrailer(tractor,{heading:0});
  const frames=[],capture=()=>frames.push({vehicles:made.map(state),nodes:mesh(scene),trailer:plain(tractor.transport.trailer.pose)});
  capture();for(let i=0;i<20;i++){for(const v of made){v.mounted=true;engine.update(v,1/30,i<10?1:-1,.2,i/30);}if([9,19].includes(i))capture();}
  out.transport.push({profile,frames});
  for(const kind of V2_VEHICLE_KINDS){const g=buildVehicleGeometry(kind,{profile,tier:2,jobColour:1});out.builders.push({profile,kind,geometry:geometry(g)});g.dispose();}
  for(const v of made){v.mounted=false;engine.remove(v);}kit.release?.();
}
console.log(JSON.stringify(out));
