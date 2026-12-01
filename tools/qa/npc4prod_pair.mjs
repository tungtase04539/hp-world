// Paired FPS probe keeps the same city, GPU and camera for legacy/NPC4 flips.
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const out=process.env.HPW_NPC4_OUT||'C:/Users/Admin/hp-world-work/phaseD/npc4prod/review';
const port=Number(process.env.HPW_NPC4_PORT||10560);
const tiers=(process.env.HPW_NPC4_TIERS||'1,2,3').split(',').map(Number);
const frames=Number(process.env.HPW_NPC4_FRAMES||360);
const spots=[['opera',-10.7,75.6,1.82],['tambac',-909.6,339.3,-1.37],['market',-1179.8,150.6,-.81]]
  .filter(([name])=>(process.env.HPW_NPC4_SPOTS??'opera,tambac,market').split(',').includes(name));
fs.mkdirSync(out,{recursive:true});
const rows=[];
for(const requestedTier of tiers){
  const g=await openGame({port,quality:'full',extra:`&assetsrc=pages&qaTier=${requestedTier}`,viewport:{width:1280,height:720},seed:26010});
  try{
    if(!g.hpReadyMs)throw new Error(`boot tier ${requestedTier}: ${g.errors.join('; ')}`);
    await g.cleanUI();
    for(const [tod,t] of [['day',.55],['night',.9]].filter(([name])=>(process.env.HPW_NPC4_TIMES??'day,night').split(',').includes(name)))for(const [spot,x,z,yaw] of spots){
      await g.pg.evaluate(({t,x,z,yaw})=>{__hp.setTime(t);__hp.weather.force('clear',true);__hp.camOcclusion(false);__hp.teleport(x,z,yaw,.05,12);},{t,x,z,yaw});
      await g.pg.evaluate(()=>__hp.npc4.setEnabled(true));
      await g.pg.waitForTimeout(15000);
      const samples={old:[],new:[]};
      let previousMode='new';
      for(const mode of ['old','new','new','old']){
        await g.pg.evaluate(value=>__hp.npc4.setEnabled(value),mode==='new');
        // The QA toggle can reveal resident GLBs after they were out of the
        // renderer for a while. Measure after those uploads have settled.
        await g.pg.waitForTimeout(mode==='new'&&previousMode!=='new'?20000:5000);
        previousMode=mode;
        samples[mode].push(await g.pg.evaluate(async frameCount=>{
          let last=performance.now(),sum=0;
          for(let i=0;i<frameCount;i++){await new Promise(resolve=>requestAnimationFrame(resolve));const now=performance.now();sum+=now-last;last=now;}
          return +(frameCount*1000/sum).toFixed(2);
        },frames));
      }
      const oldFPS=(samples.old[0]+samples.old[1])/2,newFPS=(samples.new[0]+samples.new[1])/2;
      const row={tier:g.tier,gpu:g.gpu,spot,tod,samples,oldFPS:+oldFPS.toFixed(2),newFPS:+newFPS.toFixed(2),changePct:+((newFPS/oldFPS-1)*100).toFixed(1),
        npc:await g.pg.evaluate(()=>__hp.npc4.stats()),errors:g.errors};
      rows.push(row);fs.writeFileSync(path.join(out,'perf_pairs.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify({tier:row.tier,spot,tod,samples,changePct:row.changePct}));
    }
  }finally{await g.close();}
}
if(rows.some(r=>r.errors.length))process.exitCode=1;
