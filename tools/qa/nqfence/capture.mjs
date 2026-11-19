// NQFENCE1: offline packaged game, native GPU only; loopback ports are allocated by the OS.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
import {NQ_PLAN as P} from '../../../js/lm/thptnq_plan.js';
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const root=path.resolve(arg('--root','E/base-dist')),out=path.resolve(arg('--out','/Users/macstudio/hp-world-work/jobs-out/FENCE_SHARED')),phase=arg('--phase','before');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{try{if(req.url==='/__fence_audit.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(new URL('./browser-audit.js',import.meta.url)));return;}const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',f=path.resolve(root,rel);if(!f.startsWith(root+'/')||rel.split('/').some(v=>v.startsWith('.')))throw Error('path');res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']});
 for(const tier of arg('--tiers','3,1').split(',').map(Number)){
  const context=await browser.newContext({viewport:{width:1200,height:750},serviceWorkers:'block',deviceScaleFactor:1});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await context.addInitScript(()=>{let seed=73041;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&server=off&time=13.5&timefreeze=1&perfstatic=1&assetsrc=pages&memtour=0`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport&&__hp.world?.lmProc?.built?.thptnq,null,{timeout:300000});
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();__hp.pinQuality(true);__hp.setPR(1);__hp.weather.force('clear',true);__hp.teleport(-220,321,0,.1,.1);});
  await page.waitForFunction(()=>__hp.world.lmProc.complete,null,{timeout:240000});
  const receipt=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));
  if(receipt.tier!==tier||!/Apple|Metal/.test(receipt.gpu)||/SwiftShader/.test(receipt.gpu))throw Error('native GPU/tier mismatch '+JSON.stringify(receipt));
  await page.evaluate(()=>{const c=__hp.renderer.domElement;c.dataset.nqFence='1';const s=document.createElement('style');s.textContent='body *{visibility:hidden!important}canvas[data-nq-fence]{visibility:visible!important}';document.head.append(s);});
  const mid=R=>R.reduce((a,p)=>a.map((v,i)=>v+p[i]/R.length),[0,0]);
  const c=mid(P.lot),shed=mid(P.elements.N1.poly),poses=[{id:'owner-N1',eye:[shed[0],3.6,shed[1]-1.2],target:[shed[0]+12,3.6,shed[1]+4]}];
  for(const [i,v]of P.lot.entries()){const dx=c[0]-v[0],dz=c[1]-v[1],d=Math.hypot(dx,dz);poses.push({id:'corner-'+i,eye:[v[0]+dx/d*2,3.6,v[1]+dz/d*2],target:[v[0],3.6,v[1]]});poses.push({id:'street-'+i,eye:[v[0]-dx/d*5,3.6,v[1]-dz/d*5],target:[v[0],3.6,v[1]]});}
  if(arg('--quick','0')==='1')poses.splice(1);
  for(const night of [false,true]){if(arg('--quick','0')!=='1'){await page.evaluate(n=>__hp.setTime(n?.88:.56),night);await page.waitForTimeout(300);const audit=await page.evaluate(async P=>{const {gpuPerimeter}=await import('/__fence_audit.js');return gpuPerimeter(__hp,P);},P);fs.writeFileSync(path.join(out,`${phase}-T${tier}-${night?'night':'day'}-pixels.json`),JSON.stringify(audit));console.log(JSON.stringify({phase,tier,night,gpuLeaks:audit.leakingMetres}));}for(const pose of poses){await page.evaluate(async({pose,night})=>{const T=await import('/lib/three.module.js');__hp.setTime(night?.88:.56);const cam=new T.PerspectiveCamera(65,1200/750,.08,3000);cam.position.fromArray(pose.eye);cam.lookAt(...pose.target);cam.updateMatrixWorld(true);__hp._aerialCam=cam;__hp.player.group.visible=false;},{pose,night});await page.waitForTimeout(450);await page.screenshot({path:path.join(out,`${phase}-T${tier}-${night?'night':'day'}-${pose.id}.jpg`),type:'jpeg',quality:82});}}
  fs.writeFileSync(path.join(out,`${phase}-T${tier}-receipt.json`),JSON.stringify({...receipt,phase,root,errors,poses},null,2));console.log(JSON.stringify({phase,...receipt,errors}));await context.close();
 }
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
