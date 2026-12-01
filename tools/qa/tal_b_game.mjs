import {openGame} from './launch.mjs';
import fs from 'node:fs/promises';
const out='C:/Users/Admin/hp-world-work/phaseD/tal-b-evidence';
let failed=false;
const evidence=[];
for (const quality of ['lite','full']) {
 let g;
 try {
  g=await openGame({port:10430,quality});
  const actual=await g.pg.evaluate(async()=>{
   const {nodesB,applyB}=await import('/js/shared/talent/branches-b.js');
   return {tier:window.__hp?.tier,gpu:window.__hp?.gpu,count:nodesB.length,
    sport:applyB({nodes:['sport.t2'],context:{discipline:'shuttle'}})};
  });
  await g.pg.screenshot({path:`${out}/${quality}.png`});
  const result={quality,...actual,launcherTier:g.tier,launcherGpu:g.gpu,hpReadyMs:g.hpReadyMs,errors:[...g.errors]};
  evidence.push(result);console.log(JSON.stringify(result));
  if (!g.hpReadyMs || g.errors.length || actual.count!==20) failed=true;
 } catch(e) {console.error(quality,e);failed=true;}
 finally {await g?.close();}
}
const escaped=JSON.stringify(evidence,null,2).replaceAll('&','&amp;').replaceAll('<','&lt;');
await fs.writeFile(`${out}/quick_review.html`,'<!doctype html><meta charset="utf-8"><title>TAL-B base gameplay smoke</title><p>Base gameplay and catalog import only. CORE effects not connected; no performance acceptance.</p><pre>'+escaped+'</pre><img width="600" src="lite.png"><img width="600" src="full.png">');
process.exitCode=failed?1:0;
