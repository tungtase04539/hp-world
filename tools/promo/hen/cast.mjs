import * as T from 'three';
import {makeN1Player} from '/js/n1_character.js';
import {makeHumanoid} from '/js/character.js';
import {NPC_DATA} from '/js/npcs.js';
import {trienlamParkPlan} from '/js/lm/trienlam_park.js';
import {makePropMesh} from '/js/rp_props.js';
import {footSurfaceY,groundHeightNoDeck} from '/js/world.js';
import {cellData} from '/js/nq/rooms/lop_hoc.js';
import {captainExpression} from './expression.mjs';
import {captainSeat,steadyTorso} from './blocking.mjs';
import {residentRig} from './resident.mjs';
import {dressDouble} from './standin.mjs';
import {sampleYaw} from './yaw.mjs';

const h=window.__hp;
const cast = new Map();
const specs = {
  hen:{gender:'male',outfit:37}, girl:{gender:'female',outfit:37}, boy:{gender:'male',outfit:36},
  a:{gender:'female',costume:'nq_hs'}, b:{gender:'male',costume:'nq_hs'}, c:{gender:'male',costume:'nq_hsw'},
  d:{gender:'female',costume:'nq_hsw'}, e:{gender:'female',costume:'nq_hs'},
  mother:{resident:'P1_l0_f0',height:1.59}, kidA:{resident:'P8_l2_f1',height:1.58},
  kidB:{resident:'P5_l1_f0',height:1.65}, kidC:{resident:'P5_l2_f1',height:1.65},
  vendor:{npc:'coba'}, elder:{npc:'captain'}, caller:{gender:'male',outfit:37,prop:5}, worker:{outfit:5}, worker2:{outfit:5},
};
const castList=[[],['vendor'],['girl','boy'],['caller','worker','worker2'],['hen','a','b','c','d','e'],
  ['hen'],['hen','elder'],['a','b','c'],['hen'],['hen'],['hen'],[],['a','b','c','hen'],['hen','a','b','c','elder']];
const bench=trienlamParkPlan().benches[4];
const smooth = (t,a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
const floor = (x,z)=>footSurfaceY(x,z,2);
const V=new T.Vector3();
let external=null, boat,boatHome,shot,actors,stageScene,activeClip,passengerFeet,waterSample;
function visibility(o){for(;o;o=o.parent)if(!o.visible)return false;return true;}
export function soleSet(rig) {
  // Sample the actual skinned shoes in their authored rest coordinate system.
  const points=[];
  rig.group.updateMatrixWorld(true);
  rig.group.traverse(m=>{
    if (!m.isSkinnedMesh || !visibility(m) || !m.geometry?.attributes?.position) return;
    const pos=m.geometry.attributes.position;
    let min=Infinity,ys=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){
      m.getVertexPosition(i,V);m.localToWorld(V);ys[i]=V.y;min=Math.min(min,V.y);
    }
    if (min>rig.group.position.y+.28) return;
    const low=[];
    for(let i=0;i<ys.length;i++)if(ys[i]<min+.045)low.push(i);
    const stride=Math.max(1,Math.floor(low.length/55));
    for(let k=0;k<low.length;k+=stride)points.push([m,low[k]]);

  });
  return points;
}
export function lowest(actor) {
  let min=Infinity;
  for(const [m,i] of actor.soles) {
    m.getVertexPosition(i,V);m.localToWorld(V);min=Math.min(min,V.y);
  }
  return min;
}
async function actor(id) {
  if (id==='hen' && external) return external;
  if (cast.has(id)) return cast.get(id);
  const s=specs[id];let rig;
  if(s.resident)rig=await residentRig(s.resident,s.height);
  else if(s.npc || s.outfit===5) {
    const base=NPC_DATA.find(n=>n.id===s.npc);
    rig=makeHumanoid(base?.scheme??{backpack:0});
    if(s.outfit)rig.setOutfit(s.outfit);
    if(s.prop)rig.setProp(s.prop);
  } else {
    rig=makeN1Player({gender:s.gender,costumeOverride:s.costume??null});
    if(s.outfit)rig.setOutfit(s.outfit);
    await rig.ready;
    if(!rig.n1SelectedReady || rig.n1Status().compatibility)throw Error(id+' rig: '+JSON.stringify(rig.n1Status()));
  }
  const group=rig.group;
  group.userData.dyn=true;group.updateMatrixWorld(true);
  const head=group.getObjectByName('Head')??rig.head;
  if(!head)throw Error('No head: '+id);
  const a={id,rig,group,head,soles:soleSet(rig),metrics:{},blocking:rig.blocking};
  if(id==='elder'){a.seatPose=captainSeat(rig);a.expression=captainExpression(rig);}
  if(!a.soles.length)throw Error('No shoe samples: '+id);
  if(id==='hen')a.dress=dressDouble(a);
  if(s.prop && !s.npc) {
    a.prop=makePropMesh(s.prop);a.group.add(a.prop);
  }
  cast.set(id,a);return a;
}
function faceContact(a,gesture,intensity) {
  const local=o=>a.group.worldToLocal(o.getWorldPosition(new T.Vector3()));
  const origin=local(a.head),up=local(a.group.getObjectByName('head_end')).sub(origin).normalize();
  const forward=local(a.group.getObjectByName('headfront')).sub(origin).normalize();
  forward.addScaledVector(up,-up.dot(forward)).normalize();
  const side=up.clone().cross(forward).normalize();
  const at=(l,y,f)=>origin.clone().addScaledVector(up,y).addScaledVector(side,l).addScaledVector(forward,f);
  const mouth=at(0,.054,.139), ear=at(-.090,.107,.003);
  const r=gesture==='phone'?ear:mouth.clone().addScaledVector(side,gesture==='shout'?-.092:-.033);
  r.y-=.22*(1-intensity);
  const hold={right:r.toArray(),bend:[.82,-.55,.05],grip:.25};
  if(gesture==='shout')hold.left=mouth.clone().addScaledVector(side,.092).addScaledVector(up,-.22*(1-intensity)).toArray();
  a.rig.setHold(hold);
  if(a.prop){
    a.prop.position.copy(ear).addScaledVector(side,-.026).addScaledVector(up,-.050);
    a.prop.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(forward,up,side.clone().negate()));
    a.prop.updateMatrixWorld(true);
  }
}
export function support(a,x,y,z,yaw,style,t,options={}) {
  const {rig,group,head}=a, scale=options.scale??1, seat=options.seat;
  group.scale.setScalar(scale);
  group.position.set(x,y,z);group.rotation.set(0,yaw,0);
  group.updateMatrixWorld(true);
  if(a.external) {
    a.sample(activeClip,t,options);
    const pitch=options.facePitch;
    if(pitch!=null)a.blocking.face(yaw+(options.turn??0),pitch,options.gazeWeight??.9);
    if(options.faceGesture)a.blocking.mouth(options.faceGesture,options.intensity??1);
  } else {
    // Restore the previous additive head layer before advancing the live mixer.
    if(a.cleanHead) head.quaternion.copy(a.cleanHead);
    for(const [bone,rest] of a.chestLayer??[])bone.quaternion.copy(rest);
    const dt=a.lastT==null?1/30:Math.max(0,Math.min(.25,t-a.lastT));a.lastT=t;
    if(seat!=null)rig.sit(true,{seatTop:seat/scale});else rig.sit(false);
    rig.animate(dt,style==='walk'?.31:0,t+(options.phase??0),style==='walk'?1.22:0);
    rig.tickN1?.(dt,0);
    if(head===rig.head)head.rotation.y=0; // The city kit adds a periodic idle yaw.
    a.chestLayer=null;
    if(options.breathing!=null){
      const intake=options.breathing, tremor=(1-intake)*Math.sin(t*19)*.039;
      a.chestLayer=['Spine02','LeftShoulder','RightShoulder'].map(n=>group.getObjectByName(n)).filter(Boolean).map(b=>[b,b.quaternion.clone()]);
      for(const [b] of a.chestLayer){
        if(b.name==='Spine02')b.rotateX(.11*(1-intake)-.12*intake+tremor*.35);
        else b.rotateZ((b.name==='LeftShoulder'?1:-1)*(.12*intake+tremor));
      }
      group.updateMatrixWorld(true);
    }else if(a.id==='caller'){
      const hips=group.getObjectByName('Hips'),chest=group.getObjectByName('Spine02');
      a.chestLayer=[[hips,hips.quaternion.clone()],[chest,chest.quaternion.clone()]];
      steadyTorso(hips,chest,yaw);
    }
    a.cleanHead??=new T.Quaternion();a.cleanHead.copy(head.quaternion);
    if(a.id==='hen'||a.id==='caller'||options.gaze) {
      // The authored idle turns the face. Aim the actual face joint before the
      // additive nod so that the eyeline and the hand contact agree on screen.
      const front=group.getObjectByName('headfront');
      const bearing=front.getWorldPosition(new T.Vector3()).sub(head.getWorldPosition(new T.Vector3()));
      const correction=yaw+(options.turn??0)-Math.atan2(bearing.x,bearing.z);
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),correction);
      const parent=head.parent.getWorldQuaternion(new T.Quaternion());
      head.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
    }else head.rotateY(options.turn??0);
    head.rotateX(options.nod??0);
  }
  if(seat!=null && !a.external)group.position.y+=seat-.86*scale;
  group.updateMatrixWorld(true);
  if(options.hold && !a.external) rig.setHold(options.hold);
  if(options.faceGesture && !a.external) faceContact(a,options.faceGesture,options.intensity??1);
  a.dress?.();
  group.updateMatrixWorld(true);
  const before=lowest(a);
  if (!Number.isFinite(before)) throw Error('Unmeasurable feet: '+a.id);
  // For a seated pose the support is the seat. Feet may hang over the lip of the jetty.
  let seated=null;
  if(a.external && seat!=null)seated=a.blocking.sit(x,y,z,seat);
  else if(a.seatPose && seat===0)seated=a.seatPose(x,y,z);
  else if(seat==null || options.plant)group.position.y+=y-before;
  group.updateMatrixWorld(true);
  const headWorld=head.getWorldPosition(V).clone(), ndc=headWorld.clone().project(h.camera);
  a.metrics={base:[x,y,z],sole:lowest(a),seat:seat??null,...seated,head:headWorld.toArray(),screen:[(ndc.x+1)/2,(1-ndc.y)/2]};
}
const roles={5:'sit',6:'walk',7:'breath',9:'whistle',10:'breath',11:'shout',13:'wave',14:'sit'};
export async function prepare(number,rigFiles) {
  shot=number;activeClip=roles[shot];
  henStage.steadyWalkers=false;
  resetCity();
  if(h.nq?.state?.().indoor) {__promoClock.release();await h.nq.qa.leave();__promoClock.engage(30);}
  henStage.roomCapture=number===5;
  if(number===5) {
    __promoClock.release();
    if(!await h.nq.qa.enter('nq_lop_hoc')) throw Error('Live classroom entry failed');
    for(let i=0;i<50 && !henStage.room;i++)await new Promise(r=>setTimeout(r,70));
    __promoClock.engage(30);
    if(!henStage.room)throw Error('No live room render');
  }
  stageScene=number===5?henStage.room:h.scene;
  return assemble(castList[number-1],rigFiles);
}
function resetCity(){
  if(!boat){
    boat=h.vehicles.find(v=>v.type==='boat'&&Math.abs(v.x+24)<.05&&Math.abs(v.z+1019)<.05);
    if(!boat)throw Error('Bến Bính travel boat missing');
    boatHome=boat.pos.clone();
  }
  waterSample=null;
  boat.pos.copy(boatHome);boat.mesh.position.copy(boatHome);boat.heading=0;boat.mesh.rotation.y=0;
  for(const a of [...cast.values(),...Object.values(actors??{}),external].filter(Boolean))a.group.removeFromParent();
  henStage.action=null;
}

// The A cut is entirely outdoors and uses the same seated, sole and deck solvers.
export function prepareCity(mark,rigFiles,replacements){
  resetCity();henStage.roomCapture=false;stageScene=h.scene;
  shot=mark.key==='4'?4:Number(mark.key);activeClip=mark.clip;
  return assemble(mark.cast,rigFiles,replacements);
}
async function assemble(ids,rigFiles,replacements={}){
  if(rigFiles && ids.includes('hen') && !external) {
    const {loadHen}=await import('./hero.mjs');
    external=await loadHen(rigFiles,soleSet);
  }
  actors={};
  for(const id of ids){
    const a=replacements[id]??await actor(id);actors[id]=a;stageScene.add(a.group);
    if(a.meshy){a.metrics={};continue;}
    a.group.visible=true;a.rig.setHold(null);a.rig.sit?.(false);
    a.lastT=null;a.metrics={};
    if(a.cleanHead)a.head.quaternion.copy(a.cleanHead);
    for(const [bone,rest] of a.chestLayer??[])bone.quaternion.copy(rest);
    a.cleanHead=null;a.chestLayer=null;
    if(a.rig.tickN1)for(let i=0;i<16;i++){a.rig.animate(.20,0,i*.20,0);a.rig.tickN1(.20,0);}
    if(id==='elder')a.rig.setProp(shot===14?10:0);
    if(id==='c'){
      if(shot===8&&!a.phone){a.phone=makePropMesh(5);a.group.add(a.phone);}
      if(a.phone)a.phone.visible=shot===8;
    }
  }
  if(external && actors.hen)external.start(activeClip);
  return actors;
}
export function sail(x,z,yaw) {
  const bottom=groundHeightNoDeck(x,z);
  if(bottom>-.25)throw Error('Travel boat reached dry ground at '+x+', '+z);
  waterSample={x,z,bottom};
  boat.pos.set(x,boatHome.y,z);boat.heading=yaw;
  boat.mesh.position.copy(boat.pos);boat.mesh.rotation.y=yaw;boat.mesh.updateMatrixWorld(true);
}
export function deckStation(i){
  if(!passengerFeet){
    // Intersect the actual tessellated foredeck and hull, including their
    // transforms. All three stations are in front of the capsule cabin.
    passengerFeet=[[-.64,1.37],[.62,1.43],[0,2.37]].map(([px,pz])=>{
      const origin=boat.mesh.localToWorld(new T.Vector3(px,6,pz));
      const ray=new T.Raycaster(origin,new T.Vector3(0,-1,0),0,8);
      const hit=ray.intersectObjects(boat.mesh.children,false)[0];
      if(!hit)throw Error('Open foredeck missing at '+px+', '+pz);
      return boat.mesh.worldToLocal(hit.point);
    });
  }
  return boat.mesh.localToWorld(passengerFeet[i].clone());
}
// The blue hull rises slightly through the flat foredeck. Resolve both shoes
// against the highest actual triangle under each sole on the moving vessel.
const deckHeights=new Map(),deckRay=new T.Raycaster(),deckPoint=new T.Vector3(),down=new T.Vector3(0,-1,0);
export function passengerSurface(x,z){
  const p=boat.mesh.worldToLocal(deckPoint.set(x,boat.mesh.position.y+3,z));
  const key=Math.round(p.x*4000)+','+Math.round(p.z*4000);
  if(!deckHeights.has(key)){
    deckRay.set(new T.Vector3(x,boat.mesh.position.y+3,z),down);
    const hit=deckRay.intersectObjects(boat.mesh.children.slice(0,3),false)[0];
    if(!hit)throw Error('Shoe outside travel boat foredeck');
    deckHeights.set(key,boat.mesh.worldToLocal(hit.point).y);
  }
  p.y=deckHeights.get(key);
  return boat.mesh.localToWorld(p).y;
}
function board(i,t,start,end,headings,style) {
  const f=smooth(t,0,end[3]),x=start[0]+f*(end[0]-start[0]),z=start[1]+f*(end[1]-start[1]);
  const yaw=start[2]+f*(end[2]-start[2]);
  sail(x,z,yaw);
  const a=actors[['a','b','c'][i]],pos=deckStation(i);
  const seek=shot===8;
  const holds=seek?[
    {right:[-.11,1.50+.03*Math.sin(t),.24]},
    {left:[.35,1.17,.39],right:[-.20,1.04,.24]},
    {left:[.16,1.14,.32],right:[-.095,1.17,.39]},
  ]:[{left:[.32,1.60+.05*Math.sin(t*5),.18]},null,{right:[-.22,.99,.31]}];
  support(a,pos.x,pos.y,pos.z,yaw+headings[i],style,t,{scale:.87,nod:.10,gaze:true,hold:holds[i]});
  if(seek&&i===2){
    const hand=a.rig.palmWorld('R',new T.Vector3());
    a.phone.position.copy(a.group.worldToLocal(hand));a.phone.rotation.set(-.46,.38,.02);
    a.phone.updateMatrixWorld(true);
  }
}
export function stage(t,phoneHit=17.30-352/30,callYaw=.87) {
  const a=actors;
  const H=(x,y,z,yaw,style,o)=>support(a.hen,x,y,z,yaw,style,t,o);
  switch(shot) {
  case 1: sail(145+.91*t,-1026.55-.17*t,1.76);break;
  case 2: {
    const gl=smooth(t,1.12,1.39),x=-581.55,z=25.27;
    support(a.vendor,x,floor(x,z),z,-.79+.42*gl,'idle',t,{turn:.13+.51*gl,nod:-.07,
      hold:{right:[-.32+.18*gl,1.30-.40*gl,.31],left:[.25,.92,.25]}});
    break;
  }
  case 3: {
    for(const [i,k] of ['girl','boy'].entries()){
      const dx=i?.44:-.44, x=bench.point[0]+dx*Math.cos(bench.yaw),z=bench.point[1]-dx*Math.sin(bench.yaw);
      support(a[k],x,floor(x,z),z,bench.yaw+(i?-.29:.34),'sit',t,{seat:.53,plant:true,
        turn:i?-.38:.40,hold:{right:[-.22,.61,.38],left:[.21,.61,.38]}});
    }
    break;
  }
  case 4: {
    const hit=smooth(t,phoneHit,phoneHit+.45),x=150,z=-985;
    if(phoneHit===17.30-352/30)sail(132.2+.18*t,-1004.5,1.38);
    support(a.caller,x,floor(x,z),z,callYaw-.17*hit,'idle',t,{nod:.05+.26*hit,turn:-.33*hit,
      faceGesture:'phone'});
    [[148.55,-985.85,1.63],[149.49,-986.98,2.83]].forEach(([wx,wz,wy],i)=>
      support(i?a.worker2:a.worker,wx,floor(wx,wz),wz,wy+hit*(Math.atan2(x-wx,z-wz)-wy),'idle',t,{turn:-.21*hit,
        hold:i?{right:[-.22, .82+.43*hit,.14+.22*hit]}:null}));
    break;
  }
  case 5: {
    const rows=[['hen',42],['a',35],['b',27],['c',38],['d',46],['e',37]];
    for(const [id,n] of rows){
      const p=cellData().seats[n-1], quiet=id==='hen',wave=.5+.5*Math.sin(2.6*t+n);
      if(id==='b' || id==='c'){
        const x=id==='b'?3.61:3.65, z=id==='b'?5.25:6.02;
        support(a[id],x,0,z,id==='b'?.26:-2.88,'idle',t,{scale:.97,gaze:true,
          hold:{left:[.22,.93,.29],right:[-.22,1.13+.17*wave,.36]}});continue;
      }
      support(a[id],p.x,0,p.z,Math.PI+(quiet?.08:.20*Math.sin(n)),'sit',t,{seat:p.y,plant:true,scale:quiet?1:.97,
        nod:quiet?.42:.08*Math.sin(t+n),turn:quiet?-.13:0,gaze:true,
        hold:quiet?{left:[.14,.68,.39],right:[-.12,.69,.38]}:{left:[.18,.79,.39],right:[-.18,.94+.27*wave,.36]}});
    }
    break;
  }
  case 6: H(-24.65,2.05,-1009.6+1.0*t,-.18,'walk',{nod:.30,turn:-.08,facePitch:-.25,gazeWeight:.55});break;
  case 7: {
    const give=smooth(t,.78,3.18)*(1-.82*smooth(t,4.4,5.9));
    H(-24.18,2.05,-1005.65,-.1,'idle',{clipTime:.42,nod:.26,turn:-.10,facePitch:-.18+.24*give,hold:{right:[-.13,1.06+.17*give,.29]}});
    support(a.elder,-24.28,2.05,-1005.02,-3.06,'idle',t,{nod:-.05,hold:{right:[-.16,1.06+.27*give,.26+.25*give],left:[.18,.91+.12*give,.20+.13*give]}});
    break;
  }
  case 8: for(let i=0;i<3;i++)board(i,t,[-30.9,-1047.7,-.46],[-29.75,-1046.2,-.29,7.5],[.2,-.68,.75],'idle');break;
  case 9: H(-24.8,2.05,-1007.4,-1.79,'idle',{nod:.12,turn:-.05,facePitch:-.045,faceGesture:'whistle',intensity:smooth(t,.10,.93)});break;
  case 10: {
    const inhale=smooth(t,1.1,4.8);
    H(-24.8,2.05,-1007.4,-2.52,'idle',{nod:.20-.42*inhale,facePitch:-.10+.30*inhale,
      breathing:inhale,hold:{right:[-.21,.69+.045*inhale,.135],left:[.21,.68+.05*inhale,.14],bend:[.48,-.9,-.3]}});
    break;
  }
  case 11: {
    const call=smooth(t,0,.20);
    H(-24.8,2.05,-1007.4,-2.57,'idle',{nod:-.12-.09*call,facePitch:.10+.09*call,
      faceGesture:'shout',intensity:call});
    break;
  }
  case 12: sail(-16+.54*t,-1043.5-.36*t,2.16);break;
  case 13: {
    for(let i=0;i<3;i++)board(i,t,[-26.8,-1023.9,.28],[-24.8,-1017.45,.13,4.15],[.02,-.14,.12],'idle');
    H(-24.45,2.05,-1010.2,-2.82,'idle',{hold:{left:[.36,1.71+.06*Math.sin(t*5),.20]}});
    break;
  }
  case 14: {
    H(-26.93,2.05,-1007.80,-.25,'sit',{seat:0,plant:true,nod:.11-.32*smooth(t,2,6),turn:-.55,facePitch:-.19+.36*smooth(t,2,6),
      hold:{right:[-.14,.62,.39],left:[.18,.65,.40]}});
    [['a',-26.17,-1009.10],['b',-25.60,-1009.42],['c',-24.83,-1009.32],['elder',-25.20,-1008.49]].forEach(([id,x,z],i)=>{
      support(a[id],x,2.05,z,Math.atan2(-26.93-x,-1007.8-z),'idle',t,{scale:i===3?1:.88,nod:i===3?.10:.29,
        gaze:i!==3,
        hold:i===3?{right:[-.24,1.04,.29]}:i===0?{right:[-.20,.91,.33]}:i===2?{left:[.09,1.16,.24]}:null});
    });break;
  }
  }
}
export function manifest() {
  const entries=Object.entries(actors).map(([id,a])=>{
    let kind=a.meshy??(a.external?'hen_rigged':null);
    if(!kind)kind=a.rig.n1Status ? a.rig.n1Status()?.override?.key??'N1' : specs[id].resident??specs[id].npc??'docker';
    return [id,{...a.metrics,kind}];
  });
  return Object.fromEntries(entries);
}
export function water(){return waterSample;}
export function yaw(){return sampleYaw(actors,stageScene,h.camera);}
