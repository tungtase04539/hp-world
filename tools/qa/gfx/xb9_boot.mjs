// XB9 functional/composition capture; --gpu uses the host GPU lock for visual review.
// SwiftShader numbers are NOT GPU performance.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setupView, measure } from './diet_lib.mjs';
import { PW_URL } from '../pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../gpulock.mjs';
import { isHardwareGpu } from './x0dfu_gpu.mjs';
const here=fileURLToPath(new URL('../../../',import.meta.url));
const arg=(name,def,argv=process.argv.slice(2))=>{const i=argv.indexOf('--'+name);return i<0?def:argv[i+1];};
export function parseCaptureArgs(argv=process.argv.slice(2)){
 const positive=(name,fallback,integer=false)=>{
  const value=Number(arg(name,String(fallback),argv));
  if(!Number.isFinite(value)||value<=0||(integer&&!Number.isSafeInteger(value)))throw Error(`--${name} must be a positive ${integer?'integer':'finite number'}`);
  return value;
 };
 return {width:positive('width',640,true),height:positive('height',360,true),dpr:positive('dpr',1),gpu:argv.includes('--gpu'),phone:argv.includes('--phone')};
}
export function captureOptions({width=640,height=360,dpr=1,gpu=false,phone=false}={}){
 return {
  context:{viewport:{width,height},deviceScaleFactor:dpr,isMobile:phone,hasTouch:phone,serviceWorkers:'block'},
  rendererArgs:gpu?['--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader=false',...(process.platform==='win32'?['--use-angle=d3d11']:[]),...gpuChromeArgs()]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
 };
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
async function measureTarget(pg){
 await pg.evaluate(()=>{const h=__hp;__xb9QA.previousTarget=h.renderer.getRenderTarget();h.renderer.setRenderTarget(h.post?.scenePass?.sceneRT??null);});
 try{return await measure(pg,true);}
 finally{await pg.evaluate(()=>{__hp.renderer.setRenderTarget(__xb9QA.previousTarget);delete __xb9QA.previousTarget;});}
}
export async function boot({root,tier,flag='',out,viewsFile,limit=15,repeat=false,width=640,height=360,dpr=1,gpu=false,phone=false}){
 const capture=captureOptions({width,height,dpr,gpu,phone});
 fs.mkdirSync(out,{recursive:true});const report={root,tierRequested:tier,flag,capture:{...capture.context,gpuRequested:gpu},hardwareProof:false,errors:[],consoleErrors:[],failedRequests:[],httpErrors:[],assetFallbacks:[],views:[],phase:'server',note:gpu?'Hardware capture for material review; no performance acceptance.':'CPU SwiftShader; no performance or colour acceptance.'};
 const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));
 const mimes={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
 const fallbacks=new Set(),missing=new Set();
 const server=http.createServer((req,res)=>{
  let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html';}catch{res.writeHead(400).end();return;}
  if(rel.split('/').includes('..')||rel.includes('\0')){res.writeHead(403).end();return;}
  let file=path.join(root,rel);
  if(!fs.existsSync(file)&&/^assets(_lite)?\//.test(rel))file=path.join(here,rel);
  if(!fs.existsSync(file)&&rel.startsWith('assets/')){const lite=path.join(here,rel.replace(/^assets\//,'assets_lite/'));if(fs.existsSync(lite)){file=lite;fallbacks.add(rel);}}
  if(!fs.existsSync(file)&&/^tools\/qa\/gfx\/diet_[a-z]+\.mjs$/.test(rel))file=path.join(here,rel);
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){missing.add(rel);res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mimes[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 let browser,progress,releaseGpu;const timer=setTimeout(()=>{report.fatal='boot watchdog';save();process.exit(3);},45*60*1000);
 try{
  const {chromium}=await import(process.env.PW_PATH||(process.platform==='win32'?PW_URL:'/usr/local/lib/node_modules/playwright-core/index.mjs'));
  if(gpu)releaseGpu=await acquireGpu('XB9 landmark material capture');
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium'),headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage',...capture.rendererArgs,'--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  report.chromium=browser.version();const context=await browser.newContext(capture.context);
  await context.addInitScript(hardware=>{
   // Same fixed seed/frame control in every checkout; disable MSAA only on software.
   let seed=314159;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
   if(!hardware){const get=WebGL2RenderingContext.prototype.getParameter;WebGL2RenderingContext.prototype.getParameter=function(p){return p===this.MAX_SAMPLES?0:get.call(this,p);};}
   const nativeRAF=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),pending=new Map();let paused=false,serial=0;
   window.requestAnimationFrame=fn=>{const id=++serial,entry={fn,handle:null};pending.set(id,entry);if(!paused)entry.handle=nativeRAF(t=>{if(paused){entry.handle=null;return;}pending.delete(id);fn(t);});return id;};
   window.cancelAnimationFrame=id=>{const e=pending.get(id);if(e?.handle)cancel(e.handle);pending.delete(id);};
   window.__dietQA={step(){const jobs=[...pending.values()];pending.clear();for(const e of jobs){if(e.handle)cancel(e.handle);e.fn(performance.now());}},pause(){paused=true;for(const e of pending.values()){if(e.handle)cancel(e.handle);e.handle=null;}},resume(){paused=false;for(const [id,e]of pending)if(!e.handle)e.handle=nativeRAF(t=>{if(paused){e.handle=null;return;}pending.delete(id);e.fn(t);});}};
   window.__xb9QA={requested:[],snapshots:{}};
   window.addEventListener('hp3d:boot-ready',()=>{const hp=window.__hp;window.__xb9QA.snapshots.bootReady=hp?.gfx?.warmup?.snapshot()??{cacheKeys:hp?.renderer.info.programs.map(p=>p.cacheKey)??[]};});
   for(const id of ['startBtn','mpSolo'])document.addEventListener('click',event=>{if(event.target?.closest?.('#'+id))window.__xb9QA.snapshots.click=window.__hp?.gfx?.warmup?.snapshot()??{cacheKeys:window.__hp?.renderer.info.programs.map(p=>p.cacheKey)??[]};},true);
  },gpu);
  await context.route('**/*',route=>route.request().url().startsWith(origin)||/^(data|blob):/.test(route.request().url())?route.continue():route.abort());
  const pg=await context.newPage();pg.setDefaultTimeout(300000);
  pg.on('pageerror',e=>report.errors.push(e.stack??e.message));
  pg.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text().slice(0,1500));});
  pg.on('request',r=>{const p=new URL(r.url()).pathname;if(p.startsWith('/js/gfx/')||p.startsWith('/content/gfx/'))(report.gfxRequests??=[]).push(p);});
  pg.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))report.failedRequests.push({url:r.url(),error:r.failure()?.errorText});});
  pg.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin))report.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
  report.url=`${origin}/index.html?qa=1&qaTier=${tier}&perfstatic=1&timefreeze=1&time=10&weather=clear&traffic=off&aq=0${flag?'&'+flag:''}`;
  report.phase='boot';save();progress=setInterval(save,30000);
  await pg.goto(report.url,{waitUntil:'domcontentloaded',timeout:300000});
  await pg.waitForFunction(()=>!!window.__hp?.teleport,{},{timeout:900000,polling:1000});report.phase='world';save();
  report.renderer=await pg.evaluate(()=>({gpu:__hp.gpu,width:innerWidth,height:innerHeight,dpr:devicePixelRatio,rendererDpr:__hp.renderer.getPixelRatio(),bufferWidth:__hp.renderer.domElement.width,bufferHeight:__hp.renderer.domElement.height}));
  report.hardwareProof=gpu&&isHardwareGpu(report.renderer.gpu);
  if(gpu&&!report.hardwareProof)throw Error('Hardware capture rejected renderer: '+report.renderer.gpu);
  await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),{},{timeout:900000,polling:1000});
  report.beforeStart=await pg.evaluate(()=>({profile:__hp.gfx?.profile,lm:__hp.gfx?.lm,boot:window.__xb9QA.snapshots.bootReady}));
  report.phase='start';save();
  await pg.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');if(solo&&getComputedStyle(solo).display!=='none'&&!solo.disabled)solo.click();else start?.click();});
  await pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),{},{timeout:300000,polling:1000});
  report.phase='landmarks';save();
  await pg.evaluate(()=>{__hp.pinQuality();__dietQA.pause();for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','gpuWarn']){const el=document.getElementById(id);if(el)el.style.display='none';}});
  await pg.evaluate(async()=>{await __hp.world.lmProc.done;});await sleep(4000);
  await pg.addStyleTag({content:'body * { visibility: hidden !important; } canvas { visibility: visible !important; }'});
  report.runtime=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,profile:__hp.gfx?.profile,lm:__hp.gfx?.lm,sourceHash:__hp.world.lmProc.sourceHash,complete:__hp.world.lmProc.complete,error:__hp.world.lmProc.error??null,initial:__hp.world.lmProc.initial,built:__hp.world.lmProc.built,
   start:window.__xb9QA.snapshots.click??window.__xb9QA.snapshots.bootReady,latePrograms:__hp.gfx?.warmup?.since(window.__xb9QA.snapshots.click??window.__xb9QA.snapshots.bootReady??{cacheKeys:[]}),
   fallback:__hp.world.lmProc.fallback,msaaMax:__hp.renderer.capabilities.maxSamples,material:__hp.gfx?.mat?.stats(),materialInfo:__hp.gfx?.mat?.info()}));
  if(report.runtime.error)throw Error(report.runtime.error);if(!report.runtime.complete)throw Error('landmarks not complete');
  let views;
  if(fs.existsSync(viewsFile))views=JSON.parse(fs.readFileSync(viewsFile));
  else {
   views=await pg.evaluate(()=>Object.entries(__hp.world.lmProc.planned).map(([name,p])=>{
    const f=p.frame,points=p.solids.flatMap(s=>s.ring),span=points.length?Math.max(Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]))):50;
    return {id:name,kind:'cam',x:f.ox,z:f.oz,yaw:f.th,pitch:.35,dist:Math.max(55,span*1.2),frame:f,time:10/24};
   }));
   const golden=JSON.parse(fs.readFileSync(path.join(here,'tools/qa/gfx/golden_scenes.json'))).scenes.find(s=>s.id==='C1').cameras.walk;
   const opera=views.find(v=>v.id==='nhahat');views.push({id:'C1',kind:'cam',x:opera.x+golden.dx,z:opera.z+golden.dz,yaw:golden.yaw,pitch:golden.pitch,dist:.1,time:10/24,fov:golden.fov});
   fs.mkdirSync(path.dirname(viewsFile),{recursive:true});fs.writeFileSync(viewsFile,JSON.stringify(views,null,2));
  }
  report.phase='views';save();
  for(const v of views.slice(0,limit)){
   report.view=v.id;save();await setupView(pg,v);const result=await measureTarget(pg);
   const file=path.join(out,v.id+'.png');await pg.screenshot({path:file,timeout:180000});
   const landmark=result.attribution.filter(r=>r.subsystem==='landmarks');
   report.views.push({id:v.id,calls:result.calls,tris:result.triangles,landmarkCalls:landmark.reduce((n,r)=>n+r.calls,0),landmarkTris:landmark.reduce((n,r)=>n+r.tris,0),programs:result.programs,programCacheKeys:result.programCacheKeys,png:file,sha256:hash(file)});
   fs.writeFileSync(path.join(out,v.id+'.json'),JSON.stringify(result));save();
  }
  if(repeat&&report.views.length){const v=views[0];await setupView(pg,v);const result=await measureTarget(pg),file=path.join(out,v.id+'-repeat.png');await pg.screenshot({path:file,timeout:180000});report.repeat={id:v.id,calls:result.calls,tris:result.triangles,png:file,sha256:hash(file)};}
  report.afterViews=await pg.evaluate(()=>({latePrograms:__hp.gfx?.warmup?.since(window.__xb9QA.snapshots.click??window.__xb9QA.snapshots.bootReady??{cacheKeys:[]}),lm:__hp.gfx?.lm}));
  report.pass=!report.errors.length&&!report.runtime.error;report.phase='complete';
 }catch(error){report.fatal=String(error.stack||error);report.pass=false;report.phase='failed';}
 finally {clearInterval(progress);clearTimeout(timer);report.assetFallbacks=[...fallbacks];report.missing=[...missing];save();try{await browser?.close();}finally{releaseGpu?.();await new Promise(r=>server.close(r));}}
 return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let capture;try{capture=parseCaptureArgs();}catch(error){console.error(error.message);process.exit(2);}
 if(process.argv.includes('--matrix')){
  const out=path.resolve(arg('out','/work/evidence/xb9/boots')),views=path.join(out,'views.json'),runs=[['base-T3','/work/base',3,''],['off-T3',here,3,''],['on-T3',here,3,'gfx2=materials'],['on-T1',here,1,'gfx2=materials']];
  if(process.argv.includes('--t2m'))runs.push(['on-T2M',here,2,'gfx2=materials&qaProfile=T2M']);
  const captureArgs=['--width',String(capture.width),'--height',String(capture.height),'--dpr',String(capture.dpr),...(capture.gpu?['--gpu']:[]),...(capture.phone?['--phone']:[])];
  for(const [name,root,tier,flag]of runs){const run=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--root',root,'--tier',String(tier),'--flag',flag,'--out',path.join(out,name),'--views',views,...captureArgs,...(name==='base-T3'?['--repeat']:[])],{stdio:'inherit',timeout:45*60*1000});if(run.status!==0)process.exitCode=1;}
 }else{
  const report=await boot({root:path.resolve(arg('root',here)),tier:Number(arg('tier','3')),flag:arg('flag',''),out:path.resolve(arg('out','/work/evidence/xb9/boot-smoke')),viewsFile:path.resolve(arg('views','/work/evidence/xb9/boots/views.json')),limit:Number(arg('limit','15')),repeat:process.argv.includes('--repeat'),...capture});
  console.log(JSON.stringify({phase:report.phase,pass:report.pass,fatal:report.fatal,views:report.views.length,errors:report.errors.length,complete:report.runtime?.complete}));if(!report.pass)process.exitCode=1;
 }
}
