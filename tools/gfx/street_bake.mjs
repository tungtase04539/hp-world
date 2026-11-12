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
 const source=await streetPlanWorld(workerData.task.profile,workerData.task.origin??workerData.task.facts),{placeStreet}=await import('../../js/gfx/street/place.js');
 const adapted=source.adapted;
 parentPort.on('message',task=>{
  const started=performance.now();
  try{
   // A serialized low-profile plan loses staticByPlan's canonical proposals.
   // Every task therefore recreates its own cold origin in this process.
   const legacyState=placeStreet(adapted,{profile:task.profile,legacyOnly:true});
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
 const started=performance.now(),passes=[];let busyMs=0,maxSliceMs=0,sliceCount=0;
 const options={profile,legacyState,onPass:p=>passes.push(p),onSlice:({ms})=>{busyMs+=ms;maxSliceMs=Math.max(maxSliceMs,ms);sliceCount++;},yieldTask:()=>new Promise(resolve=>setImmediate(resolve))};
 const plan=mode==='async'?await placeStreetAsync(input,options):placeStreet(input,options),json=JSON.stringify(plan),ms=performance.now()-started;
 const result={mode,profile,bytes:Buffer.byteLength(json),sha256:sha(json),passCounts:plan.passCounts,facts,worldFacts:source.facts,ms,passes,maxSliceMs:mode==='async'?maxSliceMs:null,busyMs:mode==='async'?busyMs:ms,sliceCount};
 fs.writeFileSync(out+'-'+profile+'.json',JSON.stringify(result,null,2)+'\n');if(writeGzip)fs.writeFileSync(out+'-'+profile+'.plan.json.gz',gzipSync(json));parentPort.postMessage(result);
}
export async function runStreetBake(argv=process.argv.slice(2)){
 const value=k=>{const i=argv.indexOf(k);return i<0?null:argv[i+1];},outArg=value('--out'),captureArg=value('--capture'),profileArg=value('--profiles'),workers=Number(value('--workers')??1),resume=argv.includes('--resume');
 if(!outArg||!captureArg||!profileArg||!Number.isInteger(workers)||workers<1||workers>8)throw Error('Usage: --out <dir> --profiles <list> --capture <json> [--workers 1..8] [--resume]');
 const profiles=profileArg.split(',');if(new Set(profiles).size!==profiles.length||profiles.some(p=>!STREET_PLAN_PROFILES.includes(p)))throw Error('Invalid profiles');
 const out=path.resolve(outArg),captureBytes=fs.readFileSync(captureArg),capture=JSON.parse(captureBytes),captureSha256=sha(captureBytes),tasks=streetPlanTasks(capture,profiles),identity=streetPlanIdentity();
 if(capture.complete!==true)throw Error('Incomplete fact capture');
 fs.mkdirSync(out,{recursive:true});const file=path.join(out,'manifest.json'),entries=new Map();
 if(fs.existsSync(file)){
  if(!resume)throw Error('Existing manifest requires --resume');
  const previous=JSON.parse(fs.readFileSync(file)),issues=streetPlanManifestIssues(previous,identity);if(issues.length)throw Error('Resume identity mismatch: '+issues.join('; '));
  const wanted=new Set(tasks.map(t=>t.key));for(const e of previous.entries)if(wanted.has(e.key)&&verifiedEntry(out,e))entries.set(e.key,e);
 }
 const pending=tasks.filter(t=>!entries.has(t.key)),pool=new Set();let cursor=0,stopping=false,failed=false;
 const save=()=>atomicJSON(file,{schema:STREET_PLAN_SCHEMA,complete:entries.size===tasks.length&&!failed,profiles,sourceHashes:identity.sourceHashes,captureSha256,total:tasks.length,entries:[...entries.values()].sort((a,b)=>a.key.localeCompare(b.key))});
 save();console.log(JSON.stringify({event:'start',workers,total:tasks.length,verified:entries.size,pending:pending.length,out,sourceCount:STREET_PLAN_SOURCE_PATHS.length}));
 const stop=()=>{stopping=true;save();for(const w of pool)w.terminate();};process.once('SIGTERM',stop);process.once('SIGINT',stop);
 try{
  await Promise.all(Array.from({length:Math.min(workers,pending.length)},async()=>{
   while(!stopping&&cursor<pending.length){const task=pending[cursor++];await new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{streetBake:true,out,task},resourceLimits:{maxOldGenerationSizeMb:4096}});pool.add(w);let finished=false;
    w.on('message',m=>{if(m.ready){console.log(JSON.stringify({event:'worker-ready',profile:task.profile,worldFacts:m.worldFacts}));w.postMessage(task);return;}if(m.error){failed=true;stopping=true;save();reject(Error(m.error));return;}
     entries.set(m.entry.key,m.entry);save();console.log(JSON.stringify({event:'baked',done:entries.size,total:tasks.length,...m}));finished=true;w.terminate().then(()=>resolve());});
    w.once('error',reject);w.once('exit',code=>{pool.delete(w);if(!finished&&!stopping)reject(Error('Bake worker exit '+code));else resolve();});
   });}
  }));
 }finally{process.removeListener('SIGTERM',stop);process.removeListener('SIGINT',stop);for(const w of pool)await w.terminate();save();}
 if(stopping||entries.size!==tasks.length)throw Error(`PARTIAL bake ${entries.size}/${tasks.length}`);
 console.log(JSON.stringify({event:'complete',done:entries.size,total:tasks.length,manifestSha256:sha(fs.readFileSync(file))}));return {file,total:tasks.length};
}
if(!isMainThread&&workerData?.streetBake)await bakeWorker();
else if(!isMainThread&&workerData?.streetOracle)await oracleWorker();
else if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)runStreetBake().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
