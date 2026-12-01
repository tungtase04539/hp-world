// Local, dependency-free ACT1F server; browser packages are supplied by the host.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
export const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
export const root=path.resolve(arg('root','.'));
export const out=path.resolve(arg('out','/work/evidence/act1f'));
export function save(name,data){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');}
export async function serve({html='',base=arg('base','33d717d')}={}){
 const cache=new Map(),remaps=[];
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg','.ico':'image/x-icon'};
 const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
  if(rel==='act1f.html'){res.writeHead(200,{'Content-Type':'text/html'}).end(html);return;}
  try{
   if(rel.startsWith('__act1f_base/')){
    const file=rel.slice('__act1f_base/'.length);
    if(!/^js\/act3d\/chess-(pieces|outline|set-data)\.js$/.test(file))throw Error('base path');
    if(!cache.has(file))cache.set(file,execFileSync('git',['show',base+':'+file],{cwd:root,maxBuffer:2e6}));
    res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(cache.get(file));return;
   }
   let file=path.resolve(root,rel);if(!file.startsWith(root+path.sep))throw Error('path');
   if(!process.argv.includes('--gpu')&&rel.startsWith('assets/')){
    const lite=path.resolve(root,rel.replace(/^assets\//,'assets_lite/'));
    if(fs.existsSync(lite)){file=lite;if(!remaps.includes(rel))remaps.push(rel);}
   }
   if(!fs.statSync(file).isFile())throw Error('file');
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
   fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {origin:'http://127.0.0.1:'+server.address().port,remaps,close(){server.closeAllConnections();return new Promise(r=>server.close(r));}};
}
export async function launch(){
 const gpu=process.argv.includes('--gpu'),{chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 return chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:!process.argv.includes('--headed'),timeout:180000,args:[...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),...(!gpu?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]),'--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio']});
}
export async function enter(page,origin,{tier=1,width=390,height=844,dpr=3}={}){
 const errors=[],requests=[];page.setDefaultTimeout(600000);
 const report=stage=>console.log('enter: '+stage);
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)requests.push({url:r.url(),status:r.status()});});
 await page.addInitScript(()=>{localStorage.setItem('hp3d.coach.enabled','false');localStorage.setItem('hp.audio.v1',JSON.stringify({muted:true,master:0,music:0,sfx:0,ambience:0}));import('/js/gamehooks.js').then(m=>m.on('worldReady',g=>{window.__act1fGame=g;}));});
 report('load');await page.goto(origin+`/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&labels=0&weather=clear&hlod=0&time=21&timefreeze=1&server=off`,{waitUntil:'domcontentloaded',timeout:300000});
 report('world');await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'));
 report('start');await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else document.getElementById('startBtn').click();});
 report('title hidden');await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'));
 await page.evaluate(()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();document.querySelector('#feedbackLater')?.click();__hp.pinQuality(true);});
 report('ready');return {errors,requests,device:await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,dpr:devicePixelRatio,rendererRatio:__hp.renderer.getPixelRatio()}))};
}
export const frames=(page,n=2)=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},n);
