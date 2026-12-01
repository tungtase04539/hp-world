import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {makePropMesh} from '/js/rp_props.js';
import {buildItemGeometry} from '/js/gfx/street/parts.js';
import {FISH_STALLS,STOOL,BASIN,stallPoint} from '/js/lm/fish_stall_site.js';
import {players,rolesFor} from './recast_cut.mjs';
import {handClearance} from './contact.mjs';
import {loadPlayer} from './meshy.mjs';
import {lowest,sail,deckStation,passengerSurface} from './cast.mjs';

const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0),down=vec(0,-1,0);
const deck=2.05,riverYaw=2.20,child=[-23.91,-1009.16];
export const motherMark=[-24.136,-1009.472];
const side=vec(child[0]-motherMark[0],0,child[1]-motherMark[1]).normalize();
const smooth=T.MathUtils.smoothstep;
const screen=p=>{const v=p.clone().project(__hp.camera);return [(1+v.x)/2,(1-v.y)/2];};
const world=bone=>bone.getWorldPosition(new T.Vector3());
let stool;
export async function preparePlayers(shot,files){
  stool?.removeFromParent();
  const actors={};
  for(const id of rolesFor(shot))actors[id]=await loadPlayer(id,players[id],files[players[id].name]);
  if(actors.elder){
    if(!stool){
      const g=buildItemGeometry('stool_mid_red');
      stool=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));
      stool.castShadow=true;stool.receiveShadow=true;
    }
    __hp.scene.add(stool);
  }
  return actors;
}

// All marks use surface coordinates. Seated marks are directly under the hips.
// Both the mesh and the attached props are in metres in world space.
function place(a,x,y,z,yaw,time,{seat,face=yaw,pitch=0,floor}={}){
  const g=a.group;
  g.position.set(x,y,z);g.rotation.set(0,yaw,0);g.updateMatrixWorld(true);
  a.sample(time);
  a.blocking.steadyBody(yaw);a.blocking.face(face,pitch);
  let contact;
  if(seat!=null)contact=a.blocking.sit(x,y,z,seat);
  else {g.position.y+=y-lowest(a);g.updateMatrixWorld(true);}
  const footGaps=floor?a.blocking.plantFeet(floor):null;
  const head=world(a.head);
  a.metrics={base:[x,y,z],sole:lowest(a),seat:seat??null,...contact,footGaps,head:head.toArray(),screen:screen(head),clip:a.clip};
}
function prop(a,id,position,orientation){
  if(!a.prop){a.prop=makePropMesh(id);a.group.add(a.prop);}
  a.prop.position.copy(a.group.worldToLocal(position.clone()));
  const parent=a.group.getWorldQuaternion(new T.Quaternion());
  a.prop.quaternion.copy(parent.invert().multiply(orientation));a.prop.updateMatrixWorld(true);
  return a.prop.userData.rpProp;
}
export function fish(a,t,sky,explain){
  const x=-26.50,z=-1001.61,yaw=-1.40,glance=smooth(t,1.8,3.2);
  const seat=stool.geometry.boundingBox.max.y-stool.geometry.boundingBox.min.y;
  stool.position.set(x,deck-stool.geometry.boundingBox.min.y,z);stool.rotation.y=yaw;
  place(a,x,deck,z,yaw,4.69,{seat,face:yaw+(sky?.29*glance:.47*explain),pitch:sky?-.08+.38*glance:.05});
  const pose=new T.Quaternion().setFromAxisAngle(up,yaw);
  const grip=vec(-.12,seat+.33,.27).applyQuaternion(pose).add(vec(x,deck,z));
  const bearing=vec(Math.sin(yaw),.54+(sky?.20*glance:0),Math.cos(yaw)).normalize();
  const rotation=new T.Quaternion().setFromUnitVectors(vec(0,1,.29).normalize(),bearing);
  a.blocking.reach('Right',grip);
  const right=a.blocking.palm('Right');
  // The handle and reel are on the game's own prop below its origin.
  const origin=vec(0,.26,0).applyQuaternion(rotation).add(right);
  const second=vec(0,-.09,.045).applyQuaternion(rotation).add(origin);
  a.blocking.reach('Left',second);
  a.metrics.rod=prop(a,10,origin,rotation);
  a.metrics.handleGap=a.blocking.palm('Left').distanceTo(second);
}
export function waitForHen(a){
  a.grip(0);
  place(a,motherMark[0],deck,motherMark[1],riverYaw,.65,{pitch:-.035});
}
export function passengers(actors,t,beat){
  const distance=beat==='8'?smooth(t,0,8.8):1;
  const yaw=-1.78+.11*distance;
  sail(16+2.3*distance,-1106-.5*distance,yaw);
  for(const [i,id] of ['kidA','kidB','kidC'].entries()){
    const a=actors[id],p=deckStation(i),heading=yaw+[.10,.76,1.25][i];
    const time=[.16,2.27,.52][i];
    place(a,p.x,p.y,p.z,heading,time,{pitch:i===1?.09:.04,floor:passengerSurface});
    // One wave to the shore; the other two keep watch from their deck marks.
    if(i===1){
      const wave=.5+.5*Math.sin(2.7*t);
      const target=vec(-.25-.08*wave,1.40+.10*wave,.15);
      a.blocking.reach('Right',a.group.localToWorld(target));
    }
    a.metrics.deckStation=i;a.metrics.tint=Boolean(players[id].tint);
  }
}
export function phoneCall(actors,t){
  const turn=smooth(t,5.5,6.27),x=150,z=-985,a=actors.caller,yaw=1.92-.17*turn;
  place(a,x,footSurfaceY(x,z,2),z,yaw,2.10+.19*smooth(t,0,4.8),{face:yaw-.33*turn,pitch:-.05-.14*turn,floor:()=>footSurfaceY(x,z,2)});
  a.blocking.restHand('Left');
  const head=world(a.head),front=world(a.bones.get('headfront')).sub(head);
  const crown=world(a.bones.get('headend')).sub(head).normalize();
  front.projectOnPlane(crown).normalize();
  const left=crown.clone().cross(front).normalize();
  const ear=head.clone().addScaledVector(crown,.075).addScaledVector(left,-.115);
  a.blocking.reach('Right',ear.clone().addScaledVector(crown,-.018));
  const orientation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(front,crown,left.clone().negate()));
  a.metrics.phone=prop(a,5,ear.clone().addScaledVector(crown,-.065),orientation);
  for(const [i,[id,wx,wz,heading]] of [['worker',148.55,-985.85,1.63],['worker2',149.49,-986.98,2.83]].entries()){
    const react=smooth(t,5.50+i*.09,6.46+i*.09),end=Math.atan2(x-wx,z-wz);
    const facing=heading+(end-heading)*react;
    place(actors[id],wx,footSurfaceY(wx,wz,2),wz,facing,.01+1.04*react,{face:facing-.15*react,floor:()=>footSurfaceY(wx,wz,2)});
  }
}

export function market(a){
  const site=FISH_STALLS[0],seat=stallPoint(site,STOOL.x,STOOL.z);
  const y=footSurfaceY(seat.x,seat.z,2),paint=__hp.scene.getObjectByName('chosat_fish_flanks');
  if(!paint?.isInstancedMesh)throw Error('Missing live Chợ Sắt catch');
  const ray=new T.Raycaster(),surface=(x,z)=>{
    ray.set(vec(x,y+1,z),down);
    return ray.intersectObject(paint,false)[0]?.point;
  };
  return t=>{
    const turn=smooth(t,1.14,1.84),lower=smooth(t,2.16,3.16),sweep=smooth(t,3.16,3.92);
    place(a,seat.x,y,seat.z,-.32-.10*turn,1.22+.12*lower,{seat:STOOL.top,face:.10-1.38*turn,pitch:-.04-.12*lower});
    const target=stallPoint(site,BASIN.x-.036+.080*sweep,BASIN.z-.174);
    const fish=surface(target.x,target.z);
    if(!fish)throw Error('Missing fish under right hand');
    const natural=a.blocking.palm('Right');
    // Bring the lowest fingertip to the painted flank, then slide along the fish.
    const edge=a.blocking.handEdge('Right',down);
    const goal=fish.clone().sub(edge).add(natural).addScaledVector(up,.001);
    const raised=vec(seat.x-.12,y+1.04,seat.z+.35);
    a.blocking.reach('Right',raised.lerp(goal,lower));
    const tip=a.blocking.handEdge('Right',down);
    const under=surface(tip.x,tip.z);
    a.metrics.market={turn,lower,gap:under?tip.y-under.y:null,catchScreen:screen(fish),handScreen:screen(tip)};
  };
}

// Project just the trunk clothing, excluding arms, onto the line joining the two
// marks. This measures the space between bodies independently of the joined hands.
const trunk=new WeakMap();
function trunkEdge(actor,axis){
  if(!trunk.has(actor)){
    const points=[];
    actor.group.traverse(m=>{
      if(!m.isSkinnedMesh)return;
      const w=m.geometry.attributes.skinWeight,j=m.geometry.attributes.skinIndex;
      for(let i=0;i<w.count;i++){
        let sum=0;
        for(let k=0;k<4;k++)if(/^(hips|spine\d*)$/i.test(m.skeleton.bones[j.getComponent(i,k)].name))sum+=w.getComponent(i,k);
        if(sum>.7)points.push([m,i]);
      }
    });
    trunk.set(actor,points);
  }
  let edge=-Infinity;
  const v=new T.Vector3();
  for(const [m,i] of trunk.get(actor))edge=Math.max(edge,m.localToWorld(m.getVertexPosition(i,v)).dot(axis));
  return edge;
}
const forward=vec(Math.sin(riverYaw),0,Math.cos(riverYaw));
let clearance;
export function takeHand(actors,t,joined,intersect,approach=1){
  const {hen,mother}=actors,towardsMother=side.clone().negate(),lift=joined?1:smooth(t,.12,1.05);
  // Palm normals in wrist space, measured on the two supplied skins. Both
  // elbows fold towards their owners' backs so that their sleeves stay apart.
  const curl=joined?1:smooth(t,.33,.87),turn=joined?1:smooth(t,.20,.82);
  mother.grip(.80*curl);
  const moving=vec(hen.metrics.base[0]-child[0],0,hen.metrics.base[2]-child[1]);
  const childPalm=towardsMother.clone().applyAxisAngle(up,-.90*turn);
  hen.blocking.facePalm('Left',vec(-.866,.109,.488).normalize(),childPalm,approach,.60*turn);
  const offered=vec((child[0]+motherMark[0])/2,deck+.77,(child[1]+motherMark[1])/2).addScaledVector(forward,.18).add(moving);
  hen.blocking.reach('Left',hen.blocking.palm('Left').lerp(offered,approach),[-.45,-.74,-.72]);
  const motherPalm=side.clone().applyAxisAngle(up,-2.90*turn);
  mother.blocking.facePalm('Right',vec(-.574,-.165,-.802).normalize(),motherPalm,approach,.10-.30*turn);
  const hp=hen.blocking.palm('Left');
  const target=hp.clone().sub(moving).addScaledVector(towardsMother,T.MathUtils.lerp(.11025,.03293,lift))
    .addScaledVector(forward,T.MathUtils.lerp(-.033,.029,lift));
  target.y+=T.MathUtils.lerp(-.006,.007,lift);
  mother.blocking.reach('Right',mother.blocking.palm('Right').lerp(target,approach),[.45,-.78,-.78]);
  if(!intersect)return;
  const mp=mother.blocking.palm('Right');
  clearance??=handClearance(mother.group,'RightHand',hen.group,'LeftHand');
  hen.metrics.hands={joined:lift===1,gap:hp.distanceTo(mp),surfaceGap:lift===1?clearance():null,intersect:intersect(),
    bodyGap:-trunkEdge(mother,side)-trunkEdge(hen,towardsMother),screen:screen(hp.clone().lerp(mp,.5))};
}
