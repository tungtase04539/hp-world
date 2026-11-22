import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {PORT_FLEET,hullParts,hullRing} from '/js/lm/port_fleet_layout.js';
import {prepareCity,support,stage as originalStage,manifest,water,sail,deckStation} from './cast.mjs';
import {railMark} from './edition_a.mjs';
import {marketPerformance} from './market_vendor.mjs';
import {bodyIntersection} from './contact.mjs';
export {manifest,water};
export {yaw} from './cast.mjs';
const deck=2.05, smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const mother=[-24.36,-1009.78],child=[-23.91,-1009.16],riverYaw=2.20;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const toChild=vec(child[0]-mother[0],0,child[1]-mother[1]).normalize(),toMother=toChild.clone().negate();
// Contact normals measured in each skin's wrist coordinates.
const childPalm=vec(-.969,.208,.136).normalize(),motherPalm=vec(.771,.208,-.602).normalize();
const screen=p=>{const v=p.clone().project(__hp.camera);return [(1+v.x)/2,(1-v.y)/2];};
let a,shot,intersect,vendor,recast;
export async function prepare(mark,files){
  shot=mark;
  recast=files.players?await import('./recast.mjs'):null;
  const players=recast?await recast.preparePlayers(mark,files.players):{};
  a=await prepareCity(mark,files,players);
  const contactBeats=recast?['14','14b','15','15b']:['15','15b'];
  intersect=contactBeats.includes(mark.key)?bodyIntersection(a.mother.group,a.hen.group,toChild):null;
  if(mark.key==='2'){
    henStage.step();
    vendor=recast?recast.market(a.vendor):marketPerformance(a.vendor);
  }
  henStage.steadyWalkers=true;
  if(a.elder && !recast && !a.elder.rig.setProp(10))throw Error('Missing live fishing rod');
}
function fisherman(t,sky,explain=0){
  if(recast)return recast.fish(a.elder,t,sky,explain);
  const x=-26.66,z=-1001.55,yaw=-1.40;
  const glance=smooth(t,1.8,3.2);
  support(a.elder,x,deck,z,yaw,'sit',t,{seat:0,turn:sky?.32*glance:explain*.52,
    nod:sky?-.48*glance:-.04+.12*Math.sin(t*.95),
    hold:{right:[-.22,1.33,.36],left:[.035,1.29,.40]}});
  // The original grip socket holds the rod. Tilt its tip out over the west edge of the pier.
  const rod=a.elder.group.getObjectByName('rp_prop');
  const rodLift=sky?glance:glance*(1-smooth(t,5.9,7.6));
  const bearing=vec(Math.sin(yaw),.73+rodLift*.18,Math.cos(yaw)).normalize();
  const target=new T.Quaternion().setFromUnitVectors(vec(0,1,.29).normalize(),bearing);
  rod.quaternion.copy(rod.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(target));rod.updateMatrixWorld(true);
  a.elder.expression(sky?smooth(t,2.7,4.4):.27);
  a.elder.metrics.rod=rod.userData.rpProp;
}
function motherAt(){
  if(recast)return recast.waitForHen(a.mother);
  a.mother.rig.grip(.22);
  support(a.mother,mother[0],deck,mother[1],riverYaw,'idle',0,{gaze:true,nod:-.045});
  for(const side of ['Left','Right'])a.mother.blocking.restHand(side);
}
function seatedHen(t,bearing,bodyTurn=0){
  support(a.hen,-26.65,deck,-1000.84,-1.42+bodyTurn,'sit',t,{seat:0,clipTime:8.1+.14*t,
    facePitch:.03,turn:bearing+1.42-bodyTurn,gazeWeight:.94});
}
function stranded(t){
  const f=smooth(t,0,8.8);
  const hullYaw=-1.78+.11*f;
  sail(16+2.3*f,-1106-.5*f,hullYaw);
  const deckHeadings=[.15,.83,1.42];
  for(const [i,id] of ['kidA','kidB','kidC'].entries()){
    const p=deckStation(i);
    const holds=[{left:[.24,1.56+.08*Math.sin(.62*t),.27]},{right:[-.38,1.04,.43]},
      {right:[-.22,1.39,.24],left:[.21,1.34,.27]}];
    support(a[id],p.x,p.y,p.z,hullYaw+deckHeadings[i],'idle',t,{scale:[.92,.93,.87][i],gaze:true,hold:holds[i]});
  }
}
function neighbours(t){
  const positions=[[145.5,-985.7],[144.48,-986.1],[144.77,-984.9]];
  for(const [i,id] of ['kidA','kidB','kidC'].entries()){
    const [x,z]=positions[i];
    support(a[id],x,footSurfaceY(x,z,2),z,Math.atan2(144.9-x,-985.55-z),'idle',t,{scale:.95,gaze:true,
      hold:{right:[-.23,1.12+.15*Math.sin(t*2+i),.34]}});
  }
  const x=147.30,z=-986.30+t*.47;
  support(a.hen,x,footSurfaceY(x,z,2),z,.04,'walk',t,{bodyBearing:.04,facePitch:-.41,turn:.20,gazeWeight:.93,nod:.2});
}
function fear(t){
  const {x,y,z,railX,railY}=railMark;
  const shout=shot.key==='11',breath=shot.key==='10',intake=smooth(t,.25,1.95);
  const yaw=shot.key==='9'?1.62:2.68;
  const gripping=shot.key==='9';
  support(a.hen,x+(gripping?.20:0),y,z,yaw,'idle',t,{facePitch:shout?.13:breath?-.13+.30*intake:-.16+.035*Math.sin(16*t),
    turn:breath?.09*(1-intake):.06,clipTime:gripping?.72+.13*t:undefined,
    ...(gripping?{}:{bodyBearing:yaw-.18,gazeWeight:1}),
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
  a.hen.blocking.facePalm('Left',childPalm,toMother);
  const target=vec((mother[0]+child[0])*.5+.16,deck+.86,(mother[1]+child[1])*.5-.12);
  a.hen.blocking.reach('Left',target);return a.hen.blocking.palm('Left');
}
function holdHands(t,joined){
  if(recast)return recast.takeHand(a,t,joined,intersect);
  const h=offeredHand();
  const lift=joined?1:smooth(t,.12,.94);
  a.mother.rig.grip(.22+.47*(joined?1:smooth(t,.74,1.21)));
  a.mother.blocking.facePalm('Right',motherPalm,toChild,lift);
  const original=a.mother.blocking.palm('Right');
  const childEdge=a.hen.blocking.handEdge('Left',toMother),motherEdge=a.mother.blocking.handEdge('Right',toChild);
  const separation=childEdge.sub(h).dot(toMother)+motherEdge.sub(original).dot(toChild)+.0005;
  const target=h.clone().addScaledVector(toMother,separation);
  a.mother.blocking.reach('Right',original.lerp(target,lift));
  const m=a.mother.blocking.palm('Right');
  const hands={gap:h.distanceTo(m),screen:screen(h.clone().lerp(m,.5)),joined:lift===1};
  if(hands.joined){
    const left=a.hen.blocking.surface('Left'),right=a.mother.blocking.surface('Right');
    let gapSq=Infinity;
    for(const l of left)for(const r of right)gapSq=Math.min(gapSq,l.distanceToSquared(r));
    hands.surfaceGap=Math.sqrt(gapSq);
  }
  hands.intersect=intersect();
  a.hen.metrics.hands=hands;
}
export function stage(t){
  switch(shot.key){
  case '2': vendor(t);break;
  case '3': originalStage(t,5.5,1.92);break;
  case '4': if(recast)recast.phoneCall(a,t);else originalStage(t,5.5,1.92);break;
  case '5': fisherman(t,true);break;
  case '6': neighbours(t);break;
  case '7': case '7b': {
    motherAt();
    support(a.hen,-24.48,deck,-1007.93,3.02,'idle',t,{clipTime:.42,facePitch:-.15,turn:.05,gazeWeight:1});
    break;
  }
  case '8': if(recast)recast.passengers(a,t,'8');else stranded(t);break;
  case '12': if(recast)recast.passengers(a,t,'12');break;
  case '9': case '10': case '11': fear(t);break;
  case '13': fisherman(t,false,smooth(t,0,1));seatedHen(t,-1.74-.40*smooth(t,1,6));break;
  case '13b': {
    const turn=smooth(t,.12,2.65);fisherman(t+12,false,1);seatedHen(t+12,-2.14-1.23*turn,-.57*turn);motherAt();break;
  }
  case '14':{
    motherAt();
    const u=smooth(t,0,3.19),x=child[0]-.15*(1-u),z=child[1]+1.93*(1-u);
    const yaw=3.05-.85*smooth(t,1.70,3.44),settle=smooth(t,2.22,3.51);
    // Set the last step beside the mother's sandal before Hến offers his hand.
    const stance=recast ? .30 : .20;
    support(a.hen,x,deck,z,yaw,'walk',t,
      {clipTime:t*.99,settle,bodyBearing:yaw-stance*settle,facePitch:-.16+.20*u,turn:0,gazeWeight:1});
    if(recast){
      const approach=smooth(t,1.64,2.42);
      if(approach)recast.takeHand(a,0,false,null,approach);
      a.hen.metrics.intersectsMother=intersect();
    }
    break;
  }
  case '14b': case '15': case '15b':{
    const final=shot.key==='15b',waiting=shot.key==='14b';motherAt();
    support(a.hen,child[0],deck,child[1],riverYaw,'idle',t,{clipTime:.42,facePitch:waiting?.04-.07*smooth(t,0,.32):-.03,turn:waiting?.05+1.54*smooth(t,.02,.42):.05});
    if(waiting){if(recast){recast.takeHand(a,0,false,null);a.hen.metrics.intersectsMother=intersect();}else offeredHand();}
    else holdHands(t,final);
    break;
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

// Lowest on-screen vertex of the deformed city cast, including shoes, clothing and hands.
export function castBottom(){
  const v=new T.Vector3(),bottom={};
  for(const [id,actor] of Object.entries(a)){
    let y=-Infinity;
    actor.group.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){
        mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).project(__hp.camera);
        if(Math.abs(v.x)<=1&&Math.abs(v.z)<=1)y=Math.max(y,(1-v.y)/2);
      }
    });
    if(Number.isFinite(y))bottom[id]=y;
  }
  return bottom;
}

export async function portraits(eye){
  const {portraitSubjects,portraitCamera}=await import('./cast_portrait.mjs');
  const photos={};
  for(const id of portraitSubjects(shot.key)){
    henStage.pose=portraitCamera(a[id],eye);
    photos[id]=henStage.still();
  }
  return photos;
}
