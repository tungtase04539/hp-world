import fs from 'node:fs';
import { openGame } from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/traffic_review';
const g=await openGame({port:9916,quality:'lite',seed:1616,extra:'&time=12&timefreeze=1'});
try {
  if(!g.hpReadyMs)throw Error(`World not ready: ${g.errors.join('; ')}`);
  await g.cleanUI();
  const targets=[[-35,79],[-211,116],[-45.2254,-267.2597]],records=[];
  for(let i=0;i<targets.length;i++){
    const pole=await g.pg.evaluate(([x,z])=>{
      const hp=window.__hp;
      const s=hp.world.roadNet.signals.filter(s=>Math.hypot(s.jx-x,s.jz-z)<3).sort((a,b)=>b.dz-a.dz)[0];
      if(!s)throw Error('Missing signal pole');
      hp.teleport(s.x+s.dx*4,s.z+s.dz*4);
      const cam=new hp.THREE.PerspectiveCamera(60,hp.camera.aspect,.1,1000);
      cam.position.set(s.x+s.nx*3.25+s.dx*4.5,s.y+4.3,s.z+s.nz*3.25+s.dz*4.5);
      cam.lookAt(s.x+s.nx*1.8,s.y+4.1,s.z+s.nz*1.8);
      hp._aerialCam=cam;
      return s;
    },targets[i]);
    await g.pg.waitForTimeout(1800);
    const phase=await g.pg.evaluate(async s=>(await import('./js/traffic_rules.js')).signalPhase(s),pole);
    const frame=`signal-closeup-${i+1}.png`;
    await g.pg.screenshot({path:`${out}/${frame}`});records.push({frame,pole,phase});
  }
  fs.writeFileSync(`${out}/closeups.json`,JSON.stringify({records,errors:g.errors},null,2));
  fs.appendFileSync(`${out}/index.html`,'<section><h2>Đầu đèn ở cự ly gần, pha thực</h2>'+records.map(r=>`<a href="${r.frame}"><img src="${r.frame}"></a>`).join('')+'</section>');
  if(g.errors.length)process.exitCode=1;
} finally {await g.close();}
