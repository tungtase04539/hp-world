import * as THREE from 'three';
import { FOOD_PROFILES, buildFoodServing, foodError } from './servings.js';
import { buildKitchenLine, buildStationDressing, checkFoodBudget } from './kitchen_line.js';
import { buildRieuSurface, buildSteam, rampState } from './stages.js';
import { stationCamera } from './camera.js';
import { createFoodHud } from './hud.js';

const capacities=Object.freeze({T3:5,T2:4,T2M:3,T1:2,T0:1});
const emptyStats=()=>({calls:0,triangles:0,textureBytes:0,particles:0,lights:0});
const sum=items=>items.filter(Boolean).reduce((a,b)=>{for(const k of Object.keys(a))a[k]+=b.stats[k]||0;return a;},emptyStats());
const usage=v=>({calls:Number.isFinite(v?.calls)?v.calls:0,triangles:Number.isFinite(v?.triangles)?v.triangles:0});

function createFoodSound(sfx) {
  // A supplied port is mount-owned: hosts must provide a dedicated instance.
  let port=sfx,pending=null,loading=false,failed=false,dead=false;
  function play(id){
    if(dead||failed||typeof id!=='string'||!id)return;
    if(port){try{port.play?.(id);}catch{}return;}
    pending=id;if(loading)return;loading=true;
    import('../../audio/job_sfx.js').then(({createJobSfx})=>{
      if(dead)return;port=createJobSfx();const newest=pending;pending=null;play(newest);
    }).catch(()=>{pending=null;failed=true;});
  }
  return {play,dispose(){if(dead)return;dead=true;pending=null;try{port?.stopAll?.();}catch{}}};
}

export function createFoodPresentation(input) {
  const {root,scene,camera,renderer,look,profile,kit,clock,onAction,feedback}=input||{};
  const sound=createFoodSound(input?.sfx);
  let hud,object;
  try {
  if(!root||!scene?.add||!camera?.isPerspectiveCamera||!renderer||!FOOD_PROFILES.includes(profile)||look?.version!==1||!look.jobs||!look.stations||!look.frame||!look.budgets||!Array.isArray(look.foods)||!Array.isArray(look.states?.order)||typeof clock?.now!=='function'){sound.dispose();return foodError('food_presentation_ports_required');}
  hud=createFoodHud({root,look,profile,kit,clock,onAction,feedback:beat=>{
    sound.play(beat.sfx);try{feedback?.(beat);}catch{}
  }});if(!hud.ok){sound.dispose();return hud;}
  // Capture each unit only when first written. Equality with the last write is
  // a temporary lease: another owner may save our value and later return it.
  const original={position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),fov:0,aspect:0,view:null};
  const originalView={},lastWrite={position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),fov:0,aspect:0,view:{}};
  let wrotePose=false,wroteFov=false,wroteView=false,externalAspect,hasExternalAspect=false;
  const fitKey={fov:NaN,x:NaN,y:NaN,w:NaN,h:NaN,width:NaN,height:NaN};
  let fitView=false,fitFov=false;
  object=new THREE.Group();object.name='food-presentation';scene.add(object);
  // Host may supply exact room/actor usage. Otherwise the already rendered host
  // frame is conservatively treated as static and the D3 actor reserve remains.
  const baseline=scene.userData.foodRoomBudget;
  const base=usage(baseline?.base||renderer.info?.render),actors=usage(baseline?.actors);
  let dead=false,stationId=null,anchor={x:0,y:0,z:0,yaw:0},parts={},lastNow=-Infinity,transition=null;
  let nextHandle=0,lastBudget=checkFoodBudget({look,profile,delta:emptyStats(),base,actors});
  const servings=new Map();
  let foodState='plated',servedAt=null,steamExpired=false;
  function budget(candidate=parts,list=[...servings.values()]){return checkFoodBudget({look,profile,delta:sum([...Object.values(candidate),...list]),base,actors});}
  function commitParts(candidate){
    const verdict=budget(candidate);if(!verdict.ok){for(const p of Object.values(candidate))if(!Object.values(parts).includes(p))p.dispose();lastBudget=verdict;return false;}
    for(const p of Object.values(parts))if(!Object.values(candidate).includes(p))p.dispose();
    parts=candidate;for(const p of Object.values(parts))if(p.object.parent!==object)object.add(p.object);lastBudget=verdict;return true;
  }
  function poseServing(s,index){
    const station=look.stations[stationId]||look.stations[hud.state.stationId];
    const span=station?.workRect[0]||1.2;
    const x=(index-(servings.size-1)/2)*Math.min(0.28,span/Math.max(1,servings.size));
    const lift=parts.dressing?.surfaceOffset??0.006;
    s.object.position.set(anchor.x+Math.cos(anchor.yaw)*x,anchor.y+(station?.surfaceH||0.85)+lift,anchor.z-Math.sin(anchor.yaw)*x);s.object.rotation.y=anchor.yaw;
  }
  function steamFor(list=[...servings.values()],nowMs=clock.now()){
    const hot=list.filter(s=>s.hot&&foodState!=='eaten'&&foodState!=='raw'&&foodState!=='prepped'&&!(foodState==='served'&&servedAt!==null&&nowMs-servedAt>=20000)),steam=buildSteam({profile,look,count:hot.length,reducedMotion:hud.state.accessibility.reducedMotion});
    steam.setSources(hot.map(s=>({x:s.object.position.x,y:s.object.position.y+0.07,z:s.object.position.z})));return steam;
  }
  function refreshSteam(nowMs){const candidate={...parts,steam:steamFor([...servings.values()],nowMs)};return commitParts(candidate);}
  function sceneState(){
    const detail=hud.state.detail[stationId]||{},next=look.states.order.includes(detail.state)?detail.state:'plated';
    if(next!==foodState){foodState=next;servedAt=next==='served'?clock.now():null;steamExpired=false;}
    const ramp=rampState({ramp:detail.ramp,progress:detail.progress,look});
    const sideColours=Array.isArray(detail.sides)&&detail.sides.length===2?detail.sides.map(progress=>rampState({ramp:'GRILL',progress,look}).colour):undefined;
    for(const s of servings.values())s.setState({state:foodState,colour:ramp.ok?ramp.colour:undefined,sideColours});
  }
  function cameraPlan(){
    if(!stationId||!hud.layout)return;
    const work=hud.layout.work,plan=stationCamera({station:look.stations[stationId],anchor,aspect:work.w/work.h,reducedMotion:hud.state.accessibility.reducedMotion});
    if(!plan.ok)return;
    const destination=new THREE.Vector3().fromArray(plan.position),target=new THREE.Vector3().fromArray(plan.target);
    const rotation=new THREE.Matrix4().lookAt(destination,target,camera.up);
    transition={fromPosition:camera.position.clone(),fromQuaternion:camera.quaternion.clone(),destination,quaternion:new THREE.Quaternion().setFromRotationMatrix(rotation),plan,started:clock.now(),workWidth:work.w,workHeight:work.h,settled:false};
  }
  function ownsPose(){return !wrotePose||(camera.position.equals(lastWrite.position)&&camera.quaternion.equals(lastWrite.quaternion));}
  function ownsFov(){return !wroteFov||camera.fov===lastWrite.fov;}
  function copyView(to,from){
    to.enabled=from.enabled;to.fullWidth=from.fullWidth;to.fullHeight=from.fullHeight;to.offsetX=from.offsetX;to.offsetY=from.offsetY;to.width=from.width;to.height=from.height;return to;
  }
  function ownsView(){
    const v=camera.view,last=lastWrite.view;
    return !wroteView||!!v&&v.enabled===last.enabled&&v.fullWidth===last.fullWidth&&v.fullHeight===last.fullHeight&&v.offsetX===last.offsetX&&v.offsetY===last.offsetY&&v.width===last.width&&v.height===last.height;
  }
  function observeAspect(){
    // setViewOffset itself writes aspect. A host resize is a refit signal,
    // rather than loss of the view lease; retain the host's latest value.
    if(wroteView&&camera.aspect!==lastWrite.aspect){externalAspect=camera.aspect;hasExternalAspect=true;return true;}
    return false;
  }
  function fitCamera(){
    if(!transition||!hud.layout)return;
    const b=root.getBoundingClientRect(),work=hud.layout.work,fov=transition.plan.fit.fovV;
    if(fitKey.fov!==fov||fitKey.x!==work.x||fitKey.y!==work.y||fitKey.w!==work.w||fitKey.h!==work.h||fitKey.width!==b.width||fitKey.height!==b.height){
      fitKey.fov=fov;fitKey.x=work.x;fitKey.y=work.y;fitKey.w=work.w;fitKey.h=work.h;fitKey.width=b.width;fitKey.height=b.height;
      fitView=true;fitFov=true;
    }
    const viewOwned=ownsView();if(viewOwned&&observeAspect())fitView=true;
    let changedFov=false;
    if(fitFov&&ownsFov()){
      if(!wroteFov)original.fov=camera.fov;
      camera.fov=fov;lastWrite.fov=camera.fov;wroteFov=true;fitFov=false;changedFov=true;
    }
    // An expanded asymmetric frustum maps the fit to the T-WORK rectangle in
    // the host's existing full-size render, without scissor or another pass.
    if(fitView&&viewOwned){
      if(!wroteView){original.view=camera.view?copyView(originalView,camera.view):null;original.aspect=camera.aspect;}
      camera.setViewOffset(work.w,work.h,-work.x,-work.y,b.width,b.height);
      copyView(lastWrite.view,camera.view);
      lastWrite.aspect=camera.aspect;wroteView=true;fitView=false;
    }else if(changedFov)camera.updateProjectionMatrix();
  }
  function updateCamera(nowMs){
    if(!transition)return;
    fitCamera();if(transition.settled)return;
    const t=transition.plan.transition.durationMs===0?1:Math.max(0,Math.min(1,(nowMs-transition.started)/transition.plan.transition.durationMs));
    if(!ownsPose()){if(t>=1)transition.settled=true;return;}
    if(!wrotePose){original.position.copy(camera.position);original.quaternion.copy(camera.quaternion);}
    // Invert x of D5's cubic-bezier(.45,0,.2,1), then evaluate its y.
    let lo=0,hi=1,u=t;for(let i=0;i<12;i++){u=(lo+hi)/2;const x=3*(1-u)*(1-u)*u*0.45+3*(1-u)*u*u*0.2+u*u*u;if(x<t)lo=u;else hi=u;}
    const e=t===0?0:t===1?1:3*(1-u)*u*u+u*u*u;
    if(t>=1){camera.position.copy(transition.destination);camera.quaternion.copy(transition.quaternion);transition.settled=true;}
    else {camera.position.copy(transition.fromPosition).lerp(transition.destination,e);camera.quaternion.copy(transition.fromQuaternion).slerp(transition.quaternion,e);}
    lastWrite.position.copy(camera.position);lastWrite.quaternion.copy(camera.quaternion);wrotePose=true;camera.updateMatrixWorld();
  }
  function setStation(id,nextAnchor={}){
    if(dead||!Object.hasOwn(look.stations,id))return foodError('unknown_station');
    const a={x:nextAnchor.x??0,y:nextAnchor.y??0,z:nextAnchor.z??0,yaw:nextAnchor.yaw??0};if(!Object.values(a).every(Number.isFinite))return foodError('invalid_anchor');
    const station=look.stations[id],candidate={};
    if(station.module==='bep_line'){
      const segment=look.bepLine.segments.find(s=>s.id===id),cx=(segment.x[0]+segment.x[1])/2,cz=look.bepLine.dims.d/2;
      candidate.line=buildKitchenLine({profile,anchor:{x:a.x-Math.cos(a.yaw)*cx-Math.sin(a.yaw)*cz,y:a.y,z:a.z+Math.sin(a.yaw)*cx-Math.cos(a.yaw)*cz,yaw:a.yaw}});
    }else candidate.dressing=buildStationDressing({stationId:id,lookTable:look,profile,anchor:a});
    if(id==='noi_rieu'){
      candidate.rieu=buildRieuSurface({look,profile,canvasFactory:(w,h)=>{const c=root.ownerDocument.createElement('canvas');c.width=w;c.height=h;return c;},reducedMotion:hud.state.accessibility.reducedMotion});
      candidate.rieu.object.position.set(a.x,a.y+station.surfaceH+0.002,a.z);candidate.rieu.object.rotation.y=a.yaw;
      candidate.rieu.setStage(hud.state.stageId||'duc',clock.now(),hud.state.accessibility.reducedMotion);candidate.rieu.update(clock.now());
    }
    if(parts.steam)candidate.steam=parts.steam;
    if(!commitParts(candidate))return foodError('food_budget_exceeded');
    stationId=id;anchor=a;let index=0;for(const s of servings.values())poseServing(s,index++);sceneState();refreshSteam();cameraPlan();return {ok:true};
  }
  return {ok:true,object,maxLiveServings:capacities[profile],
    setStation,
    setOrders:orders=>{if(!dead)hud.setOrders(orders);},
    setState(model){
      if(dead)return;const wasReduced=hud.state.accessibility.reducedMotion,wasLeft=hud.state.accessibility.leftHanded;
      hud.setState(model);parts.rieu?.setStage(hud.state.stageId,clock.now(),hud.state.accessibility.reducedMotion);sceneState();refreshSteam();
      if(wasReduced!==hud.state.accessibility.reducedMotion){cameraPlan();}else if(wasLeft!==hud.state.accessibility.leftHanded)cameraPlan();
    },
    addServing(foodId,lookName){
      if(dead)return foodError('disposed');if(servings.size>=capacities[profile])return foodError('live_serving_limit');
      const serving=buildFoodServing({foodId,look:lookName,lookTable:look,profile});if(!serving.ok)return serving;
      const list=[...servings.values(),serving],candidateSteam=steamFor(list),candidate={...parts,steam:candidateSteam},verdict=budget(candidate,list);
      if(!verdict.ok){serving.dispose();candidateSteam.dispose();lastBudget=verdict;return foodError('food_budget_exceeded');}
      const handle=Object.freeze({id:++nextHandle});servings.set(handle,serving);object.add(serving.object);
      sceneState();
      let index=0;for(const s of servings.values())poseServing(s,index++);
      candidateSteam.setSources([...servings.values()].filter(s=>s.hot).map(s=>({x:s.object.position.x,y:s.object.position.y+0.07,z:s.object.position.z})));
      commitParts(candidate);return handle;
    },
    removeServing(handle){if(dead||!servings.has(handle))return false;servings.get(handle).dispose();servings.delete(handle);let index=0;for(const s of servings.values())poseServing(s,index++);refreshSteam();return true;},
    update(nowMs){
      if(dead||!Number.isFinite(nowMs)||nowMs<lastNow)return;lastNow=nowMs;
      hud.update(nowMs);
      // Resize and setState may replace the layout between updates. Only its
      // numeric work size affects D5's distance, never the layout's identity.
      if(transition&&hud.layout&&(transition.workWidth!==hud.layout.work.w||transition.workHeight!==hud.layout.work.h))cameraPlan();
      updateCamera(nowMs);parts.rieu?.update(nowMs);parts.steam?.update(nowMs);
      if(foodState==='served'&&servedAt!==null&&nowMs-servedAt>=20000&&!steamExpired){steamExpired=true;refreshSteam(nowMs);}
    },
    get budget(){return budget();},get state(){return hud.state;},get layout(){return hud.layout;},get liveCount(){return servings.size;},get lastBudget(){return lastBudget;},
    dispose(){
      if(dead)return;dead=true;sound.dispose();hud.dispose();
      for(const s of servings.values())s.dispose();servings.clear();for(const p of Object.values(parts))p.dispose();parts={};object.removeFromParent();object.clear();
      let projectionRestored=false;
      if(wroteView&&ownsView()){
        observeAspect();camera.view=original.view?{...original.view}:null;camera.aspect=hasExternalAspect?externalAspect:original.aspect;projectionRestored=true;
      }
      if(wroteFov&&ownsFov()){camera.fov=original.fov;projectionRestored=true;}
      if(projectionRestored)camera.updateProjectionMatrix();
      if(wrotePose&&ownsPose()){camera.position.copy(original.position);camera.quaternion.copy(original.quaternion);camera.updateMatrixWorld();}
    }
  };
  } catch(error) {
    sound.dispose();try{hud?.dispose();}catch{}object?.removeFromParent();object?.clear();throw error;
  }
}
