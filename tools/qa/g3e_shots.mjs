// One Chromium, launched by the installed box game-shot. CDP reuses that session
// for the labelled G3e stage; never launches a second renderer/browser.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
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
const out=path.resolve(option('--out','/work/evidence/g3e'));fs.mkdirSync(out,{recursive:true});
const launcher='/opt/box/game-shot.mjs';
if(!fs.existsSync(launcher))throw Error('Installed box game-shot required; do not substitute a second shooter');
const api=fs.readFileSync(launcher,'utf8');
assert.ok(api.includes("args('chrome-arg')")&&api.includes("arg('settle-s'"),'installed game-shot lacks required session controls');
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const cdpPort=reserve.address().port;await new Promise(r=>reserve.close(r));
const command=['/opt/box/game-shot.mjs','--root',root,'--name','flag-off','--out',out,'--path','/index.html','--qa','off',
 '--w','640','--h','360','--title-shot','off','--shots','1','--frames','0','--settle-s','1080','--ready-timeout-s','600','--timeout-s','1800',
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
 await stage.setViewportSize({width:1280,height:720});await stage.goto(origin+'/tools/qa/g3e_stage.html',{waitUntil:'networkidle',timeout:120000});
 await stage.waitForFunction(()=>!!window.g3eTest,null,{timeout:60000});
 const disabled=await stage.evaluate(()=>g3eTest.disabled());assert.equal(disabled.before,disabled.after);result.disabled=disabled;
 const fixtures=JSON.parse(fs.readFileSync(path.join(root,'tests/v2/fixtures/g3e_traces.json'),'utf8'));
 const flat=fixtures.main.find(f=>f.name==='tho-1.25'),firstArc=flat.events.find(e=>e.kind==='kd'&&e.payload.c==='arc').atMs;
 const arcPreview=(trace,after=0)=>{let arc=false;for(const e of trace.events){if(e.payload.c==='arc')arc=e.kind==='kd';if(arc&&e.kind==='pt'&&e.payload.x>=30&&e.atMs>after)return e.atMs;}throw Error('no arc preview');};
 const shot=async(name,config,trace,until)=>{
  await stage.evaluate(c=>g3eTest.mount(c),config);
  await stage.evaluate(()=>document.fonts.ready);
  await stage.waitForFunction(()=>[...document.querySelectorAll('link[data-port-css]')].every(l=>l.sheet),null,{timeout:120000});
  await stage.evaluate(()=>g3eTest.resize());
  if(trace){await stage.mouse.move(10,10);await stage.mouse.down();await stage.evaluate(p=>g3eTest.drive(p.name,{until:p.until,touch:p.touch}),{name:trace,until,touch:config.touch});}
  const actual=await stage.evaluate(()=>g3eTest.snapshot());
  assert.ok(actual.buttons.every(b=>b.w>=44&&b.h>=44));assert.equal(actual.css,2);assert.ok(actual.scene.calls<=10);assert.ok(actual.renderer.calls<=actual.scene.calls);
  assert.ok(actual.work.h>=120,'work area collapsed');
  if(config.touch){assert.ok(actual.work.fingerVisible);assert.equal(actual.work.clearancePx,56);}
  await stage.screenshot({path:path.join(out,name+'.png'),timeout:60000});if(trace)await stage.mouse.up();result.shots.push({name,config,...actual});save();return actual;
 };
 await shot('clean-grind',{profile:'T1',hour:12,rank:'hoc_viec'},'hoc_viec-1.25',3000);
 await shot('brush',{profile:'T1',hour:12,rank:'hoc_viec'},'hoc_viec-1.25',8500);
 for(const [label,width,height]of[['pc',1280,720],['portrait',390,844],['landscape',844,390]]){
  await stage.evaluate(()=>g3eTest.dispose());await stage.setViewportSize({width,height});
  for(const profile of ['T1','T0'])for(const hour of [12,21]){
   const reduced=label==='landscape'&&profile==='T0'&&hour===21;await stage.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
   await shot(label+'-'+profile+'-'+(hour===12?'day':'night'),{profile,hour,reduced,rank:'tho',touch:label==='portrait',rain:hour===21},'tho-1.25',arcPreview(flat));
  }
 }
 await stage.evaluate(()=>g3eTest.dispose());await stage.setViewportSize({width:1280,height:720});
 const high=fixtures.main.find(f=>f.name==='tho_ca-1.25'),second=high.events.filter(e=>e.kind==='kd'&&e.payload.c==='arc');
 const firstInspect=high.events.find(e=>e.kind==='tap'&&e.payload.id==='inspect').atMs;
 const pipeStart=second.find(e=>e.atMs>firstInspect).atMs;
 await shot('overhead',{profile:'T1',hour:21,rank:'tho_ca'},'tho_ca-1.25',arcPreview(high));
 await shot('pipe-wrap',{profile:'T1',hour:12,rank:'tho_ca'},'tho_ca-1.25',arcPreview(high,pipeStart));
 await stage.evaluate(()=>g3eTest.dispose());await stage.setViewportSize({width:390,height:844});
 await shot('portrait-pipe',{profile:'T0',hour:21,rank:'tho_ca',touch:true,reduced:true},'tho_ca-1.25',arcPreview(high,pipeStart));
 await stage.evaluate(()=>g3eTest.dispose());await stage.setViewportSize({width:844,height:390});
 await shot('landscape-pipe',{profile:'T0',hour:12,rank:'tho_ca'},'tho_ca-1.25',arcPreview(high,pipeStart));
 for(const [name,c]of [['tho-1.25',{rank:'tho'}],['helper-1.25',{rank:'tho',role:'tho_phu',seed:'pair'}]]){
  await stage.evaluate(c=>g3eTest.mount({...c,profile:'T0',hour:12}),c);await stage.waitForTimeout(100);
  await stage.mouse.move(10,10);await stage.mouse.down();const trace=await stage.evaluate(name=>g3eTest.drive(name),name);await stage.mouse.up();
  fs.writeFileSync(path.join(out,'ui-'+name+'.json.gz'),gzipSync(JSON.stringify(trace)));
  assert.ok(trace.validation.valid,JSON.stringify(trace.validation));assert.ok(trace.score.valid,JSON.stringify(trace.score));assert.ok(trace.score.quality>=1.22);
  const {tick,pending,...replayed}=trace.replay;assert.equal(pending,0);assert.deepEqual(trace.live,replayed);
  result[name]={events:trace.events.length,quality:trace.score.quality,equal:true};save();
 }
 await stage.evaluate(()=>g3eTest.mount({profile:'T0',rank:'tho'}));await stage.waitForTimeout(100);
 const b=await stage.locator('.pc-weld-work').boundingBox();await stage.evaluate(()=>g3eTest.setTime(500));
 await stage.mouse.move(b.x+25,b.y+b.height/2);await stage.mouse.down();assert.ok((await stage.evaluate(()=>g3eTest.snapshot().held)).length);
 await stage.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await stage.evaluate(()=>g3eTest.snapshot().held)).length,0);await stage.mouse.up();
 await stage.keyboard.press('Escape');const disposed=await stage.evaluate(()=>g3eTest.snapshot());assert.equal(disposed.css,0);assert.equal(disposed.life.input,disposed.life.inputReleased);assert.equal(disposed.life.camera,disposed.life.cameraReleased);result.disposed=disposed;
 await stage.evaluate(()=>g3eTest.shutdown());await stage.close();stage=null;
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
