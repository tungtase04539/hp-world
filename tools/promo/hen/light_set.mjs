// Capture-only set dressing. The board, pieces and seats belong to the playable activity.
import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {sites,lampAt,lane} from './film_sites.mjs';
import {shift} from './blocking_b.mjs';
import {clearSightline,shopPower,foregroundLamp,reset as resetLamps} from './retake_b.mjs';
import * as lights from './film_lights.mjs';

const h=window.__hp,scene=h.scene;
export const floor=(x,z)=>footSurfaceY(x,z,2);
export const P=sites(),bearing=lane(31).yaw;
export const laneLamp=P.fish;
export const street=[P.east,P.eastNext,lampAt('cobraI',862,-451,'dienbienphu-3')];
const table=scene.getObjectByName('life_chess-lake'),board=table?.getObjectByName('board3d_ambient');
if(!board?.children.some(o=>o.isInstancedMesh&&o.instanceMatrix.count===32))throw Error('Thiếu bàn cờ Tam Bạc');
export const chess={x:table.position.x,z:table.position.z,y:table.position.y};
const seats=table.children.filter(o=>o.isMesh&&Math.abs(o.position.z)===1);
if(seats.length!==2)throw Error('Thiếu ghế bàn cờ');
export const seatHeight=seats[0].position.y+seats[0].geometry.parameters.height/2;
const tableLamp={id:'ban-co',x:chess.x,y:chess.y+2.72,z:chess.z-.15};
export const windowsOrigin=shift(laneLamp,bearing,1.2,-4.20),windowYaw=bearing+Math.PI/2;
const windows=new T.Group(),fitting=new T.Group(),shutters=[],banned=new Set(),parked=new Map();
scene.add(windows,fitting);
const mat=(colour,roughness=.85)=>new T.MeshStandardMaterial({color:colour,roughness});
function box(parent,size,pos,material){
  const m=new T.Mesh(new T.BoxGeometry(...size),material);m.position.set(...pos);parent.add(m);return m;
}
const cream=mat(0xc5a97e),wood=mat(0x426c66),trim=mat(0xf1d8aa),dark=mat(0x302f32);
const plaster=mat(0xb8a082),brick=mat(0x9e8369);
windows.position.set(windowsOrigin.x,floor(windowsOrigin.x,windowsOrigin.z),windowsOrigin.z);
windows.rotation.y=windowYaw;
box(windows,[5.9,.89,.18],[0,.445,0],plaster);
box(windows,[5.9,.82,.18],[0,2.57,0],cream);
box(windows,[5.9,.13,.42],[0,2.95,.10],trim);
box(windows,[5.9,.14,.24],[0,.10,.02],brick);
for(const x of [-2.51,0,2.51])box(windows,[x===0?1.18:.88,1.33,.18],[x,1.51,0],cream);
for(const x of [-1.34,1.34]){
  box(windows,[1.58,1.42,.08],[x,1.51,-.84],dark);
  const lamp=new T.PointLight(0xffe4b6,1.4,2.1,2);lamp.position.set(x-.14,1.89,.14);windows.add(lamp);
  box(windows,[1.66,.11,.39],[x,.88,.055],trim);
  box(windows,[1.68,.12,.27],[x,2.17,.04],trim);
  for(const dir of [-1,1]){
    box(windows,[.065,1.23,.17],[x+.748*dir,1.53,.04],wood);
    const hinge=new T.Group();hinge.position.set(x+.73*dir,1.53,.11);windows.add(hinge);
    box(hinge,[.722,1.18,.055],[-dir*.361,0,0],wood);
    for(let i=0;i<7;i++)box(hinge,[.60,.056,.05],[-dir*.361,-.43+i*.143,.045],trim);
    shutters.push({hinge,dir,index:x<0?0:1});
  }
}
windows.updateMatrixWorld(true);
export const windowAt=i=>{
  const v=windows.localToWorld(new T.Vector3(i?1.34:-1.34,0,-.29));
  return {x:v.x,z:v.z};
};
// A gooseneck pools the light directly between the two existing stools.
const iron=mat(0x314440,.52),shade=mat(0x3f6558,.48);
const pipe=new T.CatmullRomCurve3([[-.94,0,-.15],[-.94,2.52,-.15],[-.88,2.79,-.15],[-.53,2.87,-.15],[-.13,2.87,-.15],[0,2.76,-.15]].map(p=>new T.Vector3(...p)));
fitting.position.set(chess.x,chess.y,chess.z);
fitting.add(new T.Mesh(new T.TubeGeometry(pipe,48,.033,10,false),iron));
const dome=new T.Mesh(new T.ConeGeometry(.19,.14,32,1,true),shade);dome.position.set(0,2.77,-.15);fitting.add(dome);
const glass=new T.Mesh(new T.SphereGeometry(.105,24,12),new T.MeshBasicMaterial({color:0xffedba,toneMapped:false}));
glass.scale.y=.62;glass.position.set(0,2.70,-.15);fitting.add(glass);
const spots=[];
function practical(){
  const light=new T.SpotLight(0xffcf8c,0,22,.73,.70,2),target=new T.Object3D();
  const tex=document.createElement('canvas');tex.width=tex.height=128;const g=tex.getContext('2d');
  const gradient=g.createRadialGradient(64,64,2,64,64,63);gradient.addColorStop(0,'rgba(255,236,193,.70)');gradient.addColorStop(.32,'rgba(255,213,137,.42)');gradient.addColorStop(1,'rgba(250,177,77,0)');g.fillStyle=gradient;g.fillRect(0,0,128,128);
  const texture=new T.CanvasTexture(tex);texture.colorSpace=T.SRGBColorSpace;
  const pool=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false}));
  pool.rotation.x=-Math.PI/2;pool.renderOrder=5;
  light.target=target;scene.add(light,target,pool);return {light,target,pool};
}
const fill=new T.PointLight(0xffe3b4,0,8,2);scene.add(fill);
const haloMap=document.createElement('canvas');haloMap.width=haloMap.height=64;
const ctx=haloMap.getContext('2d'),glow=ctx.createRadialGradient(32,32,0,32,32,32);
glow.addColorStop(0,'white');glow.addColorStop(.22,'rgba(255,223,153,.7)');glow.addColorStop(.57,'rgba(255,186,95,.20)');glow.addColorStop(1,'rgba(255,166,75,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
const haloTex=new T.CanvasTexture(haloMap);haloTex.colorSpace=T.SRGBColorSpace;
for(let i=0;i<3;i++){
  const s=practical();s.halo=new T.Sprite(new T.SpriteMaterial({map:haloTex,transparent:true,depthWrite:false,toneMapped:false}));
  scene.add(s.halo);spots.push(s);
}
export function refresh(){
  const ambient=scene.getObjectByName('npc4_local');if(ambient)ambient.visible=false;
  scene.traverse(o=>{
    if(o.isMesh&&/^props_(car[s_]|coach)|^gfx_street_parked/.test(o.name)&&!parked.has(o))parked.set(o,o.layers.mask);
    if(/banner|slogan|v1_kedong_board|lake_posters|lake_posterpanels|^mural$/.test(o.name)){
      o.traverse(c=>{if(c.isMesh){c.layers.disableAll();banned.add(c);}});
    }
    if(o.isSkinnedMesh){
      let keep=false;for(let p=o;p;p=p.parent)if(p.userData.lightCast)keep=true;
      if(!keep)o.layers.disableAll();
    }
  });
  for(const p of table.children)if(p.isGroup&&p!==board)p.visible=false;
  lights.refreshMaterials();henStage.hideLabels();
}
export function reset(){resetLamps();}
export function install(){
  h.traffic.setWalkDensity(0);h.traffic.setWalkCap(0);h.traffic.setEnabled(false);
  henStage.steadyWalkers=false;lights.install();refresh();
}
const colour=new T.Color(0xffca79).toArray();
let hospitalWall,noticeStart;
function hospitalNotice(show){
  if(show&&!hospitalWall)return;
  const wall=scene.getObjectByName('lm_bvviettiep_wall');
  if(!wall)return;
  if(wall!==hospitalWall){
    // The pinned landmark appends the two posts, board and six white rules
    // after its boundary wall. Verify those nine boxes before framing them out.
    const g=wall.geometry,positions=g.attributes.position,indices=g.index;
    const total=indices?.count??positions.count,first=total-9*36,point=new T.Vector3();
    for(let i=first;i<total;i++){
      point.fromBufferAttribute(positions,indices?indices.getX(i):i);wall.localToWorld(point);
      if(Math.hypot(point.x+1015.8,point.z-392.9)>1.8)throw Error('Hình học bảng tin Việt Tiệp đã đổi');
    }
    hospitalWall=wall;noticeStart=first;
  }
  wall.geometry.setDrawRange(0,show?Infinity:noticeStart);
}
export function power(key,levels,opening){
  const streetBeat=key==='15',gag=key==='3',atTable=!streetBeat&&!gag;
  windows.visible=gag;fitting.visible=atTable;
  hospitalNotice(key!=='16');
  for(const [mesh,layers] of parked)mesh.layers.mask=streetBeat?0:layers;
  const poles=streetBeat?street:gag?[laneLamp]:[tableLamp];
  const lamps=poles.map((p,i)=>({...p,k:levels[i],color:colour}));
  lights.power({L:1,W:1,lamps});
  for(const {hinge,dir,index} of shutters)hinge.rotation.y=dir*(opening[index]??0)*1.44;
  return {lamps,streetBeat,gag,atTable};
}
export function expose(state,focus,windowInsert){
  if(state.streetBeat){
    const p=state.lamps.reduce((a,b)=>Math.abs(focus.x-a.x)<Math.abs(focus.x-b.x)?a:b);
    foregroundLamp({home:p},{x:.45,y:.77,size:.18,circuit:p});
  }else if(state.gag&&!windowInsert){
    const p=state.lamps[0];foregroundLamp({home:p},{x:.48,y:.71,size:.16,circuit:p});
  }else if(state.gag)resetLamps();
  clearSightline(focus.x,focus.z,state.streetBeat?60:13);shopPower(1);
  h.renderer.toneMappingExposure=state.atTable?1.35:1.63;h.scene.environmentIntensity=.71;h.dayNight.hemi.intensity=.93;
  if(h.bloomPass)h.bloomPass.strength=.17;
  for(const [i,s] of spots.entries()){
    const p=state.lamps[i],on=!!p&&p.k>0;
    s.pool.visible=s.halo.visible=on;s.light.intensity=0;
    if(!p)continue;
    const radius=state.atTable?3.1:state.gag?3.4:5.2,y=floor(p.x,p.z);
    s.light.position.set(p.x,p.y-.03,p.z);s.target.position.set(p.x,y+.05,p.z);
    s.light.intensity=(state.atTable?14:state.gag?420:620)*p.k;
    s.light.angle=Math.atan2(radius*1.2,p.y-y);
    s.pool.position.set(p.x,y+.034,p.z);s.pool.scale.set(radius*2,radius*1.8,1);
    s.pool.material.opacity=(state.atTable?.59:.76)*Math.min(p.k,1);
    s.halo.position.set(p.x,p.y,p.z);s.halo.scale.setScalar(state.atTable?.79:1.35);
    s.halo.material.opacity=Math.min(1,p.k)*(state.atTable?.53:.82);
  }
  fill.position.set(focus.x+.75,floor(focus.x,focus.z)+1.34,focus.z+.82);
  fill.intensity=state.atTable?.85:state.gag?.31:.55;
}
let horse;
export function playPiece(progress){
  const pieces=board.children.find(o=>o.isInstancedMesh);
  if(!horse){
    const m=new T.Matrix4();let best=Infinity;
    for(let i=0;i<pieces.count;i++){
      pieces.getMatrixAt(i,m);const d=Math.hypot(m.elements[12]+.24,m.elements[14]+.36);
      if(d<best){best=d;horse={index:i,rest:m.clone()};}
    }
    if(best>.012){horse=null;return;}
  }
  const m=horse.rest.clone();m.elements[12]-=.08*progress;m.elements[14]+=.16*progress;
  m.elements[13]+=.045*Math.sin(Math.PI*progress);pieces.setMatrixAt(horse.index,m);pieces.instanceMatrix.needsUpdate=true;
}
export function proof(){return {forbiddenDraws:[...banned].filter(o=>o.layers.test(h.camera.layers)).length,
  table:table.name,pieces:board.children.find(o=>o.isInstancedMesh)?.count,shutters:shutters.map(s=>s.hinge.rotation.y)};}
