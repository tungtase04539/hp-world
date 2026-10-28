import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';

const out='C:/Users/Admin/hp-world-work/phaseD/ui3/act-overlay',base='ea3e845a',pairs=Number(process.env.ACT_PERF_PAIRS||5);
fs.mkdirSync(out,{recursive:true});const report={base,source:execFileSync('git',['rev-parse','HEAD']).toString().trim(),method:'Alternating independent fresh real Chrome contexts, iGPU TIER2, seed314159, same chess-opera camera; one open board and 10 legal UI moves with actual NPC replies; RAF samples during the journey. Baseline serves every source byte from the exact Git revision. No software renderer.',pairs:[]};
const hosts=await Promise.all([serveActivities({port:16906,revision:base}),serveActivities({port:16907})]);let g;
const save=()=>fs.writeFileSync(path.join(out,'perf.json'),JSON.stringify(report,null,2));
const cpu=()=>os.cpus().reduce((s,c)=>({idle:s.idle+c.times.idle,total:s.total+Object.values(c.times).reduce((a,b)=>a+b,0)}),{idle:0,total:0});
async function quiet(){
 let before=cpu(),consecutive=0;const samples=[],started=Date.now();
 while(consecutive<10){await new Promise(r=>setTimeout(r,1000));const next=cpu(),load=100*(1-(next.idle-before.idle)/(next.total-before.total));before=next;samples.push(load);consecutive=load<20?consecutive+1:0;
  if(samples.length%30===0)console.log('Waiting for CPU <20% for ten consecutive seconds; latest',load.toFixed(1)+'%');
  if(Date.now()-started>600000)throw Error('Shared machine did not reach quiet CPU <20% for 10 seconds; cannot certify performance');
 }
 return samples.slice(-10);
}
try{
 for(let pair=0;pair<pairs;pair++){
  const result={};report.pairs.push(result);
  for(const lane of pair%2?['after','before']:['before','after']){
   console.log('Perf',pair+1,lane);
   let quietCPU;
   g=await openGame({port:lane==='before'?16906:16907,quality:'lite',viewport:{width:1280,height:720},seed:314159,blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'false'},beforeLaunch:async()=>{quietCPU=await quiet();}});
   assert.ok(g.hpReadyMs&&g.startReadyMs,JSON.stringify(g.errors));const p=g.pg;
   await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.later"]')?.click();const point=__hp.life.points.find(p=>p.id==='chess-opera');__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,400));__hp.life.open(point.id);});
   await p.locator('[data-coach="life.chess.join"]').waitFor();await p.locator('[data-coach="life.chess.join"]').click();
   await p.waitForFunction(()=>__hp.life.states.get('chess-opera')?.game);await p.waitForTimeout(1000);
   await p.evaluate(()=>{globalThis.__actPerf={samples:[],last:0,active:true};const tick=t=>{const s=globalThis.__actPerf;if(!s.active)return;if(s.last)s.samples.push(t-s.last);s.last=t;requestAnimationFrame(tick);};requestAnimationFrame(tick);});
   for(let n=0;n<10;n++){
    const before=await p.evaluate(()=>__hp.life.states.get('chess-opera').game.ply);
    await p.evaluate(async lane=>{
      const {chooseMove}=await import('/js/shared/xiangqi.js'),game=__hp.life.states.get('chess-opera').game,[from,to]=chooseMove(game,1);
      if(lane==='before'){const buttons=document.querySelectorAll('.life-board button');buttons[from].click();document.querySelectorAll('.life-board button')[to].click();}
      else{document.querySelector(`.xq-piece:not([data-dying])[data-square="${from}"]`).click();document.querySelector(`.xq-piece:not([data-dying])[data-square="${to}"],.xq-spot:not([hidden])[data-square="${to}"]`).click();}
    },lane);
    await p.waitForFunction(before=>__hp.life.states.get('chess-opera').game.ply>before,before);await p.waitForTimeout(650);
   }
   const samples=await p.evaluate(()=>{__actPerf.active=false;return __actPerf.samples;});samples.sort((a,b)=>a-b);
   result[lane]={tier:g.tier,gpu:g.gpu,quietCPU,glass:await p.evaluate(()=>({mode:document.documentElement.dataset.glass,backdrop:getComputedStyle(document.querySelector('#activityOverlay')||document.querySelector('#phone'),'::backdrop').backdropFilter})),frames:samples.length,fps:1000/(samples.reduce((a,b)=>a+b,0)/samples.length),p95:samples[Math.floor(samples.length*.95)],samples,errors:g.errors,failedResponses:g.failedResponses};
   assert.equal(g.tier,2);assert.deepEqual(g.errors,[]);save();await g.close();g=null;
  }
 }
 const metrics={};for(const key of ['fps','p95']){const differences=report.pairs.map(p=>p.after[key]-p.before[key]),mean=differences.reduce((a,b)=>a+b,0)/pairs,sd=Math.sqrt(differences.reduce((s,x)=>s+(x-mean)**2,0)/(pairs-1)),critical=pairs===5?2.776:4.303;metrics[key]={meanDelta:mean,ci95:[mean-critical*sd/Math.sqrt(pairs),mean+critical*sd/Math.sqrt(pairs)]};}
 report.metrics=metrics;report.ok=true;
}catch(error){report.error=error.stack;throw error;}
finally{save();await g?.close();await Promise.all(hosts.map(h=>new Promise(r=>h.close(r))));}
