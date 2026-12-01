// P-SHELL A/B against exact tonghop text. Existing tools/perf.mjs sampler.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {openGame} from './launch.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/p-shell/perf';
const fallback=process.env.PSHELL_PAGES||'C:/Users/Admin/hp-world-work/phaseD/ui3/c-tokens/pages';
fs.mkdirSync(out,{recursive:true});
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']});
const base=git('rev-parse','tonghop').trim(),overrides=new Map();
for(const name of git('diff','--name-only',base,'--','index.html','js','css').trim().split(/\r?\n/).filter(Boolean)){
  try{overrides.set(name,git('show',base+':'+name));}catch{}
}
// Extract the unchanged sampler to avoid inventing a cheaper perf measurement.
const perf=fs.readFileSync(path.join(root,'tools/perf.mjs'),'utf8');
const start=perf.indexOf('async ([x, z, yaw, pitch, dist]) => {');
const end=perf.indexOf('\n    }, [x, z, yaw, pitch, dist]);',start);
if(start<0||end<0)throw Error('Existing perf sampler changed; review before running');
const sample=Function('return ('+perf.slice(start,end)+'\n})')();
const views=[['cam_spawn',0,60,0,.12,12],['street_s482',-165,482,0,.07,7],['junction_quanhoa',-20,162,1.2,.09,9],['high_center',-150,150,.6,.55,160],['lake',-500,230,2.4,.45,120]];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname).slice(1)||'index.html';
  const baseline=url.searchParams.has('pshellBase')||req.headers.referer?.includes('pshellBase');
  try{
    let file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error('path');
    let bytes;
    if(baseline&&overrides.has(name))bytes=overrides.get(name);
    else if(fs.existsSync(file))bytes=fs.readFileSync(file);
    else{file=path.resolve(fallback,name);if(!file.startsWith(path.resolve(fallback)+path.sep))throw Error('path');bytes=fs.existsSync(file)?fs.readFileSync(file):gunzipSync(fs.readFileSync(file+'.gz'));}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
  }catch{res.writeHead(404).end();}
});
const report={base,sampler:'unchanged tools/perf.mjs: 5 views, 90 RAF + 120 MessageChannel samples',runs:[]};
const cpu=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
await new Promise(r=>server.listen(15101,'127.0.0.1',r));
try{
  for(const tier of [1,3])for(const variant of ['baseline','shell']){
    const load=[];for(let i=0;i<3;i++){const a=cpu();await new Promise(r=>setTimeout(r,1000));const b=cpu();load.push(100*(1-(b.idle-a.idle)/(b.total-a.total)));}
    const run={tierRequested:tier,variant,hostCpu:load};report.runs.push(run);
    if(Math.max(...load)>10){run.status='machine_busy';continue;}
    const g=await openGame({port:15101,quality:tier===1?'lite':'full',seed:1828,extra:'&qaTier='+tier+'&time=12&timefreeze=1&assetsrc=pages',blockServiceWorkers:true,
      beforeNavigate:async pg=>{
        // Interception covers module subrequests whose Referer is a module URL.
        if(variant==='baseline')await pg.route('**/*',route=>{
          const name=new URL(route.request().url()).pathname.slice(1);
          return overrides.has(name)?route.fulfill({status:200,contentType:types[path.extname(name)],body:overrides.get(name)}):route.continue();
        });
      }});
    try{
      if(!g.hpReadyMs||!g.startReadyMs)throw Error('Game did not start');
      run.tier=g.tier;run.gpu=g.gpu;run.views={};
      await g.pg.waitForTimeout(8000);
      await g.pg.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('./js/phone/registry.js')).openPhone();});
      for(const [id,...view] of views)run.views[id]=await g.pg.evaluate(sample,view);
      run.errors=g.errors;run.status=g.errors.length?'errors':'measured';
    }finally{await g.close();}
    fs.writeFileSync(path.join(out,'perf.json'),JSON.stringify(report,null,2));
  }
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,'perf.json'),JSON.stringify(report,null,2));}
console.log(JSON.stringify(report.runs.map(({variant,tierRequested,status,hostCpu})=>({variant,tierRequested,status,hostCpu}))));
process.exitCode=report.runs.every(r=>r.status==='measured')?0:2;
