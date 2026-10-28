import fs from 'node:fs';
import os from 'node:os';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-b',base='ea3e845a';
const report={base,method:'Three alternating fresh Chrome pairs; same seed, fish location, camera, actual saved gear, TIER2. Before is the entire tonghop source revision. Native RAF, frame cap/vsync disabled, quiet CPU <20% for ten seconds. Open fishing view idle for eight seconds; results do not certify other activities/devices.',pairs:[]};
const hosts=[await serveActivities({port:16968,revision:base}),await serveActivities({port:16969})];let g;
const cpu=()=>os.cpus().reduce((s,c)=>({idle:s.idle+c.times.idle,total:s.total+Object.values(c.times).reduce((a,b)=>a+b,0)}),{idle:0,total:0});
async function quiet(){let previous=cpu(),n=0;const samples=[],start=Date.now();while(n<10){await new Promise(r=>setTimeout(r,1000));const next=cpu(),load=100*(1-(next.idle-previous.idle)/(next.total-previous.total));previous=next;samples.push(load);n=load<20?n+1:0;if(Date.now()-start>600000)throw Error('CPU did not become quiet');}return samples.slice(-10);}
try{
 for(let i=0;i<3;i++){const pair={};report.pairs.push(pair);for(const lane of i%2?['after','before']:['before','after']){
  console.log('Perf pair',i+1,lane);let quietCPU;
  g=await openGame({port:lane==='before'?16968:16969,quality:'lite',viewport:{width:1280,height:720},seed:314159,blockServiceWorkers:true,chromeArgs:['--disable-gpu-vsync','--disable-frame-rate-limit'],extra:'&assetsrc=pages&qaTier=2&time=16&timefreeze=1&weather=cold',initialStorage:{'hp3d.coach.enabled':'false','hp3d.life2.solo.v1':JSON.stringify({coins:20500,items:{life2_rod:1,life2_bait:5},stamps:[],daily:{day:'',earned:0}})},beforeLaunch:async()=>{quietCPU=await quiet();}});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));await g.cleanUI();const p=g.pg;
  await p.evaluate(async lane=>{__hp.teleport(-450,-52,.28,.5,12);await new Promise(r=>setTimeout(r,400));if(lane==='before')(await import('/js/phone/registry.js')).openPhone('activities',{activity:'thu-vui',leisure:'fish'});else (await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:'fish'});},lane);
  await p.waitForTimeout(1500);
  const samples=await p.evaluate(()=>new Promise(resolve=>{const values=[];let last,start;function tick(t){start??=t;if(last)values.push(t-last);last=t;if(t-start>=8000)resolve(values);else requestAnimationFrame(tick);}requestAnimationFrame(tick);}));samples.sort((a,b)=>a-b);
  pair[lane]={quietCPU,tier:g.tier,gpu:g.gpu,fps:1000/(samples.reduce((a,b)=>a+b,0)/samples.length),p95:samples[Math.floor(samples.length*.95)],samples,errors:g.errors};assert.deepEqual(g.errors,[]);assert.equal(g.tier,2);await g.close();g=null;
  fs.writeFileSync(out+'/perf.json',JSON.stringify(report,null,2));
 }}
 report.metrics={};for(const key of ['fps','p95']){const values=report.pairs.map(p=>p.after[key]-p.before[key]),mean=values.reduce((a,b)=>a+b,0)/3,sd=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/2);report.metrics[key]={meanDelta:mean,ci95:[mean-4.303*sd/Math.sqrt(3),mean+4.303*sd/Math.sqrt(3)]};}report.ok=true;console.log(JSON.stringify(report.metrics));
}catch(e){report.error=e.stack;throw e;}finally{fs.writeFileSync(out+'/perf.json',JSON.stringify(report,null,2));await g?.close();for(const host of hosts)await new Promise(r=>host.close(r));}
