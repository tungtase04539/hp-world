import {captureVehicles} from './veh_shots.mjs';
import fs from 'node:fs';import path from 'node:path';import {session,enter,sleep,arg} from './browser.mjs';
const root=path.resolve(arg('root',process.cwd())),tier=+arg('tier','1'),time=+arg('time','21'),out=arg('out',`/work/evidence/e15/bridge-after-t${tier}-${time}`);
const data=JSON.parse(fs.readFileSync(arg('network','/work/evidence/e15/network_base.json'),'utf8')),line=data.near.find(l=>l.ref===96);
if(arg('priority-bench',root==='/work/base-wt'&&tier===3&&fs.existsSync('/work/evidence/e15/bench-priority')?'yes':'no')==='yes'){
 fs.writeFileSync('/work/evidence/e15/base-bridge-paused','ready');
 while(!fs.existsSync('/work/evidence/e15/bench-after.done'))await sleep(10000);
}
const s=await session(root,out,`/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&labels=0&time=${time}&timefreeze=1&weather=clear&server=off`);
try{await enter(s,time);const poses=[{name:'driver',x:line.x-line.tx*25,z:line.z-line.tz*25,eye:1.3,tx:line.x,tz:line.z,look:1.3,fov:60},{name:'quarter',x:line.x-line.tx*13+line.tz*17,z:line.z-line.tz*13-line.tx*17,eye:10,tx:line.x,tz:line.z+5,look:2,fov:60}];
 for(const p of poses){const rec=await s.page.evaluate(p=>{const hp=__hp,dx=p.x-p.tx,dz=p.z-p.tz,dist=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),pitch=Math.atan2(p.eye-p.look,dist);hp._aerialCam=null;hp.teleport(p.tx,p.tz,yaw,pitch,dist);hp.camOcclusion?.(false);const cam=new hp.THREE.PerspectiveCamera(p.fov,hp.camera.aspect,.1,6000);const deck=hp.gh(p.x,p.z);cam.position.set(p.x,deck+p.eye,p.z);cam.lookAt(p.tx,hp.gh(p.tx,p.tz)+p.look,p.tz);hp._aerialCam=cam;return {...p,deck,camera:cam.position.toArray(),teleport:[p.tx,p.tz,yaw,pitch,dist]};},p);await sleep(15000);const file=p.name+'.png';await s.page.screenshot({path:path.join(out,file),timeout:300000});s.log.shots.push({...rec,file});s.save();}

 // Reuse this night session if an earlier vehicle boot found an empty population.
 // This keeps one Chromium active and avoids another cold boot.
 const vehicleOut=arg('vehicles-out',out.replace(/bridge-(.+)-t([13])-(?:21|10)$/,'veh-$1-t$2'));
 if(vehicleOut!==out&&fs.existsSync(path.join(vehicleOut,'summary.json'))){const previous=JSON.parse(fs.readFileSync(path.join(vehicleOut,'summary.json'),'utf8'));if(previous.shots.length<12){
  const recovered={...s.log,shots:[],recoveredFrom:out,priorShots:previous.shots};
  const proxy={...s,log:recovered,save(){fs.writeFileSync(path.join(vehicleOut,'summary.json'),JSON.stringify(recovered,null,2));}};
  await s.page.evaluate(()=>{const u=new URL(location.href);u.searchParams.set('time','21');history.replaceState(null,'',u);__hp.setTime(21/24);});recovered.url=s.page.url();await sleep(15000);await captureVehicles(proxy,vehicleOut);proxy.save();s.log.vehicleRecovery=vehicleOut;
 }}
}finally{await s.close();}
