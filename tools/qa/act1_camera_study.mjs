import {fixture} from '../../tests/helpers/act1_kite.mjs';
import {kiteWind} from '../../js/shared/kite.js';
import {launchKite,stepKite,kitePosition} from '../../js/hobby/kite_sim.js';
for(const omega of [3,5,6,8,10])for(const launchCap of [5,6,7.5]){
  const rows=[];
  const transform=s=>s.replace('cameraAge-.4','cameraAge').replace(/14\*orbitAge/g,omega+'*orbitAge').replace('(launch?8:6)','(launch?'+launchCap+':6)');
  for(const hz of [20,30,60])for(const yaw of [-Math.PI,-2,-1,0,1,2,Math.PI])for(const seed of [1793481600000,1793481700000,1793481800000]){
    const f=fixture(yaw,{sourceTransform:transform}),s=f.session.state,w=f.session.wind;launchKite(s);let max=0,lastSign=0,changes=0,safe=0,elapsed=0;
    for(let i=0;i<90;i++){const dt=1/hz;elapsed+=dt;kiteWind(seed+elapsed*1000,{wind:.1},10,0,w);stepKite(s,dt,w.ms,0,1);kitePosition(s,w,{x:0,y:3.55,z:.42});const r=f.tick(dt);max=Math.max(max,r.angle);safe+=r.safe?1:0;const sign=s.mode==='launch'&&Math.abs(r.angular)>1e-6?Math.sign(r.angular):0;if(sign&&lastSign&&sign!==lastSign)changes++;if(sign)lastSign=sign;}
    rows.push({hz,yaw,seed,max,changes,safe});
  }
  console.log(JSON.stringify({omega,launchCap,max:Math.max(...rows.map(r=>r.max)),badYaw:rows.filter(r=>r.changes>1),unsafe:rows.filter(r=>r.safe<90)}));
}
