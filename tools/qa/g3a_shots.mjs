// One Chromium, launched by the installed box game-shot. CDP reuses that session
// for the labelled G3a stage; never launches a second renderer/browser.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { PW_URL } from './pw.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';
// Chromium 156 chooses either pipe or TCP CDP, while installed Playwright 1.48
// requests a pipe. This QA-only executable bridge forwards that pipe to the SAME
// Chromium's TCP socket, permitting both game-shot and our observer to attach.
// It changes no launcher/dependency/runtime file and does not create a browser double.
if(process.argv.includes('--bridge-child')){
 const chromeArgs=process.argv.slice(process.argv.indexOf('--bridge-child')+1).filter(a=>a!=='--remote-debugging-pipe');
 const port=chromeArgs.find(a=>a.startsWith('--remote-debugging-port=')).split('=')[1];
 const chrome=spawn('/usr/bin/chromium',chromeArgs,{stdio:['ignore','inherit','inherit']});
 chrome.on('exit',(code)=>process.exit(code??1));
 let endpoint;
 for(let n=0;n<100;n++){try{endpoint=(await fetch('http://127.0.0.1:'+port+'/json/version').then(r=>r.json())).webSocketDebuggerUrl;break;}catch{await new Promise(r=>setTimeout(r,100));}}
 if(!endpoint){chrome.kill('SIGTERM');throw Error('Chrome CDP not ready');}
 const ws=new WebSocket(endpoint);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 const input=fs.createReadStream(null,{fd:3,autoClose:false}),output=fs.createWriteStream(null,{fd:4,autoClose:false});
 let buffer='';input.setEncoding('utf8');input.on('data',chunk=>{buffer+=chunk;let at;while((at=buffer.indexOf('\0'))>=0){const message=buffer.slice(0,at);buffer=buffer.slice(at+1);if(message)ws.send(message);}});
 ws.onmessage=e=>output.write(e.data+'\0');
 const close=()=>{try{ws.close();}finally{chrome.kill('SIGTERM');}};
 input.on('close',close);input.on('error',close);output.on('error',close);ws.onclose=()=>chrome.kill('SIGTERM');
 process.on('SIGTERM',close);process.on('SIGINT',close);
 await new Promise(()=>{});
}
const root=fileURLToPath(new URL('../../',import.meta.url)), args=process.argv.slice(2);
const option=(key,fallback)=>{const at=args.indexOf(key);return at<0?fallback:args[at+1];};
const out=path.resolve(option('--out','/work/evidence/g3a'));fs.mkdirSync(out,{recursive:true});
// Portable prop acceptance without a world boot or heavy assets:
// node tools/qa/gpulock.mjs run -- node tools/qa/g3a_shots.mjs --stage-only --gpu --out <dir>
// CPU mode proves layout/function only. --gpu fails closed on software renderers.
function assertStageAspect(s){
 assert.ok(s.stage.width>0&&s.stage.height>0);
 assert.ok(Math.abs(s.canvas.cssWidth-s.stage.width)<.1&&Math.abs(s.canvas.cssHeight-s.stage.height)<.1,'canvas fills the stage');
 assert.ok(Math.abs(s.canvas.cameraAspect-s.canvas.cssWidth/s.canvas.cssHeight)<1e-6,'camera matches the displayed canvas aspect');
 assert.equal(s.renderer.calls,s.counts.calls);assert.equal(s.renderer.tris,s.counts.tris);
 // Renderer memory also includes Three's internal lighting textures. The owned
 // texture allocation is counted by props.stats(), not the renderer-wide total.
 assert.ok(s.renderer.textures>=s.counts.textures);
}
async function stageOnly(){
 const gpu=args.includes('--gpu'),report={mode:'g3a-stage',hardwareRequested:gpu,pass:false,shots:[],errors:[],requests:[],sources:{}};
 for(const name of ['js/jobs4/port/props.js','js/jobs4/port/frame.js','css/v2/port.css','tools/qa/g3a_stage.html','tools/qa/g3a_shots.mjs'])report.sources[name]=createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
 const save=()=>fs.writeFileSync(path.join(out,'stage.json'),JSON.stringify(report,null,2)+'\n');save();
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ico':'image/x-icon'};
 const server=http.createServer((req,res)=>{
  let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return;}
  if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403).end();return;}
  fs.stat(file,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
 });
 let browser,release=()=>{};
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(Number(option('--port','0')),'127.0.0.1',resolve);});
  if(gpu){release=await acquireGpu('G3a prop acceptance');report.gpuLockHeld=true;}
  const pw=process.env.PW_PATH||(fs.existsSync('/usr/local/lib/node_modules/playwright-core/index.mjs')?'/usr/local/lib/node_modules/playwright-core/index.mjs':PW_URL);
  const {chromium}=await import(pw);
  const chrome=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium');
  const launchArgs=['--no-sandbox','--disable-dev-shm-usage','--headless=new',...(gpu?gpuChromeArgs():['--use-angle=swiftshader','--enable-unsafe-swiftshader'])];
  report.launch={chrome,args:launchArgs};save();
  browser=await chromium.launch({executablePath:chrome,headless:true,args:launchArgs});
  const url='http://127.0.0.1:'+server.address().port+'/tools/qa/g3a_stage.html'+(gpu?'?gpu=1':'');
  for(const device of [{name:'pc',width:1280,height:720,dpr:1},{name:'phone',width:390,height:844,dpr:3}]){
   const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:device.dpr,isMobile:device.name==='phone',hasTouch:device.name==='phone',serviceWorkers:'block'});
   try{
    const page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)report.requests.push({url:r.url(),status:r.status()});});
    page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText??''))report.requests.push({url:r.url(),error:r.failure()?.errorText});});
    await page.goto(url,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.g3aTest&&[...document.querySelectorAll('link[data-port-css]')].every(l=>l.sheet));
    const stable=async()=>{await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));return page.evaluate(()=>g3aTest.snapshot());};
    const capture=async(name,config,phase)=>{
     const state=await stable();report.lastState=state;save();assertStageAspect(state);
     assert.deepEqual(state.viewport,{width:device.width,height:device.height,dpr:device.dpr});
     assert.equal(state.frame.layout,device.name==='pc'?'pc':'port');
     assert.ok(state.buttons.every(b=>b.w>=44&&b.h>=44));
     report.gpu=state.gpu;report.softwareRenderer=/swiftshader|llvmpipe|softpipe|software|microsoft basic|lavapipe/i.test(state.gpu);
     report.hardwareRenderer=Boolean(state.gpu&&!report.softwareRenderer&&/NVIDIA|AMD|Radeon|Intel|Adreno|Mali|PowerVR|Vivante/i.test(state.gpu));
     if(gpu)assert.ok(report.hardwareRenderer,'real_gpu_required: '+state.gpu);
     const file=name+'.png';await page.screenshot({path:path.join(out,file),timeout:60000});
     const png=fs.readFileSync(path.join(out,file));const image={width:png.readUInt32BE(16),height:png.readUInt32BE(20)};
     assert.deepEqual(image,{width:device.width*device.dpr,height:device.height*device.dpr});
     report.shots.push({name,file,config,phase,image,...state});save();
    };
    for(const config of [{profile:'T1',view:'overview'},{profile:'T3',view:'containers'},{profile:'T3',view:'quay'}]){
     await page.evaluate(c=>g3aTest.mount(c),config);await stable();
     if(config.view==='overview'){
      await capture(device.name+'-mount',config,'mount');
      await page.setViewportSize(device.name==='phone'?{width:844,height:390}:{width:1050,height:650});
      const intermediate=await stable();assertStageAspect(intermediate);
      assert.equal(intermediate.frame.layout,device.name==='phone'?'land':'pc');
      await page.setViewportSize({width:device.width,height:device.height});
     }
     await page.evaluate(()=>g3aTest.resize());await capture(device.name+'-'+config.view,config,'resize');
    }
    await page.evaluate(()=>g3aTest.shutdown());const disposed=await page.evaluate(()=>g3aTest.snapshot());
    assert.equal(disposed.css,0);assert.equal(disposed.life.inputAcquired,disposed.life.inputReleased);assert.equal(disposed.life.cameraAcquired,disposed.life.cameraReleased);
   }finally{await context.close();}
  }
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.requests,[]);report.pass=true;
 }catch(error){report.fatal=String(error.stack||error);}
 finally{await browser?.close();release();await new Promise(resolve=>server.close(resolve));save();}
 console.log(JSON.stringify({pass:report.pass,gpu:report.gpu,fatal:report.fatal,shots:report.shots.length,out}));
 return report.pass?0:1;
}
if(args.includes('--stage-only'))process.exit(await stageOnly());
if(args.includes('--gpu'))throw Error('--gpu requires --stage-only; the box world launcher uses software rendering');
const launcher='/opt/box/game-shot.mjs';
if(!fs.existsSync(launcher))throw Error('Installed box game-shot required; do not substitute a second shooter');
const api=fs.readFileSync(launcher,'utf8');
assert.ok(api.includes("args('chrome-arg')")&&api.includes("arg('settle-s'"),'installed game-shot lacks required session controls');
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const cdpPort=reserve.address().port;await new Promise(r=>reserve.close(r));
const command=['/opt/box/game-shot.mjs','--root',root,'--name','flag-off','--out',out,'--path','/index.html','--qa','off',
 '--w','640','--h','360','--title-shot','off','--shots','1','--frames','0','--settle-s','900','--ready-timeout-s','600','--timeout-s','1800',
 '--chrome-arg','--remote-debugging-port='+cdpPort];
const log=fs.openSync(path.join(out,'box-shot.log'),'w');
const bridge=path.join(out,'chrome-bridge.sh');
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
fs.writeFileSync(bridge,'#!/bin/sh\nexec '+quote(process.execPath)+' '+quote(fileURLToPath(import.meta.url))+' --bridge-child "$@"\n',{mode:0o700});
const child=spawn(process.execPath,command,{cwd:root,stdio:['ignore',log,log],
 env:{...process.env,CHROME_PATH:bridge,PLAYWRIGHT_CHROMIUM_USE_HEADLESS_NEW:'1',DEBUG:'pw:browser'}});
const exit=new Promise(resolve=>child.on('exit',(code,signal)=>resolve({code,signal})));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const result={command:['node',...command],browserSessions:1,stageIsG14Double:true,shots:[],stageErrors:[],stageConsoleErrors:[],stageDenied:[],flagRequests:[],diag:null,pass:false};
async function publicLandingEntry(){
 const pages=await fetch('http://127.0.0.1:'+cdpPort+'/json/list').then(r=>r.json());
 const page=pages.find(p=>p.type==='page'&&p.url.includes('/index.html'));if(!page)return false;
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const reply=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{ws.close();reject(Error('landing entry timeout'));},10000);
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===1){clearTimeout(timer);ws.close();resolve(m);}};
 });
 ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{userGesture:true,expression:
  '(()=>{if(window.__hp||!document.getElementById("brandPlay")?.onclick)return false;document.getElementById("brandPlay").click();document.getElementById("brandYear").value="2000";document.getElementById("brandAgeForm").requestSubmit();return true;})()'}}));
 return(await reply).result?.result?.value===true;
}
let browser,stage,world,cdp;
const save=()=>fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify(result,null,2)+'\n');
try{
 // Let game-shot initialize its own context/page before adding a CDP observer.
 // Early auto-attach by two clients races the old Playwright target initialization.
 const readyFile=path.join(out,'flag-off/summary.json');
 const readyDeadline=Date.now()+650000;let launcherReady=false,enteredLanding=false;
 while(Date.now()<readyDeadline){
  if(child.exitCode!==null)throw Error('game-shot exited before world readiness: '+child.exitCode);
  if(fs.existsSync(readyFile)){const s=JSON.parse(fs.readFileSync(readyFile,'utf8'));if(s.phase==='settle'){launcherReady=true;break;}if(s.fatal)throw Error(s.fatal);}
  if(!enteredLanding){try{enteredLanding=await publicLandingEntry();if(enteredLanding)result.publicLandingForm=true;}catch{}}
  await sleep(500);
 }
 if(!launcherReady)throw Error('game-shot world readiness timeout');
 for(let attempt=0;attempt<120;attempt++){
  if(child.exitCode!==null)throw Error('game-shot exited before CDP: '+child.exitCode);
  try{browser=await chromium.connectOverCDP('http://127.0.0.1:'+cdpPort,{timeout:1000});break;}catch{await sleep(500);}
 }
 if(!browser)throw Error('CDP session unavailable');
 for(let i=0;i<100;i++){
  world=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/index.html'));
  if(world)break;await sleep(200);
 }
 if(!world)throw Error('default page not found');
 world.on('request',r=>{if(result.flagRequests.length<10000)result.flagRequests.push(new URL(r.url()).pathname);});
 await world.waitForLoadState('domcontentloaded',{timeout:120000});
 // Reload the same default URL after attaching network observation, before boot is
 // ready. This captures a complete boot graph; game-shot continues its readiness loop.
 result.flagObservedReload=true;
 await world.reload({waitUntil:'domcontentloaded',timeout:120000});
 await world.evaluate(()=>{document.getElementById('brandPlay')?.click();const y=document.getElementById('brandYear');if(y)y.value='2000';document.getElementById('brandAgeForm')?.requestSubmit();});
 await world.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:600000});
 await world.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
 await world.evaluate(()=>{
  document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
  const solo=document.getElementById('mpSolo');
  if(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else document.getElementById('startBtn')?.click();
 });
 await world.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:180000});
 const origin=new URL(world.url()).origin;
 result.world=await world.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,entered:document.querySelector('#titleScreen')?.classList.contains('hidden')}));
 result.diag=await world.evaluate(()=>{
  const hp=window.__hp,out={status:'RUN in existing game-shot page',diag:hp.diag?.(),traffic:hp.traffic?.check?.(),stats:hp.traffic?.stats?.(),npc4:hp.npc4?.check?.(),vehicles:[],questText:[]};
  if(hp.vehicles&&hp.gh)for(const v of hp.vehicles)out.vehicles.push({type:v.type,x:v.pos.x,z:v.pos.z,height:hp.gh(v.pos.x,v.pos.z),land:v.land});
  out.questText=[...document.querySelectorAll('#questList .qprog')].map(e=>e.textContent);return out;
 }).catch(error=>({status:'NOT RUN',limitation:String(error)}));
 // Freeze only the existing world page while the tiny independent stage is rendered.
 // The installed launcher is in its settle interval, not rendering a second scene.
 cdp=await world.context().newCDPSession(world);await cdp.send('Page.setWebLifecycleState',{state:'frozen'});
 stage=await world.context().newPage();
 stage.on('pageerror',e=>result.stageErrors.push(String(e)));
 stage.on('console',m=>{if(m.type()==='error')result.stageConsoleErrors.push(m.text());});
 stage.on('response',r=>{if(r.status()>=400)result.stageDenied.push({url:r.url(),status:r.status()});});
 stage.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText??''))result.stageDenied.push({url:r.url(),error:r.failure()?.errorText});});
 await stage.setViewportSize({width:1280,height:720});await stage.goto(origin+'/tools/qa/g3a_stage.html',{waitUntil:'networkidle',timeout:120000});
 await stage.waitForFunction(()=>!!window.g3aTest,null,{timeout:60000});
 assert.deepEqual(await stage.evaluate(()=>g3aTest.disabled()),{before:1,after:1});
 const shot=async(name,config)=>{
  const state=await stage.evaluate(c=>g3aTest.mount(c),config);
  await stage.evaluate(()=>document.fonts.ready);
  await stage.waitForFunction(()=>[...document.querySelectorAll('link[data-port-css]')].every(l=>l.sheet),null,{timeout:120000});
  await stage.evaluate(()=>g3aTest.resize());
  const actual=await stage.evaluate(()=>g3aTest.snapshot());
  if(!config.empty)assertStageAspect(actual);
  if(!config.empty){assert.ok(actual.renderer.calls>0);assert.equal(actual.renderer.calls,actual.counts.calls);assert.equal(actual.renderer.tris,actual.counts.tris);}
  assert.ok(actual.buttons.every(b=>b.w>=44&&b.h>=44));assert.equal(actual.css,1);
  await stage.screenshot({path:path.join(out,name+'.png'),timeout:60000});
  delete actual.inputs?.events; result.shots.push({name,config,...actual});save();
 };
 await shot('empty-frame',{profile:'T1',hour:12,empty:true});
 for(const [label,width,height]of[['pc',1280,720],['portrait',390,844],['landscape',844,390]]){
  await stage.evaluate(()=>g3aTest.dispose());
  await stage.setViewportSize({width,height});
  for(const profile of['T1','T0'])for(const hour of[12,21]){
   const reduced=label==='landscape'&&profile==='T0'&&hour===21;await stage.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
   await shot(label+'-'+profile+'-'+(hour===12?'day':'night'),{profile,hour,reduced});
  }
 }
 // Physical UI interaction, including a held pointer cancelled by focus loss.
 await stage.mouse.move(50,50);const button=stage.getByRole('button',{name:'Giữ thử input'});await button.hover();await stage.mouse.down();
 assert.ok((await stage.evaluate(()=>g3aTest.snapshot().inputs.held)).length>0);
 await stage.evaluate(()=>window.dispatchEvent(new Event('blur')));await stage.mouse.up();
 assert.equal((await stage.evaluate(()=>g3aTest.snapshot().inputs.held)).length,0);
 await stage.evaluate(()=>g3aTest.result());assert.match(await stage.locator('[data-component=QualityMeter]').innerText(),/Kết quả/);
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/v2/fixtures/g3a_trace.json'),'utf8'));
 const trace=await stage.evaluate(f=>g3aTest.trace(f),fixture);
 assert.equal(trace.raw.length,fixture.raw.length);assert.equal(trace.recorded.length,trace.raw.length);
 assert.ok(trace.validation.valid);assert.ok(trace.body.ok);assert.deepEqual(trace.live.state,trace.replay.state);assert.equal(trace.recorded.at(-1).atMs,480000);
 fs.writeFileSync(path.join(out,'ui-trace.json.gz'),gzipSync(JSON.stringify(trace)));
 result.trace={raw:trace.raw.length,recorded:trace.recorded.length,bytes:trace.body.bytes,ticks:trace.live.tick,equal:true,file:'ui-trace.json.gz'};
 await stage.keyboard.press('Escape');assert.equal((await stage.evaluate(()=>g3aTest.snapshot().css)),0);
 await stage.evaluate(()=>g3aTest.dispose());const disposed=await stage.evaluate(()=>g3aTest.snapshot());
 assert.equal(disposed.css,0);assert.equal(disposed.life.inputAcquired,disposed.life.inputReleased);assert.equal(disposed.life.cameraAcquired,disposed.life.cameraReleased);
 result.disposed=disposed;await stage.screenshot({path:path.join(out,'disposed.png'),timeout:60000});
 await shot('remount',{profile:'T0',hour:12});await stage.evaluate(()=>g3aTest.shutdown());await stage.close();stage=null;
 await cdp.send('Page.setWebLifecycleState',{state:'active'});cdp=null;
 result.noPortRequests=result.flagRequests.every(p=>!/^\/(?:js\/jobs4\/port\/|css\/v2\/port)/.test(p));assert.ok(result.noPortRequests);
 save();
 const finished=await exit;result.launcherExit=finished;
 const summary=JSON.parse(fs.readFileSync(path.join(out,'flag-off/summary.json'),'utf8'));result.flagOffSummary=summary;
 result.pass=finished.code===0&&summary.pass&&result.noPortRequests&&result.stageErrors.length===0&&result.stageConsoleErrors.length===0&&result.stageDenied.length===0;
}catch(error){result.fatal=String(error.stack||error);}
finally{
 if(cdp)await cdp.send('Page.setWebLifecycleState',{state:'active'}).catch(()=>{});
 if(stage)await stage.close().catch(()=>{});
 if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([exit,sleep(10000)]);if(child.exitCode===null){child.kill('SIGKILL');await exit;}}
 await browser?.close().catch(()=>{});fs.closeSync(log);save();
}
console.log(JSON.stringify({pass:result.pass,fatal:result.fatal,shots:result.shots.length,trace:result.trace,out}));
process.exitCode=result.pass?0:1;
