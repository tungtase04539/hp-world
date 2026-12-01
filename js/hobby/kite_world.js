import * as THREE from 'three';
import {on,addPose} from '../gamehooks.js';
import {footprintIndex} from '../footprints.js';
import {trunkNear,treeSystem} from '../trees.js';
import {groundHeightNoDeck} from '../terrain.js';
import {NIGHT_U} from '../daynight.js';
import {qaAllowed} from '../qagate.js';
import {closePhone} from '../phone/registry.js';
import {closeActivity} from '../ui3/activity-overlay.js';
import {kiteSkyOk,kiteWind,kiteEquilibrium} from '../shared/kite.js';
import {KITE_SPOTS} from '../shared/kite_spots.js';
import {GEAR} from '../shared/life2.js';
import {KITE_DESIGNS} from './kite_design.js';
import {kiteObstacles,kiteObstacleAt} from './kite_obst.js';
import {createKiteTreeObstacles} from './kite_trees.js';
import {createKiteSession,kiteHand} from './kite_session.js';
import {createKiteMesh,kiteGeometry,kiteMaterial,animateKiteTail,createKiteString,updateKiteString,styleKiteString,kiteLanternScale,kitePaperScale} from './kite_mesh.js';
import {createKiteSpool} from './kite_spool.js';
import {createGripDriver,fitKiteReelHandle} from '../nq/shared/grip.js'; // GRIP1
import {createKiteHud,kiteNotice,clearKiteNotice} from './kite_hud.js';
import {kiteCameraYaw,kiteCameraSide,kiteCameraFov,createKiteFraming} from './kite_camera.js';
import {createHobbySfx,isFluteKite} from '../audio/hobby_sfx.js';

function stylesheet(){
  if(document.getElementById('kite-hud-css'))return;
  const link=document.createElement('link');link.id='kite-hud-css';link.rel='stylesheet';link.href=new URL('../../css/ui3/kite-hud.css',import.meta.url).href;document.head.append(link);
}
export async function createKiteWorld(game,options={}){
  stylesheet();
  const sfx=createHobbySfx();
  const tier=game.tier??0,footprints=footprintIndex(game.world),cache=new Map(),group=new THREE.Group();group.name='hobby_kite';
  const spool=createKiteSpool(tier),spoolHand=new THREE.Vector3(),string=createKiteString(34),hand=new THREE.Vector3(),look=new THREE.Vector3(),head=new THREE.Vector3(),projected=new THREE.Vector3(),foot=new THREE.Vector3(),restoreLook=new THREE.Quaternion(),restoreTarget=new THREE.Quaternion();
  const grip=createGripDriver(game.player,'R',{radius:.023,otherRadius:.003,otherPinch:true}),gripAxis=new THREE.Vector3(),lineAxis=new THREE.Vector3(); // GRIP1
  const placeReel=fitKiteReelHandle(spool); // GRIP1: a full fist fits outside the winding/rims.
  const pad={steer:0,pay:0,reel:0},reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const framing=createKiteFraming(THREE);
  let kite=null,hud=null,table=null,trees=null,unpose=null,destroyed=false,starting=false,qaWind=null,qaFrozen=false;
  let startEpoch=0,cameraAge=0,modelTime=0,baseFov=game.camera.fov,kiteFov=baseFov,cameraSide=1,fitBoom=9,restoreBlend=1,restoreFov=baseFov,restorePending=false;
  const cap=[2,4,6,8][Math.max(0,Math.min(3,tier))],remoteData=Array.from({length:cap},()=>({x:0,z:0,L:5,waterside:0,color:0xe45b3e}));
  const remoteGroup=new THREE.Group();remoteGroup.name='hobby_remote_kites';
  const remoteGeometry=kiteGeometry('life2_kite_phuong',tier,true),remoteMaterial=kiteMaterial(null,tier),remoteMesh=new THREE.InstancedMesh(remoteGeometry.geometry,remoteMaterial.material,cap);
  remoteMesh.name='kite_remote_sails';remoteMesh.count=0;remoteMesh.frustumCulled=false;
  const remoteString=createKiteString(cap*62,true),dummy=new THREE.Object3D(),remoteWind={ms:0,dx:1,dz:.3},remoteHand=new THREE.Vector3(),remoteAim=new THREE.Vector3(),remoteTint=new THREE.Color();
  remoteString.geometry.setDrawRange(0,0);remoteGroup.add(remoteMesh,remoteString.line);
  let remoteCount=0,remoteAt=0;
  const io={
    handVector:hand,
    hand:getHand,ground:groundHeightNoDeck,obstacle,
    show(id){group.clear();group.add(kite.mesh,string.line,spool.mesh);group.visible=true;game.scene.add(group);cameraAge=0;modelTime=0;baseFov=game.camera.fov;kiteFov=Math.min(68,baseFov);cameraSide=1;fitBoom=9;restoreBlend=1;restorePending=false;framing.reset(game.camera);},
    hide(){grip.release();group.visible=false;group.removeFromParent();},
    ended(reason){grip.release();sfx.stopLoops();spool.mesh.visible=false;if(['destroy','teleport','mount','interior','photo','phone','activity'].includes(reason))restorePending=false;if(!options.linked)setRemote([]);},
    restoreCamera(t){if(t===0){restoreLook.copy(game.camera.quaternion);restoreFov=game.camera.fov;restorePending=true;}restoreBlend=t;game.camera.fov=restoreFov+(baseFov-restoreFov)*t;game.camera.updateProjectionMatrix();},
    cancelCamera(){restorePending=false;},
    reducedMotion:()=>reduced.matches,
    showHud(spot){hud=createKiteHud(spot,()=>session.endFlight('button'),pad);},
    removeHud(){hud?.remove();hud=null;pad.steer=0;pad.pay=0;pad.reel=0;},
    updateHud,draw,
    addPose(fn){unpose=addPose(fn);},releasePose(){unpose?.();unpose=null;},
    message(reason){kiteNotice(game,reason);},
    experience(source){document.dispatchEvent(new CustomEvent('hp3d:experience-complete',{detail:{source}}));},
    overlayOpen:()=>!!document.getElementById('activityOverlay')?.open,
    phoneOpen:()=>document.getElementById('phone')?.hidden===false,
    inHome:()=>document.body.classList.contains('homeInside'),
    adjustWind(w){if(qaWind!==null)w.ms=qaWind;},setRemote,
  };
  const session=createKiteSession(game,io,options);
  // @frame
  function getHand(out){
    return kiteHand(game.player,out);
  }
  // @endframe
  // @frame
  function obstacle(spot,x,z,ground){
    const h=kiteObstacleAt(table,spot,x,z);
    const roof=footprints.topAt(x,z);
    return Math.max(h>0?ground+h:-Infinity,roof>=0?roof:-Infinity,trees?.topAt(x,session.state.y,z)??-Infinity);
  }
  // @endframe
  // @frame
  function updateHud(s,w,dt,steer,line){hud?.update(s,w,dt,steer,line);}
  // @endframe
  // @frame
  function draw(s,w,palm,time,scale){
    if(!kite)return;
    // GRIP1: preserve the kite's body/launch layer; props follow the posed palms.
    if(session.active()&&game.player.palmWorld){game.player.palmWorld('R',spoolHand);gripAxis.set(1,0,0).applyQuaternion(game.player.group.quaternion);lineAxis.set(s.x,s.y,s.z).sub(palm).normalize();grip.apply(spoolHand,gripAxis,{preserveHold:true,other:{palm,direction:lineAxis}});game.player.palmWorld('L',palm);}
    kite.mesh.position.set(s.x,s.y,s.z);kite.mesh.lookAt(palm);
    kite.mesh.rotateZ(Math.sin(modelTime*1.4)*.045*(reduced.matches?.3:1));
    kite.mesh.scale.setScalar(reduced.matches&&session.returning()?1:Math.max(.03,scale));kite.night.value=NIGHT_U.value;
    if(session.active()){
      kite.mesh.updateMatrixWorld();const points=kite.paperPoints;let lo=Infinity,hi=-Infinity;
      for(let i=0;i<points.length;i+=3){projected.set(points[i],points[i+1],points[i+2]).applyMatrix4(kite.mesh.matrixWorld).project(game.camera);lo=Math.min(lo,projected.y);hi=Math.max(hi,projected.y);}
      kite.paperScale.value=kitePaperScale((hi-lo)*game.renderer.domElement.clientHeight*.5,game.isTouch?.()?32:30);
    }
    const distance=game.camera.position.distanceTo(kite.mesh.position);
    kite.glowScale.value=kiteLanternScale(distance,game.camera.fov,game.renderer.domElement.clientHeight,tier);
    animateKiteTail(kite,modelTime,w.ms,reduced.matches,distance);
    spool.mesh.visible=session.active();
    if(spool.mesh.visible){
      if(game.player.palmWorld)game.player.palmWorld('R',spoolHand);else spoolHand.copy(palm);
      placeReel(spoolHand,game.player.group.quaternion,session.hold.spoolAngle);spoolHand.copy(spool.mesh.position);
    }else spoolHand.copy(palm);
    string.points[0]=spoolHand.x;string.points[1]=spoolHand.y;string.points[2]=spoolHand.z;
    string.points[3]=palm.x;string.points[4]=palm.y;string.points[5]=palm.z;
    updateKiteString(string.points,6,palm,s.x,s.y,s.z,session.returning()?Math.min(s.L,palm.distanceTo(kite.mesh.position)):s.L,s.tension);
    string.geometry.attributes.position.needsUpdate=true;
    styleKiteString(string.material,NIGHT_U.value,tier,scale);kite.material.opacity=scale;
  }
  // @endframe
  async function start(spot,kiteId){
    if(destroyed||starting||!session.canLaunch())return false;starting=true;const token=++startEpoch;
    closeActivity();closePhone();
    try{
      let entry=cache.get(kiteId);if(!entry){entry=await createKiteMesh(kiteId,tier);if(destroyed){entry.geometry.dispose();entry.material.dispose();entry.map.dispose();return false;}cache.set(kiteId,entry);}
      if(destroyed||token!==startEpoch||game.pState.phoneOpen||!kiteSkyOk(game.weather?.current)||Math.hypot(game.pState.pos.x-spot.x,game.pState.pos.z-spot.z)>spot.r-2||game.pState.mounted||game.photoMode||game.interior?.active)return false;
      kite=entry;table=kiteObstacles(spot.id);
      trees=createKiteTreeObstacles(treeSystem(),spot);
      return session.start(spot,kiteId);
    }finally{starting=false;}
  }
  // @frame
  function frame(dt,time){
    if(destroyed)return;
    if(kite)kite.night.value=NIGHT_U.value;
    if(!qaFrozen){modelTime+=dt;session.update(dt,time,pad.steer||game.input.right,pad.pay-pad.reel||game.input.forward);}
    else if(session.active()||session.returning()){if(session.active())game.player.setHold?.(session.hold);getHand(hand);draw(session.state,session.wind,hand,time,session.active()?1:kite.material.opacity);}
    sfx.setKite(session.active()&&!document.hidden,session.wind.ms,session.state.altitude,session.state.reelSpeed<0?-session.state.reelSpeed:0,isFluteKite(session.kiteId()));
    // Main solves its orbit before the simulation advances the held avatar.
    // Recheck the updated subjects without spending a second angular correction.
    if(session.active()&&session.state.mode==='launch'&&game.isTouch?.()&&game.camera.aspect<1)
      framing.protect(game.camera,session.state.x,session.state.y,session.state.z,
        game.pState.pos.x,game.pState.pos.y,game.pState.pos.z,
        game.pState.pos.x,game.pState.pos.y+1.8,game.pState.pos.z);
    updateRemote();
  }
  // @endframe
  // @frame
  function cameraFrame(camera,mounted,dt){
    if(mounted)return;
    const landscape=game.isTouch?.()&&camera.aspect>=1,cap=landscape?Math.PI/30:Math.PI/12;
    if(session.restoring()||restorePending){
      // qb must be independent of the destination: Three mutates the destination before reading qb.
      restoreTarget.copy(camera.quaternion);
      const angle=restoreLook.angleTo(restoreTarget),step=Math.min(game.isTouch?.()&&camera.aspect<1?Math.PI/30:cap,Math.max(0,dt)*Math.PI*2);
      camera.quaternion.slerpQuaternions(restoreLook,restoreTarget,angle>0?Math.min(1,step/angle):1);
      restoreLook.copy(camera.quaternion);camera.updateMatrixWorld();
      // At low refresh rates the restored orbit can outrun the six-degree aim.
      // Keep the avatar visible by translation while that angular lag drains.
      if(game.isTouch?.()&&camera.aspect<1){
        const p=game.pState.pos;
        framing.protect(camera,p.x,p.y,p.z,p.x,p.y,p.z,p.x,p.y+1.8,p.z);
      }
      if(!session.restoring()&&angle<=step+1e-8)restorePending=false;
      return;
    }
    if(!session.active()&&!session.returning())return;
    const cam=game.cam,s=session.state,ease=1-Math.exp(-dt*5),touch=game.isTouch?.();
    cameraAge+=dt;
    const launch=s.mode==='launch',portrait=touch&&camera.aspect<1,launchPortrait=launch&&portrait,launchDamped=launch&&(portrait||!touch);
    framing.begin(camera,launchDamped);
    // A recent drag still owns normal flight, but launch must fit immediately.
    if(!launchDamped&&performance.now()-game.cam.lastDrag<1500){camera.fov=kiteFov;camera.updateProjectionMatrix();framing.reset(camera);return;}
    cameraSide=kiteCameraSide(s.phi,cameraSide);
    // Simulation phi increases counterclockwise from +X; camera yaw runs clockwise from +Z.
    const axis=Math.atan2(s.x-session.anchor.x,s.z-session.anchor.z)+Math.PI;
    const halfHorizontal=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect);
    const offset=Math.min(.45,halfHorizontal*.55);
    const requested=(portrait?axis:Math.atan2(session.wind.dx,session.wind.dz)+Math.PI)-offset*cameraSide;
    const pitch=.12-.17*Math.max(0,Math.min(1,(s.L-5)/15));let boom=9,yaw=NaN;
    // A clear but very lateral tree detour can push the kite off a portrait screen. Try a
    // shorter boom in the same framing corridor before accepting that wider detour.
    for(let i=0;i<3;i++){
      boom=Math.max(6,fitBoom-i*1.5);
      yaw=kiteCameraYaw(session.anchor.x,session.anchor.z,requested,boom*Math.cos(pitch),trunkNear,s.x,s.z,s.y,game.pState.pos.y+2.2+Math.sin(pitch)*boom,axis,portrait?halfHorizontal*.8:Infinity);
      if(Number.isFinite(yaw))break;
    }
    if(!Number.isFinite(yaw))yaw=kiteCameraYaw(session.anchor.x,session.anchor.z,requested,boom*Math.cos(pitch),trunkNear,s.x,s.z,s.y,camera.position.y);
    const frameCap=launch&&!touch?7.5*Math.PI/180:portrait&&!session.returning()?6*Math.PI/180:cap;
    // Start the orbit gently at launch. A delayed, faster handoff makes its
    // angular error add to the framing spring and saturate the final cap.
    const orbitAge=Math.max(0,cameraAge),orbitEase=launchDamped?ease*(1-(1+5*orbitAge)*Math.exp(-5*orbitAge)):ease;
    cam.dist+=(boom-cam.dist)*orbitEase;cam.pitch+=(pitch-cam.pitch)*orbitEase;
    cam.yaw+=Math.max(-frameCap,Math.min(frameCap,Math.atan2(Math.sin(yaw-cam.yaw),Math.cos(yaw-cam.yaw))*orbitEase));
    head.set(game.pState.pos.x,game.pState.pos.y+2.2,game.pState.pos.z);
    look.set(s.x,s.y,s.z).sub(head).multiplyScalar(.6).add(head);
    camera.lookAt(look);camera.updateMatrixWorld();
    projected.set(s.x,s.y,s.z).project(camera);foot.copy(game.pState.pos).project(camera);
    const fit=Math.max(Math.abs(projected.x)/.74,Math.abs(projected.y)/.74,Math.abs(foot.x)/.74,Math.abs(foot.y)/.74);
    const fitFloor=touch?9:6;
    if(fit>1.01)fitBoom=Math.max(fitFloor,fitBoom-dt*5);
    const target=fit>1&&cam.dist>fitFloor+.05?kiteFov:kiteCameraFov(camera.fov,fit,baseFov);
    kiteFov=Math.min(68,kiteFov+(target-kiteFov)*ease);camera.fov=kiteFov;camera.updateProjectionMatrix();
    // Intersect the angular intervals for the kite and the avatar, in the ACTUAL lens.
    // Do this after FOV and the bottom safe frame, which previously pushed paper off the left.
    const height=game.renderer.domElement.clientHeight,width=height*camera.aspect,edge=1-64/width;
    const footMinY=touch?-.34:-.65,footMinX=touch?-.55:-.74,footMaxX=touch?.40:.74;
    for(let i=0;i<8;i++){
      projected.set(s.x,s.y,s.z).project(camera);foot.copy(game.pState.pos).project(camera);
      const tx=Math.tan(camera.fov*Math.PI/360)*camera.aspect,ty=Math.tan(camera.fov*Math.PI/360);
      let kmin=-edge,kmax=edge,kymin=-.48,kymax=portrait?.56:.82;
      // A single landscape slot: below the stats and right of the top-left controls.
      if(landscape){kmin=.05;kymax=.42;}
      const kiteLoX=Math.atan(kmin*tx)-Math.atan(projected.x*tx),kiteHiX=Math.atan(kmax*tx)-Math.atan(projected.x*tx);
      const footLoX=Math.atan(footMinX*tx)-Math.atan(foot.x*tx),footHiX=Math.atan(footMaxX*tx)-Math.atan(foot.x*tx);
      const loX=Math.max(kiteLoX,footLoX),hiX=Math.min(kiteHiX,footHiX);
      // If the bands cannot both fit, use the kite's safe edge nearest the avatar.
      // Leaving the kite in the middle of its band wastes room and can hide the feet.
      const dx=loX<=hiX?Math.max(loX,Math.min(hiX,0)):Math.max(kiteLoX,Math.min(kiteHiX,Math.max(footLoX,Math.min(footHiX,0))));
      camera.rotateY(dx);camera.updateMatrixWorld();
      projected.set(s.x,s.y,s.z).project(camera);foot.copy(game.pState.pos).project(camera);
      const kiteLoY=Math.atan(projected.y*ty)-Math.atan(kymax*ty),kiteHiY=Math.atan(projected.y*ty)-Math.atan(kymin*ty);
      const footLoY=Math.atan(foot.y*ty)-Math.atan(.65*ty),footHiY=Math.atan(foot.y*ty)-Math.atan(footMinY*ty);
      const loY=Math.max(kiteLoY,footLoY),hiY=Math.min(kiteHiY,footHiY);
      const dy=loY<=hiY?Math.max(loY,Math.min(hiY,0)):Math.max(kiteLoY,Math.min(kiteHiY,Math.max(footLoY,Math.min(footHiY,0))));
      camera.rotateX(dy);camera.updateMatrixWorld();
      if(Math.abs(dx)+Math.abs(dy)<1e-6)break;
    }
    // Launch damping starts at the displayed quaternion and follows the solved
    // safe aim. Projection safety never spends a second rotation correction.
    framing.aim(camera);
    framing.apply(camera,dt,frameCap,launchDamped,
      launchPortrait?s.x:NaN,launchPortrait?s.y:NaN,launchPortrait?s.z:NaN,
      launchPortrait?game.pState.pos.x:NaN,launchPortrait?game.pState.pos.y:NaN,launchPortrait?game.pState.pos.z:NaN,
      launchPortrait?game.pState.pos.x:NaN,launchPortrait?game.pState.pos.y+1.8:NaN,launchPortrait?game.pState.pos.z:NaN);
  }
  // @endframe
  function setRemote(list){
    const p=game.pState.pos;
    const rows=(Array.isArray(list)?list:[]).filter(r=>Number.isFinite(Number(r.x))&&Number.isFinite(Number(r.z))&&Number.isFinite(Number(r.line))&&Math.hypot(Number(r.x)-p.x,Number(r.z)-p.z)<=220)
      .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,cap);
    remoteCount=rows.length;remoteAt=Date.now();
    const c=new THREE.Color();
    for(let i=0;i<remoteCount;i++){
      const r=rows[i],s=remoteData[i];s.x=Number(r.x);s.z=Number(r.z);s.L=Math.max(3,Math.min(60,Number(r.line)));s.waterside=KITE_SPOTS.some(p=>(p.kind==='riverbank'||p.kind==='beach')&&Math.hypot(p.x-s.x,p.z-s.z)<=p.r+8)?1:0;
      c.set(KITE_DESIGNS[r.kite_id]?.remote??GEAR.kites.find(k=>k.id===r.kite_id)?.color??GEAR.kites[0].color);s.color=c.getHex();remoteMesh.setColorAt(i,c);
    }
    remoteMesh.count=remoteCount;if(remoteMesh.instanceColor)remoteMesh.instanceColor.needsUpdate=true;
    remoteString.geometry.setDrawRange(0,remoteCount*62);
    if(remoteCount){game.scene.add(remoteGroup);updateRemote();}else remoteGroup.removeFromParent();
  }
  // @frame
  function updateRemote(){
    if(!remoteCount)return;
    if(Date.now()-remoteAt>12000){remoteCount=0;remoteGroup.removeFromParent();return;}
    const t=game.net?.online?game.net.weatherClock?.()?.now??Date.now():Date.now();
    remoteMaterial.night.value=NIGHT_U.value;styleKiteString(remoteString.material,NIGHT_U.value,tier);let rendered=0;
    for(let i=0;i<remoteCount;i++){
      const s=remoteData[i];if(Math.hypot(s.x-game.pState.pos.x,s.z-game.pState.pos.z)>220)continue;
      kiteWind(t,game.weather?.current,game.dayNight?.hours??12,s.waterside,remoteWind);
      const angle=kiteEquilibrium(remoteWind.ms,0),d=s.L*Math.cos(angle),x=s.x+d*remoteWind.dx,z=s.z+d*remoteWind.dz;
      remoteHand.set(s.x,groundHeightNoDeck(s.x,s.z)+1.18,s.z);
      const y=remoteHand.y+s.L*Math.sin(angle)*.92;remoteAim.copy(remoteHand);
      dummy.position.set(x,y,z);dummy.lookAt(remoteAim);dummy.updateMatrix();remoteMesh.setMatrixAt(rendered,dummy.matrix);remoteTint.set(s.color);remoteMesh.setColorAt(rendered,remoteTint);
      updateKiteString(remoteString.points,rendered*62*3,remoteHand,x,y,z,s.L,Math.min(1,remoteWind.ms/9),true);rendered++;
    }
    remoteMesh.count=rendered;remoteString.geometry.setDrawRange(0,rendered*62);remoteGroup.visible=rendered>0;
    if(remoteMesh.instanceColor)remoteMesh.instanceColor.needsUpdate=true;
    remoteMesh.instanceMatrix.needsUpdate=true;remoteString.geometry.attributes.position.needsUpdate=true;
  }
  // @endframe
  function endFlight(reason){
    sfx.stopLoops();
    startEpoch++;
    if(['destroy','teleport','mount','interior','photo','phone','activity'].includes(reason))restorePending=false;
    return session.endFlight(reason);
  }
  const offs=[on('frame',frame),on('camera',cameraFrame),on('mount',()=>endFlight('mount'))];
  const activity=()=>endFlight('activity'),phone=()=>endFlight('phone');document.addEventListener('hp3d:activity-open',activity);document.addEventListener('hp3d:phone-open',phone);
  // Indoor rendering returns before gamehooks.frame/pose. Observe its existing body flags as well.
  const sceneChanged=()=>{if(document.body.classList.contains('interiorInside')||document.body.classList.contains('homeInside'))endFlight('interior');};
  const sceneObserver=new MutationObserver(sceneChanged);sceneObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
  const key=e=>{
    if(!session.active())return;
    if(e.code==='KeyE'||e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();session.endFlight(e.key==='Escape'?'escape':'key');
    }
  };
  const releaseTouch=()=>{if(session.active()&&game.isTouch?.())game.releaseKeys?.();};
  window.addEventListener('pointerup',releaseTouch);window.addEventListener('pointercancel',releaseTouch);
  window.addEventListener('keydown',key,true);
  function destroy(){
    if(destroyed)return;destroyed=true;startEpoch++;session.destroy();sfx.destroy();clearKiteNotice();for(const off of offs)off();
    window.removeEventListener('pointerup',releaseTouch);window.removeEventListener('pointercancel',releaseTouch);
    window.removeEventListener('keydown',key,true);document.removeEventListener('hp3d:activity-open',activity);document.removeEventListener('hp3d:phone-open',phone);
    sceneObserver.disconnect();
    for(const k of cache.values()){k.geometry.dispose();k.material.dispose();k.map.dispose();}cache.clear();
    spool.dispose();string.geometry.dispose();string.material.dispose();remoteGroup.removeFromParent();remoteGeometry.geometry.dispose();remoteMaterial.material.dispose();remoteString.geometry.dispose();remoteString.material.dispose();remoteMesh.dispose();
    if(qaAllowed()&&globalThis.__hp?.kite?.session===session)delete globalThis.__hp.kite;
  }
  const api={start,setRemote,endFlight,active:session.active,canLaunch:session.canLaunch,destroy};
  if(qaAllowed()&&globalThis.__hp){
    // Local-only diagnostics: no public host can set wind, freeze or advance the simulation.
    globalThis.__hp.kite={...api,session,group,remoteGroup,string,hand,spool,footprints,frame,cameraFrame,pad,
      setWind(ms){qaWind=ms==null?null:Math.max(0,Math.min(15,Number(ms)));},
      freeze(value){qaFrozen=!!value;},
      advance(seconds){for(let t=0;t<seconds;t+=1/60){modelTime+=1/60;session.update(1/60,modelTime,pad.steer||game.input.right,pad.pay-pad.reel||game.input.forward);cameraFrame(game.camera,null,1/60);}},
      get lantern(){return kite?.night.value;},get mesh(){return kite?.mesh;}};
  }
  return api;
}
