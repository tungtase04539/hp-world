import {planWalkingRoute} from './tour_navigation.mjs';
// Foot steering adapted from content4_navigation, with the actual character radius.
export function plannedWalk(g, timing) {
let navigationTarget=null;
const wait=ms=>g.pg.waitForTimeout(ms);
async function input(x,y){await g.pg.evaluate(async ([x,y])=>(await import('./js/input.js')).setJoystick(x,y),[x,y]);}
async function pos(){return g.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z,yaw:__hp.camYaw()}));}
async function detour(target){
 return g.pg.evaluate(({source,target})=>{
  const planner=(0,eval)('('+source+')');
  return planner([target],__hp);
 },{source:planWalkingRoute.toString(),target});
}
async function move(target,run=false,replans=3){navigationTarget={x:target.x,z:target.z};
 if(await g.pg.evaluate(()=>!!__hp.pState.sit)){await g.pg.keyboard.press('KeyE');await wait(700);}
 let stuck=0,bestRemaining=Infinity,last=await pos(),started=Date.now();
 try{while(Date.now()-started<600000){const p=await pos(),dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);if(d<(target.stopAt??1.7))return;
   const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw),rx=-fz,rz=fx,m=run?1:.8;
   await input((dx*rx+dz*rz)/d*m,(dx*fx+dz*fz)/d*m);const movingAt=Date.now();await wait(run&&d<10?150:500);timing.movementMs+=Date.now()-movingAt;
   const q=await pos();const remaining=Math.hypot(target.x-q.x,target.z-q.z);if(remaining<bestRemaining-.3){bestRemaining=remaining;stuck=0;}else stuck++;last=q;
   if(stuck>=10){if(replans>0){await input(0,0);const path=await detour(target);console.log('DETOUR',path.length,target.x,target.z);for(const point of path)await move(point,run,replans-1);await move(target,run,replans-1);return;}throw new Error('Collider/path blocked '+JSON.stringify({target,position:q}));}
 }throw new Error('Navigation exceeded 600 seconds');}finally{await input(0,0);}}
return {move,pos,input};
}
