// MOBILE-BOUNCE: loopback/PGlite only, system Chrome, no live identity service.
// node --no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc tools/qa/mobile_bounce.mjs --suite entries
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {installMemoryProbe,sampleMemory} from './mobile_bounce_metrics.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {POLICY_VERSION} from '../../js/demo_content.js';

const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1];};
const suite=arg('suite','entries'),out=path.resolve(arg('out','C:/Users/Admin/hp-world-work/mobile-bounce-out'));
const port=Number(arg('port','17800')),origin=`http://127.0.0.1:${port}`,root=process.cwd();
assert.ok(Number.isInteger(port)&&((port>=17800&&port<=17837)||(port>=17920&&port<=17957)));fs.mkdirSync(out,{recursive:true});
const git=(...a)=>execFileSync('git',a,{cwd:root,maxBuffer:300*1024*1024,stdio:['ignore','pipe','pipe']});
const report={suite,started:new Date().toISOString(),head:git('rev-parse','HEAD').toString().trim(),method:'Local real game/HTTP/WS/PGlite. Android UA/touch/DPR3, CPU/network CDP. No production calls. GPU bytes are WebGL allocations estimated before first getContext; decoded cache is an upper bound, not eviction telemetry.',runs:[]};
const reportFile=path.join(out,`mobile-${suite}.json`),save=()=>fs.writeFileSync(reportFile,JSON.stringify(report,null,2),'utf8');
const autosave=setInterval(save,5000);autosave.unref();
let serveRoot=root,assetSha,audioSha,backend,browser,release;
const assetCache=new Map();
function setRoot(dir){serveRoot=dir;assetSha=fs.readFileSync(path.join(dir,'js/assets.js'),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];audioSha=JSON.parse(fs.readFileSync(path.join(dir,'content/audio/manifest.json'),'utf8')).storageSha;}
function snapshot(rev){
  const sha=git('rev-parse',rev).toString().trim(),dir=path.join(out,'snapshots',sha);
  if(!fs.existsSync(path.join(dir,'.snapshot-sha'))){fs.mkdirSync(dir,{recursive:true});const tar=dir+'.tar';git('archive','--format=tar','--output='+tar,sha,'index.html','js','css','content','lib','assets','manifest.json','sw.js');execFileSync('tar',['-xf',path.basename(tar),'-C',path.basename(dir)],{cwd:path.dirname(tar),windowsHide:true});fs.writeFileSync(path.join(dir,'.snapshot-sha'),sha);}
  assert.equal(fs.readFileSync(path.join(dir,'.snapshot-sha'),'utf8'),sha);return dir;
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm','.webmanifest':'application/manifest+json'};
const host=http.createServer((req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,origin).pathname).slice(1)||'index.html';
    if(name==='favicon.ico')return res.writeHead(204).end();
    if(name.split(/[\\/]/).includes('..')||name.startsWith('server/'))return res.writeHead(403).end();
    let bytes;const file=path.join(serveRoot,name);
    if(fs.existsSync(file)&&fs.statSync(file).isFile())bytes=fs.readFileSync(file);
    else if(/^(assets|assets_lite)\//.test(name)){
      const part=name.match(/\.part(\d+)$/),original=part?name.slice(0,part.index):name,key=(name.includes('/audio/')?audioSha:assetSha)+':'+original;
      if(!assetCache.has(key))assetCache.set(key,git('show',key));bytes=assetCache.get(key);
      if(part){const size=24*1024*1024;bytes=bytes.subarray(Number(part[1])*size,(Number(part[1])+1)*size);}
    }else throw Error('missing');
    res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream','Cache-Control':/^(assets|assets_lite)\//.test(name)?'public,max-age=31536000':'no-store'}).end(bytes);
  }catch{res.writeHead(404).end();}
});
const ANDROID='Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36';
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const networks={fast3g:{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8,uploadThroughput:750*1024/8,connectionType:'cellular3g'},'4g':{offline:false,latency:40,downloadThroughput:10*1024*1024/8,uploadThroughput:5*1024*1024/8,connectionType:'cellular4g'}};

async function contextFor(row,{instrument=!process.argv.includes('--functional'),existingContext=null}={}){
  const viewport=row.orientation==='landscape'?{width:844,height:390}:{width:390,height:844};
  const ctx=existingContext||await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:3,userAgent:row.ios?IPHONE:ANDROID,serviceWorkers:'block'});
  if(!existingContext){
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(!['127.0.0.1','localhost'].includes(u.hostname))return r.abort('blockedbyclient');return r.continue();});
  await ctx.addInitScript(({memory,policy,flow})=>{
    Object.defineProperty(navigator,'deviceMemory',{get:()=>memory,configurable:true});
    Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4,configurable:true});
    localStorage.setItem('hp3d.demoSeen.v1',policy);
    if(flow==='online')localStorage.removeItem('hp3d.mp.v1');
    let seed=314159;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  },{memory:row.memory||4,policy:POLICY_VERSION,flow:row.flow});
  if(instrument)await ctx.addInitScript(`(${installMemoryProbe.toString()})();window.__mbSample=${sampleMemory.toString()};window.addEventListener('hp3d:boot-ready',()=>{window.__mb.boot100=window.__mbSample();});`);
  }
  const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);row.logs=[];row.errors=[];row.httpErrors=[];row.navigations=[];row.documentRequests=[];row.requests=[];
  const log=(type,message)=>{row.logs.push({type,message:message.slice(0,700)});if(row.logs.length>200)row.logs.shift();};
  p.on('console',m=>{log(m.type(),m.text());if(m.type()==='error')row.errors.push(m.text().slice(0,500));});
  p.on('pageerror',e=>{row.errors.push('pageerror: '+e.message);log('pageerror',e.message);});
  p.on('framenavigated',f=>{if(f===p.mainFrame()){const u=new URL(f.url());row.navigations.push({path:u.pathname,search:u.search,at:Date.now()});}});
  p.on('response',r=>{if(r.status()>=400)row.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
  p.on('request',r=>{const u=new URL(r.url());if(r.isNavigationRequest()&&r.frame()===p.mainFrame())row.documentRequests.push({path:u.pathname,search:u.search,at:Date.now()});if(u.pathname.startsWith('/v1/'))row.requests.push({method:r.method(),path:u.pathname});});
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:row.cpu||4});
  // Playwright routing disables the HTTP cache. Restore it explicitly for the
  // five-entry sequence and record actual cache hits instead of assuming them.
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:false});
  row.networkObserved={cacheHits:0,encodedBytes:0};
  cdp.on('Network.requestServedFromCache',()=>row.networkObserved.cacheHits++);
  cdp.on('Network.loadingFinished',e=>row.networkObserved.encodedBytes+=e.encodedDataLength);
  if(row.network)await cdp.send('Network.emulateNetworkConditions',networks[row.network]);
  return {ctx,p,cdp};
}
async function dismiss(p){await p.evaluate(()=>{document.getElementById('rotateDismiss')?.click();for(const d of document.querySelectorAll('dialog.demo-dialog[open]'))d.close();});}
async function enter(p,row){
  await p.waitForFunction(()=>typeof document.getElementById('brandPlay')?.onclick==='function',null,{timeout:60000});
  await p.locator('#brandPlay').click();await p.locator('#brandYear').fill('1990');await p.locator('#brandAgeForm button[type=submit]').click();
  console.log('ENTRY GESTURE',row.id);
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:600000});await dismiss(p);
  console.log('WORLD BUILT',row.id);
  if(row.flow==='online'){
    await p.locator('#mpNick').fill('Nguoi'+String(row.id).replace(/\D/g,'').slice(-8));
  }
  await p.waitForFunction(()=>document.getElementById('bootPercent')?.textContent==='100%',null,{timeout:600000});
  await p.evaluate(()=>document.querySelector('#appearanceChoice [data-gender=male]')?.click());
  if(row.flow==='online'){
    await p.locator('#startBtn').click();
    await p.locator('#mpAge [data-band="18+"]').waitFor({timeout:60000});await p.locator('#mpAge [data-band="18+"]').click();
    await p.locator('#mpCode .mpOk').waitFor({timeout:60000});await p.locator('#mpCode .mpOk').click();
    await p.waitForFunction(()=>window.__hp.net?.status().conn==='live',null,{timeout:120000});
  }else if(await p.locator('#hud.hidden').count())await p.locator('#startBtn').click();
  await p.waitForSelector('#hud:not(.hidden)',{timeout:120000});
}
async function runEntry(row,existingContext=null){
  report.runs.push(row);save();console.log('START',row.id,row.flow,row.memory,row.orientation,row.quality,row.cpu,row.network);
  let resources;
  try{
    resources=await contextFor(row,{existingContext});const {ctx,p,cdp}=resources;
    const url=origin+'/?server='+encodeURIComponent(row.flow==='online'?backend.game:'off')+(row.quality==='lite'?'&quality=lite':'');
    const t0=Date.now();await p.goto(url,{waitUntil:'domcontentloaded',timeout:180000});await enter(p,row);
    row.enterMs=Date.now()-t0;row.at100=await p.evaluate(()=>__mb.boot100);row.atStart=await p.evaluate(sampleMemory);row.heapAtStart=await cdp.send('Runtime.getHeapUsage');
    row.domAtStart=await cdp.send('Memory.getDOMCounters');
    await p.waitForTimeout(10000);row.after10=await p.evaluate(sampleMemory);row.heapAfter10=await cdp.send('Runtime.getHeapUsage');
    row.unhandled=await p.evaluate(()=>__mb.unhandled);row.events=await p.evaluate(()=>__mb.events);
    row.domAfter10=await cdp.send('Memory.getDOMCounters');
    // framenavigated also fires for history.replaceState in the share control.
    // Only a document request represents a navigation/reload of the page.
    assert.equal(row.documentRequests.length,1,'no bounce/reload after landing');assert.deepEqual(row.errors,[]);assert.deepEqual(row.httpErrors,[]);assert.deepEqual(row.unhandled,[]);
    assert.equal(await p.locator('#welcome').evaluate(n=>n.hidden),true);
    assert.equal(await p.locator('#welcome img,#titleScreen img').count(),0,'entry bitmaps released');
    assert.equal(await p.locator('#welcome,#titleScreen').evaluateAll(roots=>roots.some(root=>[root,...root.querySelectorAll('*')].some(n=>getComputedStyle(n).backgroundImage.includes('url(')))),false,'entry CSS bitmaps released');
    if(row.id.endsWith('-1'))await p.screenshot({path:path.join(out,row.id+'.png')});
    row.status='PASS';console.log('PASS',row.id,row.enterMs,'ms TIER',row.after10.tier);
  }catch(e){row.status='FAIL';row.failure=e.stack;await resources?.p.screenshot({path:path.join(out,row.id+'-failure.png')}).catch(()=>{});console.error('FAIL',row.id,e.message);}
  finally{await resources?.p.close();save();}
  return resources?.ctx;
}

async function runMemory(row){
  report.runs.push(row);save();console.log('MEMORY',row.id);let resources;
  try{
    setRoot(row.variant==='current'?root:snapshot(row.variant));resources=await contextFor(row);const {p,cdp}=resources;
    const t0=Date.now();await p.goto(origin+`/?qa=1&qaTier=${row.tier}&server=off&assetsrc=pages`,{waitUntil:'domcontentloaded',timeout:180000});
    await p.waitForFunction(()=>!!window.__hp&&document.getElementById('startBtn')?.getAttribute('aria-disabled')!=='true',null,{timeout:600000});
    row.at100=await p.evaluate(()=>__mb.boot100);row.heap100=await cdp.send('Runtime.getHeapUsage');
    row.dom100=await cdp.send('Memory.getDOMCounters');
    await dismiss(p);await p.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn').click();});
    await p.waitForSelector('#hud:not(.hidden)',{timeout:120000});await p.waitForTimeout(10000);
    row.after10=await p.evaluate(sampleMemory);row.heapAfter10=await cdp.send('Runtime.getHeapUsage');row.enterMs=Date.now()-t0;
    row.domAfter10=await cdp.send('Memory.getDOMCounters');
    assert.equal(row.after10.tier,row.tier);assert.deepEqual(row.errors,[]);assert.deepEqual(row.httpErrors,[]);
    row.status='PASS';console.log('MEMORY PASS',row.id,'heap',row.after10.allocation.peakHeapBytes,'GPU',row.after10.allocation.peakGpuBytes);
  }catch(e){row.status='FAIL';row.failure=e.stack;console.error('MEMORY FAIL',row.id,e.message);}
  finally{await resources?.ctx.close();save();}
}
async function recoveryTests(){
  setRoot(root);
  for(const ios of [true,false]){
    const row={id:ios?'ios-recovery':'android-recovery',ios,cpu:1};report.runs.push(row);let r;
    try{
      r=await contextFor(row);const {p}=r;
      await p.route('**/js/main.js',route=>route.fulfill({status:200,contentType:'text/javascript',body:'// Isolate bootguard; no world allocation in kill simulation.'}));
      await p.goto(origin+'/?server=off&quality=full');await p.waitForFunction(()=>!!document.getElementById('brandPlay').onclick);
      await p.evaluate(()=>localStorage.setItem('hp3d.graphics.v1',JSON.stringify({quality:'high',shadows:false})));
      for(let n=1;n<=3;n++){
        await p.evaluate(()=>sessionStorage.setItem('hp3d.booting.v1',JSON.stringify({at:Date.now(),identity:false})));
        await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#bootRecoveryNotice');
        await p.waitForFunction(()=>document.getElementById('welcome').hidden);
        const state=await p.evaluate(()=>({search:location.search,graphics:JSON.parse(localStorage.getItem('hp3d.graphics.v1')),kills:JSON.parse(sessionStorage.getItem('hp3d.boots')),box:!!document.getElementById('bootLoopDialog'),notice:document.getElementById('bootRecoveryNotice').textContent}));
        row['kill'+n]=state;assert.equal(state.kills.length,n);
        if(n>=(ios?1:2)){assert.equal(new URLSearchParams(state.search).get('quality'),'lite');assert.equal(state.graphics.quality,'low');assert.equal(state.graphics.shadows,false);}
        if(n===3){await p.waitForSelector('#bootLoopDialog');assert.equal(await p.locator('#bootLoopDialog').count(),1);}
      }
      await p.screenshot({path:path.join(out,row.id+'.png')});row.status='PASS';
    }catch(e){row.status='FAIL';row.failure=e.stack;}
    finally{await r?.ctx.close();save();}
  }
  for(const failure of ['import','css','runtime','unhandled']){
  const row={id:`boot-${failure}-failure`,cpu:1};report.runs.push(row);let r;
  try{
    r=await contextFor(row);const {p}=r;
    if(failure==='css')await p.route('**/css/touch.css',route=>route.fulfill({status:503,contentType:'text/css',body:''}));
    else await p.route('**/js/main.js',route=>route.fulfill({status:failure==='import'?503:200,contentType:'text/javascript',body:'window.__bootImportFinished=true;'}));
    await p.goto(origin+'/?server=off&quality=full');await p.waitForFunction(()=>!!document.getElementById('brandPlay').onclick);
    await p.locator('#brandPlay').click();await p.locator('#brandYear').fill('1990');await p.locator('#brandAgeForm button[type=submit]').click();
    if(failure==='runtime'||failure==='unhandled'){
      await p.waitForFunction(()=>window.__bootImportFinished);
      await p.evaluate(kind=>{setTimeout(()=>{if(kind==='runtime')throw Error('QA injected boot failure');else Promise.reject(Error('QA injected boot rejection'));},0);},failure);
    }
    await p.waitForSelector('#bootLoopDialog');assert.match(await p.locator('#boot-loop-title').textContent(),/Chưa tải/);assert.equal(await p.locator('#welcome').evaluate(n=>n.hidden),true);
    assert.equal(row.documentRequests.length,1);await p.screenshot({path:path.join(out,row.id+'.png')});row.status='PASS';row.expectedErrors=true;
  }catch(e){row.status='FAIL';row.failure=e.stack;}
  finally{await r?.ctx.close();save();}
  }
}

try{
  setRoot(root);await new Promise((resolve,reject)=>{host.once('error',reject);host.listen(port,'127.0.0.1',resolve);});
  if(suite==='serve'){console.log('SERVING',origin);await new Promise(()=>{});}
  if(suite==='entries')backend=await bootTestServer({INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:port+1,admin:port+2}});
  release=await acquireGpu('MOBILE-BOUNCE '+suite);
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-precise-memory-info','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
  if(suite==='entries'){
    let index=0;const offset=Number(arg('offset','0')),limit=Number(arg('limit','40'));
    for(const memory of [2,4])for(const orientation of ['portrait','landscape'])for(const flow of ['solo','online']){
      let sharedContext;
      for(let n=1;n<=5;n++){
      if(index++<offset||report.runs.length>=limit)continue;
      sharedContext=await runEntry({id:`m${memory}-${orientation}-${flow}-${n}`,memory,orientation,flow,quality:n%2?'default':'lite',cpu:n%2?4:6,network:n===5?'fast3g':'4g',cache:sharedContext?'shared browser context; fresh page; cache hits measured by CDP':'cold context'},sharedContext);
      }
      await sharedContext?.close();
    }
  }else if(suite==='memory'){
    const variants=arg('variants','c99e439,fd821f40,current').split(','),tiers=arg('tiers','0,1,2,3').split(',').map(Number);
    for(const variant of variants)for(const tier of tiers)await runMemory({id:`${variant}-t${tier}`,variant,tier,cpu:4,memory:4,orientation:'portrait'});
  }else if(suite==='recovery')await recoveryTests();
  assert.ok(report.runs.length);assert.ok(report.runs.every(r=>r.status==='PASS'),'one or more runs failed');report.status='PASS';
}catch(e){report.status='FAIL';report.failure=e.stack;process.exitCode=1;console.error(e.stack);}
finally{
  clearInterval(autosave);await browser?.close();release?.();await backend?.app.stop();host.closeAllConnections();await new Promise(r=>host.close(r));report.finished=new Date().toISOString();save();
}
