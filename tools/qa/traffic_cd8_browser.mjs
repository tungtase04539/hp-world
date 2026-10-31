// Five adjacent fresh-Chrome pairs for EACH view. openGame owns gpulock.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {openGame} from './launch.mjs';
import {serveActivities} from './traffic_cd6_host.mjs';
if(!String(process.env.NODE_OPTIONS||'').includes('traffic_cd8_chrome_register'))throw Error('CD8 Chrome window preload required');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.resolve(root,'../../traffic-cd-out/cd8'),source=process.argv[2]||'src-final';
const dest=path.join(out,'browser-'+source),fpsPath=path.join(dest,'fps.json');fs.mkdirSync(dest,{recursive:true});
process.env.CD8_WINDOW_AUDIT=path.join(dest,'launch-windows.jsonl');
const views=[['central',-35,79],['dbp',53,-459],['caudat',326.2171920320431,606.5328376374802]];
const results=fs.existsSync(fpsPath)?JSON.parse(fs.readFileSync(fpsPath,'utf8')):{source,liveRevision:'17b43484',policy:'adjacent fresh browsers, AB/BA, no quiet-host wait',rows:[]};
const save=()=>fs.writeFileSync(fpsPath,JSON.stringify(results,null,1));
const servers=[];let game;
try{
 servers.push(await serveActivities({root,port:17622,overlayJs:path.join(out,source)}));
 servers.push(await serveActivities({root,port:17623,revision:'17b43484'}));
 for(const [view,x,z]of views)for(let pair=0;pair<5;pair++){
  const versions=pair%2?['CD8','live']:['live','CD8'];
  for(const version of versions){
   if(results.rows.some(r=>r.view===view&&r.pair===pair&&r.version===version))continue;
   const started=Date.now(),ticks=os.cpus().map(c=>c.times);
   game=await openGame({port:version==='live'?17623:17622,quality:'lite',seed:1616,
    extra:'&qaTier=2&time=12&timefreeze=1',blockServiceWorkers:true});
   if(!game.hpReadyMs)throw Error('world not ready: '+version);
   await game.pg.evaluate(([x,z])=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.querySelector('[data-coach="resident.skip"]')?.click();document.querySelector('[data-coach="resident.later"]')?.click();
    __hp.camOcclusion(false);__hp.teleport(x,z,1,.3,35);
   },[x,z]);
   await game.pg.waitForTimeout(4500);
   const observation=await game.pg.evaluate(async()=>{
    const frames=[];let last=performance.now();
    for(let i=0;i<180;i++){await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-last);last=now;}
    return {frames,fps:1000/(frames.reduce((a,b)=>a+b,0)/frames.length),tier:__hp.tier,gpu:__hp.gpu,
     stats:__hp.traffic.stats(),check:__hp.traffic.check(),diag:__hp.diag()};
   });
   const row={view,pair,version,started,ended:Date.now(),hostTicksBefore:ticks,hostTicksAfter:os.cpus().map(c=>c.times),
    readyMs:game.hpReadyMs,errors:game.errors,failedResponses:game.failedResponses,...observation};
   await game.close();game=null;results.rows.push(row);save();console.log(view,pair,version,observation.fps);
  }
 }
}catch(error){results.failure=String(error.stack||error);save();throw error;}
finally{if(game)await game.close();fs.writeFileSync(path.join(dest,'served-source.json'),JSON.stringify(servers.map((server,index)=>({version:index?'live':'CD8',files:server.servedFiles})),null,1));for(const server of servers)await new Promise(resolve=>server.close(resolve));}

// Reuse the unchanged CD5 camera/head/pedestrian/avoidance observer. Its source
// is retained alongside the output; paths/default output are relocated and
// the child deadline allows a complete QUIET window before Chrome can start.
const original=path.resolve(out,'../cd5/browser.mjs'),visual=path.join(dest,'visual-observer.mjs');
const visualSource=fs.readFileSync(original,'utf8');
if(visualSource.split('timeout:180000').length!==2)throw Error('Trusted diagnostic timeout site moved');
fs.writeFileSync(visual,visualSource.replace("file:///C:/Users/Admin/hp-world-work/traffic-cd-out/cd4/qa_host.mjs",new URL('./traffic_cd6_host.mjs',import.meta.url).href).replace('timeout:180000','timeout:5400000'));
const env={...process.env,TRAFFIC_R2C_OUT:path.join(dest,'visual'),TRAFFIC_R3_PORT:'17624',CD6_BROWSER_SOURCE:path.join(out,source)};
delete env.TRAFFIC_R3_BASELINE_REV;delete env.TRAFFIC_R2C_BASELINE;delete env.TRAFFIC_R2C_RESUME;
try{
 const child=await promisify(execFile)(process.execPath,[visual],{cwd:root,env,timeout:5400000,maxBuffer:4*1048576});
 fs.writeFileSync(path.join(dest,'visual.log'),child.stdout+'\n'+child.stderr);
}catch(error){fs.writeFileSync(path.join(dest,'visual.log'),(error.stdout||'')+'\n'+(error.stderr||''));throw error;}
