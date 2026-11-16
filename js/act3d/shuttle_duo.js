// A duet uses the existing pass court, with the remote participant at the
// opposite end. Authoritative wire facts supply its receiver/flight timing.
import {Vector3} from 'three';
import {createShuttleWorld,createShuttleMesh} from './shuttle.js';
import {createNetWorld} from './shuttle_net.js';
import {on,pose} from '../gamehooks.js';
export function createDuoWorld(ctx,{mode='rally',...options}={}) {
 const world=mode==='net'?createNetWorld(ctx,{...options,level:9}):createShuttleWorld(ctx,{...options,level:6,walkIn:true});
 // The live remote avatar owns its body; suppress the local training stand-in.
 for(const p of world.people||[]){p.rig.group.visible=false;p.chip?.remove();}
 if(mode==='rally'){
  const update=world.update;
  world.update=(f,result,t,...rest)=>{const projection=update(f,result,t,...rest);world.shuttle.root.visible=!!f;if(!f)return projection;
   const local=pose(ctx)||ctx.pState.pos,remote=ctx.net?.ra?.()?.poseOf(f.receiving===false?f.to:f.from)||world.people[0].spec;
   const from=f.receiving===false?local:remote,to=f.receiving===false?remote:local,u=Math.max(0,Math.min(1,(t-f.at)/f.T));
   world.shuttle.root.position.set(from.x+(to.x-from.x)*u,(from.y??ctx.pState.pos.y)+.5+2.4*4*u*(1-u),from.z+(to.z-from.z)*u);
   const p=new Vector3(to.x,(to.y??ctx.pState.pos.y)+.05,to.z).project(ctx.camera);projection.landing={x:(p.x*.5+.5)*innerWidth,y:(-.5*p.y+.5)*innerHeight};return projection;
  };
 }
 return world;
}

// Observers receive only bounded server flight facts. This renderer never adds
// a pose or camera hook, and cannot expose hidden participants or player text.
export function createDuoSpectator(ctx,{now=()=>performance.now()}={}) {
 if((ctx.tier??0)<1)return {root:null,receive(){},clear(){},destroy(){}};
 let shuttle=null,flight=null,dead=false;
 function clear(){flight=null;if(shuttle)shuttle.root.visible=false;}
 function receive(f){
  if(dead)return;const avatars=ctx.net?.ra?.();if(!avatars||avatars.isHidden?.(f.from)||avatars.isHidden?.(f.to))return;
  const from=avatars.poseOf(f.from),to=avatars.poseOf(f.to);if(!from||!to||Math.hypot(from.x-ctx.pState.pos.x,from.z-ctx.pState.pos.z)>120)return;
  if(!shuttle){shuttle=createShuttleMesh(ctx.tier);shuttle.root.name='shuttle_duo_spectator';shuttle.root.userData.dyn=true;ctx.scene.add(shuttle.root);}
  flight={...f,fromNetId:f.from,toNetId:f.to,from:{...from},to:{...to},at:now()};shuttle.root.visible=true;
 }
 const off=on('frame',()=>{
  if(!flight||dead)return;const avatars=ctx.net?.ra?.(),u=(now()-flight.at)/flight.Tdisplay;if(u>1.25||avatars?.isHidden?.(flight.fromNetId)||avatars?.isHidden?.(flight.toNetId)){clear();return;}
  const p=Math.max(0,Math.min(1,u)),{from,to}=flight;
  shuttle.root.position.set(from.x+(to.x-from.x)*p,(from.y||0)+.5+((to.y||0)-(from.y||0))*p+(flight.kind===4?3:2.4)*4*p*(1-p),from.z+(to.z-from.z)*p);shuttle.root.rotation.z=u*4;
 });
 return {receive,clear,get root(){return shuttle?.root||null;},destroy(){if(dead)return;dead=true;off();shuttle?.root.removeFromParent();shuttle?.dispose();flight=null;}};
}
