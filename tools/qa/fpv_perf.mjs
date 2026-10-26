import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const out='phaseD/fpv/review';
const baseline=execFileSync('git',['show','d6a1be2a:js/main.js'],{encoding:'utf8',maxBuffer:2**22});
const results=[];
for(const tier of [1,2,3])for(const variant of ['baseline','fpv']){
 const g=await openGame({port:11120,quality:tier===1?'lite':'full',viewport:{width:1366,height:768},seed:42,extra:`&qaTier=${tier}`,beforeNavigate:variant==='baseline'?pg=>pg.route('**/js/main.js*',route=>route.fulfill({body:baseline,contentType:'text/javascript'})):null});
 try{
  if(!g.hpReadyMs)throw Error(g.errors.join('\n'));
  for(const [point,x,z] of [['theatre',-11,72],['market',-450,300],['lake',-180,420]]){
   await g.pg.evaluate(({x,z,first})=>{__hp.teleport(x,z,0,.3,13);__hp.fpv?.setFirst(first);},{x,z,first:variant==='fpv'});
   await g.pg.waitForTimeout(3000);
   const sample=await g.pg.evaluate(async()=>{
    const {on}=await import('/js/gamehooks.js');let frames=0,calls=0;const start=performance.now();const priorAuto=__hp.renderer.info.autoReset;__hp.renderer.info.autoReset=false;__hp.renderer.info.reset();
    const off=on('rendered',()=>{frames++;calls+=__hp.renderer.info.render.calls;__hp.renderer.info.reset();});
    await new Promise(r=>setTimeout(r,4000));off();__hp.renderer.info.autoReset=priorAuto;return {fps:frames*1000/(performance.now()-start),calls:calls/Math.max(1,frames),tier:__hp.tier,gpu:__hp.gpu};
   });
   results.push({variant,point,x,z,...sample,errors:[...g.errors]});fs.writeFileSync(`${out}/performance.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results.at(-1)));
  }
 }finally{await g.close();}
}
