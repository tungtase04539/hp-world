import fs from 'node:fs';
import os from 'node:os';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';

const out='C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-a',base=execFileSync('git',['rev-parse','tonghop']).toString().trim();
const src=fs.readFileSync('tools/perf.mjs','utf8'),start=src.indexOf('async ([x, z, yaw, pitch, dist]) => {'),end=src.indexOf('}, [x, z, yaw, pitch, dist]);',start);
assert.ok(start>=0&&end>start);const sample=Function('return ('+src.slice(start,end+1)+')')();
const report={base,sampler:'tools/perf.mjs unchanged RAF + MessageChannel sampler',samplerSha256:createHash('sha256').update(src).digest('hex'),method:'Five alternating fresh Chrome pairs; same seed/camera/TIER2; all source served from pinned tonghop versus working tree; each cafe/exercise/shuttle in day/night. CPU <20% for ten consecutive seconds before each launch.',pairs:[]};
const hosts=await Promise.all([serveActivities({port:16948,revision:base}),serveActivities({port:16949})]);let g;
const save=()=>fs.writeFileSync(out+'/perf.json',JSON.stringify(report,null,2));
const cpu=()=>os.cpus().reduce((s,c)=>({idle:s.idle+c.times.idle,total:s.total+Object.values(c.times).reduce((a,b)=>a+b,0)}),{idle:0,total:0});
async function quiet(){let previous=cpu(),n=0;const samples=[],at=Date.now();while(n<10){await new Promise(r=>setTimeout(r,1000));const next=cpu(),load=100*(1-(next.idle-previous.idle)/(next.total-previous.total));previous=next;samples.push(load);n=load<20?n+1:0;if(samples.length%30===0)console.log('Waiting for quiet CPU',load.toFixed(1));if(Date.now()-at>180000)throw Error('CPU did not remain below 20% for ten seconds; no performance certification');}return samples.slice(-10);}
try{
 for(let pair=0;pair<5;pair++){
  const result={};report.pairs.push(result);
  for(const lane of pair%2?['after','before']:['before','after']){
   console.log('Performance',pair+1,lane);let quietCPU;
   g=await openGame({port:lane==='before'?16948:16949,quality:'lite',viewport:{width:1280,height:720},seed:314159,blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'false'},beforeLaunch:async()=>quietCPU=await quiet(),beforeNavigate:async page=>page.addInitScript(()=>{const NativeDate=Date,offset=NativeDate.parse('2026-10-25T06:00:00+07:00')-NativeDate.now();globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}};})});
   assert.ok(g.hpReadyMs,JSON.stringify(g.errors));await g.cleanUI();const p=g.pg,cells={};
   await p.evaluate(()=>document.querySelector('[data-coach="resident.later"]')?.click());
   for(const [kind,id]of [['cafe','opera-tea'],['exercise','exercise-lake'],['shuttle','shuttle-opera']]){
    const point=await p.evaluate(async({id,kind})=>{
     if(document.getElementById('activityOverlay'))(await import('/js/ui3/activity-overlay.js')).closeActivity();
     (await import('/js/phone/registry.js')).closePhone();const point=__hp.life.points.find(p=>p.id===id);__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,400));
     await __hp.life.command(point,kind==='exercise'?'exercise':'join');__hp.life.open(id);return point;
    },{id,kind});
    for(const theme of ['day','night']){
     await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');},theme);
     cells[kind+'-'+theme]=await p.evaluate(sample,[point.x-1.5,point.z+2,.2,0,6]);
    }
   }
   result[lane]={quietCPU,tier:g.tier,gpu:g.gpu,cells,errors:g.errors,failedResponses:g.failedResponses};assert.equal(g.tier,2);assert.deepEqual(g.errors,[]);save();await g.close();g=null;
  }
 }
 report.metrics={};
 for(const cell of Object.keys(report.pairs[0].before.cells)){
  const metrics={};for(const key of ['fps','p95','cpuMs','cpuP95Ms']){const values=report.pairs.map(p=>p.after.cells[cell][key]-p.before.cells[cell][key]),mean=values.reduce((a,b)=>a+b,0)/5,sd=Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/4),half=2.776445*sd/Math.sqrt(5);metrics[key]={meanDelta:mean,ci95:[mean-half,mean+half]};}
  metrics.regression=metrics.fps.ci95[1]<0||metrics.p95.ci95[0]>0;report.metrics[cell]=metrics;
 }
 report.ok=Object.values(report.metrics).every(m=>!m.regression);
}catch(e){report.error=e.stack;throw e;}
finally{save();await g?.close();await Promise.all(hosts.map(h=>new Promise(r=>h.close(r))));}
