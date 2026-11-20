// Packaged, isolated browser boots. Run through gpulock; fresh browser per run.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {openGame} from '../launch.mjs';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const out=path.resolve(arg('out','E/roadclear4-startup')),runs=+arg('runs','3');
const packages=arg('packages','pre3=E/dist-pre3,before=E/dist-before,after=E/dist').split(',').map(s=>s.split('='));
fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml'};
let root;
const server=http.createServer((req,res)=>{
 let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return;}
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const rows=[];
try{
 for(const tier of arg('tiers','1,3').split(',').map(Number))for(let run=0;run<runs;run++)for(const [phase,dir]of run%2?[...packages].reverse():packages){
  root=path.resolve(dir);let game,session;
  try{
   game=await openGame({port:server.address().port,quality:tier===1?'lite':'full',mobile:tier===1,viewport:{width:1280,height:720},deviceScaleFactor:1,start:false,seed:719,blockServiceWorkers:true,
    extra:'&qaTier='+tier+'&server=off&assetsrc=pages&memtour=0&perfstatic=1',
    beforeNavigate:async page=>{
     await page.route('**/*',route=>{const u=new URL(route.request().url());return ['http:','https:'].includes(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname)?route.abort():route.continue();});
     await page.addInitScript(()=>{
      let hp;Object.defineProperty(window,'__hp',{configurable:true,get:()=>hp,set:value=>{hp=value;if(value?.teleport&&!window.__roadclear4Ready)window.__roadclear4Ready=performance.now();}});
     });
     if(args.includes('--profile')){session=await page.context().newCDPSession(page);await session.send('Profiler.enable');await session.send('Profiler.start');}
    }});
   if(!game.hpReadyMs)throw Error('package failed to boot: '+game.errors.join('; '));
   const measurements=await game.pg.evaluate(()=>{
    const hp=window.__hp,gl=hp.renderer.getContext(),d=gl.getExtension('WEBGL_debug_renderer_info');
    hp.traffic?.setEnabled?.(false);
    return {readyMs:window.__roadclear4Ready,tier:hp.tier,gpu:hp.gpu,trafficFrozen:hp.perfStatic,renderer:d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):null,measures:performance.getEntriesByType('measure').map(m=>({name:m.name,start:m.startTime,duration:m.duration}))};
   });
   if(measurements.tier!==tier)throw Error('requested tier '+tier+', actual '+measurements.tier);
   const row={phase,run,tier,...measurements,pollReadyMs:game.hpReadyMs,errors:game.errors,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'))};
   if(session){const {profile}=await session.send('Profiler.stop');fs.writeFileSync(path.join(out,phase+'-t'+tier+'-'+run+'.cpuprofile'),JSON.stringify(profile));}
   rows.push(row);fs.writeFileSync(path.join(out,'timings.json'),JSON.stringify(rows,null,2));
   console.log('ROADCLEAR4_STARTUP '+JSON.stringify({...row,measures:undefined}));
   if(row.errors.length||!row.trafficFrozen||!/Metal/.test(row.renderer))process.exitCode=1;
  }finally{if(game)await game.close();}
 }
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
process.exit(process.exitCode||0);
