import fs from 'node:fs';
import path from 'node:path';
import {openGame,args} from '../launch.mjs';
const a=args(),out=a.get('out','C:/Users/Admin/hp-world-work/phaseD/qasweep');
fs.mkdirSync(path.join(out,'live'),{recursive:true});
for(const quality of ['lite','full']){
 const points=JSON.parse(fs.readFileSync(path.join(out,quality+'-prepared-plan.json'),'utf8'));
 // Landmarks and evenly distributed public grid points: live bubble repopulates
 // here, unlike the frozen images used for pixel comparisons.
 const wanted=[...points.filter(p=>p.kind==='landmark'),...points.filter(p=>p.kind==='grid'&&!p.blockedView).filter((p,i)=>i%3===0),...points.filter(p=>p.kind==='water').filter((p,i)=>i%6===0)];
 const g=await openGame({port:+a.get('port','10153'),quality,seed:20261025,extra:'&weather=clear&timefreeze=1'});
 try{
  if(!g.hpReadyMs)throw Error(g.errors.join('\n'));await g.cleanUI();await g.pg.addStyleTag({content:'body > :not(canvas){visibility:hidden!important}'});
  const rows=[];
  for(const [i,p] of wanted.entries()){
   await g.pg.evaluate(p=>{const h=__hp;h.weather.force('clear',true);h.setTime(.55);h.camOcclusion(false);h.teleport(p.x,p.z,0,.2,6);},p);
   await g.pg.waitForTimeout(1250);
   const result=await g.pg.evaluate(()=>({traffic:__hp.traffic.check(),npc:__hp.npc4?.check(),player:{position:__hp.pState.pos.toArray(),blocked:__hp.footprints.blocked(__hp.pState.pos.x,__hp.pState.pos.z)},agents:__hp.traffic.agents.filter(a=>a.type!=='walk').map(a=>({type:a.type,x:a.x,z:a.z,h:a.h}))}));
   const file=`live/${quality}-${i}.jpg`;
   await g.pg.screenshot({path:path.join(out,file),type:'jpeg',quality:85});
   rows.push({point:p,file,...result});
   if(i%20===0)console.log(`${quality} live ${i+1}/${wanted.length}; JS=${g.errors.length}`);
  }
  fs.writeFileSync(path.join(out,'live',quality+'.json'),JSON.stringify({quality,tier:g.tier,gpu:g.gpu,errors:g.errors,rows},null,2));
  if(g.errors.length)process.exitCode=1;
 }finally{await g.close();}
}
