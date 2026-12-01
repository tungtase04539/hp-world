// Packaged, local-only real GPU proof. Run through tools/qa/gpulock.mjs.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {openGame} from '../launch.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const root=path.resolve(arg('root','E/dist')),out=path.resolve(arg('out','E/shots')),tag=arg('tag','after');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{try{const url=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!f.startsWith(root+path.sep))throw Error('path');res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(f).on('error',()=>{res.writeHead(404);res.end();}).pipe(res);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const report={tag,root,runs:[]};
try{for(const tier of arg('tiers','3,1').split(',').map(Number)){
 let g;const run={tier,shots:[]};report.runs.push(run);
 try{
  g=await openGame({port:server.address().port,quality:tier===1?'lite':'full',viewport:tier===1?{width:960,height:540}:{width:1280,height:720},mobile:tier===1,deviceScaleFactor:1,seed:2401,blockServiceWorkers:true,extra:`&qaTier=${tier}&server=off&v2=0&nq2011=0&schools2011=0&time=21&timefreeze=1&weather=clear&labels=0&aq=0&assetsrc=pages`});
  if(!g.hpReadyMs)throw Error('world unavailable');
  const pg=g.pg;run.gpu=g.gpu;run.actualTier=g.tier;
  await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();const s=document.createElement('style');s.textContent='body>*:not(#scene){visibility:hidden!important}';document.head.appendChild(s);__hp.pinQuality(true);});
  if(arg('photometry','0')==='1')await pg.evaluate(()=>{__hp.traffic.setEnabled(false);__hp.npc4?.setEnabled?.(false);for(const v of __hp.vehicles)v.mesh.visible=false;});
  await pg.waitForTimeout(2000);
  const poses=await pg.evaluate(async()=>{const {BRIDGE_WAYS}=await import('/js/mapdata.js');const W=BRIDGE_WAYS.filter(w=>w.kind==='span'||w.kind==='ramp');const views=[];
   // Two independently measured offending lower-level shafts, seen on upper asphalt.
   const w=W.find(w=>w.id===738297304),i=16,a=w.pts[i],b=w.pts[i+12];views.push({name:'owner',p:[a[0],a[2]+1.6,a[1]],look:[b[0],b[2]+1.3,b[1]]});
   for(const w of W){for(const [name,j,k]of [['start',2,12],['end',w.pts.length-3,w.pts.length-13]]){const a=w.pts[j],b=w.pts[k];views.push({name:w.id+'-'+name,p:[a[0],a[2]+1.7,a[1]],look:[b[0],b[2]+1.6,b[1]]});}}
   views.push({name:'interchange',p:[-50,360,-790],look:[-50,5,-900]});return views;});
  for(const time of arg('times','21,10').split(',').map(Number))for(const p of poses.filter(p=>!arg('poses','')||arg('poses','').split(',').includes(p.name))){
   await pg.evaluate(({p,time})=>{const h=__hp;h.setTime(time/24);h.teleport(p.p[0],p.p[2]);h.camOcclusion?.(false);const c=new h.THREE.PerspectiveCamera(62,h.camera.aspect,.1,6000);c.position.fromArray(p.p);c.lookAt(...p.look);h._aerialCam=c;}, {p,time});
   await pg.waitForTimeout(p.name==='owner'?1200:150);await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const file=`${tag}-t${tier}-${time}-${p.name}.png`;await pg.screenshot({path:path.join(out,file),timeout:60000});run.shots.push({...p,time,file});fs.writeFileSync(path.join(out,tag+'-capture.json'),JSON.stringify(report,null,2));
  }
  run.pageErrors=g.errors;run.diag=await pg.evaluate(()=>__hp.diag());
 }catch(e){run.error=String(e.stack||e);}finally{await g?.close();}
}}
finally{fs.writeFileSync(path.join(out,tag+'-capture.json'),JSON.stringify(report,null,2));server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log('HVTLAMP_CAPTURE '+JSON.stringify(report.runs.map(r=>({tier:r.tier,gpu:r.gpu,shots:r.shots.length,pageErrors:r.pageErrors,error:r.error}))));
if(report.runs.some(r=>r.error||r.pageErrors?.length))process.exitCode=1;
