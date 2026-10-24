import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const g=await openGame({port:9647,quality:'lite',start:false,viewport:{width:1366,height:768}});
const out='C:/Users/Admin/hp-world-work/phaseD/art-source/d7b/qa';
try{
 assert.ok(g.hpReadyMs);
 await g.pg.waitForFunction(()=>!document.getElementById('startBtn').classList.contains('loading'),{},{timeout:180000});
 g.startReadyMs=Date.now()-g.t0;
 for(const [width,height] of [[1366,768],[390,844]]){
  await g.pg.setViewportSize({width,height});await g.pg.waitForTimeout(500);
  await g.pg.screenshot({path:`${out}/runtime-${width}-${height}-ready.jpg`});
 }
 await g.pg.click('.title-inner .diagnostics-open');await g.pg.click('#settingsDialog summary');
 const gpu=await g.pg.locator('#gpuName').innerText();assert.match(gpu,/LITE|FULL|iGPU|tier/);
 await g.pg.click('#settingsClose');
 fs.writeFileSync(`${out}/runtime.json`,JSON.stringify({tier:g.tier,gpu:g.gpu,diagnostics:gpu,errors:g.errors,hpReadyMs:g.hpReadyMs,startReadyMs:g.startReadyMs},null,2));
 assert.equal(g.errors.length,0);
}finally{await g.close();}
