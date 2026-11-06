// Installed game-shot owns the single Chromium. CDP observes the same session and
// opens the labelled crane stage; no second browser, no runtime/global-hook edits.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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
 input.setEncoding('utf8');input.on('data',chunk=>{buffer+=chunk;let at;while((at=buffer.indexOf('\0'))>=0){const m=buffer.slice(0,at);buffer=buffer.slice(at+1);if(m)ws.send(m);}});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Network.requestWillBeSent'&&process.env.G3C_NETWORK_LOG)fs.appendFileSync(process.env.G3C_NETWORK_LOG,JSON.stringify({url:m.params.request.url,type:m.params.type,sessionId:m.sessionId})+'\n');output.write(e.data+'\0');};
 const close=()=>{try{ws.close();}finally{chrome.kill('SIGTERM');}};input.on('close',close);input.on('error',close);output.on('error',close);ws.onclose=()=>chrome.kill('SIGTERM');process.on('SIGTERM',close);process.on('SIGINT',close);await new Promise(()=>{});
}
export const visualCases=Object.freeze([
 {name:'rtg-day-mid-lift',viewport:{width:1280,height:720},config:{profile:'T1',rank:'hoc_viec',hour:12,outside:true,trace:'perfect',until:18000}},
 {name:'aligned-touchdown',viewport:{width:1280,height:720},config:{profile:'T1',rank:'hoc_viec',hour:12,outside:true,trace:'perfect',until:252671}},
 {name:'sts-night-gust',viewport:{width:1280,height:720},config:{profile:'T1',rank:'tho_ca',hour:21,size:'c40',outside:true,trace:'night',until:5100}},
 {name:'portrait-controls',viewport:{width:390,height:844},config:{profile:'T1',rank:'hoc_viec',hour:12,outside:true}}
]);
export async function prepareCase(page,c){
 await page.setViewportSize(c.viewport);
 await page.evaluate(config=>g3cQA.setup(config),c.config);
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForFunction(()=>[...document.querySelectorAll('link[data-port-css]')].every(l=>l.sheet));
 // Resizing after lazy CSS is ready also updates the projection aspect ratio.
 await page.evaluate(()=>g3cQA.resize());
 if(c.config.trace)await page.evaluate(config=>g3cQA.feed(config.trace,config.until),c.config);
 await page.evaluate(()=>{
  if(g3cQA.snapshot().camera!=='outside'){
   const atMs=g3cQA.snapshot().state.atMs+1;g3cQA.control({atMs,kind:'tap',payload:{c:'camera',id:'toggle'}});g3cQA.pump(atMs+10);
  }
  g3cQA.frame();
 });
 return page.evaluate(()=>({snapshot:g3cQA.snapshot(),layout:g3cQA.layoutSnapshot()}));
}
export function assertCraneLayout(l,name='stage'){
 const overlap=(a,b)=>a.left<b.right-.5&&a.right>b.left+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
 const inside=(a,b)=>a.left>=b.left-.5&&a.top>=b.top-.5&&a.right<=b.right+.5&&a.bottom<=b.bottom+.5;
 const labels=[...l.brackets.map((r,i)=>['corner-'+(i+1),r]),['offset',l.offset],['predictor',l.predictor]].filter(([,r])=>r.visible);
 assert.equal(l.brackets.filter(r=>r.visible).length,4,name+' has all four brackets');
 for(const [id,r] of labels){
  assert.equal(r.blocked,false,name+' '+id+' has a free placement');
  assert.ok(inside(r,l.stage),name+' '+id+' clipped outside stage');
 }
 const rects=[['gauges',l.gauges],['controls',l.controls],...labels];
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
  const [a,ar]=rects[i],[b,br]=rects[j];assert.ok(!overlap(ar,br),name+' overlaps: '+a+' / '+b+' '+JSON.stringify({ar,br}));
 }
 if(l.predictor.visible)assert.ok(!overlap(l.predictor,l.box),name+' predictor covers container');
 if(l.hint.visible){assert.ok(inside(l.hint,l.controls),name+' hint has its own control row');assert.ok(!overlap(l.hint,l.finish),name+' hint covers finish');}
 assert.ok(inside(l.box,l.stage),name+' whole container must be in stage');
}

async function main(){
 const root=fileURLToPath(new URL('../../',import.meta.url)),args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];},out=path.resolve(arg('--out','/work/evidence/g3cf'));
 fs.mkdirSync(out,{recursive:true});
 const api=fs.readFileSync('/opt/box/game-shot.mjs','utf8');assert.ok(api.includes("args('chrome-arg')"),'game-shot API changed');
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
 const quote=s=>"'"+s.replaceAll("'","'\\''")+"'",bridge=path.join(out,'chrome-bridge.sh');
 fs.writeFileSync(bridge,'#!/bin/sh\nexec '+quote(process.execPath)+' '+quote(fileURLToPath(import.meta.url))+' --bridge-child "$@"\n',{mode:0o700});
 const networkFile=path.join(out,'network.jsonl');fs.writeFileSync(networkFile,'');
 const command=['/opt/box/game-shot.mjs','--root',root,'--name','flag-off','--out',out,'--path','/index.html','--qa','off','--w','640','--h','360','--title-shot','off','--shots','0','--frames','0','--settle-s','120','--ready-timeout-s','600','--timeout-s','1500','--chrome-arg','--remote-debugging-port='+port];
 const log=fs.openSync(path.join(out,'box-shot.log'),'w'),child=spawn(process.execPath,command,{cwd:root,stdio:['ignore',log,log],env:{...process.env,CHROME_PATH:bridge,G3C_NETWORK_LOG:networkFile,PLAYWRIGHT_CHROMIUM_USE_HEADLESS_NEW:'1'}}),exit=new Promise(r=>child.on('exit',(code,signal)=>r({code,signal})));
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const files=['js/shared/v2/jobs/port/crane.js','js/shared/v2/jobs/port/crane_physics.js','js/jobs4/port/crane.js','js/jobs4/port/crane_props.js','css/v2/port/crane.css','tools/qa/g3c_stage.html','tools/qa/g3c_shots.mjs','tests/v2/fixtures/g3c_controls.json','tests/v2/fixtures/g3c_night_controls.json'];
 const hashes=()=>Object.fromEntries(files.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
 const result={command:['node',...command],browserSessions:1,stageIsG14PortDouble:true,startedAt:new Date().toISOString(),shots:[],stageErrors:[],stageConsoleErrors:[],stageDenied:[],pass:false};
 let browser,world,stage;const save=()=>fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify(result,null,2)+'\n');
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
  const origin=new URL(world.url()).origin;
  result.world=await world.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,entered:document.querySelector('#titleScreen')?.classList.contains('hidden'),assets:__hp.assetFetchLog?.()}));
  result.flagRequests=fs.readFileSync(networkFile,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line).url);
  result.noPortRequests=result.flagRequests.length>100&&result.flagRequests.every(u=>!/^\/(?:js\/jobs4\/port\/|css\/v2\/port)/.test(new URL(u).pathname));assert.ok(result.noPortRequests);
  // Record default boot before releasing its renderer. Two live WebGL scenes
  // can stall the shared software renderer even when the world tab is frozen.
  assert.equal(result.world.entered,true);
  const latest=new Map((result.world.assets??[]).map(a=>[a.url,a]));assert.ok([...latest.values()].every(a=>!a.error));
  result.worldReleasedForStage=true;await world.goto('about:blank');
  fs.writeFileSync(path.join(out,'session.json'),JSON.stringify({cdpURL:`http://127.0.0.1:${port}`,stageURL:origin+'/tools/qa/g3c_stage.html'},null,2)+'\n');
  save();console.log('Single Chromium ready; session.json contains the stage connection.');
  if(args.includes('--prepare')){
   const gate=path.join(out,'capture.ready');
   for(const deadline=Date.now()+500000;!fs.existsSync(gate);){if(Date.now()>deadline)throw Error('capture gate timeout');await sleep(500);}
  }
  result.sourceBefore=hashes();
  stage=await world.context().newPage();stage.on('pageerror',e=>result.stageErrors.push(String(e)));stage.on('console',m=>{if(m.type()==='error')result.stageConsoleErrors.push(m.text());});
  stage.on('response',r=>{if(r.status()>=400)result.stageDenied.push({url:r.url(),status:r.status()});});stage.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText??''))result.stageDenied.push({url:r.url(),error:r.failure()?.errorText});});
  await stage.goto(origin+'/tools/qa/g3c_stage.html',{waitUntil:'networkidle',timeout:120000});await stage.waitForFunction(()=>!!window.g3cQA);
  for(const c of visualCases){
   const checked=await prepareCase(stage,c);assertCraneLayout(checked.layout,c.name);
   if(c.name==='aligned-touchdown')assert.equal(checked.snapshot.state.landed,true);
   else if(c.config.trace){assert.equal(checked.snapshot.state.locked,true);assert.equal(checked.snapshot.state.landed,false);}
   const s=checked.snapshot;assert.ok(s.buttons.every(b=>b.w>=44&&b.h>=44));assert.ok(s.renderer.calls>0&&s.renderer.calls<=s.counts.calls);
   await stage.screenshot({path:path.join(out,c.name+'.png'),timeout:60000});result.shots.push({name:c.name,filename:c.name+'.png',...c,...checked});save();
  }
  await stage.evaluate(()=>g3cQA.shutdown());await stage.close();stage=null;
  result.sourceAfter=hashes();assert.deepEqual(result.sourceAfter,result.sourceBefore);
  result.launcherExit=await exit;result.flagOffSummary=JSON.parse(fs.readFileSync(summaryFile,'utf8'));
  result.pass=result.launcherExit.code===0&&result.flagOffSummary.pass&&result.shots.length===4&&result.stageErrors.length===0&&result.stageConsoleErrors.length===0&&result.stageDenied.length===0;
 }catch(error){result.fatal=String(error.stack??error);}
 finally{
  if(stage)await stage.close().catch(()=>{});
  if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([exit,sleep(10000)]);if(child.exitCode===null){child.kill('SIGKILL');await exit;}}
  await browser?.close().catch(()=>{});fs.closeSync(log);result.finishedAt=new Date().toISOString();save();
 }
 console.log(JSON.stringify({pass:result.pass,fatal:result.fatal,shots:result.shots.length,out}));process.exitCode=result.pass?0:1;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
