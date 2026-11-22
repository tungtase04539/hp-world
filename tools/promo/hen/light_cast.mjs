import * as T from 'three';
import {castLoader} from '/js/cast/skin.js';
import {loadPlayer} from './meshy.mjs';
import {plateActor} from './light_plate_actor.mjs';
import {sampleYaw} from './yaw.mjs';
import {expression} from './only_lamp_face.mjs';
import {blocking} from './light_blocking.mjs';
import * as set from './light_set.mjs';

const h=window.__hp,cache=new Map(),v=new T.Vector3();
const bodies={ong:['P9',1.64],ban_ca:['P11',1.57],be_trai:['P12',1.38],be_gai:['P13',1.42],
  cong_nhan:['P14',1.70],so_mi:['P15',1.68],dan1:['P8_l2_f1',1.62],dan2:['P5_l1_f0',1.72]};
let shot,marks,cast={},state,ready=false;
function soleGap(a){
  let min=Infinity;
  for(const [m,i] of a.soles){m.getVertexPosition(i,v);m.localToWorld(v);min=Math.min(min,v.y-set.floor(v.x,v.z));}
  return min;
}
async function actor(id,hero){
  if(cache.has(id))return cache.get(id);
  let a;
  if(id==='hen')a=await plateActor(hero.plates);
  else{
    const [base,height]=bodies[id],file='npc4_'+base+(base.includes('_')?'':'_l0_f0')+'.glb';
    a=await loadPlayer(id,{name:id,height},{file,url:'/assets/'+file,animation:'Idle'},castLoader(h.renderer));
  }
  a.id=id;a.group.userData.dyn=true;a.group.userData.lightCast=true;
  cache.set(id,a);return a;
}
export async function prepare(s,hero){
  if(!ready){set.install();ready=true;}
  henStage.action=null;for(const a of Object.values(cast)){a.group.removeFromParent();a.hide?.();}
  shot=s;cast={};set.reset();
  for(const id of shot.cast){const a=await actor(id,hero);cast[id]=a;h.scene.add(a.group);}
  const cam=blocking(s,s.renderStart/30).camera;
  henStage.activate(cam.eye,cam.look,21,cam.fov);set.refresh();
}
export function cue(t){
  marks=blocking(shot,t);h.camera.clearViewOffset();henStage.pose=marks.camera;
  state=set.power(shot.key,marks.levels,marks.opens);
}
function lean(a,m){
  if(!m.lean)return;
  const spine=a.group.getObjectByName('Spine02'),parent=spine.parent.getWorldQuaternion(new T.Quaternion());
  const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.cos(m.yaw),0,-Math.sin(m.yaw)),m.lean);
  spine.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));spine.updateMatrixWorld(true);
}
function place(a,m,id,t){
  if(a.photo){a.pose(m,t,shot);return;}
  const g=a.group,y=set.floor(m.x,m.z),clip=m.clip??'Idle',clock=m.clock??.5;
  g.position.set(m.x,y,m.z);g.rotation.set(0,m.yaw,0);g.updateMatrixWorld(true);
  const use=(m.seat&&id==='ong')?'Sit':clip,dur=a.select(use);
  a.sample(use==='Walk'?((clock%dur)+dur)%dur:.14);
  a.blocking.steadyBody(m.yaw);lean(a,m);a.blocking.face(m.face??m.yaw,m.pitch);
  g.updateMatrixWorld(true);
  if(m.seat>0){
    const height=set.seatHeight+(1-m.seat)*.43;
    a.contact=a.blocking.sit(m.x,y,m.z,height);
  }
  const gap=soleGap(a);g.position.y-=gap;g.updateMatrixWorld(true);
  a.error=Math.abs(soleGap(a));
  const local=(x,height,z)=>g.localToWorld(new T.Vector3(x,height,z));
  if(m.seat>.98){
    const target=(side,height,forward)=>new T.Vector3(m.x+side*Math.cos(m.yaw)+forward*Math.sin(m.yaw),
      y+height,m.z-side*Math.sin(m.yaw)+forward*Math.cos(m.yaw));
    const moving=m.move??0;
    const left=target(.20,.64,.24);
    if(m.raised)left.lerp(target(.43,1.51,.16),m.raised);
    a.blocking.reach('Left',left);
    if(m.raised){
      const wrist=a.group.getObjectByName('LeftHand'),direction=a.blocking.palm('Left').sub(wrist.getWorldPosition(new T.Vector3())).normalize();
      const delta=new T.Quaternion().setFromUnitVectors(direction,new T.Vector3(.15,.95,.23).normalize());
      const parent=wrist.parent.getWorldQuaternion(new T.Quaternion());
      const turn=new T.Quaternion().slerp(delta,m.raised);
      wrist.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));wrist.updateMatrixWorld(true);
    }
    const hand=id==='cong_nhan'?target(-.19,.70,.33):target(-.24-.08*moving,.80+.045*Math.sin(moving*Math.PI),.64+.16*moving);
    a.blocking.reach('Right',hand);
  }else if(id==='be_trai'&&shot.key==='3'){
    a.blocking.reach('Right',local(-.21,.62,.22));a.blocking.reach('Left',local(.22,.66,.19));
  }
  if(id==='ong')expression(a,id,{smile:m.smile,voice:shot.key==='17'?(shot.dialogue[Math.round(t*30)-shot.start]??0):0},t,[0,.105,.048,.032]);
  g.updateMatrixWorld(true);
}
function visitFeet(a,fn){
  if(a.footPoints){for(const p of a.footPoints())fn(v.copy(p));return;}
  for(const [mesh,index] of a.soles){mesh.getVertexPosition(index,v);mesh.localToWorld(v);fn(v);}
}
function compose(){
  const c=h.camera;c.clearViewOffset();c.updateMatrixWorld(true);
  if(marks.camera.portrait){
    if(shot.key==='3')c.setViewOffset(innerWidth,innerHeight,0,innerHeight*.072,innerWidth,innerHeight);
    return;
  }
  let bottom=.665;
  for(const a of Object.values(cast))visitFeet(a,v=>{
    v.project(c);
    if(Math.abs(v.x)<1.03&&v.z>=-1&&v.z<1&&(1-v.y)/2<1.04)bottom=Math.max(bottom,(1-v.y)/2);
  });
  if(bottom>.665)c.setViewOffset(innerWidth,innerHeight,0,(bottom-.665)*innerHeight,innerWidth,innerHeight);
}
export function play(t){
  for(const [id,a] of Object.entries(cast))place(a,marks.rows[id],id,t);
  compose();set.expose(state,marks.focus,marks.camera.portrait);if(state.atTable)set.playPiece(marks.rows.ong?.move??0);
}
let graded;
export function still(processFrame){
  return henStage.still(image=>{
    if(!graded){graded=document.createElement('canvas');graded.width=image.width;graded.height=image.height;}
    const g=graded.getContext('2d'),w=image.width,hh=image.height;
    g.drawImage(image,0,0);
    if(shot.key==='15'){
      // Keep the printed language-school panel in the colour range of the stone facade.
      // The frame's upper shopfronts can be graded independently of the performers below.
      const band=Math.floor(hh*.41),part=g.getImageData(0,0,w,band),rgb=part.data;
      for(let y=0;y<band;y++)for(let i=y*w*4;i<(y+1)*w*4;i+=4){
        const [r,gr,b]=[rgb[i],rgb[i+1],rgb[i+2]];
        const chroma=Math.min(r-gr,gr-b+20);
        const mix=T.MathUtils.smoothstep(chroma,15,47)*(1-T.MathUtils.smoothstep(y/hh,.38,.41));
        if(!mix)continue;
        const l=.30*r+.58*gr+.12*b;
        rgb[i]+=(l*.80-r)*mix;rgb[i+1]+=(l*.97-gr)*mix;rgb[i+2]+=(l*1.09-b)*mix;
      }
      g.putImageData(part,0,0);
    }
    const shade=g.createLinearGradient(0,hh*.65,0,hh);
    shade.addColorStop(0,'rgba(4,9,17,0)');shade.addColorStop(1,'rgba(4,9,17,'+(shot.key==='16b'?'.78':'.48')+')');
    g.fillStyle=shade;g.fillRect(0,hh*.65,w,hh*.35);
    return processFrame?processFrame(graded,image):graded;
  });
}
export function audit(){
  const c=h.camera,people={};
  for(const [id,a] of Object.entries(cast)){
    const point=a.head.getWorldPosition(new T.Vector3()),top=a.head.getObjectByName('head_end').getWorldPosition(new T.Vector3());
    const direction=a.head.getObjectByName('headfront').getWorldPosition(new T.Vector3()).sub(point)
      .projectOnPlane(top.clone().sub(point).normalize()).normalize();
    point.project(c);top.project(c);let bottom=-1;
    visitFeet(a,p=>{p.project(c);if(Math.abs(p.x)<=1&&Math.abs(p.z)<1)bottom=Math.max(bottom,(1-p.y)/2);});
    const m=marks.rows[id];
    people[id]={pitch:Math.asin(direction.y),head:[(1+point.x)/2,(1-point.y)/2],crown:(1-top.y)/2,bottom,footError:a.error,seat:m.seat,smile:m.smile,raised:m.raised,turn:m.turn};
  }
  return {actors:sampleYaw(cast,h.scene,c),people,levels:marks.levels,...set.proof()};
}
export {refresh} from './light_set.mjs';
