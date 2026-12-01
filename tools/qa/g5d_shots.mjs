// One box-owned Chromium, reused via CDP. Functional evidence only.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),option=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1]},root=path.resolve(option('root',fileURLToPath(new URL('../../',import.meta.url)))),out=path.resolve(option('out','/work/evidence/g5dB/shots'));
fs.mkdirSync(out,{recursive:true});const save=(n,v)=>fs.writeFileSync(path.join(out,n),JSON.stringify(v,null,2)+'\n'),pause=ms=>new Promise(r=>setTimeout(r,ms)),run=promisify(execFile);
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
async function freePort(){const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p}
const port=await freePort(),cdp=await freePort(),helper='/opt/box/game-shot.mjs';
const helperArgs=[helper,'--root',root,'--name','g5dB-world','--out',out,'--port',String(port),'--path','/index.html?quality=lite&aq=0','--w','640','--h','360','--time','10','--title-shot','off','--shots','1','--frames','0','--settle-s','600','--ready-timeout-s','900','--timeout-s','1800','--chrome-arg',`--remote-debugging-port=${cdp}`,'--chrome-arg','--remote-debugging-address=127.0.0.1'];
const stream=fs.createWriteStream(path.join(out,'game-shot.txt')),child=spawn(process.execPath,helperArgs,{cwd:root,env:{...process.env,PW_PATH:process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs',CHROME_PATH:process.env.CHROME_PATH||'/usr/bin/chromium'},stdio:['ignore','pipe','pipe']});child.stdout.pipe(stream,{end:false});child.stderr.pipe(stream,{end:false});let done=false;const exited=new Promise(r=>child.once('exit',(code,signal)=>{done=true;r({code,signal})}));
const report={helperArgs,helperSha256:createHash('sha256').update(fs.readFileSync(helper)).digest('hex'),purpose:'CPU functional QA, no GPU/timing acceptance',cases:[],errors:[],partialStageOnly:true,lifecycleCyclesRequested:10};let browser,world,stage;
async function diag(tree,label){const pw=process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs';const source=`import fs from 'node:fs';import {chromium} from ${JSON.stringify(pathToFileURL(pw).href)};export function args(){const a=process.argv.slice(2);return{get:(k,d)=>{const i=a.indexOf('--'+k);return i<0?d:a[i+1]},has:k=>a.includes('--'+k)}};export async function openGame(){const b=await chromium.connectOverCDP('http://127.0.0.1:${cdp}');const pg=b.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/index.html'));if(!pg)throw Error('helper page missing');const s=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(out,'g5dB-world/summary.json'))},'utf8'));return{pg,hpReadyMs:s.hpReadyMs,startReadyMs:s.startReadyMs,...await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})),errors:[...s.pageerrors,...s.consoleErrors],close:async()=>{}}}`;
 const loader=path.join(out,'diag-loader.mjs'),preload=path.join(out,'diag-register.mjs');fs.writeFileSync(loader,`export async function resolve(s,c,n){const r=await n(s,c);return r.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))},shortCircuit:true}:r}`);fs.writeFileSync(preload,`import {register} from 'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url)`);let text='',exit=0;try{const r=await run(process.execPath,['--import',preload,'tools/diag.mjs','--port',String(port),'--quality','lite'],{cwd:tree,timeout:60000,maxBuffer:2*1024*1024});text=r.stdout+r.stderr}catch(e){text=(e.stdout||'')+(e.stderr||'');exit=e.code}fs.writeFileSync(path.join(out,'diag_'+label+'.txt'),text+'\nexit='+exit+'\n');return{exit,unchangedAssertionsSha256:createHash('sha256').update(fs.readFileSync(path.join(tree,'tools/diag.mjs'))).digest('hex'),sameLiveWorld:true}}
try {
 const deadline=Date.now()+180000;
 while(!browser&&Date.now()<deadline&&!done){try{browser=await chromium.connectOverCDP(`http://127.0.0.1:${cdp}`,{timeout:2000})}catch{await pause(500)}}
 if(!browser)throw Error('CDP unavailable');
 while(!world&&Date.now()<deadline&&!done){world=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().includes('/index.html'));if(!world)await pause(250)}
 if(!world)throw Error('helper world unavailable');
 await world.waitForFunction(()=>window.__hp&&document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:900000});
 report.world=await world.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,diag:__hp.diag(),traffic:__hp.traffic.check()}));save('world.json',report.world);
 report.diagBase=await diag('/work/base','base');report.diagFinal=await diag(root,'final');
 await world.evaluate(()=>{const s={original:requestAnimationFrame,callbacks:[],paused:true};window.__g5dRaf=s;window.requestAnimationFrame=fn=>s.paused?(s.callbacks.push(fn),0):s.original.call(window,fn)});
 // Real Chromium touch input, same browser process; no synthetic DOM clicks.
 const context=await browser.newContext({viewport:{width:960,height:540},hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
 stage=await context.newPage();
 stage.on('pageerror',e=>report.errors.push({type:'pageerror',text:e.message}));
 stage.on('console',m=>{if(m.type()==='error')report.errors.push({type:'console',text:m.text()})});
 stage.on('requestfailed',r=>report.errors.push({type:'requestfailed',url:r.url(),text:r.failure()?.errorText}));
 stage.on('response',r=>{if(r.status()>=400)report.errors.push({type:'http',url:r.url(),status:r.status()})});
 await stage.goto(`http://127.0.0.1:${port}/tools/qa/g5d_stage.html?quality=lite`,{waitUntil:'networkidle',timeout:120000});
 await stage.waitForFunction(()=>!!window.__g5d,null,{timeout:60000});
 const activate=async(locator,touch)=>{if(touch)await locator.tap();else{await locator.focus();await stage.keyboard.press('Enter')}await stage.waitForTimeout(160)};
 const hotkey=async key=>{await stage.locator('body').click({position:{x:2,y:2}});await stage.keyboard.press(key);await stage.waitForTimeout(180)};
 async function shot(name){await stage.waitForTimeout(250);await stage.evaluate(()=>__g5d.render());const info=await stage.evaluate(()=>__g5d.inspect());await stage.screenshot({path:path.join(out,name+'.png'),timeout:120000});report.cases.push({name,...info});save('summary.json',report);return info}
 async function drive(z,touch){const d=await stage.evaluate(z=>__g5d.prepareDrive(z),z);if(touch)await stage.locator('#throttle').tap();else await stage.keyboard.down(d.direction<0?'ArrowDown':'ArrowUp');await stage.evaluate(()=>__g5d.travel());if(!touch)await stage.keyboard.up(d.direction<0?'ArrowDown':'ArrowUp')}
 const views=[{name:'pc',width:960,height:540,touch:false},{name:'portrait',width:390,height:844,touch:true},{name:'landscape',width:844,height:390,touch:true}];
 report.shifts=[];
 for(const view of views){
  await stage.setViewportSize({width:view.width,height:view.height});
  for(const [phase,rank]of [['planner','hoc_viec'],['load','tho_ca']]){
   await stage.evaluate(v=>__g5d.configure(v),{...view,rank});await stage.waitForTimeout(250);
   if(view.touch)await activate(stage.locator('[data-action=C2]'),true);else await hotkey('M');
   if(phase==='load')await activate(stage.locator('.g5d-primary'),view.touch);
   await shot(view.name+'-delivery-'+phase);
   if(phase==='load'){
    await activate(stage.getByRole('button',{name:'Đóng',exact:true}),view.touch);
    if(await stage.locator('.g5d-sheet').count())throw Error('rack close did not release the sheet');
    if(view.touch)await activate(stage.locator('.g5t-leave'),true);else await hotkey('Escape');
    if(!await stage.evaluate(()=>__g5d.inspect().cameraRestored))throw Error('rack close/leave did not restore the camera');
   }
  }
  // Complete delivery: route start, every door, receipts and accepted finish.
  await stage.evaluate(v=>__g5d.configure(v),{...view,rank:'hoc_viec'});await stage.waitForTimeout(250);
  if(view.touch)await activate(stage.locator('[data-action=C2]'),true);else await hotkey('M');
  await activate(stage.locator('.g5d-primary'),view.touch);
  const stops=await stage.evaluate(()=>__g5d.task.stops);
  for(const [i,stop]of stops.entries()){
   await drive(stop.door.z,view.touch);
   await stage.evaluate(s=>__g5d.rest(Math.max(__g5d.time+1800,(s.windowS[0]+1)*1000)),stop);
   if(i===0)await shot(view.name+'-delivery-door');
   if(view.touch)await activate(stage.locator('[data-action=C1]'),true);else await hotkey('E');
   if(i===0)await shot(view.name+'-delivery-receipt');
   await activate(stage.locator('.g5d-receipt button'),view.touch);
  }
  await stage.evaluate(()=>__g5d.rest(Math.max(__g5d.time+2500,__g5d.task.minDurationS*1000+2000)));
  const delivery=await stage.evaluate(()=>__g5d.evidence());save(view.name+'-delivery-shift.json',delivery);report.shifts.push({name:view.name+'-delivery',completed:delivery.state.completed,valid:delivery.replay.valid,quality:delivery.replay.quality,error:delivery.state.error});
  await shot(view.name+'-delivery-complete');
  if(view.touch)await activate(stage.locator('.g5t-leave'),true);else await hotkey('Escape');
  report.shifts.at(-1).restored=await stage.evaluate(()=>__g5d.inspect().cameraRestored);
  // Complete truck: slip, gate, hitch, loading countdown, reverse and finish.
  await stage.evaluate(v=>__g5d.configure({...v,jobId:'xe_tai'}),view);await stage.waitForTimeout(300);
  await stage.evaluate(()=>__g5d.gatePhoto(true));await shot(view.name+'-gate-closed');await stage.evaluate(()=>__g5d.gatePhoto(false));
  if(view.touch)await activate(stage.locator('[data-action=C1]'),true);else await hotkey('Enter');
  await shot(view.name+'-truck-slip');
  for(const a of await stage.evaluate(()=>__g5d.gateAnswers()))await activate(stage.locator(`[data-field="${a.field}"][data-match="${a.match}"]`),view.touch);
  await activate(stage.locator('.g5d-primary'),view.touch);
  await stage.waitForFunction(()=>{__g5d.ui.update();return __g5d.ui.state.gateAngleDeg===80},null,{timeout:15000});
  await stage.evaluate(()=>__g5d.gatePhoto(true));await shot(view.name+'-gate-open');await stage.evaluate(()=>__g5d.gatePhoto(false));
  if(view.touch)await activate(stage.locator('[data-action=C1]'),true);else await hotkey('F');
  await shot(view.name+'-truck-loading');await stage.evaluate(()=>__g5d.rest(__g5d.time+9000));
  await drive(2002,view.touch);await drive(2000,view.touch);
  await stage.evaluate(()=>__g5d.ui.update());await shot(view.name+'-truck-parked');
  await stage.evaluate(()=>__g5d.rest(Math.max(__g5d.time+2500,__g5d.task.minDurationS*1000+2000)));
  if(view.touch)await activate(stage.locator('[data-action=C1]'),true);else await hotkey('Enter');
  const truck=await stage.evaluate(()=>__g5d.evidence());save(view.name+'-truck-shift.json',truck);report.shifts.push({name:view.name+'-truck',completed:truck.state.completed,valid:truck.replay.valid,quality:truck.replay.quality,error:truck.state.error});
  await shot(view.name+'-truck-complete');
  if(view.touch)await activate(stage.locator('.g5t-leave'),true);else await hotkey('Escape');
  report.shifts.at(-1).restored=await stage.evaluate(()=>__g5d.inspect().cameraRestored);
  await stage.evaluate(v=>__g5d.configure({...v,jobId:'xe_tai',rank:'tho',reversePreview:true}),view);
  await stage.evaluate(()=>__g5d.present('reverse'));await shot(view.name+'-truck-reverse');
  save('shifts.json',report.shifts);
 }
 // Warm renderer caches with every resource, including the loaded container's
 // texture, before measuring ten complete cycles on the SAME renderer.
 await stage.evaluate(()=>{__g5d.configure({touch:true,jobId:'xe_tai'});__g5d.revealForResources();__g5d.dispose()});
 const baseline=await stage.evaluate(()=>__g5d.inspect());report.lifecycle={baseline,cycles:[]};
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(let i=0;i<10;i++){
  const mounted=[];
  for(const jobId of ['giao_hang','xe_tai']){
   await stage.evaluate(jobId=>__g5d.configure({touch:true,jobId,rank:'tho_ca'}),jobId);
   await stage.evaluate(()=>__g5d.revealForResources());
   await stage.waitForTimeout(120);const active=await stage.evaluate(()=>__g5d.inspect());
   await stage.evaluate(()=>{__g5d.dispose();__g5d.dispose();__g5d.render()});
   const after=await stage.evaluate(()=>__g5d.inspect());
   mounted.push({jobId,active,after,pass:!active.state.error&&equal(after.rendererMemory,baseline.rendererMemory)&&equal(after.resources,baseline.resources)&&Object.values(after.ownership).every(v=>v===0)&&after.hostChildren===0&&after.cameraRestored});
  }
  report.lifecycle.cycles.push({cycle:i+1,mounts:mounted,pass:mounted.every(m=>m.pass)});save('lifecycle.json',report.lifecycle);
 }
 report.lifecycle.pass=report.lifecycle.cycles.length===10&&report.lifecycle.cycles.every(c=>c.pass);save('lifecycle.json',report.lifecycle);
 const audit=report.cases.map(({name,buttons,buttonRectOverlaps,buttonGapViolations,buttonViewportClipping,overflow})=>({name,buttons,buttonRectOverlaps,buttonGapViolations,buttonViewportClipping,overflow}));save('layout_audit.json',audit);
 report.pass=!report.errors.length&&report.cases.every(c=>!c.state?.error&&!c.overflow&&!c.buttonRectOverlaps.length&&!c.buttonGapViolations.length&&!c.buttonViewportClipping.length)&&report.lifecycle.pass&&report.shifts.every(s=>s.valid&&s.completed&&s.restored);
 await context.close();stage=null;
 await world.evaluate(()=>{const s=window.__g5dRaf;if(s){s.paused=false;window.requestAnimationFrame=s.original;s.callbacks.splice(0).forEach(fn=>s.original.call(window,fn));delete window.__g5dRaf}});
 save('summary.json',report);
 report.helper=await exited;report.helperSummary=JSON.parse(fs.readFileSync(path.join(out,'g5dB-world/summary.json'),'utf8'));report.pass=report.pass&&report.helper.code===0&&report.helperSummary.pass;
}catch(e){report.fatal=e.stack;report.pass=false;if(stage)await stage.screenshot({path:path.join(out,'failure.png'),timeout:30000}).catch(()=>{})}
finally{save('summary.json',report);if(!done){if(browser)await browser.close().catch(()=>{});child.kill('SIGTERM');await Promise.race([exited,pause(10000)]);if(!done){child.kill('SIGKILL');await exited}}stream.end()}
console.log(JSON.stringify({pass:report.pass,cases:report.cases.length,fatal:report.fatal?.split('\n')[0],out}));process.exitCode=report.pass?0:1;
