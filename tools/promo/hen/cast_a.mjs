import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {PORT_FLEET,hullParts,hullRing} from '/js/lm/port_fleet_layout.js';
import {prepareCity,support,stage as originalStage,manifest,water,sail,deckStation} from './cast.mjs';
import {railMark} from './edition_a.mjs';
export {manifest,water};
const deck=2.05, smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const mother=[-24.36,-1009.78],child=[-23.98,-1009.26],riverYaw=2.20;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const screen=p=>{const v=p.clone().project(__hp.camera);return [(1+v.x)/2,(1-v.y)/2];};
let a,shot;
export async function prepare(mark,files){
  shot=mark;a=await prepareCity(mark,files);
  if(a.elder && !a.elder.rig.setProp(10))throw Error('Missing live fishing rod');
}
function fisherman(t,sky,explain=0){
  const x=-26.66,z=-1001.55,yaw=-1.40;
  const glance=smooth(t,1.8,3.2)*(1-smooth(t,5.9,7.6));
  support(a.elder,x,deck,z,yaw,'sit',t,{seat:0,turn:sky?.32*glance:explain*.52,
    nod:sky?-.48*glance+.07*Math.sin(4*t)*glance:-.04+.12*Math.sin(t*.95),
    hold:{right:[-.22,1.33,.36],left:[.035,1.29,.40]}});
  // The original grip socket holds the rod. Tilt its tip out over the west edge of the pier.
  const rod=a.elder.group.getObjectByName('rp_prop');
  const bearing=vec(Math.sin(yaw),.73+glance*.18,Math.cos(yaw)).normalize();
  const target=new T.Quaternion().setFromUnitVectors(vec(0,1,.29).normalize(),bearing);
  rod.quaternion.copy(rod.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(target));rod.updateMatrixWorld(true);
  a.elder.expression(sky?smooth(t,2.7,4.4):.27);
  a.elder.metrics.rod=rod.userData.rpProp;
}
function motherAt(t,angle=riverYaw){
  a.mother.rig.grip(0);
  support(a.mother,mother[0],deck,mother[1],angle,'idle',t*.42,{gaze:true,nod:-.045});
}
function seatedHen(t,bearing,bodyTurn=0){
  support(a.hen,-26.65,deck,-1000.84,-1.42+bodyTurn,'sit',t,{seat:0,clipTime:8.1+.14*t,
    facePitch:.03,turn:bearing+1.42-bodyTurn,gazeWeight:.94});
}
function stranded(t){
  const f=smooth(t,0,8.8);
  sail(16+2.3*f,-1106-.5*f,-1.78+.11*f);
  const headings=[-1.63,-.95,-.36];
  for(const [i,id] of ['kidA','kidB','kidC'].entries()){
    const p=deckStation(i),look=Math.sin(.62*t+i);
    const holds=[{left:[.24,1.56+.08*look,.27]},{right:[-.38,1.04,.43]},
      {right:[-.22,1.39,.24],left:[.21,1.34,.27]}];
    support(a[id],p.x,p.y,p.z,headings[i]-.20*f,'idle',t,{scale:[.92,.93,.87][i],phase:1.9*i,gaze:true,
      turn:.38*look,hold:holds[i]});
  }
}
function neighbours(t){
  const positions=[[145.5,-985.7],[144.48,-986.1],[144.77,-984.9]];
  for(const [i,id] of ['kidA','kidB','kidC'].entries()){
    const [x,z]=positions[i];
    support(a[id],x,footSurfaceY(x,z,2),z,Math.atan2(144.9-x,-985.55-z),'idle',t,{scale:.95,phase:2.3*i,gaze:true,
      turn:.22*Math.sin(t*.84+i),hold:{right:[-.23,1.12+.15*Math.sin(t*2+i),.34]}});
  }
  const x=147.30,z=-986.30+t*.47;
  support(a.hen,x,footSurfaceY(x,z,2),z,.04,'walk',t,{facePitch:-.41,turn:.20,gazeWeight:.93,nod:.2});
}
function fear(t){
  const {x,y,z,railX,railY}=railMark;
  const shout=shot.key==='11',breath=shot.key==='10',intake=smooth(t,.25,1.95);
  const yaw=shot.key==='9'?1.62:2.68;
  const gripping=shot.key==='9';
  support(a.hen,x+(gripping?.20:0),y,z,yaw,'idle',t,{facePitch:shout?.13:breath?-.13+.30*intake:-.16+.035*Math.sin(16*t),
    turn:breath?.09*(1-intake):.06,clipTime:gripping?.72+.13*t:undefined,
    ...(shout?{faceGesture:'shout',intensity:smooth(t,0,.20)}:{})});
  if(gripping){
    const left=vec(railX-.036,railY+.009,z-.12+.008*Math.sin(t*18));
    const right=vec(railX-.040,railY+.007,z+.20+.006*Math.sin(t*19));
    a.hen.blocking.reach('Left',left);
    a.hen.blocking.reach('Right',right);
    a.hen.metrics.railGap=Math.max(a.hen.blocking.palm('Left').distanceTo(left),a.hen.blocking.palm('Right').distanceTo(right));
  }
}
function offeredHand(){
  const target=vec((mother[0]+child[0])*.5+.14,deck+.92,(mother[1]+child[1])*.5-.10);
  a.hen.blocking.reach('Left',target);return a.hen.blocking.palm('Left');
}
function holdHands(t,joined){
  const original=a.mother.blocking.palm('Right'),h=offeredHand();
  const lift=joined?1:smooth(t,.12,.94);
  a.mother.rig.grip(.69*(joined?1:smooth(t,.74,1.21)));
  const target=h.clone().add(vec(.013,.025,-.009));
  a.mother.blocking.reach('Right',original.lerp(target,lift));
  const m=a.mother.blocking.palm('Right');
  const hands={gap:h.distanceTo(m),screen:screen(h.clone().lerp(m,.5)),joined:lift===1};
  if(hands.joined){
    const left=a.hen.blocking.surface('Left'),right=a.mother.blocking.surface('Right');
    hands.surfaceGap=Math.sqrt(Math.min(...left.map(l=>Math.min(...right.map(r=>l.distanceToSquared(r))))));
  }
  a.hen.metrics.hands=hands;
}
export function stage(t){
  switch(shot.key){
  case '2': case '3': case '4': originalStage(t,5.5,1.92);break;
  case '5': fisherman(t,true);break;
  case '6': neighbours(t);break;
  case '7': case '7b': {
    const time=t+(shot.key==='7b'?3:0);motherAt(time);
    support(a.hen,-24.48,deck,-1007.93,3.02,'idle',time,{clipTime:1.6+.15*time,facePitch:.035,turn:.03});
    break;
  }
  case '8': stranded(t);break;
  case '9': case '10': case '11': fear(t);break;
  case '13': fisherman(t,false,smooth(t,0,1));seatedHen(t,-1.74-.40*smooth(t,1,6));break;
  case '13b': {
    const turn=smooth(t,.12,2.65);fisherman(t+12,false,1);seatedHen(t+12,-2.14-1.23*turn,-.57*turn);motherAt(t);break;
  }
  case '14':{
    motherAt(t);
    const u=smooth(t,0,3.19),x=child[0]-.15*(1-u),z=child[1]+1.93*(1-u);
    support(a.hen,x,deck,z,3.05-.85*smooth(t,1.70,3.44),'walk',t,
      {clipTime:t*.99,settle:smooth(t,2.22,3.51),facePitch:-.16+.20*u,turn:0});
    break;
  }
  case '14b': case '15': case '15b':{
    const final=shot.key==='15b',waiting=shot.key==='14b';motherAt(final?11.5:waiting?4.2:8.4+t*.20);
    support(a.hen,child[0],deck,child[1],riverYaw,'idle',t,{clipTime:.42,facePitch:waiting?.04-.07*smooth(t,0,.32):-.03,turn:waiting?.05+1.54*smooth(t,.02,.42):.05});
    if(waiting)offeredHand();else holdHands(t,final);break;
  }
  }
}
export function fleetInFrame(){
  return fleetBounds.filter(s=>inside(s.center)).map(s=>s.id);
}

const fleetBounds=PORT_FLEET.map(s=>({id:s.id,center:vec(s.x,s.freeboard,s.z),
  ring:hullParts(s).flatMap(p=>hullRing(s,p).map(([x,z])=>vec(x,p.freeboard,z)))}));
function inside(point){
  const p=point.clone().project(__hp.camera);
  return Math.abs(p.x)<=1 && Math.abs(p.y)<=1 && Math.abs(p.z)<=1;
}
export function completeHulls(){
  return shot.key==='12'?fleetBounds.filter(s=>s.ring.every(inside)).length:null;
}
