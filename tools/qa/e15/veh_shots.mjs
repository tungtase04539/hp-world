import path from 'node:path';import {fileURLToPath} from 'node:url';import {session,enter,sleep,arg} from './browser.mjs';
export async function captureVehicles(s,out) {
await s.page.evaluate(()=>__hp.teleport(53,-459,0,.1,6));await s.page.waitForFunction(()=>{const p=__hp.pState.pos,a=__hp.traffic.agents.filter(a=>Number.isFinite(a.y)&&Math.hypot(a.x-p.x,a.z-p.z)>10&&Math.hypot(a.x-p.x,a.z-p.z)<130);return a.filter(a=>['car','taxi','bus','truck'].includes(a.type)).length>=3&&a.filter(a=>['bike','motorbike'].includes(a.type)).length>=3;},null,{timeout:180000,polling:1000});
 s.log.population=await s.page.evaluate(()=>({agents:__hp.traffic.agents.length,types:Object.fromEntries([...new Set(__hp.traffic.agents.map(a=>a.type))].map(t=>[t,__hp.traffic.agents.filter(a=>a.type===t).length]))}));s.save();
 for(const kind of ['car','bike']){
 const ids=await s.page.evaluate(kind=>{const p=__hp.pState.pos,types=kind==='car'?['car','taxi','bus','truck']:['bike','motorbike'];return __hp.traffic.agents.filter(a=>types.includes(a.type)&&Number.isFinite(a.y)).map(a=>({id:a.audioId,d:Math.hypot(a.x-p.x,a.z-p.z)})).filter(o=>o.d>10&&o.d<130).sort((a,b)=>a.d-b.d||a.id-b.id).slice(0,3).map(a=>a.id);},kind);
 for(const id of ids)for(const front of [true,false]){
 const rec=await s.page.evaluate(({id,front})=>{const hp=__hp,a=hp.traffic.agents.find(a=>a.audioId===id);if(!a)return null;const back=front?-6:6,side=3.2,h=2.2,look=.9,fx=Math.sin(a.h),fz=Math.cos(a.h),px=a.x-fx*back+fz*side,pz=a.z-fz*back-fx*side;hp._aerialCam=null;const yaw=Math.atan2(px-a.x,pz-a.z),dist=Math.hypot(back,side);hp.teleport(a.x,a.z,yaw,Math.atan2(h-look,dist),dist);hp.camOcclusion?.(false);
 // The audit's camera numbers: back 6, side 3.2, eye 2.2, look .9, fov 50.
 const cam=new hp.THREE.PerspectiveCamera(50,hp.camera.aspect,.1,6000);cam.position.set(px,(a.y??hp.gh(a.x,a.z))+h,pz);cam.lookAt(a.x,(a.y??hp.gh(a.x,a.z))+look,a.z);hp._aerialCam=cam;
 window.__e15follow={id,back,side,h,look};if(!window.__e15loop){window.__e15loop=true;const tick=()=>{const f=window.__e15follow,a=hp.traffic.agents.find(a=>a.audioId===f?.id);if(a&&hp._aerialCam){const fx=Math.sin(a.h),fz=Math.cos(a.h);hp._aerialCam.position.set(a.x-fx*f.back+fz*f.side,(a.y??hp.gh(a.x,a.z))+f.h,a.z-fz*f.back-fx*f.side);hp._aerialCam.lookAt(a.x,(a.y??hp.gh(a.x,a.z))+f.look,a.z);}requestAnimationFrame(tick);};requestAnimationFrame(tick);}
 return {id,type:a.type,model:a.model??a.kind??null,position:[a.x,a.y,a.z],heading:a.h,camera:[px,cam.position.y,pz],teleport:[a.x,a.z,yaw,Math.atan2(h-look,dist),dist],back,side,h,look,fov:50};},{id,front});
 if(rec){await sleep(5000);const file=`${kind}_${id}_${front?'front':'rear'}.png`;await s.page.screenshot({path:path.join(out,file),timeout:300000});s.log.shots.push({...rec,file});s.save();}
 }
 }
 s.log.assetFetch=await s.page.evaluate(()=>__hp.assetFetchLog?.().filter(a=>a.error));

}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const root=path.resolve(arg('root',process.cwd())),tier=+arg('tier','1'),out=arg('out',`/work/evidence/e15/veh-after-t${tier}`);
 const s=await session(root,out,`/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&labels=0&time=21&timefreeze=1&weather=clear&server=off`);
 try{await enter(s,21);await captureVehicles(s,out);}finally{await s.close();}
}
