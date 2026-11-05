// Installed game-shot owns the single Chromium. CDP observes the same session and
// opens the labelled crane stage; no second browser, no runtime/global-hook edits.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
if(process.argv.includes('--bridge-child')){
 const args=process.argv.slice(process.argv.indexOf('--bridge-child')+1).filter(a=>a!=='--remote-debugging-pipe'),port=args.find(a=>a.startsWith('--remote-debugging-port='))?.split('=')[1];
 if(!port)throw Error('CDP port required');
 const chrome=spawn('/usr/bin/chromium',args,{stdio:['ignore','inherit','inherit']});chrome.on('exit',code=>process.exit(code??1));
 let endpoint;for(let n=0;n<100;n++){try{endpoint=(await fetch(`http://127.0.0.1:${port}/json/version`).then(r=>r.json())).webSocketDebuggerUrl;break;}catch{await new Promise(r=>setTimeout(r,100));}}
 if(!endpoint){chrome.kill('SIGTERM');throw Error('CDP unavailable');}
 const ws=new WebSocket(endpoint);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const input=fs.createReadStream(null,{fd:3,autoClose:false}),output=fs.createWriteStream(null,{fd:4,autoClose:false});let buffer='';
 input.setEncoding('utf8');input.on('data',chunk=>{buffer+=chunk;let at;while((at=buffer.indexOf('\0'))>=0){const m=buffer.slice(0,at);buffer=buffer.slice(at+1);if(m)ws.send(m);}});ws.onmessage=e=>output.write(e.data+'\0');
 const close=()=>{try{ws.close();}finally{chrome.kill('SIGTERM');}};input.on('close',close);input.on('error',close);output.on('error',close);ws.onclose=()=>chrome.kill('SIGTERM');process.on('SIGTERM',close);process.on('SIGINT',close);await new Promise(()=>{});
}
const root=fileURLToPath(new URL('../../',import.meta.url)),args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];},out=path.resolve(arg('--out','/work/evidence/g3c'));
fs.mkdirSync(out,{recursive:true});fs.rmSync(path.join(out,'flag-off'),{recursive:true,force:true});
const api=fs.readFileSync('/opt/box/game-shot.mjs','utf8');assert.ok(api.includes("args('chrome-arg')")&&api.includes("arg('settle-s'"),'game-shot API changed');
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'",bridge=path.join(out,'chrome-bridge.sh');
fs.writeFileSync(bridge,'#!/bin/sh\nexec '+quote(process.execPath)+' '+quote(fileURLToPath(import.meta.url))+' --bridge-child "$@"\n',{mode:0o700});
const command=['/opt/box/game-shot.mjs','--root',root,'--name','flag-off','--out',out,'--path','/index.html','--qa','off','--w','640','--h','360','--title-shot','off','--shots','1','--frames','0','--settle-s','600','--ready-timeout-s','600','--timeout-s','1500','--chrome-arg','--remote-debugging-port='+port];
const log=fs.openSync(path.join(out,'box-shot.log'),'w'),child=spawn(process.execPath,command,{cwd:root,stdio:['ignore',log,log],env:{...process.env,CHROME_PATH:bridge,PLAYWRIGHT_CHROMIUM_USE_HEADLESS_NEW:'1'}}),exit=new Promise(r=>child.on('exit',(code,signal)=>r({code,signal})));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const files=['js/shared/v2/jobs/port/crane.js','js/shared/v2/jobs/port/crane_physics.js','js/jobs4/port/crane.js','js/jobs4/port/crane_props.js','css/v2/port/crane.css','tools/qa/g3c_stage.html','tests/v2/fixtures/g3c_controls.json','tests/v2/fixtures/g3c_night_controls.json'];
const hashes=()=>Object.fromEntries(files.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
const result={command:['node',...command],browserSessions:1,stageIsG14PortDouble:true,startedAt:new Date().toISOString(),sourceBefore:hashes(),shots:[],stageErrors:[],stageConsoleErrors:[],stageDenied:[],flagRequests:[],pass:false};
let browser,world,stage,cdp;const save=()=>fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify(result,null,2)+'\n');
async function landing(){
 const pages=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json()),p=pages.find(p=>p.type==='page'&&p.url.includes('/index.html'));if(!p)return false;
 const ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const reply=new Promise((r,j)=>{const timer=setTimeout(()=>{ws.close();j(Error('landing timeout'));},10000);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===1){clearTimeout(timer);ws.close();r(m);}};});
 ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{userGesture:true,expression:'(()=>{if(window.__hp||!document.getElementById("brandPlay")?.onclick)return false;document.getElementById("brandPlay").click();document.getElementById("brandYear").value="2000";document.getElementById("brandAgeForm").requestSubmit();return true;})()'}}));
 return(await reply).result?.result?.value===true;
}
try{
 const summaryFile=path.join(out,'flag-off/summary.json');let ready=false,entered=false;
 for(const deadline=Date.now()+650000;Date.now()<deadline;){
  if(child.exitCode!==null)throw Error('game-shot exited before readiness');
  if(fs.existsSync(summaryFile)){const s=JSON.parse(fs.readFileSync(summaryFile,'utf8'));if(s.phase==='settle'){ready=true;break;}if(s.fatal)throw Error(s.fatal);}
  if(!entered)try{entered=await landing();}catch{}await sleep(500);
 }
 if(!ready)throw Error('world readiness timeout');
 browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`,{timeout:30000});world=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/index.html'));assert.ok(world);
 world.on('request',r=>result.flagRequests.push(new URL(r.url()).pathname));
 // game-shot already entered the game before the settle marker; keep its single page.
 const origin=new URL(world.url()).origin;
 result.world=await world.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,entered:document.querySelector('#titleScreen')?.classList.contains('hidden')}));
 // Reuse the supported diag.mjs checks in this page; the CLI would launch another browser.
 result.diag=await world.evaluate(()=>{const h=window.__hp;return {status:'RUN in installed game-shot session',diag:h.diag?.(),traffic:h.traffic?.check?.(),stats:h.traffic?.stats?.(),npc4:h.npc4?.check?.(),vehicles:(h.vehicles??[]).map(v=>({type:v.type,x:v.pos.x,z:v.pos.z,height:h.gh?.(v.pos.x,v.pos.z),land:v.land})),questText:[...document.querySelectorAll('#questList .qprog')].map(e=>e.textContent)};}).catch(e=>({status:'NOT RUN',limitation:String(e)}));
 try{const {checkHerokit}=await import('../check_herokit.mjs');result.herokit=await checkHerokit();}catch(e){result.herokit={status:'NOT RUN',limitation:String(e)};}
 fs.writeFileSync(path.join(out,'diag.json'),JSON.stringify({world:result.world,diag:result.diag,herokit:result.herokit},null,2)+'\n');save();
 cdp=await world.context().newCDPSession(world);
 stage=await world.context().newPage();stage.on('pageerror',e=>result.stageErrors.push(String(e)));stage.on('console',m=>{if(m.type()==='error')result.stageConsoleErrors.push(m.text());});
 stage.on('response',r=>{if(r.status()>=400)result.stageDenied.push({url:r.url(),status:r.status()});});stage.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText??''))result.stageDenied.push({url:r.url(),error:r.failure()?.errorText});});
 await stage.setViewportSize({width:1280,height:720});await stage.goto(origin+'/tools/qa/g3c_stage.html',{waitUntil:'networkidle',timeout:120000});await stage.waitForFunction(()=>!!window.g3cQA,null,{timeout:60000});
 assert.deepEqual(await stage.evaluate(()=>g3cQA.disabled()),{before:1,after:1});
 const shot=async(name,c)=>{
  await stage.evaluate(c=>g3cQA.setup(c),c);await stage.evaluate(()=>document.fonts.ready);await stage.waitForFunction(()=>[...document.querySelectorAll('link[data-port-css]')].every(l=>l.sheet),null,{timeout:60000});
  if(c.trace)await stage.evaluate(c=>g3cQA.feed(c.trace,c.until),c);
  if(c.outside&&await stage.evaluate(()=>g3cQA.snapshot().camera)!=='outside')await stage.locator('[data-crane="camera"]').click();
  await stage.evaluate(()=>g3cQA.frame());const s=await stage.evaluate(()=>g3cQA.snapshot());
  assert.ok(s.renderer.calls>0&&s.renderer.calls<=s.counts.calls);assert.ok(s.renderer.tris>0&&s.renderer.tris<=s.counts.tris);assert.ok(s.buttons.every(b=>b.w>=44&&b.h>=44),JSON.stringify(s.buttons));
  await stage.screenshot({path:path.join(out,name+'.png'),timeout:60000});result.shots.push({name,config:c,...s});save();return s;
 };
 await shot('rtg-day',{profile:'T1',rank:'hoc_viec',hour:12,outside:true});
 // Real DOM interaction: order button, keyboard motor, focus loss and Tab camera.
 await stage.locator('[data-crane="command"]').click();await stage.keyboard.down('w');assert.ok((await stage.evaluate(()=>g3cQA.snapshot().recorder.held)).length);
 await stage.evaluate(()=>window.dispatchEvent(new Event('blur')));await stage.keyboard.up('w');assert.equal((await stage.evaluate(()=>g3cQA.snapshot().recorder.held)).length,0);
 const firstView=await stage.evaluate(()=>g3cQA.snapshot().camera);await stage.keyboard.press('Tab');assert.notEqual(await stage.evaluate(()=>g3cQA.snapshot().camera),firstView);
 result.realInteraction={order:true,keyMotor:true,blurStops:true,tabCamera:true};
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/v2/fixtures/g3c_controls.json'),'utf8')),unlock=fixture.perfect.filter(e=>e.kind==='tap'&&e.payload.c==='lock').at(-1).atMs;
 await shot('aligned-touchdown',{profile:'T1',rank:'hoc_viec',hour:12,trace:'perfect',until:unlock-200});
 await stage.setViewportSize({width:390,height:844});await shot('portrait-controls',{profile:'T1',rank:'hoc_viec',hour:12});
 await stage.setViewportSize({width:844,height:390});await stage.emulateMedia({reducedMotion:'reduce'});await shot('landscape-T0-reduced',{profile:'T0',rank:'hoc_viec',hour:12,reduced:true});
 await stage.setViewportSize({width:1280,height:720});await stage.emulateMedia({reducedMotion:'no-preference'});
 await shot('sts-night-gust',{profile:'T1',rank:'tho_ca',hour:21,size:'c40',outside:true,trace:'night',until:5100});
 await stage.evaluate(()=>g3cQA.signal('dung'));await stage.screenshot({path:path.join(out,'signal-stop.png'),timeout:60000});
 await stage.evaluate(()=>g3cQA.weather());assert.equal(await stage.evaluate(()=>g3cQA.snapshot().state.paused),true);await stage.screenshot({path:path.join(out,'thunderstorm.png'),timeout:60000});
 await stage.locator('[data-crane="warehouse"]').click();const cancelled=await stage.evaluate(()=>g3cQA.snapshot());assert.equal(cancelled.css,0);assert.equal(cancelled.life.warehouse,1);result.weatherCancel=cancelled.life;
 await shot('sts-T0-night',{profile:'T0',rank:'tho_ca',hour:21,size:'c20',outside:true,reduced:true,trace:'night',until:5100});
 await stage.keyboard.press('Escape');const disposed=await stage.evaluate(()=>g3cQA.snapshot());assert.equal(disposed.css,0);assert.equal(disposed.life.input,disposed.life.released);assert.equal(disposed.life.camera,disposed.life.restored);result.disposed=disposed.life;
 await stage.evaluate(()=>g3cQA.shutdown());await stage.close();stage=null;cdp=null;
 result.noPortRequests=result.flagRequests.every(p=>!/^\/(?:js\/jobs4\/port\/|css\/v2\/port)/.test(p));assert.ok(result.noPortRequests);save();
 result.launcherExit=await exit;result.flagOffSummary=JSON.parse(fs.readFileSync(summaryFile,'utf8'));result.sourceAfter=hashes();assert.deepEqual(result.sourceAfter,result.sourceBefore);
 result.pass=result.launcherExit.code===0&&result.flagOffSummary.pass&&result.noPortRequests&&result.stageErrors.length===0&&result.stageConsoleErrors.length===0&&result.stageDenied.length===0;
}catch(error){result.fatal=String(error.stack??error);}
finally{
 if(stage)await stage.close().catch(()=>{});
 if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([exit,sleep(10000)]);if(child.exitCode===null){child.kill('SIGKILL');await exit;}}
 await browser?.close().catch(()=>{});fs.closeSync(log);result.finishedAt=new Date().toISOString();save();
}
console.log(JSON.stringify({pass:result.pass,fatal:result.fatal,shots:result.shots.length,out}));process.exitCode=result.pass?0:1;
