import fs from 'node:fs';
import path from 'node:path';
import {openGame,args} from '../launch.mjs';
const a=args(),phase=a.get('phase','after'),out=a.get('out','C:/Users/Admin/hp-world-work/phaseD/qasweep');
const points=a.get('points')?JSON.parse(fs.readFileSync(a.get('points'),'utf8')):[{x:107,z:26},{x:-94,z:184},{x:-141,z:97},{x:-38,z:-64},{x:-112,z:91},{x:115,z:22},{x:-86,z:182}];
const folder=a.get('points')?'uv-review':'park-review';
fs.mkdirSync(path.join(out,folder),{recursive:true});
for(const quality of ['lite','full']) {
 const g=await openGame({port:+a.get('port','10151'),quality,seed:20261025,extra:'&weather=clear&timefreeze=1&perfstatic=1'});
 try {
  if(!g.hpReadyMs)throw Error(g.errors.join('\n'));
  await g.cleanUI();await g.pg.addStyleTag({content:'body > :not(canvas){visibility:hidden!important}'});
  const check=await g.pg.evaluate(()=>({check:__hp.traffic.check(),agents:__hp.traffic.agents.filter(a=>a.type!=='walk').map(a=>({type:a.type,x:a.x,z:a.z,h:a.h})),parked:__hp.world.props.parkedCars}));
  for(const [i,p] of points.entries())for(const tod of ['day','night']) {
   await g.pg.evaluate(({p,tod,uv})=>{const h=__hp;h.weather.force('clear',true);h.setTime(tod==='day'?.55:.92);h.camOcclusion(!uv);h.teleport(p.x,p.z,-.5,uv?1.15:.4,uv?9:11);h.player.group.visible=false;},{p,tod,uv:!!a.get('points')});
   await g.pg.waitForTimeout(i===0?2500:700);
   await g.pg.screenshot({path:path.join(out,folder,`${phase}-${quality}-${i}-${tod}.jpg`),type:'jpeg',quality:92});
  }
  const result={phase,quality,tier:g.tier,gpu:g.gpu,errors:g.errors,...check};
  fs.writeFileSync(path.join(out,folder,`${phase}-${quality}.json`),JSON.stringify(result,null,2));
  console.log(JSON.stringify({phase,quality,parkHit:check.check.parkHit,errors:g.errors}));
  if(g.errors.length||(phase==='after'&&check.check.parkHit))process.exitCode=1;
 }finally{await g.close();}
}
