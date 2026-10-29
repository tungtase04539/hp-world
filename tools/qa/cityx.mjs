// Real Chrome only through openGame/gpulock. All output is external to Git.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {openGame,args} from './launch.mjs';
const A=args(),out=A.get('out','C:/Users/Admin/hp-world-work/cityx-out/smoke'),tier=+A.get('tier','2');
fs.mkdirSync(out,{recursive:true});
const snapCPU=()=>os.cpus().map(c=>Object.values(c.times).reduce((a,b)=>a+b,0)).reduce((a,b)=>a+b,0);
const snapIdle=()=>os.cpus().reduce((a,c)=>a+c.times.idle,0);
const a=snapCPU(),idle=snapIdle();await new Promise(r=>setTimeout(r,1000));const cpuBefore=100*(1-(snapIdle()-idle)/(snapCPU()-a));
const g=await openGame({port:+A.get('port','17521'),quality:'auto',extra:`&qaTier=${tier}&cityx=${A.get('flag','1')}&assetsrc=pages&weather=clear&time=13.2&timefreeze=1`,seed:314159,blockServiceWorkers:true,captureNetwork:true});
const result={at:new Date().toISOString(),tier:g.tier,gpu:g.gpu,cpuBefore,errors:[],views:[],fixture:'Camera/position/time fixtures for visual inspection only. Route perf uses real keyboard separately.'};
try{
  if(!g.hpReadyMs)throw Error('Game did not boot');
  await g.pg.waitForTimeout(4000);
  if(A.get('flag','1')==='1')await g.pg.waitForFunction(()=>window.__hp.cityx||window.__hp.cityxError,null,{timeout:30000});
  await g.pg.evaluate(()=>{[...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
  await g.cleanUI();
  const views=A.has('smoke')?[{id:'mall_day',x:4,z:2800,yaw:.7,pitch:.55,dist:330}]:[
    {id:'mall_day',x:4,z:2800,yaw:.7,pitch:.55,dist:330},
    {id:'mall_night',x:4,z:2800,yaw:.7,pitch:.55,dist:330,night:true},
    {id:'new_street',x:720,z:2000,yaw:-.5,pitch:.32,dist:95},
    {id:'hlod_seam',x:800,z:1440,yaw:.6,pitch:.65,dist:730},
    {id:'far_city',x:900,z:1800,yaw:.8,pitch:.65,dist:6500},
  ];
  for(const view of views){
    await g.pg.evaluate(v=>{const h=window.__hp;h.aerialOff();h.setTime(v.night?.9:.55);h.camOcclusion(false);h.teleport(v.x,v.z,v.yaw,v.pitch,v.dist);},view);
    await g.pg.waitForTimeout(A.has('smoke')?8000:14000);
    const row=await g.pg.evaluate(()=>{const h=window.__hp;return {cityx:h.cityx?.stats(),error:h.cityxError,hlod:h.horizonCity.stats(),render:{...h.renderer.info.render},memory:{...h.renderer.info.memory,heap:performance.memory?.usedJSHeapSize},camera:h.camera.position.toArray(),tier:h.tier,gpu:h.gpu};});
    result.views.push({view,...row});await g.pg.screenshot({path:path.join(out,view.id+'.png')});console.log(view.id,JSON.stringify(row.cityx));
  }
  result.errors=g.errors;result.failedResponses=g.failedResponses;
  result.networkFailures=g.networkFailures.map(e=>({path:new URL(e.url).pathname,error:e.error}));
  if(g.errors.length||result.views.some(v=>v.error||v.cityx?.errors.length||v.hlod.errors.length))process.exitCode=1;
}catch(e){result.errors.push(e.stack);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(result,null,2));await g.close();}
