import {planWalkingRoute} from './tour_navigation.mjs';
// Real keyboard route controller, reused from online_verify_tour. No position writes.
export function clubDrive(p){
const closePhone=async()=>p.evaluate(async()=>(await import("/js/phone/registry.js")).closePhone());
return async function walk(point,{run=true,touch=false}={}){
 const path=await planClubPath(p,point);
 let lastDistance=Infinity,stuck=0,recoveries=0;
 for(const target of path){
  lastDistance=Infinity;stuck=0;recoveries=0;
  for(let n=0;n<1200;n++){
   const v=await p.evaluate(t=>{const s=__hp.pState,y=__hp.camYaw();return {dx:t.x-s.pos.x,dz:t.z-s.pos.z,y,mounted:!!s.mounted,heading:s.mounted?.heading,speed:s.mounted?.vel};},target);
   const distance=Math.hypot(v.dx,v.dz);if(!Number.isFinite(distance))throw Error('Invalid path');if(distance<(target===path.at(-1)?2.4:v.mounted?3:2.1))break;if(n%50===0)console.log('walk',target,distance.toFixed(1));
   if(Math.abs(lastDistance-distance)<.04)stuck++;else stuck=0;lastDistance=distance;
   if(stuck>32){if(v.mounted&&recoveries++<5){console.log('Reverse around obstacle',recoveries);await p.keyboard.down('s');await p.waitForTimeout(2200);await p.keyboard.up('s');await p.keyboard.down('w');await p.keyboard.down(recoveries%2?'a':'d');await p.waitForTimeout(1200);await p.keyboard.up('w');await p.keyboard.up(recoveries%2?'a':'d');stuck=0;continue;}throw Error('Walking collision at '+JSON.stringify({target,v}));}
   const f=-Math.sin(v.y)*v.dx-Math.cos(v.y)*v.dz,r=Math.cos(v.y)*v.dx-Math.sin(v.y)*v.dz;
   const keys=[];if(v.mounted){const err=Math.atan2(Math.sin(Math.atan2(v.dx,v.dz)-v.heading),Math.cos(Math.atan2(v.dx,v.dz)-v.heading));keys.push(v.speed>(Math.abs(err)>.4||distance<8?2:7)?'s':'w');if(Math.abs(err)>.1)keys.push(err>0?'a':'d');}else{if(Math.abs(f)>distance*.25)keys.push(f>0?'w':'s');if(Math.abs(r)>distance*.25)keys.push(r>0?'d':'a');if(run)keys.push('Shift');}
   if(touch&&!v.mounted){await p.evaluate(async([x,y])=>(await import('/js/input.js')).setJoystick(x,y),[r/distance,f/distance]);try{await p.waitForTimeout(distance<5?90:180);}finally{await p.evaluate(async()=>(await import('/js/input.js')).setJoystick(0,0));}}
   else{for(const key of keys)await p.keyboard.down(key);await p.waitForTimeout(distance<5?90:180);for(const key of keys)await p.keyboard.up(key);}
   if(n===1199)throw Error('Route timeout');
  }
 }
 await p.waitForTimeout(1200);
}
}

export async function planClubPath(p,point){
 await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
 // Checkpoints accept presence within30m. Stop at a clear approach instead of
 // steering a bike into the sign/pavilion itself. This only plans real inputs.
 point=await p.evaluate(point=>{
  const origin=__hp.pState.pos;if(Math.hypot(point.x-origin.x,point.z-origin.z)<12)return {...point,already:true};
  const clear=q=>{if(__hp.gh(q.x,q.z)<.4||__hp.footprints.blocked(q.x,q.z))return false;const v={...q};__hp.world.resolveCollisions(v,__hp.pState.mounted?(__hp.pState.mounted.r||(__hp.pState.mounted.land?.8:1.6)):.65);return Math.hypot(v.x-q.x,v.z-q.z)<.1;};
  for(const radius of [10,14,18]){const candidates=[];for(let n=0;n<64;n++){const a=n*Math.PI/32,q={x:point.x+Math.cos(a)*radius,z:point.z+Math.sin(a)*radius};if(clear(q))candidates.push(q);}if(candidates.length)return candidates.sort((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z))[0];}
  return point;
 },point);
 if(point.already)return [];
 const route=await p.evaluate(async point=>(await import('./js/map2/index.js')).previewRoute(point)?.points,point);
 const current=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 // Use the real street route for long drives too. A single 650m pedestrian
 // A* search can exhaust its node budget around dense central footprints.
 const rough=Math.hypot(point.x-current.x,point.z-current.z)<120?[point]:[...(route||[]).map(v=>({x:v[0],z:v[1]})),point];
 const path=await p.evaluate(({source,rough})=>{
  const planner=(0,eval)('('+source+')');
  return planner(rough,__hp);
 },{source:planWalkingRoute.toString(),rough});
 return path;
}
