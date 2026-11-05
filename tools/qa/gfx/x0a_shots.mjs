// One browser per tree/tier. CPU screenshots establish colour/composition only.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), arg = (k, d) => args.includes('--'+k) ? args[args.indexOf('--'+k)+1] : d;
const tree=path.resolve(arg('tree','.')), tier=+arg('tier','1'), out=path.resolve(arg('out','shots'));
const views=JSON.parse(fs.readFileSync(arg('views','tools/qa/views_std.json'),'utf8'));
const times=arg('times','10,21').split(',').map(Number), label=path.basename(tree);
const deadline=arg('deadline',null)?Date.parse(arg('deadline')):Infinity;
if (![1,3].includes(tier)) throw Error('tier must be 1 or 3');
fs.mkdirSync(out,{recursive:true});
const previous=args.includes('--resume')&&fs.existsSync(path.join(out,'boot.json'))?JSON.parse(fs.readFileSync(path.join(out,'boot.json'),'utf8')):null;
const boot=previous||{tree,tier,views:[],console:[],pageerrors:[],requests:[],started:new Date().toISOString(),note:'SwiftShader, no performance conclusions. Canvas only: DOM HUD absent.'};
if(previous){boot.resumeHistory??=[];boot.resumeHistory.push({at:new Date().toISOString(),priorFatal:boot.fatal,completedViews:boot.views.length});delete boot.fatal;delete boot.complete;}
globalThis.x0aEvidence=boot;
const save=()=>fs.writeFileSync(path.join(out,'boot.json'),JSON.stringify(boot,null,2));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.wasm':'application/wasm','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch{res.writeHead(400).end();return;}
 let file=path.resolve(tree,'.'+rel+(rel.endsWith('/')?'index.html':''));
 if((tier!==3||boot.views.length>=1)&&rel.startsWith('/assets/')&&/\.glb(?:\.part\d+)?$/i.test(rel)){const lite=path.join(tree,'assets_lite',rel.slice('/assets/'.length));if(fs.existsSync(lite)){boot.liteAliases??=[];if(!boot.liteAliases.includes(rel))boot.liteAliases.push(rel);file=lite;}}
 if(!file.startsWith(tree+path.sep)){res.writeHead(403).end();return;}
 fs.stat(file,(err,st)=>{if(err||!st.isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);});
});
await new Promise(r=>server.listen(+arg('port','8178'),'127.0.0.1',r));
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
let browser;
const watchdog=setTimeout(()=>{boot.fatal='tour timeout 65 minutes';save();browser?.close();server.close();},65*60e3);
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 const ctx=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
 // Same seed in every boot; animation/streaming differences remain measured by the noise reboot.
 await ctx.addInitScript(()=>{let s=160;Math.random=()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296);});
 const page=await ctx.newPage();page.setDefaultTimeout(180000);
 page.on('console',m=>{if(['error','warning'].includes(m.type())){boot.console.push({type:m.type(),text:m.text()});save();}});
 page.on('pageerror',e=>{boot.pageerrors.push(String(e));boot.pageerrorStacks??=[];if(boot.pageerrorStacks.length<12)boot.pageerrorStacks.push(e.stack||String(e));save();});
 page.on('requestfailed',r=>boot.requests.push({url:r.url(),error:r.failure()?.errorText}));
 page.on('response',r=>{if(r.status()>=400)boot.requests.push({url:r.url(),status:r.status()});});
 const start=Date.now();
 await page.goto(`http://127.0.0.1:${server.address().port}/index.html?quality=lite&qa=1&qaTier=${tier}&time=${times[0]}&timefreeze=1&aq=0`,{waitUntil:'domcontentloaded',timeout:300000});
 await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:900000});boot.hpReadyMs=Date.now()-start;save();
 await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000});
 await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const b=document.getElementById('mpSolo');if(b&&!b.disabled&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();});
 await page.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:600000});
 Object.assign(boot,await page.evaluate(async()=>{const hp=window.__hp;hp.pinQuality?.(true);hp.traffic?.setEnabled(false);hp.camOcclusion?.(false);hp.player.group.visible=false;return {REVISION:(await import('/lib/three.module.js')).REVISION,actualTier:hp.tier,programsAtStart:hp.renderer.info.programs.length};}));save();
 if(args.includes('--audit')){const {auditRuntime}=await import(pathToFileURL(path.resolve('tools/gfx/patch_audit_runtime.mjs')).href);boot.auditAtStart=await page.evaluate(auditRuntime);save();}
 boot.renderSetup=await page.evaluate(()=>({canvasAntialias:__hp.renderer.getContext().getContextAttributes().antialias,sceneSamples:__hp.post?.scenePass?.sceneRT.samples??0,pixelRatio:__hp.renderer.getPixelRatio()}));save();
 await page.waitForTimeout(20000);
 tour: for(const hour of times)for(const v of views){
  if(Date.now()>=deadline){boot.stoppedAtDeadline=new Date().toISOString();break tour;}
  if(boot.views.some(done=>done.id===v.id&&done.hour===hour))continue;
  const {prev,same,samples,png}=await page.evaluate(async({v,hour})=>{const hp=window.__hp;hp.setTime(hour/24);hp.traffic?.setEnabled(false);hp.camOcclusion?.(false);
   if(v.kind==='aerial') hp.aerial(v.x,v.z,v.half||400,v.alt||1200);
   else{hp.aerialOff();if(v.kind==='pano')hp.teleport(v.X,v.Z,-v.h*Math.PI/180,v.pitch??.02,.1);else hp.teleport(v.x,v.z,v.yaw??0,v.pitch??.1,v.dist??8);}
   hp.player.group.visible=false;
   await new Promise(r=>setTimeout(r,9000));
   let prev=JSON.stringify(window.__hp.renderer.info.memory),same=0,samples=0;while(same<2&&samples<20){await new Promise(r=>setTimeout(r,1000));const cur=JSON.stringify(window.__hp.renderer.info.memory);same=cur===prev?same+1:0;prev=cur;samples++;}const png=await new Promise(resolve=>requestAnimationFrame(()=>resolve(window.__hp.renderer.domElement.toDataURL('image/png'))));return {prev,same,samples,png};
  },{v,hour});
  const name=`${label}-t${tier}-h${String(hour).padStart(2,'0')}-${v.id}.png`;
  // Read the WebGL canvas during rAF, before the default framebuffer is discarded.
  fs.writeFileSync(path.join(out,name),Buffer.from(png.split(',')[1],'base64'));
  boot.views.push({id:v.id,hour,file:name,memory:JSON.parse(prev),stable:same>=2,samples});save();console.log(name);
 }
 if(args.includes('--audit')){
  const {auditRuntime}=await import(pathToFileURL(path.resolve('tools/gfx/patch_audit_runtime.mjs')).href);
  boot.audit=await page.evaluate(auditRuntime);
  const {audit}=await import(pathToFileURL(path.resolve('tools/gfx/patch_audit.mjs')).href);
  const staticAudit=await audit({three:path.join(tree,'lib/three.module.js'),tree});
  boot.audit.dynamicSites=staticAudit.targets.filter(t=>t.kind==='dynamic');
  boot.audit.dynamicMisses=boot.audit.misses.filter(m=>boot.audit.dynamicSites.some(t=>m.stack?.includes(t.file+':'+t.line+':')));
  boot.audit.pass=boot.audit.misses.length===0&&boot.audit.errors.length===0;
 }
 Object.assign(boot,await page.evaluate(()=>({programs:window.__hp.renderer.info.programs.length,memory:window.__hp.renderer.info.memory,assetFetch:window.__hp.assetFetchLog?.()})));
 boot.worker=await page.evaluate(()=>new Promise((resolve,reject)=>{const url=URL.createObjectURL(new Blob(["import * as T from "+JSON.stringify(new URL('/lib/three.module.js',location.href).href)+";postMessage({revision:T.REVISION,vector:new T.Vector3(1,2,3).toArray()});"],{type:'text/javascript'}));const worker=new Worker(url,{type:'module'});worker.onmessage=e=>{worker.terminate();URL.revokeObjectURL(url);resolve(e.data);};worker.onerror=e=>reject(Error(e.message));}));
 boot.complete=boot.views.length===views.length*times.length;
 boot.compileClean=!boot.pageerrors.length&&!boot.console.some(m=>/THREE\.WebGLProgram: Shader Error|ShaderChunk|\[post\].*khác|THREE\..*(?:deprecated|removed|renamed)/i.test(m.text))&&(!boot.audit||boot.audit.pass);
 if(!boot.compileClean)process.exitCode=1;
}catch(e){boot.fatal=String(e.stack||e);process.exitCode=1;}
finally{save();clearTimeout(watchdog);await browser?.close();server.close();}
