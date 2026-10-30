import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {ci95} from './ui3_perf_ab.mjs';

const out=path.resolve(process.env.ACT_COMPACT_OUT||'C:/Users/Admin/hp-world-work/act-compact-out/perf'),port=17786,base='74050a34';
fs.mkdirSync(out,{recursive:true});
const after=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const report={base,after,method:'Two interleaved fresh Chrome pairs A/B/A/B, exact whole revisions, TIER2, hardware GPU, 1280x720, seed314159, fixed noon and identical chess-opera camera with a real solo game and open overlay. HUD enabled. 10-second CPU<20% launch gate; CPU sampled during warmup/measurement. Native RAF timestamps, no renderer changes or frame-rate flags. Quick check only; n=2 does not give a precise regression confidence bound.',runs:[]};
const save=()=>fs.writeFileSync(path.join(out,'perf.json'),JSON.stringify(report,null,2));
const hosts=[await serveActivities({port,revision:base}),await serveActivities({port:port+1,revision:after})];let g;
const cpu=()=>os.cpus().reduce((s,c)=>({idle:s.idle+c.times.idle,total:s.total+Object.values(c.times).reduce((a,b)=>a+b,0)}),{idle:0,total:0});
const load=(a,b)=>100*(1-(b.idle-a.idle)/(b.total-a.total));
async function quiet(){let last=cpu(),n=0;const samples=[],start=Date.now();while(n<10){await new Promise(r=>setTimeout(r,1000));const next=cpu(),v=load(last,next);last=next;samples.push(v);n=v<20?n+1:0;if(samples.length%30===0)console.log('CPU quiet gate',v.toFixed(1));if(Date.now()-start>120000)throw new Error('CPU did not remain below20% for10seconds within120seconds');}return samples;}
try{
 for(let pair=1;pair<=2;pair++)for(const variant of ['A','B']){
  console.log('FPS',pair,variant);const row={pair,variant,revision:variant==='A'?base:after};report.runs.push(row);
  g=await openGame({port:variant==='A'?port:port+1,quality:'lite',viewport:{width:1280,height:720},seed:314159,blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'off'},beforeLaunch:async()=>{row.quietCPU=await quiet();}});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));assert.equal(g.tier,2);row.tier=g.tier;row.gpu=g.gpu;
  const p=g.pg;await p.evaluate(async()=>{document.querySelector('[data-coach="resident.later"]')?.click();(await import('/js/ui.js')).closeDialogue();const point=__hp.life.points.find(p=>p.id==='chess-opera');__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,300));__hp.life.open(point.id);});
  await p.locator('[data-coach="life.chess.join"]').click();await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game);
  await p.waitForTimeout(5000);
  row.cpu=[];let last=cpu();const timer=setInterval(()=>{const next=cpu();row.cpu.push(load(last,next));last=next;},1000);
  try{
   row.metrics=await p.evaluate(()=>new Promise(resolve=>{
    const times=[],longTasks=[];let last=0,start=0;const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())longTasks.push(e.duration);});observer.observe({type:'longtask'});
    const tick=t=>{start||=t;if(last)times.push(t-last);last=t;if(t-start<20000)return requestAnimationFrame(tick);observer.disconnect();times.sort((a,b)=>a-b);resolve({frames:times.length,fps:1000/(times.reduce((a,b)=>a+b,0)/times.length),p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],longTasks:longTasks.length,longTaskMs:longTasks.reduce((a,b)=>a+b,0),times});};requestAnimationFrame(tick);
   }));
  }finally{clearInterval(timer);}
  row.errors=g.errors;row.httpErrors=g.failedResponses;assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);await p.screenshot({path:path.join(out,`${pair}-${variant}.png`),scale:'css'});
  await g.close();g=null;save();
 }
 report.pairs=[1,2].map(pair=>{const a=report.runs.find(r=>r.pair===pair&&r.variant==='A'),b=report.runs.find(r=>r.pair===pair&&r.variant==='B');assert.equal(a.gpu,b.gpu);return {pair,fpsDelta:b.metrics.fps-a.metrics.fps,fpsPercent:100*(b.metrics.fps/a.metrics.fps-1),p95Delta:b.metrics.p95-a.metrics.p95,p95Percent:100*(b.metrics.p95/a.metrics.p95-1)};});
 report.ci95={fps:ci95(report.pairs.map(p=>p.fpsDelta)),p95:ci95(report.pairs.map(p=>p.p95Delta))};
 report.noiseCheck=report.pairs.every(p=>p.fpsPercent>=-5&&p.p95Percent<=5);
 report.validLoad=report.runs.every(r=>r.cpu.reduce((a,b)=>a+b,0)/r.cpu.length<20);
 report.ok=report.noiseCheck&&report.validLoad;
}catch(error){report.error=error.stack;process.exitCode=1;}
finally{save();await g?.close();await Promise.all(hosts.map(h=>new Promise(r=>h.close(r))));}
