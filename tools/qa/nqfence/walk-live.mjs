// Real game input: only the initial position is placed; every later position
// is produced by the unmodified movement/collision loop.
export async function walkPerimeter(page,route,lot){
 await page.exposeFunction('__nqFenceProgress',row=>console.log('NQFENCE_WALK '+JSON.stringify(row)));
 return page.evaluate(async({route,lot})=>{
  const hp=__hp,{setJoystick}=await import('/js/input.js');hp._aerialCam=null;
  hp.teleport(...route[0],0,.15,3);hp.pState.pos.y=2.08;hp.pState.vy=0;
  const inside=(x,z)=>{let yes=false;for(let i=0,j=lot.length-1;i<lot.length;j=i++){const a=lot[i],b=lot[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
  const start=performance.now(),samples=[];let index=1,progress=start,distance=Infinity,frames=0,outsideFrames=0;
  return new Promise(resolve=>{
   const finish=error=>{setJoystick(0,0);resolve({error,elapsedMs:performance.now()-start,samples,end:hp.pState.pos.toArray(),waypoints:route.length,reached:index,frames,outsideFrames,nearColliders:hp.world.colliders.filter(c=>Math.hypot(c.x-hp.pState.pos.x,c.z-hp.pState.pos.z)<c.r+2),input:'production setJoystick; one initial teleport'});};
   const tick=t=>{
    frames++;const p=hp.pState.pos,q=route[index],d=Math.hypot(q[0]-p.x,q[1]-p.z);
    if(!inside(p.x,p.z)){outsideFrames++;finish('left lot');return;}
    if(!samples.length||t-start-samples.at(-1).t>=200)samples.push({t:t-start,x:p.x,y:p.y,z:p.z});
    if(d<.045){index++;distance=Infinity;progress=t;if(index%200===0)window.__nqFenceProgress({tier:hp.tier,reached:index,waypoints:route.length,elapsedMs:t-start});if(index===route.length){finish(null);return;}}
    else{if(d<distance-.02){distance=d;progress=t;}if(t-progress>5000||t-start>600000){finish('blocked input');return;}}
    const n=route[index],dx=n[0]-p.x,dz=n[1]-p.z,L=Math.hypot(dx,dz),speed=Math.min(1,L/.3);setJoystick(dx/L*speed,-dz/L*speed);requestAnimationFrame(tick);
   };requestAnimationFrame(tick);
  });
 },{route,lot});
}
