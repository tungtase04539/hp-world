import * as THREE from 'three';
import {on,addPose} from '../gamehooks.js';
import {footprintIndex} from '../footprints.js';
import {trunkNear} from '../trees.js';
import {groundHeightNoDeck} from '../terrain.js';
import {NIGHT_U} from '../daynight.js';
import {qaAllowed} from '../qagate.js';
import {closePhone} from '../phone/registry.js';
import {closeActivity} from '../ui3/activity-overlay.js';
import {kiteSkyOk,kiteWind,kiteEquilibrium} from '../shared/kite.js';
import {KITE_SPOTS} from '../shared/kite_spots.js';
import {kiteObstacles,kiteObstacleAt} from './kite_obst.js';
import {createKiteSession,kiteHand} from './kite_session.js';
import {createKiteMesh,kiteGeometry,kiteMaterial,animateKiteTail,createKiteString,updateKiteString} from './kite_mesh.js';
import {createKiteHud} from './kite_hud.js';
import {kiteCameraYaw} from './kite_camera.js';

const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
const notices={weather:['Trời đổi, thu diều','Weather changed · packing kite'],landed:['Diều đã hạ · gỡ diều','Kite landed · gathering line'],tangled:['Vướng rồi · gỡ diều','Tangled · gathering the kite'],cooldown:['Đợi 5 giây rồi thả lại','Wait 5 seconds before relaunching'],lease:['Mất kết nối · thu diều','Connection lost · packing kite']};
function stylesheet(){
  if(document.getElementById('kite-hud-css'))return;
  const link=document.createElement('link');link.id='kite-hud-css';link.rel='stylesheet';link.href=new URL('../../css/ui3/kite-hud.css',import.meta.url).href;document.head.append(link);
}
export async function createKiteWorld(game,options={}){
  stylesheet();
  const tier=game.tier??0,footprints=footprintIndex(game.world),cache=new Map(),group=new THREE.Group();group.name='hobby_kite';
  const string=createKiteString(),hand=new THREE.Vector3(),look=new THREE.Vector3(),head=new THREE.Vector3(),projected=new THREE.Vector3(),foot=new THREE.Vector3();
  const pad={steer:0,pay:0,reel:0},reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let kite=null,hud=null,table=null,unpose=null,destroyed=false,starting=false,qaWind=null,qaFrozen=false;
  let startEpoch=0,cameraAge=0,modelTime=0,baseFov=game.camera.fov,kiteFov=baseFov;
  const cap=[2,4,6,8][Math.max(0,Math.min(3,tier))],remoteData=Array.from({length:cap},()=>({x:0,z:0,L:5,waterside:0,color:0xe45b3e}));
  const remoteGroup=new THREE.Group();remoteGroup.name='hobby_remote_kites';
  const remoteGeometry=kiteGeometry('life2_kite_phuong',tier,true),remoteMaterial=kiteMaterial(null),remoteMesh=new THREE.InstancedMesh(remoteGeometry.geometry,remoteMaterial.material,cap);
  remoteMesh.name='kite_remote_sails';remoteMesh.count=0;remoteMesh.frustumCulled=false;
  const remoteString=createKiteString(cap*62,true),dummy=new THREE.Object3D(),remoteWind={ms:0,dx:1,dz:.3},remoteHand=new THREE.Vector3(),remoteAim=new THREE.Vector3(),remoteTint=new THREE.Color();
  remoteString.geometry.setDrawRange(0,0);remoteGroup.add(remoteMesh,remoteString.line);
  let remoteCount=0,remoteAt=0;
  const io={
    handVector:hand,
    hand:getHand,ground:groundHeightNoDeck,obstacle,
    show(id){group.clear();group.add(kite.mesh,string.line);group.visible=true;game.scene.add(group);cameraAge=0;modelTime=0;baseFov=game.camera.fov;kiteFov=baseFov;},
    hide(){group.visible=false;group.removeFromParent();},
    ended(){game.camera.fov=baseFov;game.camera.updateProjectionMatrix();if(!options.linked)setRemote([]);},
    showHud(spot){hud=createKiteHud(spot,()=>session.endFlight('button'),pad);},
    removeHud(){hud?.remove();hud=null;pad.steer=0;pad.pay=0;pad.reel=0;},
    updateHud,draw,
    addPose(fn){unpose=addPose(fn);},releasePose(){unpose?.();unpose=null;},
    message(reason){const text=notices[reason];if(text)game.ui.toast(tr(text[0],text[1]));},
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
    let top=Math.max(h>0?ground+h:-Infinity,roof>=0?roof:-Infinity);
    if(trunkNear(x,z,3.5))top=Math.max(top,ground+9);
    return top;
  }
  // @endframe
  // @frame
  function updateHud(s,w,dt,steer,line){hud?.update(s,w,dt,steer,line);}
  // @endframe
  // @frame
  function draw(s,w,palm,time,scale){
    if(!kite)return;
    kite.mesh.position.set(s.x,s.y,s.z);kite.mesh.lookAt(palm);
    kite.mesh.rotateZ(Math.sin(modelTime*1.4)*.045*(reduced.matches?.3:1));
    kite.mesh.scale.setScalar(Math.max(.03,scale));kite.night.value=NIGHT_U.value;
    animateKiteTail(kite,modelTime,w.ms,reduced.matches);
    updateKiteString(string.points,0,palm,s.x,s.y,s.z,s.L,s.tension);
    string.geometry.attributes.position.needsUpdate=true;
    string.material.opacity=scale*.84;kite.material.opacity=scale;
  }
  // @endframe
  async function start(spot,kiteId){
    if(destroyed||starting||!session.canLaunch())return false;starting=true;const token=++startEpoch;
    closeActivity();closePhone();
    try{
      let entry=cache.get(kiteId);if(!entry){entry=await createKiteMesh(kiteId,tier);if(destroyed){entry.geometry.dispose();entry.material.dispose();entry.map.dispose();return false;}cache.set(kiteId,entry);}
      if(destroyed||token!==startEpoch||game.pState.phoneOpen||!kiteSkyOk(game.weather?.current)||Math.hypot(game.pState.pos.x-spot.x,game.pState.pos.z-spot.z)>spot.r-2||game.pState.mounted||game.photoMode||game.interior?.active)return false;
      kite=entry;table=kiteObstacles(spot.id);
      return session.start(spot,kiteId);
    }finally{starting=false;}
  }
  // @frame
  function frame(dt,time){
    if(destroyed)return;
    if(kite)kite.night.value=NIGHT_U.value;
    if(!qaFrozen){modelTime+=dt;session.update(dt,time,pad.steer||game.input.right,pad.pay-pad.reel||game.input.forward);}
    else if(session.active()||session.returning()){getHand(hand);draw(session.state,session.wind,hand,time,session.active()?1:kite.material.opacity);}
    updateRemote();
  }
  // @endframe
  // @frame
  function cameraFrame(camera,mounted,dt){
    if(!session.active()||mounted)return;
    cameraAge+=dt;
    if(performance.now()-game.cam.lastDrag<1500){camera.fov=kiteFov;camera.updateProjectionMatrix();return;}
    const cam=game.cam,s=session.state,ease=1-Math.exp(-dt*5);
    cam.dist+=(9-cam.dist)*ease;cam.pitch+=(.12-cam.pitch)*ease;
    const yaw=kiteCameraYaw(session.anchor.x,session.anchor.z,Math.atan2(s.x-session.anchor.x,s.z-session.anchor.z)+Math.PI,9*Math.cos(.12),trunkNear);
    cam.yaw+=Math.atan2(Math.sin(yaw-cam.yaw),Math.cos(yaw-cam.yaw))*ease;
    head.set(game.pState.pos.x,game.pState.pos.y+2.2,game.pState.pos.z);
    look.set(s.x,s.y,s.z).sub(head).multiplyScalar(.45).add(head);
    camera.lookAt(look);camera.updateMatrixWorld();
    // A fixed 45% aim alone crops the avatar at 30–60 m of line. Fit both endpoints vertically,
    // including portrait's narrow horizontal field, while keeping the specified 9 m boom.
    projected.set(s.x,s.y,s.z).project(camera);
    foot.set(game.pState.pos.x,game.pState.pos.y+.05,game.pState.pos.z).project(camera);
    const fit=Math.max(Math.abs(projected.x),Math.abs(projected.y),Math.abs(foot.x),Math.abs(foot.y))/.74;
    const target=Math.max(baseFov,Math.min(100,2*Math.atan(Math.tan(camera.fov*Math.PI/360)*fit)*180/Math.PI));
    kiteFov+=(target-kiteFov)*ease;camera.fov=kiteFov;camera.updateProjectionMatrix();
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
      s.color=r.kite_id==='life2_kite_song'?0x42aab2:r.kite_id==='life2_kite_sao'?0xf3bc55:0xe45b3e;c.set(s.color);remoteMesh.setColorAt(i,c);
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
    remoteMaterial.night.value=NIGHT_U.value;let rendered=0;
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
  function endFlight(reason){startEpoch++;return session.endFlight(reason);}
  const offs=[on('frame',frame),on('camera',cameraFrame),on('mount',vehicle=>{if(vehicle)endFlight('mount');})];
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
    if(destroyed)return;destroyed=true;startEpoch++;session.destroy();for(const off of offs)off();
    window.removeEventListener('pointerup',releaseTouch);window.removeEventListener('pointercancel',releaseTouch);
    window.removeEventListener('keydown',key,true);document.removeEventListener('hp3d:activity-open',activity);document.removeEventListener('hp3d:phone-open',phone);
    sceneObserver.disconnect();
    for(const k of cache.values()){k.geometry.dispose();k.material.dispose();k.map.dispose();}cache.clear();
    string.geometry.dispose();string.material.dispose();remoteGroup.removeFromParent();remoteGeometry.geometry.dispose();remoteMaterial.material.dispose();remoteString.geometry.dispose();remoteString.material.dispose();remoteMesh.dispose();
    if(qaAllowed()&&globalThis.__hp?.kite?.session===session)delete globalThis.__hp.kite;
  }
  const api={start,setRemote,endFlight,active:session.active,canLaunch:session.canLaunch,destroy};
  if(qaAllowed()&&globalThis.__hp){
    // Local-only diagnostics: no public host can set wind, freeze or advance the simulation.
    globalThis.__hp.kite={...api,session,group,remoteGroup,string,hand,footprints,frame,cameraFrame,pad,
      setWind(ms){qaWind=ms==null?null:Math.max(0,Math.min(15,Number(ms)));},
      freeze(value){qaFrozen=!!value;},
      advance(seconds){for(let t=0;t<seconds;t+=1/60){modelTime+=1/60;session.update(1/60,modelTime,pad.steer||game.input.right,pad.pay-pad.reel||game.input.forward);cameraFrame(game.camera,null,1/60);}},
      get lantern(){return kite?.night.value;},get mesh(){return kite?.mesh;}};
  }
  return api;
}
