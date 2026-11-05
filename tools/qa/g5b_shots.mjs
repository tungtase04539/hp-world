// One Chromium process, launched by the supplied box helper; CDP reuses it for all G5b captures.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const args=process.argv.slice(2),get=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
const root=fileURLToPath(new URL('../../',import.meta.url)),out=path.resolve(get('--out','/work/evidence/g5b/shots'));fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const freePort=()=>new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
const port=await freePort(),chromePort=await freePort(),errors=[],shaderErrors=[],failed=[],cases=[];
const summary={launcher:'/opt/box/game-shot.mjs',sessions:1,renderer:'CPU SwiftShader; functional/topology evidence only',cases,errors,shaderErrors,failed,stockDiag:'tools/diag.mjs unconditionally opens its own browser; helper has no exported reuse hook. Live __hp.diag/traffic captured over CDP in this same session; stock CLI remains a host gate.'};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
let helper=null,browser=null,helperExit=null;
try{
 const log=fs.openSync(path.join(out,'game-shot.log'),'w');
 helper=spawn(process.execPath,['/opt/box/game-shot.mjs','--root',root,'--out',out,'--name','world','--port',String(port),'--path','/index.html?quality=lite&aq=0&labels=0&timefreeze=1&weather=clear','--time','10','--shots','2','--every-s','240','--settle-s','5','--frames','0','--w','640','--h','360','--title-shot','off','--ready-timeout-s','600','--timeout-s','1200','--chrome-arg',`--remote-debugging-port=${chromePort}`],{cwd:root,stdio:['ignore',log,log]});
 helper.on('exit',(code,signal)=>{helperExit={code,signal};});
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 for(let i=0;i<120;i++){try{browser=await chromium.connectOverCDP(`http://127.0.0.1:${chromePort}`,{timeout:2000});break;}catch{await sleep(1000);}}
 if(!browser)throw Error('Cannot attach to helper Chromium');
 summary.chromium=browser.version();const ctx=browser.contexts()[0];
 const observe=pg=>{
  pg.on('pageerror',e=>errors.push(String(e.message||e)));
  pg.on('console',m=>{if(m.type()==='error'){const s=m.text();(/shader|WebGLProgram|VALIDATE_STATUS|GL_INVALID/.test(s)?shaderErrors:errors).push(s.slice(0,3000));}});
  pg.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))failed.push({url:r.url(),error:r.failure()?.errorText});});
  pg.on('response',r=>{if(r.status()>=400&&/\.m?js(?:\?|$)/.test(r.url()))failed.push({url:r.url(),status:r.status()});});
 };
 let pg=null;for(let i=0;i<600;i++){pg=ctx.pages().find(p=>p.url().includes('/index.html'));if(pg&&await pg.evaluate(()=>!!globalThis.__hp&&document.querySelector('#titleScreen')?.classList.contains('hidden')).catch(()=>false))break;pg=null;if(helperExit)throw Error('helper ended before entry');await sleep(1000);if(i%30===0)console.log('waiting for world entry',i);}
 if(!pg)throw Error('World entry timeout');observe(pg);
 await sleep(5000);
 summary.world=await pg.evaluate(()=>{const hp=window.__hp;return {tier:hp.tier,gpu:hp.gpu,diag:hp.diag(),traffic:hp.traffic.check(),stats:hp.traffic.stats(),npc4:hp.npc4?.check(),counts:{...hp.renderer.info.render},assetFetch:hp.assetFetchLog?.()};});
 fs.writeFileSync(path.join(out,'world_live_diag.json'),JSON.stringify(summary.world,null,2)+'\n');save();
 // Stop only QA scheduling after the real world/traffic checks. The supplied helper remains alive.
 await pg.evaluate(()=>{window.requestAnimationFrame=()=>0;});
 await pg.screenshot({path:path.join(out,'world-live.png'),timeout:180000});
 const stage=await ctx.newPage();observe(stage);await stage.setViewportSize({width:800,height:450});
 await stage.goto(`http://127.0.0.1:${port}/tools/qa/g5b_stage.html`,{waitUntil:'load',timeout:120000});
 await stage.waitForFunction(()=>window.g5b?.ready,{},{timeout:120000});
 for(const profile of ['T3','T2M','T1'])for(const night of [false,true]){
  for(const kind of await stage.evaluate(()=>window.g5b.kinds)){
   const record=await stage.evaluate(({kind,profile,night})=>window.g5b.view(kind,profile,night),{kind,profile,night});
   const file=`${profile}-${night?'night':'day'}-${kind}.png`;await stage.screenshot({path:path.join(out,file),timeout:120000});cases.push({...record,file});save();
  }
  console.log('captured',profile,night?'night':'day');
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
   await stage.mouse.move(cx,cy);await stage.mouse.down();await stage.mouse.move(cx-14,cy+43);await stage.evaluate(()=>window.g5b.advance(90));
   await stage.mouse.move(cx,cy+43);await stage.evaluate(()=>window.g5b.advance(45));await stage.mouse.up();
  }
  const capture=await stage.evaluate(()=>({state:window.g5b.advance(0),trace:window.g5b.finish()}));
  fs.writeFileSync(path.join(out,`reverse-${mode}.json.gz`),gzipSync(JSON.stringify(capture)));await stage.screenshot({path:path.join(out,`reverse-${mode}.png`),timeout:120000});
  summary['reverse_'+mode]={...capture.state,controls:capture.trace.controls.length};save();
 }
 await stage.close();
 while(!helperExit){await sleep(1000);if(Date.now()%30000<1200)console.log('waiting for helper final validation');}
 summary.helperExit=helperExit;const helperSummary=JSON.parse(fs.readFileSync(path.join(out,'world/summary.json'),'utf8'));summary.helperPass=helperSummary.pass;summary.helperErrors={pageerrors:helperSummary.pageerrors,consoleErrors:helperSummary.consoleErrors,sameOriginFailed:helperSummary.sameOriginFailed};
 const t=summary.world.traffic,s=summary.world.stats,n=summary.world.npc4;
 summary.liveDiagPass=summary.world.diag.length===0&&t.wrongSide<=.01*Math.max(1,t.vehicles)&&t.offRoad<=.01*Math.max(1,t.vehicles)&&t.overlap<=.01*Math.max(1,t.vehicles)&&!t.wrongWay&&t.walkInBuilding<=.01*Math.max(1,t.walkers)&&t.walkOnRoad<=.03*Math.max(1,t.walkers)&&!t.outside&&!!s.bikes&&!!s.cars&&!!(s.walkers||n?.active)&&!(n&&(n.invalid.length||n.overCap));
 summary.pass=helperExit.code===0&&summary.helperPass&&summary.liveDiagPass&&errors.length===0&&shaderErrors.length===0&&failed.length===0&&cases.length===36&&summary.reverse_pc.ribbon?.seconds===2&&summary.reverse_touch.ribbon?.seconds===2;
 save();process.exitCode=summary.pass?0:1;
}catch(e){summary.fatal=String(e.stack||e);save();process.exitCode=1;}
finally{if(helper&&!helperExit)helper.kill('SIGTERM');if(browser&&!helperExit)await browser.close().catch(()=>{});save();}
