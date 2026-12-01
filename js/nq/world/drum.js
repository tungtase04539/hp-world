import json from '../../../content/nq/drum.json' with {type:'json'};
import {contentTable,contentText,uiPlain} from '../../shared/ui_text.js';
import {NQ_PLAN} from '../../lm/thptnq_plan.js';
import {drumPose,R1_SURVEY} from '../../lm/thptnq_r1_pose.js';
import {DRUM_PATTERNS,createRhythmJudge} from './drum_patterns.js';
import {createDrumUI} from './drum_ui.js';
import {fullGripSafe,GRIP_TO_TIP,SHOULDER_R,STRIKE_TIMING,contactPoint,drummerSpot,strikeLift,strikePose,strikeMotion,createStrikeBody,headFrame,penetration} from './drum_strike.js';
import {footprintIndex} from '../../footprints.js'; // NQCAM3: view pose only
import {createGripDriver} from '../shared/grip.js'; // GRIP1

// NQCAM3: choose the clear shoulder of the real drum/column arrangement, using the same camera volumes.
export function drumViewPose(pose,p,fp) {
  const pitch=.18,dist=3.4,ty=p.y+1.8,drumY=p.y+1.45,cp=Math.cos(pitch),sp=Math.sin(pitch);
  let best=null;
  for(const offset of [Math.PI,Math.PI*.75,-Math.PI*.75,Math.PI/2,-Math.PI/2]) {
    const yaw=pose.yaw+offset,dx=Math.sin(yaw)*cp,dz=Math.cos(yaw)*cp;
    const length=fp?fp.boom(p.x,ty,p.z,dx,sp,dz,dist):dist;
    const cx=p.x+dx*length,cy=ty+sp*length,cz=p.z+dz*length;
    const vx=cx-pose.frontHead.x,vy=cy-drumY,vz=cz-pose.frontHead.z,reach=Math.hypot(vx,vy,vz);
    const sight=fp?fp.boom(pose.frontHead.x,drumY,pose.frontHead.z,vx/reach,vy/reach,vz/reach,reach):reach;
    const score=Math.min(length,sight/reach*dist)-.05*Math.abs(Math.abs(offset)-Math.PI);
    if(!best||score>best.score)best={yaw,pitch,dist,score};
  }
  return {yaw:best.yaw,pitch:best.pitch,dist:best.dist};
}

const COPY=contentTable(json,'content/nq/drum.json');
export function createDrumStick(T,tier=1) {
  const p=[],c=[],colour=new T.Color(),put=(P,hex)=>{colour.setHex(hex);for(const a of P){p.push(...a);c.push(colour.r,colour.g,colour.b);}};
  if(tier===0){const a=.015,y0=-.60,y1=.18,V=[[-a,y0,-a],[a,y0,-a],[a,y1,-a],[-a,y1,-a],[-a,y0,a],[a,y0,a],[a,y1,a],[-a,y1,a]];for(const q of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]){put(q.slice(0,3).map(i=>V[i]),0xc9a586);put([q[0],q[2],q[3]].map(i=>V[i]),0xc9a586);}}
  else{
    const n=tier>=2?5:3,profile=[[.020,0],[.015,.035],[.015,.76],[.019,.78]],v=(r,y,a)=>[Math.cos(a)*r,y-.60,Math.sin(a)*r];
    for(let k=0;k<3;k++)for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,[r,y]=profile[k],[s,z]=profile[k+1],hex=k===0?0x775b46:0xc9a586;put([v(r,y,a),v(r,y,b),v(s,z,b)],hex);put([v(r,y,a),v(s,z,b),v(s,z,a)],hex);}
    for(const [r,y]of [profile[0],profile[3]])for(let i=0;i<n;i++)put([[0,y-.60,0],v(r,y,i*Math.PI*2/n),v(r,y,(i+1)*Math.PI*2/n)],y===0?0x775b46:0xc9a586);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.74}),mesh=new T.Mesh(geometry,material);
  mesh.name='nq_drum_stick';mesh.castShadow=false;mesh.userData.noCull=true;mesh.userData.dyn=true;mesh.userData.triangles=p.length/9;
  return mesh;
}

export function createNqDrum({game,THREE,hooks=game.hooks,doc=globalThis.document,win=globalThis.window,
  parent=()=>game.scene,sfx,tasks,getCeremony=()=>({}),lang=()=> 'vi',storage,
  now=()=>performance.now(),claim=game.input?.claimContextActions,plan=NQ_PLAN,uiFactory=createDrumUI}={}) {
  const pose=drumPose(plan),groundY=(plan.Y0??NQ_PLAN.Y0)+pose.floorY;
  const stick=THREE?createDrumStick(THREE,game.tier??1):null,removers=[];
  const grip=THREE&&game.player?.group?createGripDriver(game.player):null; // GRIP1
  const body=THREE&&game.player?.group?createStrikeBody(THREE,game.player):null;
  const palm=THREE?new THREE.Vector3():null,direction=THREE?new THREE.Vector3():null,up=THREE?new THREE.Vector3(0,1,0):null,parentTurn=THREE?new THREE.Quaternion():null;
  let state='idle',dead=false,lease=null,pattern=null,judge=null,origin=0,hitAt=-Infinity,savedProp=null,attached=false,lastHit=null;
  let viewSaved=null,viewIndex=null; // NQCAM3: camera lease ends with the drum UI
  const text=key=>uiPlain(contentText(COPY,key,lang()));
  const toast=key=>ui.toast?.(key);
  const locked=()=>['gather','flag'].includes(getCeremony()?.phase);
  const distance=p=>Math.hypot(p.x-pose.standPoint.x,p.z-pose.standPoint.z);
  const outside=()=>!game.interior?.active&&!game.pState.mounted&&!game.pState.ride&&!doc?.hidden;
  const onFloor=p=>Number.isFinite(p?.y)&&Math.abs(p.y-groundY)<=.6;
  // GRIP1: leave 7 cm behind the little finger on either hand size; the tip stays fixed.
  let butt=.18;
  function fitButt(length){
    if(!stick||Math.abs(length-butt)<1e-6)return;
    const p=stick.geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setY(i,p.getY(i)*length/butt);
    p.needsUpdate=true;butt=length;stick.geometry.computeVertexNormals();stick.geometry.computeBoundingBox();stick.geometry.computeBoundingSphere();
  }
  function facing(p){const yaw=game.pState.yaw??game.player?.group?.rotation?.y;if(!Number.isFinite(yaw))return false;const angle=Math.atan2(pose.centre.x-p.x,pose.centre.z-p.z)-yaw;return Math.cos(angle)>=.5-1e-9;}
  function eligible(p=game.pState.pos){return outside()&&onFloor(p)&&distance(p)<=1.2+1e-9&&facing(p);}
  function rest(){
    grip?.release(); // GRIP1
    body?.restore();
    fitButt(.18);
    if(stick){const root=typeof parent==='function'?parent():parent;if(root?.add){root.add(stick);attached=true;const a=pose.stick.foot,b=pose.stick.top,v=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z).normalize();stick.position.set(a.x+v.x*.60,(plan.Y0??NQ_PLAN.Y0)+a.y+v.y*.60,a.z+v.z*.60);stick.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v);}}
    if(holding){holding=false;game.player?.setHold?.(null);}strikeNow=null;
    if(savedProp!==null){const old=savedProp;savedProp=null;game.player?.setProp?.(old);}
  }
  function pickup(){
    const rig=game.player;
    if(savedProp===null&&typeof rig?.propId==='function'){savedProp=rig.propId();if(savedProp)rig.setProp?.(0);}
    if(stick){const root=typeof parent==='function'?parent():parent;root?.add?.(stick);placeStick();}
  }
  // DRUMFIX1: the right palm is driven by the rig's hold solver onto a strike pose aimed at the
  // drum (skin centre for 'mat', upper shell band for 'tang'); the stick is aimed from the live
  // palm at the tip target, so the tip lands on the surface on the hit frame for any body.
  const y0=plan.Y0??NQ_PLAN.Y0,spot=drummerSpot(pose,y0),contacts={mat:contactPoint(pose,'mat',y0,spot.side),tang:contactPoint(pose,'tang',y0,spot.side)};
  const playDistance=p=>Math.hypot(p.x-spot.x,p.z-spot.z); // playing radius is measured from the drummer spot
  const holdSpec={right:[0,0,0]},local=THREE?new THREE.Vector3():null,tipAt=THREE?new THREE.Vector3():null;
  let holding=false,strikeNow=null;
  function nextNote(t){
    if(!pattern||!judge)return null;const J=judge.judgements(),struck=(hitAt-origin)/1000; // a note the last input already answered is not anticipated again
    for(let i=0;i<pattern.notes.length;i++){const n=pattern.notes[i];if(!J[i]&&n.t-t>=-STRIKE_TIMING.miss&&!(Math.abs(n.t-struck)<=STRIKE_TIMING.miss))return n;}
    return null;
  }
  function placeStick(authored=null){
    const rig=game.player;if(!stick?.parent||!rig?.palmWorld)return;
    const at=now(),dt=authored?.dt??(at-hitAt)/1000,t=(at-origin)/1000,note=state==='countdown'||state==='playing'?nextNote(t):null,tau=authored?.tau??(note?note.t-t:NaN);
    const reduced=!!win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,k=strikeLift(dt,tau,reduced);
    const previous=authored?.surface??lastHit?.surface??'mat',next=authored?.next??note?.surface??previous;
    const transition=Math.max(0,Math.min(1,(dt-.20)/.10));
    const blend=(previous==='tang'?1:0)*(1-transition)+(next==='tang'?1:0)*transition;
    const surface=blend>.5?'tang':'mat',index=authored?.index??Math.max(0,pattern?.notes.indexOf(note)??0);
    const interval=authored?.interval??(note&&index>0?note.t-pattern.notes[index-1].t:.5);
    const motion=strikeMotion(dt,tau,{surface,shellMix:blend,interval,index,reduced});body?.apply(motion);
    const m=contacts.mat,g=contacts.tang,c=[m[0]+(g[0]-m[0])*blend,m[1]+(g[1]-m[1])*blend,m[2]+(g[2]-m[2])*blend];
    let shoulder=[spot.x+SHOULDER_R[0],y0+pose.floorY+SHOULDER_R[1],spot.z];
    const arm=rig.group?.getObjectByName('RightArm')??rig.armR,fore=rig.group?.getObjectByName('RightForeArm')??rig.foreR,hand=rig.group?.getObjectByName('RightHand');
    if(rig.group){rig.group.updateMatrixWorld(true);if(arm)arm.getWorldPosition(local);else rig.group.localToWorld(local.fromArray(SHOULDER_R));shoulder=local.toArray();}
    const upper=arm&&fore?arm.getWorldPosition(local).distanceTo(fore.getWorldPosition(tipAt)):.29;
    const foreLength=fore&&hand?fore.getWorldPosition(local).distanceTo(hand.getWorldPosition(tipAt)):fore&&rig.palmWorld('R',palm)?fore.getWorldPosition(local).distanceTo(palm):.30;
    let shaped=false;rig.group?.traverse(o=>{if(o.visible&&o.isSkinnedMesh&&o.skeleton?.bones.includes(hand))shaped=true;});
    const offset=dir=>{
      if(!shaped)return [0,0,0];
      const z=new THREE.Vector3(...dir),x=new THREE.Vector3(0,1,0).addScaledVector(z,-z.y).normalize();
      return new THREE.Vector3().crossVectors(z,x).multiplyScalar(.065).addScaledVector(z,.025).toArray();
    };
    const head=rig.group?.getObjectByName('Head')??rig.head,headTop=head?head.getWorldPosition(local).y+.14*rig.group.scale.y:shoulder[1]+.30;
    const P=strikePose(c,shoulder,k,{motion,normal:headFrame(pose,y0).h,surface,shellMix:blend,upper,fore:foreLength,offset,headTop});
    // Short bodies clear the near rim during recovery without moving the hit target.
    if(motion.phase!=='contact'&&Math.min(penetration(pose,'mat',P.tip,y0),penetration(pose,'tang',P.tip,y0))>0){
      const h=headFrame(pose,y0).h,clearance=penetration(pose,'mat',P.tip,y0)+.003;
      for(let i=0;i<3;i++){P.palm[i]+=h[i]*clearance;P.tip[i]+=h[i]*clearance;}
    }
    if(rig.group&&rig.setHold){
      holdSpec.grip=fullGripSafe(rig);local.fromArray(P.palm);rig.group.worldToLocal(local);local.toArray(holdSpec.right);
      for(let attempt=0;attempt<3;attempt++){
        rig.setHold(holdSpec);if(shaped||!rig.palmWorld('R',palm))break;
        rig.group.worldToLocal(palm);for(let i=0;i<3;i++)holdSpec.right[i]+=local.getComponent(i)-palm.getComponent(i);
      }
      holding=true;
    }
    if(!rig.palmWorld('R',palm))return;
    // GRIP1: keep the handle through the finger curl as the wrist snaps/rebounds.
    direction.fromArray(P.dir);if(grip?.apply(local.fromArray(P.palm),direction))fitButt(grip.rearExtent()+.07);rig.palmWorld('R',palm);
    tipAt.fromArray(P.tip);direction.copy(palm).sub(tipAt).normalize(); // +Y of the stick points back from the tip
    stick.parent.updateMatrixWorld(true);stick.position.copy(palm);stick.parent.worldToLocal(stick.position);
    stick.quaternion.setFromUnitVectors(up,direction);stick.parent.getWorldQuaternion(parentTurn);stick.quaternion.premultiply(parentTurn.invert());
    const tip=palm.clone().addScaledVector(direction,-GRIP_TO_TIP);
    strikeNow={k,surface,dt,tau,motion,palm:palm.toArray(),tip:tip.toArray(),target:P.tip,contact:c};
  }
  function release(){const off=lease;lease=null;try{off?.();}finally{rest();}}
  function take(){
    if(lease)return true;
    try{if(typeof claim!=='function')throw Error('input_context_unavailable');lease=claim({C1:()=>{},C2:()=>strike('mat')});return true;}
    catch{toast('busy');return false;}
  }
  function stop(reason='aborted'){
    if(state==='idle')return false;
    const scored=state==='result',wasPlaying=state==='playing'||state==='countdown';state='idle';release();ui.close();
    pattern=null;judge=null;lastHit=null;
    if(viewSaved&&game.cam){Object.assign(game.cam,viewSaved,{snap:true});viewSaved=null;game.cam.refresh?.(0);} // NQCAM3
    if(!scored&&wasPlaying&&reason)toast(reason);return true;
  }
  function open(){
    if(dead||state!=='idle'||!eligible())return false;
    if(locked()){toast('locked');return false;}
    if(!take())return false;
    // GRIP1: shorter N1 arms stand a few centimetres closer, keeping the same tip contact.
    Object.assign(spot,drummerSpot(pose,y0));
    const rig=game.player,A=rig?.group?.getObjectByName?.('RightArm'),F=rig?.group?.getObjectByName?.('RightForeArm'),H=rig?.group?.getObjectByName?.('RightHand');
    if(rig?.n1Status?.()?.loaded&&A&&F&&H){rig.group.updateMatrixWorld(true);const a=A.getWorldPosition(new THREE.Vector3()),f=F.getWorldPosition(new THREE.Vector3()),h=H.getWorldPosition(new THREE.Vector3()),step=Math.max(0,Math.min(.12,.53-a.distanceTo(f)-f.distanceTo(h)));spot.x+=Math.sin(spot.yaw)*step;spot.z+=Math.cos(spot.yaw)*step;}
    sfx?.prepareDrum?.();state='menu';const p=game.pState.pos; // DRUMFIX1: drummer spot beside the head, facing its centre
    if(game.cam)viewSaved={yaw:game.cam.yaw,pitch:game.cam.pitch,dist:game.cam.dist}; // NQCAM3: save before place() rotates the orbit
    if(game.place)game.place(spot.x,spot.z,spot.yaw);else{p.x=spot.x;p.z=spot.z;if(Number.isFinite(game.pState.yaw))game.pState.yaw=spot.yaw;}
    if(game.player?.group){game.player.group.position.x=spot.x;game.player.group.position.z=spot.z;game.player.group.rotation.y=spot.yaw;}
    pickup();
    // NQCAM3: clear view on entry, including the very first frame. Closing restores the player's orbit settings.
    if(game.cam){viewIndex??=game.world?footprintIndex(game.world):null;Object.assign(game.cam,drumViewPose(pose,game.pState.pos,viewIndex),{snap:true});game.cam.refresh?.(0);}
    ui.menu();return true;
  }
  function choose(id){
    if(dead||!['menu','result'].includes(state)||!DRUM_PATTERNS[id])return false;
    if(state==='result'){
      if(!outside()||!onFloor(game.pState.pos)||playDistance(game.pState.pos)>2.5){stop(null);toast('aborted');return false;}
    }else if(!eligible())return false;
    if(locked()){stop('ceremonyAbort');return false;}
    if(!take())return false;
    pickup();pattern=DRUM_PATTERNS[id];judge=createRhythmJudge(pattern);origin=now()+3000;hitAt=-Infinity;state='countdown';ui.session(pattern);tick();return true;
  }
  function strike(surface,stamp){
    if(dead||!['countdown','playing'].includes(state)||!outside()||!onFloor(game.pState.pos)||playDistance(game.pState.pos)>2.5||locked())return false;
    const at=now(),inputAt=Number.isFinite(stamp)&&Math.abs(stamp-at)<60000?stamp:at;
    // Sound starts on the input edge, independently of the judge or lane.
    const sounded=sfx?.play?.(surface==='mat'?'drum_tung':'drum_cac',{vel:1})??false;hitAt=at;lastHit={surface};placeStick(); // DRUMFIX1: contact pose on the input frame
    const row=state==='playing'?judge.hit({surface,t:(inputAt-origin)/1000}):null;
    lastHit={surface,inputAt,requestedAt:at,sounded,audio:sfx?.lastDrumHit?.()??null,judgement:row,contact:strikeNow?{tip:strikeNow.tip,target:strikeNow.contact}:null};ui.hit(row);return row??true;
  }
  const ui=uiFactory({doc,lang,storage,onChoose:choose,onClose:()=>stop(),onAgain:choose,onHit:strike});
  function tick(){
    if(dead)return;
    if(!attached)rest();
    if(state==='idle')return;
    if(locked()){stop('ceremonyAbort');return;}
    if(!outside()||!onFloor(game.pState.pos)||playDistance(game.pState.pos)>2.5){stop();return;}
    if(state!=='result')placeStick();
    const t=(now()-origin)/1000;
    if(state==='countdown'&&t>=0)state='playing';
    if(state==='playing'){
      const missed=judge.advance(t);if(missed.length)ui.hit(missed.at(-1));
      if(t>pattern.duration+.110000001){const result=judge.finish();state='result';release();tasks?.drumDone?.({pattern:pattern.id,accuracy:result.accuracy});ui.result(pattern,result);return;}
    }
    if(state==='countdown'||state==='playing'){
      ui.update({state,t,result:judge.result()});
    }
  }
  function key(event){
    if(state==='idle'||dead)return;
    if(event.code==='Escape'){event.preventDefault?.();event.stopImmediatePropagation?.();stop();return;}
    if(state==='result')return;
    if(event.repeat||event.target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName))return;
    if(state==='menu'){
      if(['Enter','Space'].includes(event.code)&&ui.activateMenu?.(event.target)){event.preventDefault?.();event.stopImmediatePropagation?.();}
      return;
    }
    const surface=['KeyJ','Space'].includes(event.code)?'mat':['KeyF','KeyK'].includes(event.code)?'tang':null;
    if(surface){event.preventDefault?.();event.stopImmediatePropagation?.();strike(surface,event.timeStamp);}
  }
  const visibility=()=>{if(doc.hidden)stop();};
  doc?.addEventListener?.('keydown',key,true);doc?.addEventListener?.('visibilitychange',visibility);
  removers.push(()=>doc?.removeEventListener?.('keydown',key,true),()=>doc?.removeEventListener?.('visibilitychange',visibility));
  const provider=p=>dead||state!=='idle'||!eligible(p)?[]:[{kind:'nq:drum',label:'<b>E</b> — '+text(locked()?'locked':'prompt'),short:text('prompt'),d:Math.max(0,distance(p)-.05),run:open}];
  if(hooks?.addInteraction)removers.push(hooks.addInteraction(provider));
  if(hooks?.on)removers.push(hooks.on('frame',tick));
  function dispose(){if(dead)return;stop(null);dead=true;for(const off of removers.splice(0))off?.();ui.dispose();rest();stick?.removeFromParent();stick?.geometry.dispose();stick?.material.dispose();}
  return Object.freeze({open,choose,strike,tick,stop,dispose,provider,pose,stick,poseStroke:placeStick,
    spot,contacts,y0,snapshot:()=>({state,pattern:pattern?.id??null,t:(now()-origin)/1000,result:judge?.result()??null,leased:!!lease,lastHit,strike:strikeNow})});
}
