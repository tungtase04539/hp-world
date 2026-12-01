// Functional QA only. One owned CPU browser visits base/off/on and all six
// service mounts. Ports are explicitly injected; I1 owns production wiring.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {normalizeLog,logLimits} from '../../js/shared/v2/jobs/score_util.js';
import {loadTables} from '../../tests/v2/harness.mjs';

const args=process.argv.slice(2),arg=(name,fallback)=>{const i=args.indexOf('--'+name);return i<0?fallback:args[i+1];};
const root=fileURLToPath(new URL('../../',import.meta.url)),base=path.resolve(arg('base-tree','/work/base-g6f'));
const out=path.resolve(arg('out','/work/evidence/g6f/shots'));
const pw=process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs';
const chrome=process.env.CHROME_PATH||'/usr/bin/chromium';
const run=promisify(execFile),servers=[],tables=loadTables(),host=createJobHost({tables,plugins:servicePlugins});
const jobs=['musician','photo','guide','mechanic','market','fishing'];
const summary={scope:'Explicit QA injection; CPU SwiftShader functional evidence; no production or GPU-performance claim',
  pins:{seed:0x6f202611,hour:'10:00',weather:'clear',trafficSeed:'source 0x5eed1234',worldMotion:'perfstatic=1 in every game phase'},game:[],mounts:[],layouts:[],errors:[],pass:false};
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
let browser,cdpPort;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css',
 '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
async function serve(tree){
 const server=http.createServer((req,res)=>{
  let rel;try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '');}catch{res.writeHead(400).end();return;}
  if(rel.includes('\0')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
  let file=path.join(tree,rel||'index.html');
  if(!fs.existsSync(file)&&/^assets(?:_lite)?\//.test(rel))file=path.join(root,rel);
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 servers.push(server);return `http://127.0.0.1:${server.address().port}`;
}
async function freePort(){const s=http.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function diag(tree,label){
 // Same launch-only evidence adapter as g0b_boot_smoke.mjs. All assertions
 // remain in each tree's unchanged tools/diag.mjs; retain its real exit code.
 const adapter=`import {chromium} from ${JSON.stringify(pathToFileURL(pw).href)};
export function args(){return {get:(_key,fallback)=>fallback,has:()=>false};}
export async function openGame(){const browser=await chromium.connectOverCDP('http://127.0.0.1:${cdpPort}');const pg=browser.contexts()[0].pages()[0];const facts=await pg.evaluate(()=>({...window.__g6fTimes,tier:window.__hp.tier,gpu:window.__hp.gpu,errors:window.__g6fErrors}));return {...facts,pg,close:async()=>{}};}`;
 const loader=path.join(out,'diag-loader.mjs'),preload=path.join(out,'diag-register.mjs'),source=path.join(out,'diag-launch-adapter.mjs');
 fs.writeFileSync(source,adapter);
 fs.writeFileSync(loader,`export async function resolve(spec,ctx,next){const result=await next(spec,ctx);return result.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify('data:text/javascript;base64,'+Buffer.from(adapter).toString('base64'))},shortCircuit:true}:result;}`);
 fs.writeFileSync(preload,`import {register} from 'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url);`);
 let code=0,output='',signal=null;
 try{const r=await run(process.execPath,['--import',preload,'tools/diag.mjs'],{cwd:tree,timeout:180000,maxBuffer:2*1024*1024});output=r.stdout+r.stderr;}
 catch(e){code=e.code;signal=e.signal;output=(e.stdout||'')+(e.stderr||'');}
 fs.writeFileSync(path.join(out,'diag_'+label+'.txt'),output+'\nexit='+code+'\n');
 return {code,signal,liveCompleted:output.includes('Phương tiện:')&&/tier \d+ \|/.test(output),
  problems:output.split('VẤN ĐỀ:\n')[1]?.trim().split('\n').filter(Boolean)||[],
  hashes:{loader:hash(loader),adapter:hash(source),preload:hash(preload),diag:hash(path.join(tree,'tools/diag.mjs'))}};
}
async function newContext(){
 const context=await browser.newContext({viewport:{width:640,height:360},serviceWorkers:'block',deviceScaleFactor:1});
 await context.addInitScript(seed=>{let s=seed;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};},summary.pins.seed);
 return context;
}
async function game(origin,tree,label,enabled){
 const context=await newContext(),page=await context.newPage(),started=Date.now();
 const r={phase:label,pageErrors:[],consoleErrors:[],failedRequests:[],serviceImports:[],entered:false,pass:false};summary.game.push(r);save();
 page.on('pageerror',e=>{r.pageErrors.push(e.message);save();});
 page.on('console',m=>{if(m.type()==='error')r.consoleErrors.push(m.text());});
 page.on('request',q=>{if(/\/(?:js\/(?:shared\/v2\/jobs\/service|jobs4\/service|v2\/solo\/service))/.test(q.url()))r.serviceImports.push(q.url());});
 page.on('requestfailed',q=>{if(q.url().startsWith(origin)&&!/ERR_ABORTED/.test(q.failure()?.errorText||''))r.failedRequests.push({path:new URL(q.url()).pathname,error:q.failure()?.errorText});});
 page.on('response',q=>{if(q.status()>=400&&q.url().startsWith(origin))r.failedRequests.push({path:new URL(q.url()).pathname,status:q.status()});});
 try{
  r.url=origin+'/index.html?quality=lite&qa=1&aq=0&perfstatic=1&time=10:00&timefreeze=1&weather=clear'+(enabled?'&v2=1':'&v2=0');
  console.log('game',label);await page.goto(r.url,{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>!!window.__hp?.teleport,null,{polling:1000,timeout:300000});r.hpReadyMs=Date.now()-started;
  await page.waitForFunction(()=>!document.querySelector('#startBtn')?.classList.contains('loading'),null,{polling:1000,timeout:300000});
  r.entry=await page.evaluate(()=>{
   for(const d of document.querySelectorAll('dialog[open]'))d.close();
   document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
   const ok=e=>e&&!e.disabled&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none';
   const b=['mpSolo','startBtn'].map(id=>document.getElementById(id)).find(ok);b?.click();return b?.id;
  });
  await page.waitForFunction(()=>!document.querySelector('#titleScreen')||document.querySelector('#titleScreen').classList.contains('hidden'),null,{polling:1000,timeout:180000});
  r.startReadyMs=Date.now()-started;r.entered=true;
  Object.assign(r,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,weather:__hp.weather.current?.state,hour:__hp.dayNight?.hours,webgl2:__hp.renderer.capabilities.isWebGL2})));
  assert.equal(r.weather,summary.pins.weather);
  await page.screenshot({path:path.join(out,label+'.png'),timeout:180000});
  r.assets=await page.evaluate(()=>{const last=new Map();for(const a of __hp.assetFetchLog?.()||[])if(a.url)last.set(a.url,a);return {failed:[...last.values()].filter(a=>a.error).map(a=>({url:a.url,error:a.error}))};});
  await page.evaluate(({times,errors})=>{window.__g6fTimes=times;window.__g6fErrors=errors;},{times:{hpReadyMs:r.hpReadyMs,startReadyMs:r.startReadyMs},errors:r.pageErrors});
  r.diag=await diag(tree,label);
  r.pass=r.entered&&r.pageErrors.length===0&&r.serviceImports.length===0&&r.assets.failed.length===0&&
   !r.failedRequests.some(f=>/\.(?:m?js|glb)$/.test(f.path))&&r.diag.liveCompleted;
 }catch(e){r.fatal=e.stack;}
 finally{save();await context.close();}
 return r;
}
async function touch(page,cdp,selector){
 const el=page.locator(selector);await el.scrollIntoViewIfNeeded();const b=await el.boundingBox();assert.ok(b,selector);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function drive(page,cdp,a){
 if(a.type==='key')await page.keyboard.press(a.code);
 else if(a.type==='keyDown')await page.keyboard.down(a.code);
 else if(a.type==='keyUp')await page.keyboard.up(a.code);
 else if(a.type==='tap')await touch(page,cdp,a.selector);
 else if(a.type==='input'){await page.locator(a.selector).fill(String(a.value));await page.locator(a.selector).press('Tab');}
 else if(a.type==='select')await page.locator(a.selector).selectOption(String(a.value));
 else if(a.type==='drag'||['pointerDown','pointerMove','pointerUp'].includes(a.type)){
  const b=a.selector?await page.locator(a.selector).boundingBox():null;
  const point=f=>({x:b.x+b.width*f[0],y:b.y+b.height*f[1]});
  if(a.type==='drag'){
   assert.ok(b,a.selector);const from=point(a.from),to=point(a.to);
   if(a.pointer==='touch'){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
    for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*i/8,y:from.y+(to.y-from.y)*i/8}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else{await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:8});await page.mouse.up();}
  }else{
   const p=b?point(a.position||[.5,.5]):null;
   if(a.pointer==='touch')await cdp.send('Input.dispatchTouchEvent',{type:a.type==='pointerDown'?'touchStart':a.type==='pointerMove'?'touchMove':'touchEnd',touchPoints:a.type==='pointerUp'?[]:[p]});
   else{if(p)await page.mouse.move(p.x,p.y);if(a.type==='pointerDown')await page.mouse.down();else if(a.type==='pointerUp')await page.mouse.up();}
  }
 }else throw Error('unknown_ui_instruction:'+a.type);
 if(a.waitForLogCount!==undefined)await page.waitForFunction(n=>window.__g6fMount.log.length>=n,a.waitForLogCount,{timeout:60000});
}
async function feedbackSnapshot(page){
 return page.evaluate(()=>{
  const feedback=document.querySelector('.g6-feedback'),rect=feedback.getBoundingClientRect();
  const quality=document.querySelector('[data-service-slot="quality"]').getBoundingClientRect();
  const bounds=b=>({x:b.x,y:b.y,width:b.width,height:b.height});
  const collisions=[...new Set(document.querySelectorAll('#stage [data-service-slot],#stage button'))].filter(element=>{
   const b=element.getBoundingClientRect();return b.width>0&&b.height>0&&
    Math.min(rect.right,b.right)-Math.max(rect.left,b.left)>.1&&Math.min(rect.bottom,b.bottom)-Math.max(rect.top,b.top)>.1;
  }).map(element=>element.dataset.serviceSlot??element.dataset.serviceAction);
  return {word:document.querySelector('.g6-feedback-word')?.textContent,shape:document.querySelector('.g6-feedback-shape')?.dataset.shape,
   bounds:bounds(rect),qualityBounds:bounds(quality),
   qualityOverlap:Math.min(rect.right,quality.right)>Math.max(rect.left,quality.left)&&
    Math.min(rect.bottom,quality.bottom)>Math.max(rect.top,quality.top),collisions};
 });
}
function checkFeedback(feedback,job){
 assert.ok(feedback.word&&feedback.shape);
 assert.equal(feedback.qualityOverlap,false,job+' feedback rectangle must not intersect the quality card');
 assert.deepEqual(feedback.collisions,[],job+' feedback must leave the HUD and controls visible');
}
async function captureLayout(page,layout,name){
 const feedback=await feedbackSnapshot(page);
 if(feedback.word)checkFeedback(feedback,layout.job+'/'+name);
 const visibility=await page.evaluate(()=>{
  const errors=[],bounds=b=>({x:b.x,y:b.y,width:b.width,height:b.height});
  const overlaps=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
  const quality=document.querySelector('[data-service-slot="quality"]').getBoundingClientRect();
  for(const element of document.querySelectorAll('#stage button,#stage input,#stage select')){
   const b=element.getBoundingClientRect();
   if(b.width>0&&b.height>0&&overlaps(b,quality))errors.push('quality covers control '+element.dataset.serviceAction);
  }
  const photo=document.querySelector('.g6-photo-gauge'),label=document.querySelector('.g6-photo-scene-label');
  let photoGauge=null;
  if(photo){
   const b=photo.getBoundingClientRect();photoGauge=bounds(b);
   if(overlaps(b,quality))errors.push('photo gauge overlaps quality');
   if(overlaps(b,label.getBoundingClientRect()))errors.push('photo gauge covers scene label');
  }
  return {photoGauge,errors};
 });
 const file=layout.job+'-'+name+'.png';
 await page.screenshot({path:path.join(out,file),timeout:60000});
 layout.screenshots.push({name,file,sha256:hash(path.join(out,file)),viewport:page.viewportSize(),feedback,visibility,
  ...await page.evaluate(()=>({grayscale:getComputedStyle(document.documentElement).filter==='grayscale(1)',
   reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
   leftHanded:document.querySelector('.g6-service-frame').dataset.leftHanded==='true'}))});save();
 assert.deepEqual(visibility.errors,[],layout.job+'/'+name+' visible D5 controls and labels');
}
async function stage(origin){
 const context=await newContext(),page=await context.newPage();
 page.on('pageerror',e=>{summary.errors.push(e.message);save();});
 try{
  await page.goto(origin+'/tools/qa/g6_stage.html?jobs='+jobs.join(',')+'&clock=manual&box=1',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__g6Stage?.ready,null,{timeout:120000});
  // The game already loads UI3 components. The standalone upstream stage only
  // loads tokens/fonts, so supply the same existing stylesheet for real G14.
  await page.evaluate(()=>new Promise((resolve,reject)=>{
   const link=document.createElement('link');link.rel='stylesheet';link.href='/css/ui3/components.css';
   link.onload=resolve;link.onerror=()=>reject(Error('ui3_components_css'));document.head.append(link);
  }));
  const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await page.evaluate(async()=>{
   const {mountServiceJob}=await import('/js/jobs4/service/index.js');
   const {createV2Kit}=await import('/js/ui/v2kit.js');
   window.__g6fInstall=async(job,mode)=>{
    // The ordinary stage constructs the exact stored task and the injectable
    // camera/scene/prose ports. Replace its mount with the actual dispatcher.
    await __g6Stage.mountJob(job,{mode:'task-and-ports'});
    const task=structuredClone(__g6Stage.getState().task);
    __g6Stage.dispose();
    const ports=__g6Stage.makePorts(job),kit=createV2Kit({doc:document,tables:__g6Stage.getTables(),lang:'vi',tier:1});
    const state={job,mode,task,log:[],logOrigins:[],finished:false,cancelled:false,trusted:[],kit:'real G14 createV2Kit'};
    const inputTypes=['keydown','keyup','pointerdown','pointerup','touchstart','touchend','click','input','change'];
    const trust=e=>{state.trusted.push({type:e.type,isTrusted:e.isTrusted});};
    for(const type of inputTypes)document.addEventListener(type,trust,true);
    const runner={record(e){
     const source=state.trusted.at(-1);
     const finite=v=>typeof v==='number'?Number.isFinite(v):v&&typeof v==='object'?Object.values(v).every(finite):true;
     if(!source?.isTrusted||!finite(e)||new TextEncoder().encode(JSON.stringify(e)).length>256||
        !Number.isFinite(e.atMs)||!Number.isFinite(e.reactionMs)||e.atMs<0||e.reactionMs<0||
        state.log.length&&e.atMs<=state.log.at(-1).atMs)throw Error('invalid_original_mount_event');
     state.log.push(structuredClone(e));state.logOrigins.push({...source});
    },finish(){state.finished=true;},cancel(){state.cancelled=true;}};
    // Existing stage lifecycle owns clock/port accounting. Its preliminary
    // real-kit mount proves frame composition; dispose it before dispatching.
    const preliminary=await __g6Stage.mountWithKit(job,{...ports,kit,task,runner});
    const plan=preliminary.qaPlan({input:mode});
    __g6Stage.dispose();
    const finalPorts=__g6Stage.makePorts(job);
    // Reuse the stage's clock so asynchronous photo metadata has the same
    // capture timeline. Its disposed preliminary mount receives no input.
    const mount=mountServiceJob({...finalPorts,enabled:true,jobId:task.jobId,hobbyActive:()=>false,root:document.querySelector('#stage'),task,runner,kit});
    state.plan=plan;state.mount=mount;state.ports=finalPorts;
    state.nowMs=0;
    state.advance=ms=>{if(!Number.isFinite(ms)||ms<state.nowMs)throw Error('backward_clock');state.nowMs=ms;__g6Stage.advanceTo(ms);mount.update();};
    state.dispose=()=>{mount.dispose();for(const type of inputTypes)document.removeEventListener(type,trust,true);};
    window.__g6fMount=state;return {task,plan};
   };
  });
  for(const job of jobs){
   try{
   for(const mode of ['keyboard','touch']){
    console.log('mount',job,mode);
    await page.setViewportSize(mode==='keyboard'?{width:1280,height:720}:{width:390,height:844});
    const {plan}=await page.evaluate(({job,mode})=>__g6fInstall(job,mode),{job,mode});
    for(const a of plan){
     if(Number.isFinite(a.cueAtMs))await page.evaluate(ms=>{if(ms>__g6fMount.nowMs)__g6fMount.advance(ms);},a.cueAtMs);
     await page.evaluate(ms=>__g6fMount.advance(ms),a.atMs);await drive(page,cdp,a);
    }
    const r=await page.evaluate(()=>{const s=__g6fMount;return {job:s.job,mode:s.mode,task:s.task,events:s.log,finished:s.finished,cancelled:s.cancelled,trusted:s.trusted,logOrigins:s.logOrigins,kit:s.kit};});
    const limits=logLimits(tables.jobs),normalized=normalizeLog(r.events,limits);assert.deepEqual(normalized,r.events);
    const evaluation=host.evaluate({jobId:r.task.jobId,task:r.task,events:r.events,elapsedS:r.events.at(-1).atMs/1000});
    assert.equal(r.finished,true,job+'/'+mode);assert.equal(evaluation.valid,true,job+JSON.stringify(evaluation));
    assert.deepEqual(host.evaluate({jobId:r.task.jobId,task:r.task,events:normalized,elapsedS:r.events.at(-1).atMs/1000}),evaluation);
    assert.ok(r.events.every(e=>Buffer.byteLength(JSON.stringify(e))<=limits.maxEventBytes));assert.ok(r.events.length<=limits.maxEvents);
    assert.ok(Buffer.byteLength(JSON.stringify({taskId:'j4:00000000-0000-4000-8000-000000000001',reqId:1,events:r.events}))<=256*1024);
    assert.equal(r.logOrigins.length,r.events.length);assert.ok(r.logOrigins.every(e=>e.isTrusted));
    r.evaluation=evaluation;r.tapToHoldPlan=plan.filter(a=>a.selector?.includes('tap-to-hold'));
    summary.mounts.push(r);save();
    await page.evaluate(()=>{__g6fMount.dispose();__g6fMount.dispose();});
    await page.keyboard.press('KeyF');assert.equal(await page.evaluate(()=>__g6fMount.log.length),r.events.length);
    await page.evaluate(({job,mode})=>__g6fInstall(job,mode),{job,mode});
    if(mode==='keyboard')await page.keyboard.press('Escape');else await touch(page,cdp,'[data-service-action="cancel"]');
    assert.equal(await page.evaluate(()=>__g6fMount.cancelled),true);await page.evaluate(()=>__g6fMount.dispose());
   }
   // The unchanged stage enumerates T3/T2/T2M/T1/T0 for its complete placeholder
   // scene; keep this explicitly separate from real-kit layout evidence.
   const profiles=await page.evaluate(async job=>{await __g6Stage.mountJob(job,{mode:'profile-budgets'});const b=__g6Stage.budgetSnapshot();__g6Stage.dispose();return b;},job);
   assert.ok(profiles.every(p=>p.withinBudget));
   await page.evaluate(job=>__g6fInstall(job,'touch'),job);
   const layout={job,profiles,budgets:await page.evaluate(()=>{
    // budgetSnapshot belongs to the unchanged placeholder scene implementation.
    // Dispatch ports share the same scene counters; report their actual handle.
    const h=__g6fMount.ports.sceneHandle();return h?.stats?.()||null;
   }),sizes:[],screenshots:[]};summary.layouts.push(layout);save();
   await page.waitForFunction(()=>[...document.querySelectorAll('link[rel="stylesheet"]')].every(link=>!!link.sheet));
   await page.evaluate(()=>document.fonts.ready);
   // Fishing also owns a rendered scene in addition to the injected stage
   // scene. Its public inspection measures all five profiles; sum both scenes
   // so the grey-box boat/crew/net are included rather than just stage boxes.
   layout.graphics=await page.evaluate(()=>__g6fMount.mount.inspect?.().graphics??null);
   layout.fullSceneProfiles=profiles.map(scene=>{
    const own=layout.graphics?.profiles?.[scene.profile];
    const counts=Object.fromEntries(['calls','tris','texMiB','particles','lights'].map(key=>[key,scene[key]+(own?.[key]??0)]));
    return {profile:scene.profile,...counts,limits:scene.limits,components:{injected:scene.components,owned:own?.components??null},
     placeholder:true,includesWorld:false,tier0Drop:scene.tier0Drop&&(!own||own.tier0Drop),
     withinBudget:Object.keys(counts).every(key=>counts[key]<=scene.limits[key])};
   });
   assert.ok(layout.fullSceneProfiles.every(scene=>scene.withinBudget),job+' complete QA scene budget');
   if(job==='fishing')assert.ok(Object.values(layout.graphics.profiles).every(scene=>scene.rendered));
   for(const [name,width,height] of [['pc',1280,720],['portrait',390,844],['landscape',844,390]]){
    await page.setViewportSize({width,height});
    const geometry=await page.evaluate(()=>{
     const targets=[...document.querySelectorAll('#stage button')].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none')
      .map(e=>{const b=e.getBoundingClientRect();return {id:e.dataset.serviceAction,width:b.width,height:b.height,x:b.x,y:b.y,primary:e.classList.contains('g6-action')||e.dataset.servicePrimary==='true'};})
      .filter(b=>b.width>0&&b.height>0);
     const errors=[];
     for(const t of targets){
      const minimum=t.primary?48:44;
      if(t.width+.1<minimum||t.height+.1<minimum)errors.push('small target '+t.id);
      if(t.x<-.1||t.y<-.1||t.x+t.width>innerWidth+.1||t.y+t.height>innerHeight+.1)errors.push('offscreen '+t.id);
     }
     for(let i=0;i<targets.length;i++)for(let j=i+1;j<targets.length;j++){
      const a=targets[i],b=targets[j],dx=Math.max(a.x-b.x-b.width,b.x-a.x-a.width,0),dy=Math.max(a.y-b.y-b.height,b.y-a.y-a.height,0);
      if(dx<7.9&&dy<7.9)errors.push('target gap '+a.id+'/'+b.id);
     }
     const hud=['jobChip','step','timer','quality','leave'].map(id=>{
      const element=document.querySelector(`[data-service-slot="${id}"]`),b=element?.getBoundingClientRect();
      return b?{id,x:b.x,y:b.y,width:b.width,height:b.height}:null;
     }).filter(Boolean);
     for(const box of hud)if(box.x<-.1||box.y<-.1||box.x+box.width>innerWidth+.1||box.y+box.height>innerHeight+.1)errors.push('offscreen HUD '+box.id);
     for(let i=0;i<hud.length;i++)for(let j=i+1;j<hud.length;j++){
      const a=hud[i],b=hud[j];
      if(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>.1&&
         Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>.1)errors.push('HUD overlap '+a.id+'/'+b.id);
     }
     const polish={},text=document.querySelector('#stage').innerText;
     if(/chờ D7|âm thanh và nhân vật chờ ghép/.test(text))errors.push('developer copy visible');
     const photo=document.querySelector('.g6-photo-viewfinder');
     if(photo){polish.photoLabel=photo.textContent;polish.photoBackground=getComputedStyle(photo).backgroundColor;
      if(!polish.photoLabel.trim()||['transparent','rgba(0, 0, 0, 0)'].includes(polish.photoBackground))errors.push('empty photo viewfinder');}
     const fish=document.querySelector('.g6-fish-view');
     if(fish){
      polish.readWaterButtons=[...document.querySelectorAll('#stage button')].filter(b=>b.textContent==='Đọc nước · R').length;
      if(polish.readWaterButtons!==1)errors.push('fishing needs exactly one read-water button');
      const label=document.querySelector('.g6-fish-placeholder').getBoundingClientRect(),quality=document.querySelector('[data-service-slot="quality"]').getBoundingClientRect();
      polish.placeholderBounds={x:label.x,y:label.y,width:label.width,height:label.height};
      if(Math.min(label.right,quality.right)>Math.max(label.left,quality.left)&&Math.min(label.bottom,quality.bottom)>Math.max(label.top,quality.top))errors.push('fishing label overlaps quality');
      const info=document.querySelector('.g6-fish-gauges');
      // Resolved style returns 0px for auto on an absolutely positioned box.
      // Typed OM retains the computed keyword, so the assertion stays exact.
      polish.infoMinHeight=info.computedStyleMap().get('min-height').toString();
      polish.infoResolvedMinHeight=getComputedStyle(info).minHeight;
      if(matchMedia('(max-width:600px) and (orientation:portrait)').matches&&polish.infoMinHeight!=='auto')errors.push('fishing info min-height must be auto');
     }
     return {horizontalOverflow:document.documentElement.scrollWidth>innerWidth,frame:!!document.querySelector('#stage .v2k-mini-game-frame'),targets,hud,polish,errors};
    });
    layout.sizes.push({name,...geometry});save();assert.equal(geometry.frame,true);assert.equal(geometry.horizontalOverflow,false,job+'/'+name);
    await captureLayout(page,layout,name);
    assert.deepEqual(geometry.errors,[],job+'/'+name);
   }
   await page.setViewportSize({width:390,height:844});
   // Exercise the actual settings controls, including their state attributes.
   const mirrorLane=page.locator('[data-service-action="lane-0"]');
   const beforeMirror=await mirrorLane.count()?await mirrorLane.boundingBox():null;
   await touch(page,cdp,'[data-service-action="left-handed"]');
   assert.equal(await page.locator('.g6-service-frame').getAttribute('data-left-handed'),'true');
   if(beforeMirror){const after=await page.locator('[data-service-action="lane-0"]').boundingBox();assert.ok(after.x>beforeMirror.x);layout.mirror={before:beforeMirror.x,after:after.x};}
   const feedbackPlan=await page.evaluate(()=>__g6fMount.plan);
   for(const a of feedbackPlan){
    if(Number.isFinite(a.cueAtMs))await page.evaluate(ms=>{if(ms>__g6fMount.nowMs)__g6fMount.advance(ms);},a.cueAtMs);
    await page.evaluate(ms=>__g6fMount.advance(ms),a.atMs);await drive(page,cdp,a);
    if(await page.locator('.g6-feedback-word').textContent())break;
   }
   layout.feedback=await feedbackSnapshot(page);save();checkFeedback(layout.feedback,job);
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.evaluate(()=>{__g6fMount.mount.setSettings?.({reducedMotion:true});document.documentElement.style.filter='grayscale(1)';});
   // Includes photo and guide: a shot only counts after the strict feedback
   // rectangle check, again with grayscale and reduced motion actually active.
   await captureLayout(page,layout,'gray-reduced');
   const gray=layout.screenshots.at(-1);checkFeedback(gray.feedback,job+'/gray-reduced');
   assert.equal(gray.grayscale,true);assert.equal(gray.reducedMotion,true);
   await page.evaluate(()=>{document.documentElement.style.filter='';__g6fMount.dispose();});
   await page.emulateMedia({reducedMotion:'no-preference'});save();
   }catch(error){
    summary.errors.push(job+': '+error.stack);save();
    try{await page.screenshot({path:path.join(out,'failed-'+job+'.png'),timeout:60000});}catch{}
    await page.evaluate(()=>{window.__g6fMount?.dispose?.();__g6Stage.dispose();document.documentElement.style.filter='';});
    await page.emulateMedia({reducedMotion:'no-preference'});
   }
  }
  summary.stageEvidence=await page.evaluate(()=>__g6Stage.exportEvidence());
  assert.deepEqual(summary.stageEvidence.errors,[]);
  assert.deepEqual(summary.stageEvidence.live,{liveScene:0,liveCamera:0,liveAssets:0,liveInputs:0});
  for(const job of jobs){
   const shots=summary.layouts.find(layout=>layout.job===job)?.screenshots??[];
   assert.deepEqual(shots.map(shot=>shot.name),['pc','portrait','landscape','gray-reduced'],job+' complete D5 screenshot set');
  }
 }catch(e){summary.errors.push(e.stack);try{await page.screenshot({path:path.join(out,'stage-failed.png'),timeout:60000});}catch{}}
 finally{save();await context.close();}
}

try{
 summary.sourceHashes={smoke:hash(fileURLToPath(import.meta.url)),stage:hash(path.join(root,'tools/qa/g6_stage.html')),
  baselineDiag:hash(path.join(base,'tools/diag.mjs')),candidateDiag:hash(path.join(root,'tools/diag.mjs'))};save();
 const baseURL=await serve(base),finalURL=await serve(root);cdpPort=await freePort();
 const {chromium}=await import(pathToFileURL(pw).href);
 browser=await chromium.launch({executablePath:chrome,timeout:180000,headless:true,args:['--no-sandbox','--disable-dev-shm-usage',
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run',
  '--disable-sync','--mute-audio',`--remote-debugging-port=${cdpPort}`]});summary.chromium=browser.version();save();
 let failures=0;
 for(const phase of [{label:'base-off',origin:baseURL,tree:base,enabled:false},{label:'final-off',origin:finalURL,tree:root,enabled:false},{label:'final-on',origin:finalURL,tree:root,enabled:true}]){
  if(failures>=2){summary.errors.push('Two game boot failures; remaining game phase not attempted');break;}
  const r=await game(phase.origin,phase.tree,phase.label,phase.enabled);if(!r.entered)failures++;
 }
 const baseline=summary.game[0];
 summary.diagComparison=summary.game.map(r=>({phase:r.phase,exit:r.diag?.code,
  sameRawProblemsAsBase:!!baseline.diag&&!!r.diag&&JSON.stringify(r.diag.problems)===JSON.stringify(baseline.diag.problems)}));
 await stage(finalURL);
 summary.pass=summary.game.length===3&&summary.game.every(r=>r.pass)&&summary.diagComparison.every(r=>r.sameRawProblemsAsBase)&&
  summary.mounts.length===12&&summary.layouts.length===6&&summary.errors.length===0;
 save();process.exitCode=summary.pass?0:1;
}catch(e){summary.errors.push(e.stack);save();process.exitCode=1;}
finally{try{await browser?.close();}finally{for(const s of servers)await new Promise(r=>s.close(r));}}
console.log(JSON.stringify({pass:summary.pass,out,game:summary.game.map(r=>({phase:r.phase,pass:r.pass,fatal:r.fatal})),errors:summary.errors}));
