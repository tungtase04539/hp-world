// Same five-view, 90 RAF + 120 MessageChannel sampler as tools/perf.mjs.
// Leave HUD visible to include this task's cost; no gameplay progression fixture.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
const out=path.resolve(process.env.HPW_TOUCH_PERF_OUT||'../ui3/h-touch/perf');fs.mkdirSync(out,{recursive:true});
process.env.HPW_TOUCH_SERVE_ONLY='1';
const {server}=await import('./ui3_htouch.mjs');
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:16*1024*1024});
const base=git('rev-parse',process.env.HPW_TOUCH_BASE||'50ccb8ae').trim();
const src=fs.readFileSync('tools/perf.mjs','utf8'),begin=src.indexOf('async ([x, z, yaw, pitch, dist]) => {'),end=src.indexOf('}, [x, z, yaw, pitch, dist]);',begin);
const sample=new Function(`return (${src.slice(begin,end+1)})`)();
const views=new Function(`return ${src.match(/const VIEWS = (\[[\s\S]*?\n\]);/)[1]}`)();
const files=git('diff','--name-only',base,'HEAD').trim().split(/\r?\n/).filter(f=>/\.(?:js|css|html)$/.test(f));
for(const f of ['js/ui/touch.js','js/ui/wheel.js','css/touch.css','css/wheel.css'])if(!files.includes(f))files.push(f);
const overrides=Object.fromEntries(files.flatMap(f=>{try{return [[f,git('show',`${base}:${f}`)]];}catch{return [];}}));
const cpuTimes=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
const report={baseline:base,method:'Unchanged tools/perf.mjs sampler, five views, HUD visible, sequential A/B; busy host is not acceptance',runs:[]};
const save=()=>fs.writeFileSync(`${out}/perf.json`,JSON.stringify(report,null,2));
try{
 for(const tier of [1,3])for(const variant of ['baseline','touch']){
  const row={tierRequested:tier,variant,views:{},hostCpu:[]};report.runs.push(row);save();let g;
  try{
   g=await openGame({port:15420,mobile:true,quality:tier===1?'lite':'full',viewport:{width:390,height:844},seed:314159,extra:`&qaTier=${tier}&time=12&timefreeze=1`,blockServiceWorkers:true,
    beforeLaunch:async()=>{for(let i=0;i<3;i++){const a=cpuTimes();await new Promise(r=>setTimeout(r,1000));const b=cpuTimes();row.hostCpu.push(100*(1-(b.idle-a.idle)/(b.total-a.total)));}},
    beforeNavigate:async p=>{if(variant==='baseline')await p.route('**/*',route=>{const f=new URL(route.request().url()).pathname.slice(1);return Object.hasOwn(overrides,f)?route.fulfill({body:overrides[f],contentType:f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'text/javascript'}):route.continue();});}
   });
   row.tier=g.tier;row.gpu=g.gpu;row.ready=!!g.hpReadyMs;
   if(!g.hpReadyMs)throw new Error('Game did not start');
   await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});
   await g.pg.waitForTimeout(8000);
   for(const [id,...v] of views){row.views[id]=await g.pg.evaluate(sample,v);save();}
   row.errors=g.errors;row.status=Math.max(...row.hostCpu)>10?'machine_busy':g.errors.length?'errors':'measured';
  }catch(e){row.failure=e.stack;row.status='failed';}
  finally{await g?.close();save();}
 }
}finally{await new Promise(r=>server.close(r));save();}
console.log(JSON.stringify(report.runs.map(({tierRequested,variant,status,hostCpu})=>({tierRequested,variant,status,hostCpu}))));
process.exitCode=report.runs.every(r=>r.status==='measured')?0:2;
