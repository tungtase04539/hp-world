// One software Chromium per session. Matches /opt/box/game-shot.mjs entry/ready protocol.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
export const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const qa=fileURLToPath(new URL('./',import.meta.url));
export async function session(root,out,url,options={}) {
 fs.mkdirSync(out,{recursive:true});
 const viewport=options.viewport||{width:640,height:360},deviceScaleFactor=options.deviceScaleFactor||1;
 const log={root,url,viewport,deviceScaleFactor,hardwareRequested:!!options.hardware,pageerrors:[],consoleErrors:[],failed:[],assetFallback:[],shots:[],note:options.hardware?'Hardware requested; verify recorded renderer. No performance measurements.':'Software GL; no performance measurements.'};
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://local').pathname);let f=path.resolve(root,'.'+u);
  if(u.startsWith('/tools/qa/e15/')) f=path.join(qa,u.slice('/tools/qa/e15/'.length));
  if(!f.startsWith(root+'/')&&!f.startsWith(qa))return res.writeHead(403).end();
  if(options.files?.[u])f=options.files[u]; // Explicit read-only QA inputs, e.g. the supplied baseline module.
  if(!fs.existsSync(f)&&u.startsWith('/assets/')&&u.endsWith('.glb')) {const g=path.join(root,'assets_lite',u.slice('/assets/'.length));if(fs.existsSync(g)){log.assetFallback.push(u);f=g;}}
  try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');const b=fs.readFileSync(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'}).end(b);}catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 let browser;
 try {browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage',...(options.hardware?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),'--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});}
 catch(error){server.close();throw error;}
 const context=await browser.newContext({viewport,deviceScaleFactor,serviceWorkers:'block'}),page=await context.newPage();
 page.on('pageerror',e=>log.pageerrors.push(e.message));page.on('console',m=>{if(m.type()==='error')log.consoleErrors.push(m.text().slice(0,400));});
 page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))log.failed.push([r.url(),r.failure()]);});
 page.on('response',r=>{if(r.status()>=400)log.failed.push([r.url(),r.status()]);});
 const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(log,null,2));
 const heartbeat=setInterval(save,30000);heartbeat.unref();
 try{await page.goto('http://127.0.0.1:'+server.address().port+url,{waitUntil:'domcontentloaded',timeout:300000});}
 catch(error){clearInterval(heartbeat);save();await browser.close();server.close();throw error;}
 return {page,log,save,async close(){clearInterval(heartbeat);save();await browser.close();server.close();}};
}
export async function enter(s,time) {
 const {page,log}=s;log.phase='wait hp';s.save();
 await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:900000,polling:1000});
 log.phase='wait world';s.save();
 await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000,polling:1000});
 log.phase='enter';s.save();
 log.entry=await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const b=document.getElementById('mpSolo')||document.getElementById('startBtn');b?.click();return b?.id;});
 await page.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:600000,polling:1000});
 await page.evaluate(t=>{__hp.pinQuality(true);__hp.setTime(t/24);document.querySelector('[data-coach="resident.later"]')?.click();const st=document.createElement('style');st.textContent='body>*:not(#scene){visibility:hidden!important}';document.head.appendChild(st);},time);
 log.phase='entered';
 log.tier=await page.evaluate(()=>__hp.tier);await sleep(15000);s.save();
}
