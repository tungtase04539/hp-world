// Diagnostic only: fresh exact baseline/current, CPU + rendering trace.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/ui3/act-overlay';
const original=execFileSync('git',['write-tree'],{encoding:'utf8'}).trim();
for(const lane of ['before','original','after']){
 const host=await serveActivities({port:16908,revision:lane==='before'?'ea3e845a':lane==='original'?original:null});let g;
 try{
  console.log('Profile',lane);
  g=await openGame({port:16908,quality:'lite',seed:314159,blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'false'}});const p=g.pg;
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.later"]')?.click();const point=__hp.life.points.find(p=>p.id==='chess-opera');__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,400));__hp.life.open(point.id);});
  await p.locator('[data-coach="life.chess.join"]').click();await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game);await p.waitForTimeout(1000);
  const cdp=await g.ctx.newCDPSession(p),events=[];await cdp.send('Performance.enable');await cdp.send('Profiler.enable');await cdp.send('Profiler.start');
  cdp.on('Tracing.dataCollected',data=>events.push(...data.value));
  await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing',transferMode:'ReportEvents'});
  const initial=await cdp.send('Performance.getMetrics');
  for(let n=0;n<10;n++){
   const before=await p.evaluate(()=>__hp.life.states.get('chess-opera').game.ply);
   await p.evaluate(async lane=>{const {chooseMove}=await import('/js/shared/xiangqi.js'),game=__hp.life.states.get('chess-opera').game,[from,to]=chooseMove(game,1);if(lane==='before'){const b=document.querySelectorAll('.life-board button');b[from].click();document.querySelectorAll('.life-board button')[to].click();}else{document.querySelector(`.xq-piece:not([data-dying])[data-square="${from}"]`).click();document.querySelector(`.xq-piece:not([data-dying])[data-square="${to}"],.xq-spot:not([hidden])[data-square="${to}"]`).click();}},lane);
   await p.waitForFunction(before=>__hp.life.states.get('chess-opera').game.ply>before,before);await p.waitForTimeout(650);
  }
  const metrics=await cdp.send('Performance.getMetrics'),profile=await cdp.send('Profiler.stop');
  const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));await cdp.send('Tracing.end');await done;
  fs.writeFileSync(out+`/profile-${lane}.json`,JSON.stringify({tier:g.tier,gpu:g.gpu,initial,metrics,...profile}));
  fs.writeFileSync(out+`/trace-${lane}.json`,JSON.stringify({traceEvents:events}));
  const sums={};for(const event of events)if(event.ph==='X'&&event.dur)sums[event.name]=(sums[event.name]||0)+event.dur/1000;
  fs.writeFileSync(out+`/trace-${lane}-summary.json`,JSON.stringify(Object.fromEntries(Object.entries(sums).sort((a,b)=>b[1]-a[1])),null,2));
  console.log(lane,Object.entries(sums).filter(([k])=>['Paint','Layout','UpdateLayoutTree','FunctionCall','EvaluateScript'].includes(k)));
 }finally{await g?.close();await new Promise(r=>host.close(r));}
}
