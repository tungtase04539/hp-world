import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

const out=process.argv[2]??'/work/evidence/nx26/browser-final';fs.mkdirSync(out,{recursive:true});
const save=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const listener=net.createServer();await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));
const log=fs.openSync(path.join(out,'game-shot.log'),'w');
// Exactly one Chromium owner for the entire acceptance, including diagnostics.
const helper=spawn(process.execPath,['/opt/box/game-shot.mjs','--root',process.cwd(),'--name','nx26','--out',path.join(out,'box'),
  '--path','/tests/v2/fixtures/nx26/stage.html?quality=lite&v2=1','--w','960','--h','540',
  '--start','off','--title-shot','off','--shots','1','--frames','0','--settle-s','0',
  '--ready-timeout-s','600','--timeout-s','720','--chrome-arg',`--remote-debugging-port=${port}`],{stdio:['ignore',log,log]});
const done=new Promise(resolve=>helper.once('exit',(code,signal)=>resolve({code,signal})));
const result={owner:'/opt/box/game-shot.mjs',browserSessions:1,pageerrors:[],consoleErrors:[],httpErrors:[],pass:false};
let browser,page,context,tracing=false;
try{
  for(let i=0;i<300;i++){
    if(helper.exitCode!==null)throw Error('game-shot exited before CDP');
    try{const data=await(await fetch(`http://127.0.0.1:${port}/json/version`)).json();if(data.webSocketDebuggerUrl)break;}catch{}
    await delay(100);
  }
  const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser=await chromium.connectOverCDP(`http://127.0.0.1:${port}`);result.chromium=browser.version();
  for(let i=0;i<300;i++){context=browser.contexts()[0];page=context?.pages()[0];if(page)break;await delay(100);}
  assert.ok(page);await context.tracing.start({screenshots:true,snapshots:true,sources:false});tracing=true;
  page.on('pageerror',e=>result.pageerrors.push(e.stack??String(e)));
  page.on('console',m=>{if(m.type()==='error')result.consoleErrors.push({text:m.text(),location:m.location()});});
  page.on('response',r=>{if(r.status()>=400)result.httpErrors.push(`${r.status()} ${r.url()}`);});
  await page.waitForFunction(()=>window.__nx26?.ready||window.__nx26?.error,null,{timeout:240000});
  assert.equal(await page.evaluate(()=>__nx26.error),null);
  result.prepared=await page.evaluate(()=>({hidden:document.querySelector('.d4-photo')?.hidden,mode:!!__nx26.game.photoMode,instances:document.querySelectorAll('.d4-photo').length}));
  assert.deepEqual(result.prepared,{hidden:true,mode:false,instances:1});
  await page.locator('#begin').click();
  await page.waitForFunction(()=>!!__nx26.runner?.mount,null,{timeout:30000});
  const task=await page.evaluate(()=>__nx26.task);result.task=task;
  await page.evaluate(ms=>__nx26.advanceTo(ms),task.poseCue.targetAtMs+300);
  await page.locator(`[data-service-action="pose-${task.brief.poseIndex}"]`).click();
  const before=await page.evaluate(()=>({fov:__nx26.game.photoMode.camera.fov,position:__nx26.game.photoMode.camera.position.toArray()}));
  await page.locator('[data-service-action="zoom"]').evaluate(el=>{el.value='42';el.dispatchEvent(new Event('input',{bubbles:true}));});
  const after=await page.evaluate(()=>({fov:__nx26.game.photoMode.camera.fov,position:__nx26.game.photoMode.camera.position.toArray()}));
  assert.notEqual(after.fov,before.fov);result.lens={before,after};
  await page.screenshot({path:path.join(out,'g6-ui.png'),timeout:60000});
  await page.evaluate(()=>__nx26.advanceTo(4000));await page.locator('[data-service-action="camera"]').click();
  await page.waitForSelector('.d4-photo:not([hidden])',{timeout:30000});
  await page.screenshot({path:path.join(out,'photo4-open.png'),timeout:60000});
  await page.locator('.a4-shutter').click();
  await page.waitForFunction(()=>__nx26.runner.mount.inspect().attempts===1,null,{timeout:60000});
  result.captured=await page.evaluate(()=>({inspection:__nx26.runner.mount.inspect(),snapshot:__nx26.runner.snapshot(),shot:__nx26.export().captures[0]}));
  assert.ok(result.captured.shot.blobSize>1000);assert.equal(result.captured.shot.fields.length,10);
  const bytes=await page.evaluate(async()=>Array.from(new Uint8Array(await __nx26.shots[0].blob.arrayBuffer())));
  fs.writeFileSync(path.join(out,'photo4-capture.png'),Buffer.from(bytes));
  result.album=await page.evaluate(()=>__nx26.album());assert.equal(result.album.metrics.shots,1);assert.equal(result.album.metrics.saved,1);
  assert.equal(result.album.result.ok,true);assert.equal(result.album.result.data.photos.length,1);
  await page.getByRole('button',{name:'Thoát máy ảnh',exact:true}).click();
  result.closed=await page.evaluate(()=>({selected:__nx26.runner.mount.inspect().selected,focus:document.activeElement.dataset.serviceAction,
    controlsFocused:document.getElementById('job').contains(document.activeElement),hidden:document.querySelector('.d4-photo').hidden}));
  assert.equal(result.closed.selected,1);assert.equal(result.closed.hidden,true);assert.equal(result.closed.controlsFocused,true);
  await page.evaluate(()=>__nx26.advanceTo(7000));await page.locator('[data-service-action="camera"]').click();
  await page.waitForSelector('.d4-photo:not([hidden])');
  result.reopened=await page.evaluate(()=>({instances:document.querySelectorAll('.d4-photo').length,selected:__nx26.runner.mount.inspect().selected,fov:__nx26.game.photoMode.camera.fov}));
  assert.equal(result.reopened.instances,1);assert.equal(result.reopened.selected,1);assert.equal(result.reopened.fov,after.fov);
  await page.getByRole('button',{name:'Thoát máy ảnh',exact:true}).click();
  await page.evaluate(ms=>__nx26.advanceTo(ms+300),task.durationMs);
  await page.locator('[data-service-action="deliver"]').click();
  await page.waitForFunction(()=>__nx26.runner.snapshot().result!==null,null,{timeout:30000});
  result.delivery=await page.evaluate(()=>__nx26.export());save('capture-trace.json',result.delivery);
  assert.equal(result.delivery.runner.result.finished,true);assert.equal(result.delivery.submittedLog.at(-1).kind,'deliver');
  assert.equal(result.delivery.submittedLog.filter(e=>e.kind==='shot').length,1);
  result.alignmentErrorMs=result.delivery.submittedLog.find(e=>e.kind==='shot').atMs-result.delivery.copies[0].elapsedMs;
  assert.ok(Math.abs(result.alignmentErrorMs)<=1,'G6 shot log agrees with the actual runner at the pixel copy');
  // New work after G2 completion, then abort through its real G6 control.
  await page.evaluate(()=>__nx26.begin());await page.evaluate(()=>__nx26.advanceTo(900));
  const next=await page.evaluate(()=>__nx26.task);
  await page.locator(`[data-service-action="pose-${next.brief.poseIndex}"]`).click();
  await page.evaluate(()=>__nx26.advanceTo(4000));await page.locator('[data-service-action="camera"]').click();
  await page.waitForSelector('.d4-photo:not([hidden])');
  await page.getByRole('button',{name:'Thoát máy ảnh',exact:true}).click();
  await page.locator('[data-service-action="cancel"]').click();
  result.aborted=await page.evaluate(()=>({frameCount:document.querySelectorAll('.g6-service-frame').length,mode:!!__nx26.game.photoMode,hidden:document.querySelector('.d4-photo').hidden,instances:document.querySelectorAll('.d4-photo').length}));
  assert.deepEqual(result.aborted,{frameCount:0,mode:false,hidden:true,instances:1});
  result.diag=await page.evaluate(()=>({isWebGL2:!!__nx26.game.renderer.getContext().getParameter,
    shaderErrors:__nx26.game.renderer.info.programs.filter(p=>p.diagnostics?.runnable===false).map(p=>p.diagnostics),
    cameraOwned:!!__nx26.game.photoMode,hostVersion:__nx26.game.photoJobHost.version,
    finiteCamera:__nx26.game.camera.position.toArray().every(Number.isFinite),
    note:'Scene integration diagnostic in the same browser; no main/world/GPU performance claim.'}));
  assert.equal(result.diag.shaderErrors.length,0);assert.equal(result.pageerrors.length,0);
  await context.tracing.stop({path:path.join(out,'trace.zip')});tracing=false;
  await page.evaluate(()=>__nx26.releaseBox());
  result.helper=await done;assert.equal(result.helper.code,0);
  result.integrationPass=true;result.g2Valid=result.delivery.runner.result.valid===true;
  result.pass=result.g2Valid;
  if(!result.pass)result.error='G2 rejected the submitted log: '+result.delivery.runner.result.flags.join(',');
}catch(error){result.error=error.stack;try{if(page){save('failure-state.json',await page.evaluate(()=>({error:window.__nx26?.error,state:window.__nx26?.export?.()})));await page.screenshot({path:path.join(out,'failure.png'),timeout:60000});if(tracing){await context.tracing.stop({path:path.join(out,'trace.zip')});tracing=false;}await page.evaluate(()=>window.__nx26?.releaseBox());}}catch{} }
finally{
  if(tracing)try{await context.tracing.stop({path:path.join(out,'trace.zip')});}catch{}
  if(!result.helper)result.helper=await Promise.race([done,delay(55000).then(()=>null)]);
  save('summary.json',result);
  if(!result.helper){helper.kill('SIGTERM');await Promise.race([done,delay(10000)]);}
  try{await browser?.close();}catch{}fs.closeSync(log);
}
console.log(JSON.stringify({pass:result.pass,error:result.error,out}));process.exitCode=result.pass?0:1;
