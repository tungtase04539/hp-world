import {roomResidents} from './cast_residents.js';
// D3 kit consumer. Builders own detached geometry; this view owns presentation.
import * as THREE from 'three';
import {createShopKit as foodKit} from './shop4_food.js';
import {createShopKit as serviceKit} from './shop4_service.js';
import {createShopKit as retailKit} from './shop4_retail.js';
import {KIT_DATA as FOOD,SHOP_KIT_TYPES as FOOD_TYPES} from '../shared/shop4_food_data.js';
import {KIT_DATA as SERVICE,SHOP_KIT_TYPES as SERVICE_TYPES} from '../shared/shop4_service_data.js';
import {KIT_DATA as RETAIL,SHOP_KIT_TYPES as RETAIL_TYPES} from '../shared/shop4_retail_data.js';
import {ROOM_BUDGETS} from '../shared/interior.js';
import {gameHourFloat} from '../shared/v2/clock.js';
import {checkTier,measure} from './special/kit.js';

const families=new Map([
 ...FOOD_TYPES.map(type=>[type,[foodKit,FOOD]]),
 ...SERVICE_TYPES.map(type=>[type,[serviceKit,SERVICE]]),
 ...RETAIL_TYPES.map(type=>[type,[retailKit,RETAIL]]),
]);
const labels={banh_da_cua:['Quán bánh đa cua','Noodle shop'],nem_hai_san:['Quán nem, hải sản','Rolls and seafood'],
 banh_mi:['Tiệm bánh mì que','Bread shop'],tra_da:['Quán trà đá','Iced tea shop'],ca_phe:['Quán cà phê','Coffee shop'],
 sua_xe:['Tiệm sửa xe','Repair shop'],chup_anh:['Tiệm ảnh','Photo studio'],tap_hoa:['Tạp hoá','Grocery shop'],
 sap_cho:['Hàng chợ','Market stall'],quan_ao:['Cửa hàng quần áo','Clothing shop']};
const standing=[[.4,.3,.8,.3,0],[1.1,.5,.6,.35,0],[1.65,.35,.4,.35,0]];
const sitting=[[.14,.48,.28,.65,.18],[.61,.5,.65,.35,0],[1.13,.35,.4,.35,0]];
const DEG=Math.PI/180;
function metadata(place){
 const m=place.shopKit;
 if(m?.version!==1||!families.has(m.shopType)||place.shopType!==m.shopType||
   !Number.isInteger(m.level)||m.level<1||m.level>4||
   m.designType!==undefined&&m.designType!==(m.shopType==='chup_anh'?'tiem_anh':m.shopType))throw TypeError('invalid_shop_kit');
 return m;
}

export function createShop4View(place,tier=1){
 const meta=metadata(place);checkTier(tier);
 const [build,data]=families.get(meta.shopType),budget=ROOM_BUDGETS[tier];
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.1,180);
 const resources=new Set();let kit,disposed=false;
 const own=resource=>{resources.add(resource);return resource;};
 let residents,lastSnapshot={};
 function dispose(){
  if(disposed)return;disposed=true;residents?.dispose();let failure;
  try{kit?.dispose();}catch(error){failure=error;}
  for(const resource of resources)try{resource.dispose();}catch(error){failure??=error;}
  resources.clear();scene.clear();if(failure)throw failure;
 }
 try{
  kit=build({shopType:meta.shopType,level:meta.level,tier});scene.add(kit.root);
  const {W,D,H}=kit.layout.room,rig=kit.layout.light,lights=data.lights;
  const colours={};
  for(const [key,value]of Object.entries({skyDay:lights.day.hemi[0],groundDay:lights.day.hemi[1],
   skyDusk:lights.dusk.hemi[0],groundDusk:lights.dusk.hemi[1],skyNight:lights.night.hemi[0],groundNight:lights.night.hemi[1],
   sunDay:lights.day.sun[0],sunDusk:lights.dusk.sun[0],backgroundDay:'#647d80',backgroundNight:'#101c2a',
   // The service palette contains fixture colours only; these two D3 rig
   // colours are shared by all families, including unlit service builders.
   backdropDay:'#ffffff',backdropNight:'#4f6580',warm:data.materials.colours['l.warm']??'#FFD9A0',cool:data.materials.colours['l.tube']??'#E8F4FF'}))colours[key]=new THREE.Color(value);
  const hemi=new THREE.HemisphereLight(colours.skyDay,colours.groundDay,lights.day.hemi[2]);
  const sun=new THREE.DirectionalLight(colours.sunDay,lights.day.sun[1]);sun.position.set(-W,W,D/2);sun.target.position.set(W/2,0,D/2);
  scene.background=colours.backgroundDay.clone();scene.add(hemi,sun,sun.target);
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const texture=c=>{const t=own(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;return t;};
  const backdropCanvas=canvas(32,256),backdropInk=backdropCanvas.getContext('2d');
  const gradient=backdropInk.createLinearGradient(0,0,0,256);gradient.addColorStop(0,lights.day.hemi[0]);gradient.addColorStop(.58,lights.day.hemi[1]);gradient.addColorStop(1,'#535c59');
  backdropInk.fillStyle=gradient;backdropInk.fillRect(0,0,32,256);
  const backdropMat=own(new THREE.MeshBasicMaterial({map:texture(backdropCanvas),side:THREE.DoubleSide}));
  const backdrop=new THREE.Mesh(own(new THREE.PlaneGeometry(D,H)),backdropMat);backdrop.name='shop4-backdrop';
  backdrop.rotation.y=Math.PI/2;backdrop.position.set(-2.25,H/2,D/2);scene.add(backdrop);

  // Rigs without explicit lamp positions use a ceiling grid; pendants follow
  // the authored active table groups. Pools remain the T0/T1 night lighting.
  const tables=kit.layout.rects.filter(r=>r.o.group);
  const ceiling=[[W*.25,D*.28],[W*.7,D*.28],[W*.25,D*.73],[W*.7,D*.73]];
  const fixtures=rig.includes('pendant')&&tables.length?tables.map(r=>[r.x+r.w/2,r.z+r.d/2]):[];
  for(const point of ceiling)if(fixtures.length<4)fixtures.push(point);
  const warm=rig==='bulb_warm'||rig==='pendant_warm'||rig==='spot_warm';
  const lampColour=warm?colours.warm:colours.cool,nightColour=warm||rig==='tube_day_warm_night'?colours.warm:colours.cool;
  const dummy=new THREE.Object3D(),size=new THREE.Vector2();
  const lampGeo=own(new THREE.BoxGeometry(1,1,1));
  const lampMat=own(new THREE.MeshBasicMaterial({color:lampColour,toneMapped:false}));
  const lamps=own(new THREE.InstancedMesh(lampGeo,lampMat,fixtures.length));lamps.name='shop4-fixtures';
  const poolCanvas=canvas(128,128),poolInk=poolCanvas.getContext('2d');
  const radial=poolInk.createRadialGradient(64,64,0,64,64,64);radial.addColorStop(0,'rgba(255,255,255,1)');radial.addColorStop(1,'rgba(255,255,255,0)');
  poolInk.fillStyle=radial;poolInk.fillRect(0,0,128,128);
  const poolMat=own(new THREE.MeshBasicMaterial({map:texture(poolCanvas),color:lampColour,transparent:true,opacity:0,
   depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1}));
  const pools=own(new THREE.InstancedMesh(own(new THREE.PlaneGeometry(1,1)),poolMat,fixtures.length));pools.name='shop4-light-pools';
  for(let i=0;i<fixtures.length;i++){
   const [x,z]=fixtures[i];dummy.position.set(x,H-.35,z);dummy.rotation.set(0,0,0);
   dummy.scale.set(warm?.35:1.2,.06,warm?.35:.16);dummy.updateMatrix();lamps.setMatrixAt(i,dummy.matrix);
   dummy.position.set(x,.012,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(2.5,2.5,1);dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix);
  }
  lamps.computeBoundingSphere();pools.computeBoundingSphere();scene.add(lamps,pools);
  const points=[];
  for(let i=0;i<lights.points['T'+tier];i++){
   const [x,z]=fixtures[i%fixtures.length],point=new THREE.PointLight(lampColour,0,7,2);
   point.name='shop4-fixture-light';point.position.set(x,H-.45,z);points.push(point);scene.add(point);
  }
  const signCanvas=canvas(1024,128),ink=signCanvas.getContext('2d'),signTexture=texture(signCanvas);
  const sign=new THREE.Mesh(own(new THREE.PlaneGeometry(Math.min(W-.8,8),.85)),own(new THREE.MeshBasicMaterial({map:signTexture})));
  sign.name='shop4-sign';sign.position.set(W/2,H-.65,.14);scene.add(sign);
  const text=()=>labels[meta.shopType][document.documentElement?.lang==='en'?1:0];
  function paintSign(){
   const label=text();ink.fillStyle='#214746';ink.fillRect(0,0,1024,128);ink.fillStyle='#fff0cc';
   ink.font='bold 80px "Be Vietnam Pro",system-ui,sans-serif';ink.textAlign='center';ink.textBaseline='middle';
   ink.fillText(label,512,64,990);sign.userData.text=label;signTexture.needsUpdate=true;
  }
  paintSign();
  const actors=own(new THREE.InstancedMesh(own(new THREE.BoxGeometry(1,1,1)),own(new THREE.MeshStandardMaterial({color:'#738b98',roughness:1})),48));
  actors.name='shop4-actors';actors.instanceMatrix.setUsage(THREE.DynamicDrawUsage);actors.frustumCulled=false;
  // Preserve the scene contract: actors are always the last direct child.
  scene.add(actors);
  const counts=measure(scene);actors.count=0;
  if(counts.calls>budget.calls||counts.triangles>budget.triangles)throw Error('shop4_room_budget');
  function mood(){
   const hour=place.gameHour?.()??gameHourFloat(Date.now());
   const night=1-THREE.MathUtils.smoothstep(hour,5.5,7)+THREE.MathUtils.smoothstep(hour,17.5,19);
   const dusk=Math.max(0,1-Math.abs(hour-18)/1.5)*(1-night);
   hemi.color.copy(colours.skyDay).lerp(colours.skyDusk,dusk).lerp(colours.skyNight,night);
   hemi.groundColor.copy(colours.groundDay).lerp(colours.groundDusk,dusk).lerp(colours.groundNight,night);
   hemi.intensity=lights.day.hemi[2]*(1-night-dusk)+lights.dusk.hemi[2]*dusk+lights.night.hemi[2]*night;
   sun.color.copy(colours.sunDay).lerp(colours.sunDusk,Math.max(dusk,night));
   sun.intensity=lights.day.sun[1]*(1-night-dusk)+lights.dusk.sun[1]*dusk;
   scene.background.lerpColors(colours.backgroundDay,colours.backgroundNight,night);
   backdropMat.color.lerpColors(colours.backdropDay,colours.backdropNight,night);
   lampMat.color.lerpColors(lampColour,nightColour,night);poolMat.color.copy(nightColour);
   poolMat.opacity=.25*night;
   for(let i=0;i<points.length;i++){points[i].color.copy(nightColour);points[i].intensity=1.2*night;}
  }
  function frame(aspect){
   camera.aspect=aspect;const k=Math.max(1,.9/aspect);
   camera.position.set(W/2+1.15*W*k,1.08*W*k,D/2+1.33*W*k);
   camera.lookAt(W/2,0,D/2);camera.updateProjectionMatrix();
  }
  residents=roomResidents(actors,tier,16,{onChange:()=>update(lastSnapshot)});
  function update(snapshot){
   lastSnapshot=snapshot;
   if(disposed)return;
   if(snapshot.place){const next=metadata(snapshot.place);if(next.shopType!==meta.shopType||next.level!==meta.level)throw TypeError('shop_kit_changed');place=snapshot.place;}
   if(text()!==sign.userData.text)paintSign();
   let count=0;
   for(const person of residents.sync((snapshot.people??[]).filter(p=>p.pose&&[p.pose.x,p.pose.y,p.pose.z,p.pose.yaw].every(Number.isFinite)))){
    if(count>=48)break;const pose=person.pose;
    const yaw=pose.yaw*DEG,parts=pose.seatId?sitting:standing;
    for(let i=0;i<parts.length;i++){
     const [y,w,h,d,z]=parts[i];dummy.position.set(pose.x+Math.sin(yaw)*z,pose.y+y,pose.z+Math.cos(yaw)*z);
     dummy.rotation.set(0,yaw,0);dummy.scale.set(w,h,d);dummy.updateMatrix();actors.setMatrixAt(count++,dummy.matrix);
    }
   }
   actors.count=count;actors.instanceMatrix.needsUpdate=true;
  }
  function render(renderer){
   if(disposed)return;residents.frame();mood();renderer.getSize(size);const aspect=size.x/size.y;
   if(aspect>0&&Number.isFinite(aspect)&&aspect!==camera.aspect)frame(aspect);
   renderer.setRenderTarget(null);renderer.render(scene,camera);
  }
  frame(1);mood();return {scene,camera,update,render,budget,counts,dispose};
 }catch(error){try{dispose();}catch{}throw error;}
}
