// Flight lifetime independent of DOM/Three: all world effects go through the small io port.
import {kiteWind,kiteSkyOk} from '../shared/kite.js';
import {createKiteState,launchKite,stepKite,kitePosition,resolveKite} from './kite_sim.js';
import {createKitePose,updateKitePose} from './kite_pose.js';
export function createKiteSession(game,io,{linked=false,memory={best:0,flights:0,lastKite:null},featObserver=null}={}){
  const hold=createKitePose(),state=createKiteState(),wind={ms:0,dx:1,dz:.3},hand=io.handVector||{x:0,y:0,z:0};
  const applyHold=()=>{hold.grip=game.player.n1Status?.()?.lod==='full'?0:.9;game.player.setHold?.(hold);}; // GESTURE1: same full-body fist-morph workaround as drum/chalk.
  const anchor={x:0,y:0,z:0,yaw:0,sit:false},camera={yaw:0,pitch:0,dist:0};
  const returnFrom={x:0,y:0,z:0},restoreFrom={yaw:0,pitch:0,dist:0};
  const lastPosition={x:0,z:0};
  let launchBack=0,spot=null,kiteId=null,flying=false,returning=false,restoring=false,returnAge=0,returnSeconds=1,holdSeconds=0,restoreAge=0,restoreSeconds=1.2,fadeReturn=false,cooldown=0;
  let leaseSent=false,stopSent=false,leasePending=null,epoch=0,timer=null,awarded=false,disposed=false;
  const now=()=>game.net?.online?game.net.weatherClock?.()?.now??Date.now():Date.now();
  const progress=()=>game.life2?.progress?.('kite')||memory;
  function saveProgress(){
    const old=progress();memory.best=Math.max(Number(old.best)||0,state.best);memory.flights=(Number(old.flights)||0)+1;memory.lastKite=kiteId;
    game.life2?.recordProgress?.('kite',{best:Math.round(memory.best*10)/10,flights:memory.flights,lastKite:kiteId});
  }
  function stopLease(){
    if(!leaseSent||stopSent)return;
    stopSent=true;
    return game.net?.life2?.({action:'kite_stop',item:'',requestId:crypto.randomUUID()}).catch(()=>{});
  }
  function endFlight(reason='stop'){
    const immediate=reason==='destroy'||reason==='teleport'||reason==='mount'||reason==='interior'||reason==='photo'||reason==='phone'||reason==='activity';
    if(!flying){if((returning||restoring)&&immediate){returning=false;restoring=false;io.cancelCamera?.();restoreCamera(1);io.hide();}return false;}
    flying=false;epoch++;clearInterval(timer);timer=null;
    try{featObserver?.end?.(reason);}catch{}
    saveProgress();game.pState.yaw=anchor.yaw;game.player.setHold?.(null);game.releaseKeys?.();io.releasePose?.();
    io.removeHud();io.ended?.(reason);returnFrom.x=state.x;returnFrom.y=state.y;returnFrom.z=state.z;
    returnSeconds=reason==='tangled'||reason==='landed'?2:1;returnAge=0;returning=true;holdSeconds=reason==='tangled'?.8:0;
    cooldown=Date.now()+(returnSeconds===2?5000:0);fadeReturn=!!io.reducedMotion?.();if(fadeReturn)returnSeconds=.15;
    // Serialize stop behind a pending renewal, so a late HTTP response cannot resurrect the lease.
    if(leasePending)leasePending.then(stopLease,stopLease);else stopLease();
    if(immediate){
      returning=false;io.cancelCamera?.();restoreCamera(1);io.hide();
    }
    return true;
  }
  // @frame
  function restoreCamera(t){
    if(t>=1){game.cam.yaw=camera.yaw;game.cam.pitch=camera.pitch;game.cam.dist=camera.dist;}
    else{
      game.cam.yaw=restoreFrom.yaw+Math.atan2(Math.sin(camera.yaw-restoreFrom.yaw),Math.cos(camera.yaw-restoreFrom.yaw))*t;
      game.cam.pitch=restoreFrom.pitch+(camera.pitch-restoreFrom.pitch)*t;game.cam.dist=restoreFrom.dist+(camera.dist-restoreFrom.dist)*t;
    }
    io.restoreCamera?.(t);
  }
  // @endframe
  async function poll(){
    if(!flying||!game.net?.online||leasePending)return;
    const token=epoch;leaseSent=true;
    leasePending=Promise.resolve(game.net.life2({action:'kite',item:spot.id,kiteId,line:Math.round(state.L),requestId:crypto.randomUUID()}));
    try{
      const r=await leasePending;
      if(token!==epoch)return;
      if(!r?.ok){io.message('lease',r?.error);endFlight('lease');return;}
      if(!linked){
        const remote=await game.net.life2();
        if(token===epoch&&remote?.ok){
          if(featObserver?.setRemote)featObserver.setRemote(remote.data?.nearbyKites||[]);
          else io.setRemote?.(remote.data?.nearbyKites||[]);
        }
      }
    }catch{if(token===epoch){io.message('lease');endFlight('lease');}}
    finally{leasePending=null;}
  }
  // @frame
  function check(){
    if(!flying&&!returning&&!restoring)return null;
    const p=game.pState;
    const jumped=Math.hypot(p.pos.x-lastPosition.x,p.pos.z-lastPosition.z)>3;
    lastPosition.x=p.pos.x;lastPosition.z=p.pos.z;
    if(p.mounted)return 'mount';
    if(p.phoneOpen||io.phoneOpen?.())return 'phone';
    if(game.photoMode)return 'photo';
    if(game.interior?.active||game.home?.active||io.inHome?.())return 'interior';
    if(io.overlayOpen?.())return 'activity';
    if(jumped)return 'teleport';
    if(Math.hypot(p.pos.x-anchor.x,p.pos.z-anchor.z)>1.5)return 'relocation';
    if(!kiteSkyOk(game.weather?.current))return 'weather';
    return null;
  }
  // @endframe
  // @frame
  function pose(){
    if(!flying)return null;
    const reason=check();if(reason){if(reason==='weather')io.message('weather');endFlight(reason);return null;}
    return anchor;
  }
  // @endframe
  function start(nextSpot,id){
    if(disposed||flying||returning||restoring||leasePending)return false;
    if(Date.now()<cooldown){io.message('cooldown');return false;}
    spot=nextSpot;kiteId=id;anchor.x=game.pState.pos.x;anchor.y=game.pState.pos.y;anchor.z=game.pState.pos.z;
    lastPosition.x=anchor.x;lastPosition.z=anchor.z;
    camera.yaw=game.cam.yaw;camera.pitch=game.cam.pitch;camera.dist=game.cam.dist;
    kiteWind(now(),game.weather?.current,game.dayNight?.hours??12,spot.kind==='riverbank'||spot.kind==='beach',wind);io.adjustWind?.(wind);
    anchor.yaw=game.pState.yaw??game.player.group?.rotation.y??0;game.releaseKeys?.();
    launchKite(state);launchBack=0;hold.time=0;hold.spoolAngle=0;applyHold();io.hand(hand);kitePosition(state,wind,hand);
    flying=true;epoch++;leaseSent=false;stopSent=false;awarded=false;io.show(id);io.addPose?.(pose);io.showHud(spot,id);
    state.altitude=state.y-io.ground(state.x,state.z);state.best=state.altitude;io.draw(state,wind,hand,0,1);io.updateHud(state,wind,1,0,0);
    if(game.net?.online){void poll();timer=setInterval(poll,3500);timer.unref?.();}
    try{featObserver?.begin?.(spot.id,kiteId);}catch{}
    return true;
  }
  function award(){
    awarded=true;io.experience?.(spot.id);game.resident?.signal('life:activity');
  }
  // @frame
  function update(dt,time,steer=0,lineInput=0){
    dt=Math.max(0,Math.min(.05,dt));
    if(returning||restoring){const reason=check();if(reason&&reason!=='weather'&&reason!=='relocation'){endFlight(reason);return;}}
    if(restoring){
      restoreAge+=dt;const t=restoreAge>=restoreSeconds-1e-9?1:restoreAge/restoreSeconds;restoreCamera(t*t*(3-2*t));if(t>=1)restoring=false;return;
    }
    if(returning){
      returnAge+=dt;io.hand(hand);
      const t=Math.max(0,Math.min(1,(returnAge-holdSeconds+1e-9)/returnSeconds)),ease=fadeReturn?0:1-(1-t)*(1-t)*(1-t);
      state.x=returnFrom.x+(hand.x-returnFrom.x)*ease;state.y=returnFrom.y+(hand.y-returnFrom.y)*ease;state.z=returnFrom.z+(hand.z-returnFrom.z)*ease;
      io.draw(state,wind,hand,time,1-t);
      if(t>=1){
        returning=false;io.hide();
        restoreFrom.yaw=game.cam.yaw;restoreFrom.pitch=game.cam.pitch;restoreFrom.dist=game.cam.dist;restoreAge=0;
        // Smoothstep peaks at 1.5x its average speed. Slow a wide landscape orbit
        // enough that the 6-degree display cap also keeps the avatar in the lens.
        const gap=Math.abs(Math.atan2(Math.sin(camera.yaw-restoreFrom.yaw),Math.cos(camera.yaw-restoreFrom.yaw)));
        restoreSeconds=game.isTouch?.()&&game.camera?.aspect>=1?Math.max(1.2,1.5*gap/(Math.PI*.55)):1.2;
        restoring=true;restoreCamera(0);
      }
      return;
    }
    if(!flying)return;
    const reason=check();if(reason){if(reason==='weather')io.message('weather');endFlight(reason);return;}
    try{featObserver?.update?.(dt,steer,lineInput);}catch{}
    game.player.animate(dt,0,time);io.hand(hand);
    kiteWind(now(),game.weather?.current,game.dayNight?.hours??12,spot.kind==='riverbank'||spot.kind==='beach',wind);io.adjustWind?.(wind);
    stepKite(state,dt,wind.ms,steer,lineInput);kitePosition(state,wind,hand);
    const ground=io.ground(state.x,state.z),top=io.obstacle(spot,state.x,state.z,ground);
    resolveKite(state,dt,ground,top);
    updateKitePose(hold,state,anchor,dt,steer,lineInput,!!io.reducedMotion?.());
    game.pState.yaw=anchor.yaw; // main's idle rotation and outbound player state share this yaw.
    if(!io.reducedMotion?.()&&launchBack<.18){
      const u=Math.max(0,Math.min(1,(state.time-.18)/.55)),back=.18*u*u*(3-2*u),step=back-launchBack;launchBack=back;
      anchor.x-=Math.sin(anchor.yaw)*step;anchor.z-=Math.cos(anchor.yaw)*step;
      game.pState.pos.x=anchor.x;game.pState.pos.z=anchor.z;
    }
    // main.tickN1/idle has already run. Contacts must win on every rendered frame.
    if(game.player.group){game.player.group.position.x=anchor.x;game.player.group.position.z=anchor.z;game.player.group.rotation.y=anchor.yaw;game.player.group.updateMatrixWorld(true);}
    applyHold();io.hand(hand);kitePosition(state,wind,hand);
    io.draw(state,wind,hand,time,1);io.updateHud(state,wind,dt,steer,lineInput);
    if(state.experience&&!awarded)award();
    if(state.mode==='landed'||state.mode==='tangled'){io.message(state.mode);endFlight(state.mode);}
  }
  // @endframe
  function destroy(){
    endFlight('destroy');returning=false;io.hide();clearInterval(timer);disposed=true;
    try{featObserver?.cleanup?.();}catch{}
  }
  return {state,wind,hand,anchor,camera,hold,start,endFlight,update,pose,poll,destroy,progress,
    active:()=>flying,returning:()=>returning,restoring:()=>restoring,spot:()=>spot,kiteId:()=>kiteId,canLaunch:()=>!disposed&&!flying&&!returning&&!restoring&&!leasePending&&Date.now()>=cooldown,
    leasePending:()=>leasePending};
}

// @frame
export function kiteHand(player,out){
  player.group.updateWorldMatrix(true,false);
  if(player.palmWorld){player.palmWorld?.('L',out);return out;}
  out.set(.2,1.43,.36);player.group.localToWorld(out);return out;
}
// @endframe
