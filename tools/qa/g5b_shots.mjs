// One Chromium session: box helper + CDP by default; --gpu uses gpulock and the standalone stage.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const args=process.argv.slice(2),get=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),out=path.resolve(get('--out','/work/evidence/g5b/shots')),hardware=args.includes('--gpu');fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const freePort=()=>new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
const port=await freePort(),chromePort=await freePort(),errors=[],shaderErrors=[],failed=[],cases=[],extraCases=[],started=Date.now();
const cpuStat=()=>{try{return Object.fromEntries(fs.readFileSync('/sys/fs/cgroup/cpu.stat','utf8').trim().split('\n').map(s=>{const[k,v]=s.split(' ');return [k,Number(v)];}));}catch{return null;}};
const cpuStart=cpuStat();
const summary={launcher:hardware?'gpulock + Playwright (stage only)':'/opt/box/game-shot.mjs',sessions:1,hardwareRequested:hardware,startedUtc:new Date(started).toISOString(),renderer:hardware?'pending hardware validation':'CPU SwiftShader; functional/topology evidence only',cases,extraCases,errors,shaderErrors,failed,stockDiag:'Stock tools/diag.mjs remains a separate host GPU gate. CPU mode records the live __hp.diag/traffic subset over CDP in its one helper session; --gpu records the standalone stage, not stock diag.'};
summary.sourceHashes=Object.fromEntries(['js/v2/vehicle_kit.js','js/v2/vehicle_kit_data.js','js/shared/v2/jobs/transport/trailer.js','js/vehicles.js','tools/qa/g5b_stage.html','tools/qa/g5b_shots.mjs'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
let helper=null,browser=null,helperExit=null,server=null,releaseGpu=null;
try{
 let ctx;
 if(hardware){
  const {acquireGpu,gpuChromeArgs}=await import('./gpulock.mjs');releaseGpu=await acquireGpu('G5b final vehicle stage');
  server=http.createServer((req,res)=>{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(err,bytes)=>{if(err){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.js')||file.endsWith('.mjs')?'text/javascript':'application/octet-stream');res.end(bytes);});});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  const {PW_URL}=await import('./pw.mjs'),{chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:get('--chrome',process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'),headless:true,args:[...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),'--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[]),...gpuChromeArgs()]});
  ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:800,height:450},deviceScaleFactor:1});
 }else{
 const log=fs.openSync(path.join(out,'game-shot.log'),'w');
 helper=spawn(process.execPath,['/opt/box/game-shot.mjs','--root',root,'--out',out,'--name','world','--port',String(port),'--path','/index.html?quality=lite&aq=0&labels=0&timefreeze=1&weather=clear','--time','10','--shots','2','--every-s','240','--settle-s','5','--frames','0','--w','640','--h','360','--title-shot','off','--ready-timeout-s','600','--timeout-s','1200','--chrome-arg',`--remote-debugging-port=${chromePort}`],{cwd:root,stdio:['ignore',log,log]});
 helper.on('exit',(code,signal)=>{helperExit={code,signal};});
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 for(let i=0;i<120;i++){try{browser=await chromium.connectOverCDP(`http://127.0.0.1:${chromePort}`,{timeout:2000});break;}catch{await sleep(1000);}}
 if(!browser)throw Error('Cannot attach to helper Chromium');
 ctx=browser.contexts()[0];
 }
 summary.chromium=browser.version();
 const observe=pg=>{
  pg.on('pageerror',e=>errors.push(String(e.message||e)));
  pg.on('console',m=>{if(m.type()==='error'){const s=m.text();(/shader|WebGLProgram|VALIDATE_STATUS|GL_INVALID/.test(s)?shaderErrors:errors).push(s.slice(0,3000));}});
  pg.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))failed.push({url:r.url(),error:r.failure()?.errorText});});
  pg.on('response',r=>{if(r.status()>=400&&/\.m?js(?:\?|$)/.test(r.url()))failed.push({url:r.url(),status:r.status()});});
 };
 if(!hardware){
 let pg=null;for(let i=0;i<600;i++){pg=ctx.pages().find(p=>p.url().includes('/index.html'));if(pg&&await pg.evaluate(()=>!!globalThis.__hp&&document.querySelector('#titleScreen')?.classList.contains('hidden')).catch(()=>false))break;pg=null;if(helperExit)throw Error('helper ended before entry');await sleep(1000);if(i%30===0)console.log('waiting for world entry',i);}
 if(!pg)throw Error('World entry timeout');observe(pg);
 await sleep(5000);
 summary.world=await pg.evaluate(()=>{const hp=window.__hp;return {tier:hp.tier,gpu:hp.gpu,diag:hp.diag(),traffic:hp.traffic.check(),stats:hp.traffic.stats(),npc4:hp.npc4?.check(),counts:{...hp.renderer.info.render},assetFetch:hp.assetFetchLog?.()};});
 fs.writeFileSync(path.join(out,'world_live_diag.json'),JSON.stringify(summary.world,null,2)+'\n');save();
 // Stop only QA scheduling after the real world/traffic checks. The supplied helper remains alive.
 await pg.evaluate(()=>{window.requestAnimationFrame=()=>0;});
 await pg.screenshot({path:path.join(out,'world-live.png'),timeout:180000});
 }
 const stage=await ctx.newPage();observe(stage);await stage.setViewportSize({width:800,height:450});
 await stage.goto(`http://127.0.0.1:${port}/tools/qa/g5b_stage.html`,{waitUntil:'load',timeout:120000});
 await stage.waitForFunction(()=>window.g5b?.ready,{},{timeout:120000});
 summary.stageRenderer=await stage.evaluate(()=>{const gl=window.g5b.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {unmasked:!!ext,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR),webgl:gl.getParameter(gl.VERSION)};});
 const software=/swiftshader|llvmpipe|software|lavapipe|basic render|\bwarp\b/i.test(summary.stageRenderer.renderer);
 if(hardware&&(!summary.stageRenderer.unmasked||software))throw Error('Hardware requested but a hardware renderer is not verified: '+summary.stageRenderer.renderer);
 if(hardware)summary.renderer=summary.stageRenderer.renderer;
 for(const profile of ['T3','T2M','T1'])for(const night of [false,true]){
  for(const kind of await stage.evaluate(()=>window.g5b.kinds)){
   const record=await stage.evaluate(({kind,profile,night})=>window.g5b.view(kind,profile,night),{kind,profile,night});
   if(kind==='small_truck'){
    if(!night&&['T3','T1'].includes(profile)){record.smoothControl=await stage.evaluate(()=>window.g5b.cabStudy(true));await stage.screenshot({path:path.join(out,`cab-smooth-control-${profile}-day.png`),timeout:120000});}
    record.cab=await stage.evaluate(()=>window.g5b.cabStudy(false));
   }
   const file=`${profile}-${night?'night':'day'}-${kind}.png`,t=Date.now();await stage.screenshot({path:path.join(out,file),timeout:120000});cases.push({...record,file,screenshotWallMs:Date.now()-t});save();
  }
  console.log('captured',profile,night?'night':'day');
 }
 await stage.setViewportSize({width:360,height:540});
 for(const kind of ['small_truck_thung_bat','small_truck_thung_lung'])for(const night of [false,true]){
  const record=await stage.evaluate(({kind,night})=>window.g5b.view(kind,'T3',night),{kind,night}),file=`portrait-T3-${night?'night':'day'}-${kind}.png`;
  await stage.screenshot({path:path.join(out,file),timeout:120000});extraCases.push({...record,file});save();
 }
 await stage.setViewportSize({width:800,height:450});
 for(const night of [false,true]){
  const record=await stage.evaluate(night=>window.g5b.view('skeletal_trailer_40','T3',night,true),night),file=`trailer-T3-${night?'night':'day'}-rear.png`;
  await stage.screenshot({path:path.join(out,file),timeout:120000});extraCases.push({...record,file});save();
 }
 for(const rear of [true,false]){await stage.evaluate(rear=>window.g5b.view('container_tractor','T3',true,rear),rear);await stage.screenshot({path:path.join(out,`tractor-night-${rear?'rear':'front'}.png`)});}
 summary.parked=await stage.evaluate(()=>window.g5b.setParked(true));await stage.screenshot({path:path.join(out,'tractor-night-parked.png')});
 for(const mode of ['pc','touch']){
  await stage.setViewportSize(mode==='touch'?{width:760,height:430}:{width:800,height:450});
  await stage.evaluate(mode=>window.g5b.startReverse(mode,true),mode);
  if(mode==='pc'){
   await stage.keyboard.down('KeyS');await stage.keyboard.down('KeyA');await stage.evaluate(()=>window.g5b.advance(90));await stage.keyboard.up('KeyA');
   await stage.evaluate(()=>window.g5b.advance(45));await stage.keyboard.up('KeyS');
  }else{
   const bounds=await stage.locator('#stick').boundingBox(),cx=bounds.x+bounds.width/2,cy=bounds.y+bounds.height/2;
   const touch=await ctx.newCDPSession(stage);await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
   const send=(type,x,y)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:1,radiusY:1}]});
   await send('touchStart',cx,cy);await send('touchMove',cx-14,cy+43);await stage.evaluate(()=>window.g5b.advance(90));
   await send('touchMove',cx,cy+43);await stage.evaluate(()=>window.g5b.advance(45));await send('touchEnd');await touch.detach();
  }
  const capture=await stage.evaluate(()=>({state:window.g5b.advance(0),trace:window.g5b.finish()}));
  fs.writeFileSync(path.join(out,`reverse-${mode}.json.gz`),gzipSync(JSON.stringify(capture)));await stage.screenshot({path:path.join(out,`reverse-${mode}.png`),timeout:120000});
  summary['reverse_'+mode]={...capture.state,controls:capture.trace.controls.length,pointerEvents:capture.trace.pointerEvents};save();
 }
 await stage.close();
 summary.references=[];
 for(const name of ['ba_gac','container_tractor','trailer_40_with_container']){
  const source=path.join(get('--input','/work/attach/G5b-in'),'d7/assets',`veh_${name}.svg`);if(!fs.existsSync(source))continue;
  const svg=fs.readFileSync(source,'utf8'),reference=await ctx.newPage();await reference.setViewportSize({width:640,height:450});
  await reference.setContent('<style>body{margin:0;background:#FFF6E6}svg{width:640px;height:450px}</style>'+svg);
  const file=`D7-reference-${name}.png`;await reference.screenshot({path:path.join(out,file),timeout:120000});await reference.close();
  summary.references.push({file,source:`d7/assets/veh_${name}.svg`,sha256:createHash('sha256').update(svg).digest('hex')});save();
 }
 if(!hardware){
 while(!helperExit){await sleep(1000);if(Date.now()%30000<1200)console.log('waiting for helper final validation');}
 summary.helperExit=helperExit;const helperSummary=JSON.parse(fs.readFileSync(path.join(out,'world/summary.json'),'utf8'));summary.helperPass=helperSummary.pass;summary.helperErrors={pageerrors:helperSummary.pageerrors,consoleErrors:helperSummary.consoleErrors,sameOriginFailed:helperSummary.sameOriginFailed};
 const t=summary.world.traffic,s=summary.world.stats,n=summary.world.npc4;
 summary.liveDiagPass=summary.world.diag.length===0&&t.wrongSide<=.01*Math.max(1,t.vehicles)&&t.offRoad<=.01*Math.max(1,t.vehicles)&&t.overlap<=.01*Math.max(1,t.vehicles)&&!t.wrongWay&&t.walkInBuilding<=.01*Math.max(1,t.walkers)&&t.walkOnRoad<=.03*Math.max(1,t.walkers)&&!t.outside&&!!s.bikes&&!!s.cars&&!!(s.walkers||n?.active)&&!(n&&(n.invalid.length||n.overCap));
 }
 summary.cabPass=cases.filter(c=>c.kind==='small_truck').every(c=>c.cab.relativeRange<=.15);
 summary.framingPass=[...cases,...extraCases].every(c=>[...c.framing.projectedMin,...c.framing.projectedMax].every(x=>Number.isFinite(x)&&Math.abs(x)<.95));
 summary.pass=(hardware||(helperExit.code===0&&summary.helperPass&&summary.liveDiagPass))&&errors.length===0&&shaderErrors.length===0&&failed.length===0&&cases.length===36&&extraCases.length===6&&summary.cabPass&&summary.framingPass&&summary.reverse_pc.ribbon?.seconds===2&&summary.reverse_touch.ribbon?.seconds===2&&summary.reverse_touch.pointerEvents.some(e=>e.pointerType==='touch'&&e.trusted);
 save();process.exitCode=summary.pass?0:1;
}catch(e){summary.fatal=String(e.stack||e);save();process.exitCode=1;}
finally{if(helper&&!helperExit)helper.kill('SIGTERM');if(browser&&!helperExit)await browser.close().catch(()=>{});if(server)await new Promise(r=>server.close(r));releaseGpu?.();summary.wallS=(Date.now()-started)/1000;const cpuEnd=cpuStat();summary.containerCpu=cpuStart&&cpuEnd?{delta:Object.fromEntries(Object.keys(cpuEnd).map(k=>[k,cpuEnd[k]-cpuStart[k]])),scope:'whole container during the one browser session; not a frame/performance benchmark'}:null;save();}
