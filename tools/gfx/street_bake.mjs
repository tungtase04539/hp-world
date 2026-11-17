// Offline QA artifacts. Importing this module never starts a planner or CLI.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {registerHooks} from 'node:module';
import {STREET_PLAN_SOURCE_PATHS,STREET_PLAN_PROFILES,canonicalJSON,streetPlanKey,streetPlanFacts,planManifestIssues} from '../../js/gfx/street_qa/plans.js';

export const STREET_PLAN_SCHEMA='hp-street-plans/1';
export function streetPlanManifestIssues(manifest,identity){return planManifestIssues(manifest,identity);}
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),sha=b=>createHash('sha256').update(b).digest('hex');
export function streetPlanIdentity(directory=root){
 return {sourceHashes:Object.fromEntries(STREET_PLAN_SOURCE_PATHS.map(p=>[p,p==='content/gfx/look.json'&&!fs.existsSync(path.join(directory,p))?null:sha(fs.readFileSync(path.join(directory,p)))]))};
}
export function streetPlanTasks(capture,profiles){
 if(capture?.schema!=='hp-street-plan-capture/1'||!Array.isArray(capture.sessions))throw Error('Invalid capture schema');
 const tasks=new Map();
 for(const s of capture.sessions){
  if(!s.origin||!Array.isArray(s.steps)||!Array.isArray(s.profiles))throw Error('Captured origin/steps/profiles required');
  for(const profile of profiles.filter(p=>s.profiles.includes(p))){
   const add=(facts,origin,priority=10)=>{const key=streetPlanKey(profile,facts,origin),old=tasks.get(key);if(!old||priority<old.priority)tasks.set(key,{profile,key,facts,origin,K:streetPlanFacts(facts),priority});};
   add(s.origin,null,profile==='T1'&&s.tool==='golden'?0:2);
   for(const step of s.steps){if(!step.facts)throw Error('Captured step facts required');add(step.facts,s.origin,profile==='T1'&&s.tool==='golden'&&['C1/main','C3/variant','C4/main'].includes(step.cell)?1:10);}
  }
 }
 return [...tasks.values()].sort((a,b)=>a.priority-b.priority||a.profile.localeCompare(b.profile)||a.key.localeCompare(b.key));
}
function atomicJSON(file,value){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');fs.renameSync(tmp,file);}
function verifiedEntry(out,e){
 try{const gz=fs.readFileSync(path.join(out,e.path));if(gz.length!==e.bytes||sha(gz)!==e.gzSha256)return false;
  const bytes=gunzipSync(gz);if(sha(bytes)!==e.planSha256)return false;
  const plan=JSON.parse(bytes);return plan.profile===e.profile&&canonicalJSON(streetPlanFacts(plan.input))===canonicalJSON(e.K);
 }catch{return false;}
}
export async function streetPlanWorld(profile,origin){
 // Build the actual world through the props snapshot boundary. street_budget's
 // intentionally reduced topology world omits world colliders/claims/surfaces;
 // those omissions change the browser plan and cannot be used for injection.
 const tier={T3:3,T2:2,T2M:1,T1:1,T0:0}[profile];
 const ctx2d=new Proxy({}, {get(t,k){if(k in t)return t[k];
  if(k==='measureText')return s=>({width:String(s).length*14,actualBoundingBoxAscent:26,actualBoundingBoxDescent:7,actualBoundingBoxLeft:0,actualBoundingBoxRight:String(s).length*14});
  if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop(){}});
  if(k==='getImageData')return (_x,_y,width,height)=>({data:new Uint8ClampedArray(width*height*4),width,height});
  if(k==='createImageData')return (width,height)=>({data:new Uint8ClampedArray(width*height*4),width,height});return ()=>{};},set(t,k,v){t[k]=v;return true;}});
 globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx2d,toDataURL:()=>''}),addEventListener(){},removeEventListener(){}};
 globalThis.window=globalThis;globalThis.location={hostname:'localhost',origin:'http://localhost',href:'http://localhost/index.html',pathname:'/index.html',search:'?gfx2=1&assetsrc=local&qaProfile='+profile+'&qaTier='+tier};
 if(origin?.date)location.search+='&date='+[origin.date.year??2026,String(origin.date.month).padStart(2,'0'),String(origin.date.day).padStart(2,'0')].join('-');
 globalThis.requestAnimationFrame=fn=>setTimeout(()=>fn(performance.now()),0);
 let random=314159;Math.random=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296;};
 const reads=new Set();let captured;
 globalThis.fetch=async resource=>{
  const url=new URL(resource instanceof Request?resource.url:resource,pathToFileURL(root+path.sep));
  if(url.protocol!=='file:')throw Error('Offline street bake refuses remote input');
  let p=fileURLToPath(url);if(!p.startsWith(root+path.sep))throw Error('Offline input outside tree');
  if(!fs.existsSync(p)&&p.startsWith(path.join(root,'assets')+path.sep))p=path.join(root,'assets_lite',path.relative(path.join(root,'assets'),p));
  const rel=path.relative(root,p).split(path.sep).join('/');if(fs.existsSync(p))reads.add(rel);
  return fs.existsSync(p)?new Response(fs.readFileSync(p)):new Response('',{status:404});
 };
 const hook=registerHooks({resolve(spec,context,next){
  if(spec==='three')return {url:pathToFileURL(path.join(root,'lib/three.module.js')).href,shortCircuit:true};
  if(spec.startsWith('three/addons/'))return {url:pathToFileURL(path.join(root,'lib/jsm',spec.slice(13))).href,shortCircuit:true};
  const resolved=next(spec,context);
  if(resolved.url.endsWith('/js/device.js'))return {url:`data:text/javascript,export const TIER=${tier},LITE=${tier<=1},HAS_TOUCH=false,IS_MOBILE=false,IS_IOS=false,GPU_NAME='offline-street',GFX={},GRAPHICS={data:false};`,shortCircuit:true};return resolved;
 },load(url,context,next){
  const local=url.startsWith(pathToFileURL(root+path.sep).href);if(local)reads.add(fileURLToPath(new URL(url)).slice(root.length+1).split(path.sep).join('/'));
  if(url.endsWith('/js/props.js')){
   const text=fs.readFileSync(new URL(url),'utf8'),anchor='  const tPoles = performance.now();';
   if(text.split(anchor).length!==2)throw Error('Props capture boundary changed');
   return {format:'module',shortCircuit:true,source:text.replace(anchor,"  globalThis.__streetBakeCapture({SL:{...SL,obst:SL.obst.snapshot()},poleI,poleLampI,trafoI,spans,glassI},ctx);\n  throw Error('STREET_BAKE_WORLD_CAPTURED');\n"+anchor)};
  }
  if(url.endsWith('/js/assets.js'))return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL(url),'utf8').replace('if (MeshoptDecoder.useWorkers) MeshoptDecoder.useWorkers(2);','')};
  // Its cooperative functions are used directly by the world. Installing the
  // kit protocol on this baker thread would also consume the baker's messages.
  if(url.endsWith('/js/gfx/kits/worker.js'))return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL(url),'utf8').replace('if(globalThis.process?.versions?.node){','if(false){')};
  if(url.endsWith('/js/world.js'))return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL(url),'utf8').replace('await prepareKits({ scene,','await prepareKits({ headless:true, scene,')};
  return next(url,context);
 }});
 globalThis.__streetBakeCapture=(input,ctx)=>{captured={input,ctx};};
 try{
  const [{buildWorld},THREE]=await Promise.all([import('../../js/world.js'),import('../../lib/three.module.js')]);
  try{await buildWorld(new THREE.Scene());}catch(error){if(error.message!=='STREET_BAKE_WORLD_CAPTURED')throw error;}
  if(!captured)throw Error('World did not reach props snapshot');
  const {adaptInput}=await import('../../js/gfx/street/index.js'),adapted=adaptInput(captured.input,captured.ctx);
  const missing=[...reads].filter(p=>!STREET_PLAN_SOURCE_PATHS.includes(p));if(missing.length)throw Error('Undeclared world sources: '+missing.join(', '));
  return {adapted,input:adapted.preparedStreetInput,legacyInput:adapted.legacyInput,facts:{kind:'actual-world-through-props',tier,bays:adapted.preparedStreetInput.bays.length,sources:reads.size}};
 }finally{hook.deregister();delete globalThis.__streetBakeCapture;}
}
async function bakeWorker(){
 const source=await streetPlanWorld(workerData.task.profile,workerData.task.origin??workerData.task.facts),{placeStreet}=await import('../../js/gfx/street/place.js'),{releaseClearance}=await import('../../js/clearance.js');
 const adapted=source.adapted;
 parentPort.on('message',task=>{
  const started=performance.now();
  try{
   // A serialized low-profile plan loses staticByPlan's canonical proposals.
   // Every task therefore recreates its own cold origin in this process.
   const legacyState=placeStreet(adapted,{profile:task.profile,legacyOnly:true});
   // Live seeds passes 1/2 during props, then world releases its construction
   // clearance before the deferred cold origin and subsequent cell refreshes.
   releaseClearance();
   const run=(facts,staticPlan=null)=>placeStreet({...adapted,preparedStreetInput:Object.freeze({...source.input,...facts})},{profile:task.profile,staticPlan,legacyState});
   const initial=run(task.origin??task.facts),plan=task.origin===null?initial:run(task.facts,initial);
   const json=JSON.stringify(plan),gz=gzipSync(json),relative=`${task.profile}/${task.key}.plan.json.gz`,file=path.join(workerData.out,relative);
   fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',gz);fs.renameSync(file+'.tmp',file);
   const {priority,...identity}=task;
   parentPort.postMessage({entry:{...identity,path:relative,planSha256:sha(json),gzSha256:sha(gz),bytes:gz.length},ms:performance.now()-started,jsonBytes:Buffer.byteLength(json),rss:process.memoryUsage().rss});
  }catch(error){parentPort.postMessage({key:task.key,error:String(error.stack||error)});}
 });parentPort.postMessage({ready:true,worldFacts:source.facts});
}
async function oracleWorker(){
 const {profile,facts,mode,out,gz:writeGzip}=workerData,source=await streetPlanWorld(profile,facts),{placeStreet,placeStreetAsync}=await import('../../js/gfx/street/place.js');
 const legacyState=placeStreet(source.adapted,{profile,legacyOnly:true}),input={...source.adapted,preparedStreetInput:Object.freeze({...source.input,...facts})};
 const {releaseClearance}=await import('../../js/clearance.js');releaseClearance();
 const started=performance.now(),passes=[];let busyMs=0,maxSliceMs=0,sliceCount=0;
 const options={profile,legacyState,onPass:p=>passes.push(p),onSlice:({ms})=>{busyMs+=ms;maxSliceMs=Math.max(maxSliceMs,ms);sliceCount++;},yieldTask:()=>new Promise(resolve=>setImmediate(resolve))};
 const plan=mode==='async'?await placeStreetAsync(input,options):placeStreet(input,options),json=JSON.stringify(plan),ms=performance.now()-started;
 const result={mode,profile,bytes:Buffer.byteLength(json),sha256:sha(json),passCounts:plan.passCounts,facts,worldFacts:source.facts,ms,passes,maxSliceMs:mode==='async'?maxSliceMs:null,busyMs:mode==='async'?busyMs:ms,sliceCount};
 fs.writeFileSync(out+'-'+profile+'.json',JSON.stringify(result,null,2)+'\n');if(writeGzip)fs.writeFileSync(out+'-'+profile+'.plan.json.gz',gzipSync(json));parentPort.postMessage(result);
}
// Chromium and Node can return different last bits for Math.atan2 with the
// same operands. Bake in the consumer's JS engine, without rewriting any
// planner input or math, and drive the real owner's deferred refresh path.
async function browserBakeTask(browser,baseURL,task){
 const context=await browser.newContext({viewport:{width:320,height:180},serviceWorkers:'block'});
 try{
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==baseURL)return route.abort('blockedbyclient');
   if(url.pathname==='/__street_bake.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>'});
   if(url.pathname==='/js/props.js'){
    const source=fs.readFileSync(path.join(root,'js/props.js'),'utf8'),anchor='  const tPoles = performance.now();';
    if(source.split(anchor).length!==2)throw Error('Props capture boundary changed');
    return route.fulfill({contentType:'text/javascript',body:source.replace(anchor,"  globalThis.__streetBakeSource={input:{SL:{...SL,obst:SL.obst.snapshot()},poleI,poleLampI,trafoI,spans,glassI},ctx};\n  throw Error('STREET_BAKE_WORLD_CAPTURED');\n"+anchor)});
   }
   // Match the Node world's cooperative kit preparation. Neither path
   // activates kit rendering before the captured props boundary.
   if(url.pathname==='/js/world.js')return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'js/world.js'),'utf8').replace('await prepareKits({ scene,','await prepareKits({ headless:true, scene,')});
   return route.continue();
  });
  const page=await context.newPage(),origin=task.origin??task.facts,tier={T3:3,T2:2,T2M:1,T1:1,T0:0}[task.profile];
  page.on('console',m=>{if(m.text().startsWith('[street-bake]'))console.log(JSON.stringify({event:'phase',key:task.key,profile:task.profile,message:m.text()}));});
  const url=new URL('/__street_bake.html',baseURL);url.search=new URLSearchParams({qa:'1',gfx2:'1',assetsrc:'local',qaTier:String(tier),qaProfile:task.profile});
  if(origin.date)url.searchParams.set('date',[origin.date.year??2026,String(origin.date.month).padStart(2,'0'),String(origin.date.day).padStart(2,'0')].join('-'));
  await page.addInitScript(()=>{let rng=314159;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};});
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  return await page.evaluate(async task=>{
   console.info('[street-bake] world');
   const started=performance.now(),THREE=await import('/lib/three.module.js'),{buildWorld}=await import('/js/world.js');
   try{await buildWorld(new THREE.Scene());}catch(error){if(error.message!=='STREET_BAKE_WORLD_CAPTURED')throw error;}
   const source=globalThis.__streetBakeSource;if(!source)throw Error('World did not reach props snapshot');
   const {buildStreetDressing}=await import('/js/gfx/street/index.js'),{releaseClearance,clearanceReady}=await import('/js/clearance.js');
   let facts=structuredClone(task.origin??task.facts);
   const api=buildStreetDressing(source.input,{...source.ctx,streetProfile:task.profile,streetFacts:()=>facts}),camera=new THREE.PerspectiveCamera();
   const clearanceAtSeed=clearanceReady();releaseClearance();
   console.info('[street-bake] origin');
   const settle=async()=>{
    api.update(camera);api.update(camera);const deadline=performance.now()+900000;
    for(;;){const s=api.frameStats();if(s.failure)throw Error(s.failure.message);if(!s.planning&&!s.needsInitialPlan)return s;
     if(performance.now()>deadline)throw Error('Browser bake planning timeout');await new Promise(r=>setTimeout(r,25));}
   };
   try{
    await settle();const originReplans=api.frameStats().replans;
    if(task.origin!==null){console.info('[street-bake] cell');facts=structuredClone(task.facts);await settle();}
    const {streetPlanKey,streetPlanFacts}=await import('/js/gfx/street_qa/plans.js');
    const actualKey=()=>streetPlanKey(task.profile,api.plan.input,task.origin);
    const mismatch=()=>JSON.stringify({profile:task.profile,expectedKey:task.key,actualKey:actualKey(),requested:streetPlanFacts(task.facts),actual:streetPlanFacts(api.plan.input),origin:task.origin});
    if(actualKey()!==task.key){
     console.info('[street-bake] refresh-key '+mismatch());
     // Live refreshes deliberately coalesce dry metadata and fractional hours.
     // A bake needs their exact key: cross an hour, then return to the requested
     // facts through the same owner, retaining its original static proposals.
     if(task.origin!==null&&api.frameStats().replans===originReplans){
      console.info('[street-bake] refresh-bridge');
      facts={...structuredClone(task.facts),hour:Number.isFinite(task.facts.hour)?(task.facts.hour+1)%24:0};await settle();
      facts=structuredClone(task.facts);await settle();
     }
     if(actualKey()!==task.key)throw Error('Browser refresh did not accept the requested facts: '+mismatch());
    }
    const plan=api.plan,json=JSON.stringify(plan),bytes=new TextEncoder().encode(json),planSha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
    const gz=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let encoded='';for(let i=0;i<gz.length;i+=16384)encoded+=String.fromCharCode(...gz.subarray(i,i+16384));
    return {base64:btoa(encoded),planSha256,jsonBytes:bytes.length,ms:performance.now()-started,worldFacts:{kind:'chromium-world-through-props-refresh',tier:api.frameStats().tier,bays:plan.input.bays.length,clearanceAtSeed,clearanceAtRefresh:clearanceReady()},passCounts:plan.passCounts};
   }finally{api.dispose();}
  },task);
 }finally{await context.close();}
}
async function browserBake(tasks,{out,workers,accept,signal}){
 const [{startServer},{PW_URL}]=await Promise.all([import('../qa/gfx/golden.mjs'),import('../qa/pw.mjs')]),{chromium}=await import(PW_URL);
 let browser,server;
 const stop=()=>{browser?.close().catch(()=>{});};signal.addEventListener('abort',stop,{once:true});
 try{
  server=await startServer(root,0,{env:'box'});
  // No renderer is created by this CPU planner. Disable both GPU and software
  // rasterization explicitly; real-browser render validation owns a GPU lease.
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:120000,args:['--disable-gpu','--disable-software-rasterizer']});
  console.log(JSON.stringify({event:'browser',version:browser.version(),workers}));let cursor=0;
  await Promise.all(Array.from({length:Math.min(workers,tasks.length)},async()=>{
   while(!signal.aborted&&cursor<tasks.length){
    const task=tasks[cursor++],{base64,...result}=await browserBakeTask(browser,'http://127.0.0.1:'+server.server.address().port,task),gz=Buffer.from(base64,'base64');
    const relative=`${task.profile}/${task.key}.plan.json.gz`,file=path.join(out,relative);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',gz);fs.renameSync(file+'.tmp',file);
    const {priority,...identity}=task;accept({entry:{...identity,path:relative,planSha256:result.planSha256,gzSha256:sha(gz),bytes:gz.length},...result});
   }
  }));
 }finally{signal.removeEventListener('abort',stop);await browser?.close();await server?.close();}
}
export async function runStreetBake(argv=process.argv.slice(2)){
 const value=k=>{const i=argv.indexOf(k);return i<0?null:argv[i+1];},outArg=value('--out'),captureArg=value('--capture'),profileArg=value('--profiles'),workers=Number(value('--workers')??1),resume=argv.includes('--resume'),engine=value('--engine')??'browser';
 if(!outArg||!captureArg||!profileArg||!Number.isInteger(workers)||workers<1||workers>8||!['browser','node'].includes(engine))throw Error('Usage: --out <dir> --profiles <list> --capture <json> [--engine browser|node] [--workers 1..8] [--resume]');
 const profiles=profileArg.split(',');if(new Set(profiles).size!==profiles.length||profiles.some(p=>!STREET_PLAN_PROFILES.includes(p)))throw Error('Invalid profiles');
 const out=path.resolve(outArg),captureBytes=fs.readFileSync(captureArg),capture=JSON.parse(captureBytes),captureSha256=sha(captureBytes),tasks=streetPlanTasks(capture,profiles),identity=streetPlanIdentity();
 if(capture.complete!==true)throw Error('Incomplete fact capture');
 fs.mkdirSync(out,{recursive:true});const file=path.join(out,'manifest.json'),entries=new Map();
 if(fs.existsSync(file)){
  if(!resume)throw Error('Existing manifest requires --resume');
  const previous=JSON.parse(fs.readFileSync(file)),issues=streetPlanManifestIssues(previous,identity);if(issues.length)throw Error('Resume identity mismatch: '+issues.join('; '));
  if(previous.engine!==engine)throw Error('Resume engine mismatch');
  const wanted=new Set(tasks.map(t=>t.key));for(const e of previous.entries)if(wanted.has(e.key)&&verifiedEntry(out,e))entries.set(e.key,e);
 }
 const pending=tasks.filter(t=>!entries.has(t.key)),pool=new Set(),controller=new AbortController();let cursor=0,stopping=false,failed=false;
 const save=()=>atomicJSON(file,{schema:STREET_PLAN_SCHEMA,engine,complete:entries.size===tasks.length&&!failed,profiles,sourceHashes:identity.sourceHashes,captureSha256,total:tasks.length,entries:[...entries.values()].sort((a,b)=>a.key.localeCompare(b.key))});
 const accept=m=>{entries.set(m.entry.key,m.entry);save();console.log(JSON.stringify({event:'baked',done:entries.size,total:tasks.length,...m}));};
 save();console.log(JSON.stringify({event:'start',engine,workers,total:tasks.length,verified:entries.size,pending:pending.length,out,sourceCount:STREET_PLAN_SOURCE_PATHS.length}));
 const stop=()=>{stopping=true;controller.abort();save();for(const w of pool)w.terminate();};process.once('SIGTERM',stop);process.once('SIGINT',stop);
 try{
  if(engine==='browser'&&pending.length)await browserBake(pending,{out,workers,accept,signal:controller.signal});
  else await Promise.all(Array.from({length:Math.min(workers,pending.length)},async()=>{
   while(!stopping&&cursor<pending.length){const task=pending[cursor++];await new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{streetBake:true,out,task},resourceLimits:{maxOldGenerationSizeMb:4096}});pool.add(w);let finished=false;
    w.on('message',m=>{if(m.ready){console.log(JSON.stringify({event:'worker-ready',profile:task.profile,worldFacts:m.worldFacts}));w.postMessage(task);return;}if(m.error){failed=true;stopping=true;save();reject(Error(m.error));return;}
     accept(m);finished=true;w.terminate().then(()=>resolve());});
    w.once('error',reject);w.once('exit',code=>{pool.delete(w);if(!finished&&!stopping)reject(Error('Bake worker exit '+code));else resolve();});
   });}
  }));
 }catch(error){failed=true;controller.abort();throw error;}
 finally{process.removeListener('SIGTERM',stop);process.removeListener('SIGINT',stop);for(const w of pool)await w.terminate();save();}
 if(stopping||entries.size!==tasks.length)throw Error(`PARTIAL bake ${entries.size}/${tasks.length}`);
 console.log(JSON.stringify({event:'complete',done:entries.size,total:tasks.length,manifestSha256:sha(fs.readFileSync(file))}));return {file,total:tasks.length};
}
if(!isMainThread&&workerData?.streetBake)await bakeWorker();
else if(!isMainThread&&workerData?.streetOracle)await oracleWorker();
else if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)runStreetBake().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
