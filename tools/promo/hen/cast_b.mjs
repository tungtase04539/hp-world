import * as T from 'three';
import {buildItemGeometry} from '/js/gfx/street/parts.js';
import {footSurfaceY} from '/js/world.js';
import {loadPlayer} from './meshy.mjs';
import {residentRig} from './resident.mjs';
import {loadHen} from './hero.mjs';
import {soleSet} from './cast.mjs';
import {bodyIntersection} from './contact.mjs';
import {sampleYaw} from './yaw.mjs';
import {sites} from './film_sites.mjs';
import {marks,standClip} from './blocking_b.mjs';
import {camera} from './camera_b.mjs';
import * as lights from './film_lights.mjs';
import {powerAt} from './edition_b.mjs';

const h=window.__hp,P=sites(),pool=new Map(),vec=()=>new T.Vector3(),v=vec();
const heights={me:1.58,ong:1.64,ban_ca:1.57,be_trai:1.38,be_gai:1.42,cong_nhan:1.70,so_mi:1.68};
const locals={dan1:'P8_l2_f1',dan2:'P5_l1_f0',dan3:'P5_l2_f1'};
const red=new T.Color(0xff5a1e),amber=new T.Color(0xffc070);
let shot,B,actors={},active={},positions={},lens,contact=null,coatPoints,coatGap,intersection;
const boards=new Set();
let kerbRow,retake,power,story,practicals;
function castMarks(s,t){
  if(s.story)return story.marks(s,t,P);
  const a=marks(s,t,P,B);
  return s.retake?retake.block(s,t,P,a):a;
}
function shotCamera(s,t,a){
  if(s.story)return story.camera(s,t,P,a);
  return s.retake?retake.camera(s,t,P,a):camera(s,t,P,a,B);
}
export function refresh(){
  // Include streamed school furniture and the merged street and lake sign passes.
  h.scene.traverse(o=>{
    if(/^(?:props_banners|lmp_school_decor_banner|banner[0-9]+|v1_kedong_board|lake_posters|lake_posterpanels|mural)$/.test(o.name)){
      o.traverse(child=>{if(child.isMesh){child.layers.disableAll();boards.add(child);}});
    }
  });
  lights.refreshMaterials();
}
function install(){
  lights.install();refresh();
  h.traffic.setWalkDensity(0);h.traffic.setWalkCap(0);
}
async function rig(id,descriptor){
  if(pool.has(id))return pool.get(id);
  let a;
  if(id==='hen')a=await loadHen(descriptor,soleSet);
  else if(locals[id]){
    const rig=await residentRig(locals[id],id==='dan1'?1.58:1.65);
    a={...rig,id,soles:soleSet(rig)};
  }else{
    a=await loadPlayer(id,{name:id,height:heights[id]},
      {file:id+'_anim_all.glb',animation:standClip[id]});
  }
  a.group.userData.dyn=true;pool.set(id,a);return a;
}
export async function prepare(s,descriptor,bollard){
  if(!pool.size)install();
  if(s.retake||s.story)retake??=await import('./retake_b.mjs');
  retake?.reset();
  practicals?.reset();
  if(s.story){
    story??=await import('./only_lamp_stage.mjs');
    practicals??=await import('./only_lamp_light.mjs');
    practicals.prepare();
  }
  for(const a of Object.values(actors))a.group.removeFromParent();
  actors={};active={};shot=s;
  if(bollard){
    const [first,second]=bollard;
    B={x:first.x,z:first.z,heading:Math.atan2(first.x-second.x,first.z-second.z)};
    if(!kerbRow){
      kerbRow=new T.Group();const geo=buildItemGeometry('bollard'),mat=new T.MeshLambertMaterial({vertexColors:true});
      for(const p of bollard){const item=new T.Mesh(geo,mat);item.name=p.id;item.position.set(p.x,p.y,p.z);item.rotation.y=p.yaw;kerbRow.add(item);}
      h.scene.add(kerbRow);
    }
    kerbRow.visible=s.key==='2'||s.key==='2b';
  }
  for(const id of s.cast){const a=await rig(id,descriptor);a.lastClip=null;actors[id]=a;h.scene.add(a.group);}
  h.traffic.setEnabled(s.key==='7');
  if(s.key==='7')h.traffic.setNight(true);
  henStage.steadyWalkers=false;
  const background=h.scene.getObjectByName('npc4_local');if(background)background.visible=false;
  const b=castMarks(s,s.time),l=shotCamera(s,s.time,b);
  const partner=s.story?(['15','15b','16'].includes(s.key)?'me':null):
    s.key==='11'?'be_gai':['18b','19','19b'].includes(s.key)?'me':null;
  contact=null;
  if(partner){
    const together=s.key==='18b'||s.story?castMarks(s,(s.end-1)/30):b;
    const dx=together[partner].x-together.hen.x,dz=together[partner].z-together.hen.z;
    contact=bodyIntersection(actors.hen.group,actors[partner].group,new T.Vector3(dx,0,dz).normalize());
  }
  henStage.activate(l.eye,l.look,s.hour,l.fov);h.teleport(l.look[0],l.look[2]);h.setTime(s.hour/24);
  return l;
}
function soleContact(a){
  const points=a.soles;
  let gap=Infinity;
  for(const [mesh,i] of points){mesh.getVertexPosition(i,v);mesh.localToWorld(v);
    gap=Math.min(gap,v.y-footSurfaceY(v.x,v.z,2));
  }
  return gap;
}
function place(id,a,m,t){
  const u=t-shot.time,g=a.group,clock=m.anim??(u+(m.phase??0)),walk=m.style==='walk';
  g.visible=true;g.position.set(m.x,footSurfaceY(m.x,m.z,2),m.z);g.rotation.set(0,m.yaw,0);g.updateMatrixWorld(true);
  if(id==='hen'){
    if(a.lastClip!==m.clip||(!shot.story&&shot.key==='11')){a.start(m.clip);a.lastClip=m.clip;}
    const opt={bodyBearing:m.yaw};
    if(m.settle!=null&&m.clip==='walk')opt.settle=m.settle;
    if(m.clip==='whistle')opt.clipTime=2.9;
    if(m.clip==='breath')opt.clipTime=.78;
    a.sample(m.clip,clock,opt);
  }else if(a.select){
    const duration=a.select(m.clip,m.borrow?actors[m.borrow].animations:undefined);
    const animate=walk||m.anim!=null||['Catching_Breath','Talk_with_Hands_Open'].includes(m.clip);
    a.sample(m.freeze??(animate?(clock*(walk?1:.68))%duration:.65));
  }else{if(walk)a.stride(clock);else a.animate();}
  a.blocking.steadyBody(m.yaw);
  if(shot.retake&&id==='me')retake.lowerShoulders(a,m.yaw);
  if(shot.story)practicals.pose(a,m);
  a.blocking.face(m.yaw,m.pitch);
  if(shot.story)practicals.gesture(a,id,m,t);
  if(m.gesture==='shout'||m.gesture==='whistle')a.blocking.mouth(m.gesture==='shout'?'shout':'whistle',1);
  if(m.gesture==='whistleAtChest')a.blocking.reach('Right',g.localToWorld(new T.Vector3(-.09,1.03,.30)));
  if(m.gesture==='chest'){
    const chest=g.getObjectByName('Spine02')??g.getObjectByName('torso');
    const target=chest.getWorldPosition(vec()).add(new T.Vector3(Math.sin(m.yaw)*.14,.012,Math.cos(m.yaw)*.14));
    a.blocking.reach('Right',target);
  }
  g.updateMatrixWorld(true);
  if(m.plant)a.blocking.plantFeet((x,z)=>footSurfaceY(x,z,2));
  const correction=soleContact(a);g.position.y-=correction;g.updateMatrixWorld(true);
  a.error=Math.abs(soleContact(a));
}
function catchCoat(){
  const hen=actors.hen,girl=actors.be_gai;
  if(!coatPoints){
    coatPoints=[];
    hen.group.traverse(m=>{
      if(!m.isSkinnedMesh)return;
      const {skinWeight:w,skinIndex:j}=m.geometry.attributes;
      for(let i=0;i<w.count;i+=2){
        let weight=0;
        for(let k=0;k<4;k++)if(/^(hips|spine\d*)$/i.test(m.skeleton.bones[j.getComponent(i,k)]?.name))weight+=w.getComponent(i,k);
        if(weight>.70)coatPoints.push([m,i]);
      }
    });
  }
  // Pull the adult's sleeve clear of the hem before the child reaches it.
  hen.blocking.reach('Right',hen.group.localToWorld(new T.Vector3(-.09,1.03,.30)));
  const outward=girl.group.position.clone().sub(hen.group.position).setY(0).normalize();
  const at=hen.group.position.clone().addScaledVector(outward,.24);at.y+=.75;
  let near=Infinity;const cloth=vec();
  for(const [m,i] of coatPoints){m.getVertexPosition(i,v);m.localToWorld(v);const d=v.distanceToSquared(at);if(d<near){near=d;cloth.copy(v);}}
  const toward=outward.clone().negate();
  const side='Left',goal=cloth.clone().addScaledVector(outward,.006);
  for(let i=0;i<3;i++){
    const palm=girl.blocking.palm(side),edge=girl.blocking.handEdge(side,toward);
    girl.blocking.reach(side,palm.add(goal).sub(edge));
  }
  coatGap=girl.blocking.handEdge(side,toward).distanceTo(cloth);
}
export function cue(t,orbit=0){
  positions=castMarks(shot,t);lens=shotCamera(shot,t,positions);
  if(orbit){
    const [x,y,z]=lens.look,dx=lens.eye[0]-x,dz=lens.eye[2]-z;
    lens={...lens,eye:[x+Math.cos(orbit)*dx+Math.sin(orbit)*dz,lens.eye[1],z-Math.sin(orbit)*dx+Math.cos(orbit)*dz]};
  }
  h.camera.clearViewOffset();henStage.pose=lens;
  const occupied=shot.key==='16c'?[P.worker]:shot.key==='16'||shot.key==='16b'?[P.fish,P.home]:[P.home,P.fish];
  power=shot.story?story.power(shot,t,P):powerAt(shot,t,P,occupied);
  if(!shot.story)for(const p of power.lamps)if(p.heat!=null)p.color=red.clone().lerp(amber,p.heat).toArray();
  if(shot.retake&&shot.key==='7')power.distantTraffic=[lens.eye[0],lens.eye[2],50];
  lights.power(power);
}
function compose(){
  const c=h.camera;c.clearViewOffset();c.updateMatrixWorld(true);
  if(lens.fixed||lens.portrait)return;
  let bottom=.665;
  for(const [id,a] of Object.entries(active)){
    for(const [m,i] of a.soles){m.getVertexPosition(i,v);m.localToWorld(v);v.project(c);
      const y=(1-v.y)/2;
      if(Math.abs(v.x)<1.03&&v.z>=-1&&v.z<1&&(y<=1.02||lens.leads.includes(id)))bottom=Math.max(bottom,y);}
  }
  if(bottom>.665)c.setViewOffset(innerWidth,innerHeight,0,(bottom-.665)*innerHeight,innerWidth,innerHeight);
}
export function play(t){
  active={};intersection=null;coatGap=null;
  for(const [id,a] of Object.entries(actors)){
    const mark=positions[id];a.group.visible=!!mark;if(!mark)continue;
    place(id,a,mark,t);active[id]=a;
  }
  if(positions.be_gai?.coat)catchCoat();
  if(h.bloomPass)h.bloomPass.strength=.19;
  compose();
  if(shot.retake)retake.light(shot,P,power);
  if(shot.story)practicals.illuminate(shot,power,positions,active);
}
export function audit(exact=false){
  if(exact&&contact)intersection=contact();
  const cam=h.camera,people={};
  for(const [id,a] of Object.entries(active)){
    const head=a.head.getWorldPosition(vec()).project(cam),p=a.group.position;
    let bottom=-1;
    for(const [m,i] of a.soles){m.getVertexPosition(i,v);m.localToWorld(v);v.project(cam);
      if(Math.abs(v.x)<=1&&Math.abs(v.z)<1)bottom=Math.max(bottom,(1-v.y)/2);}
    people[id]={head:[(head.x+1)*.5,(1-head.y)*.5],bottom,footError:a.error,place:[p.x,p.y,p.z]};
  }
  return {actors:sampleYaw(active,h.scene,cam),people,coatGap,intersection,
    ...(shot.story?{framing:practicals.evidence(power.lamps[0],active)}:{}),
    ...(shot.retake?{framing:retake.measure(shot,active,P)}:{}),
    forbiddenDraws:[...boards].filter(o=>o.layers.test(cam.layers)).length};
}
export {P as locations};
export function still(t){
  return henStage.still(shot.story?canvas=>practicals.grade(canvas,shot,t,P):undefined);
}
