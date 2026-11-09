// Real module-worker + IndexedDB protocol, across page reloads at ONE origin.
// This isolates worker/cache correctness from CPU/SwiftShader world rendering.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {decodeRB} from '../../../js/buildings_data.js';
import {RB_B64} from '../../../js/buildings_real.js';
import plan from '../../../js/gfx/kits/plan_core_data.js';
import {loadPlanTable,recordFromPlan} from '../../../js/gfx/kits/plan.js';

const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const horizonInputs=new Set(JSON.parse(fs.readFileSync(path.join(root,'content/horizon/manifest.json'))).files.map(row=>'/'+row.path));
export function optionalHealthAsset(pathname){
 return /^\/assets(?:_lite)?\/.*\.glb$/i.test(pathname)||/^\/assets(?:_lite)?\/audio\/.*\.(?:ogg|mp3|wav)$/i.test(pathname)||horizonInputs.has(pathname);
}
export function classifyHealthErrors({httpErrors,failed,consoleDetails},optionalPaths){
 const optionalAssetErrors=httpErrors.filter(row=>row.status===404&&optionalPaths.has(new URL(row.url).pathname));
 const optionalURLs=new Set(optionalAssetErrors.map(row=>row.url));
 const optionalConsole=row=>optionalURLs.has(row.url)||/^asset load assets(?:_lite)?\/[^:]+: bỏ cuộc/.test(row.text)&&[...optionalPaths].some(p=>row.text.includes(p.slice(1)));
 return {resourceFailures:failed.filter(row=>row.error!=='net::ERR_ABORTED'),optionalAssetErrors,
  unexpectedHttpErrors:httpErrors.filter(row=>!optionalAssetErrors.includes(row)),
  optionalConsoleErrors:consoleDetails.filter(optionalConsole),unexpectedConsoleErrors:consoleDetails.filter(row=>!optionalConsole(row))};
}
// A Node-side deadline also covers page.evaluate/renderer stalls. Browser-side
// Playwright timers alone cannot interrupt a busy renderer or a lost callback.
export async function healthDeadline(action,ms,label){
 let timer;
 try{return await Promise.race([Promise.resolve().then(action),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('health deadline: '+label+' ('+ms+' ms)')),ms);})]);}
 finally{clearTimeout(timer);}
}
export function installHealthFrames(){
 const nativeRAF=requestAnimationFrame.bind(globalThis),nativeCancel=cancelAnimationFrame.bind(globalThis),frames=new Map();
 let held=false,serial=0;
 const schedule=row=>{row.native=nativeRAF(at=>{row.native=null;if(held)return;frames.delete(row.id);row.callback(at);});};
 globalThis.requestAnimationFrame=callback=>{const row={id:++serial,callback};frames.set(row.id,row);schedule(row);return row.id;};
 globalThis.cancelAnimationFrame=id=>{const row=frames.get(id);if(row?.native!=null)nativeCancel(row.native);frames.delete(id);};
 const gate=globalThis.__xb2chfuFrames={hold(){held=true;},resume(){held=false;for(const row of frames.values())if(row.native===null)schedule(row);},get held(){return held;}};
 // Stop at the actual boot barrier, before the first costly title-world draw.
 // Native timers, workers, IDB and Start's animation keep running.
 globalThis.addEventListener('hp3d:boot-ready',()=>gate.hold(),{once:true});
}
export function renderHealthFrames(){
 return new Promise(resolve=>{
  const scene=__hp.scene,previous=scene.onAfterRender;let frames=0;
  scene.onAfterRender=function(...args){previous?.apply(this,args);if(++frames>=6){scene.onAfterRender=previous;__xb2chfuFrames.hold();resolve(frames);}};
  __xb2chfuFrames.resume();
 });
}
export async function healthEnvironment(){
 const chrome=process.env.CHROME_PATH??'/usr/bin/chromium',playwright=process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs';
 if(!fs.existsSync(chrome))return {skip:'ENV: CPU Chromium unavailable ('+chrome+')'};
 try{await fs.promises.access(chrome,fs.constants.X_OK);}catch{return {skip:'ENV: Chromium is not executable ('+chrome+')'};}
 try{return {chrome,chromium:(await import(playwright)).chromium};}
 catch(error){if(error.code==='ERR_MODULE_NOT_FOUND'||error.code==='MODULE_NOT_FOUND')return {skip:'ENV: playwright-core unavailable ('+playwright+')'};throw error;}
}
function inputs(){
 const read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p));
 const D=decodeRB(RB_B64),table=loadPlanTable(plan),index=json('content/gfx/kits/index.json');
 const raw={},variants={};
 for(const {family}of index.kits){raw[family]=json('content/gfx/kits/'+family+'.json');variants[family]=json('content/gfx/kits/variant/'+family+'.json');}
 const buildings=[];
 for(let b=0;b<D.nB;b++)if(!D.dead[b]&&table.kitAt(b))buildings.push({rec:recordFromPlan(table,D,b)});
 buildings.sort((a,b)=>Math.hypot(a.rec.cx,a.rec.cz)-Math.hypot(b.rec.cx,b.rec.cz));
 const signature=Object.fromEntries([['plan','js/gfx/kits/plan_core_data.js'],['kits','content/gfx/kits/index.json'],['materials','content/gfx/materials.json'],['cards','js/gfx/kits/cards_data.js']].map(([key,p])=>[key,hash(read(p))]));
 return {raw,variants,catalog:json('content/gfx/materials.json'),buildings:buildings.slice(0,4),signature};
}
async function loadProfile({profile,blockMainMs=0}){
 const {openWorkerKitCache,kitCacheKey}=await import('/js/gfx/kits/cache.js');
 const {KIT_RUNTIME}=await import('/js/gfx/kits/render_consts.js');
 const cards=(await import('/js/gfx/kits/cards_data.js')).default;
 const payload=await (await fetch('/__health_input.json')).json();
 const signature={...payload.signature,code:KIT_RUNTIME.codeVersion},worker=new Worker('/js/gfx/kits/worker.js',{type:'module'});
 let serial=0,timeouts=0;const waiting=new Map(),messages=[];
 const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{timeouts++;reject(Error('module worker startup timeout'));},KIT_RUNTIME.workerTimeoutMs);
  worker.onmessage=({data})=>{
   if(data.op==='ready'){clearTimeout(timer);resolve();return;}
   const p=waiting.get(data.id);if(!p)return;waiting.delete(data.id);clearTimeout(p.timer);
   messages.push({op:data.op,ms:performance.now()-p.began,ok:data.ok});
   data.ok?p.resolve(data):p.reject(Error(data.error));
  };
  worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message));for(const p of waiting.values()){clearTimeout(p.timer);p.reject(Error(e.message));}waiting.clear();};
 });
 const request=message=>new Promise((resolve,reject)=>{
  const id=++serial,timer=setTimeout(()=>{timeouts++;waiting.delete(id);reject(Error('kit worker timeout'));},KIT_RUNTIME.workerTimeoutMs);
  waiting.set(id,{resolve,reject,timer,began:performance.now()});worker.postMessage({...message,id});
 });
 await ready;
 const cacheEvents=[];
 const cache=await openWorkerKitCache(request,JSON.stringify({...signature,profile}),{profile,observe:row=>cacheEvents.push(row)});
 const packets=[],writes=[];
 try{
  await request({op:'init',data:{raw:payload.raw,variants:payload.variants,catalog:payload.catalog,cards}});
  const states=Object.fromEntries(payload.buildings.map(b=>[b.rec.index,{0:{state:'open'}}]));
  for(const lod of [0,1,2]){
   const cell='health:0,0:'+payload.buildings.map(b=>b.rec.index).join(','),key=kitCacheKey({...signature,profile,lod,cell,hour:lod<2?JSON.stringify(states):null});
   let packet=await cache.get(key);
   if(!packet){
    packet=await request({op:'lod'+lod,cell,profile,buildings:payload.buildings,hour:19.5,states});
    const writing=cache.put(key,packet);
    if(lod===0&&blockMainMs){const until=performance.now()+blockMainMs;while(performance.now()<until){/* deliberate main-thread stall; worker IDB must still finish */}}
    writes.push(await writing);
   }
   const bytes=[];const seen=new Set();
   const scan=v=>{if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(ArrayBuffer.isView(v)){bytes.push(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));return;}for(const x of Object.values(v))scan(x);};scan(packet.chunks);
   const joined=new Uint8Array(bytes.reduce((n,a)=>n+a.length,0));let at=0;for(const a of bytes){joined.set(a,at);at+=a.length;}
   const digest=await crypto.subtle.digest('SHA-256',joined);
   packets.push({lod,entries:packet.entries.length,bytes:joined.length,hash:[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')});
  }
  return {profile,code:KIT_RUNTIME.codeVersion,cache:{...cache.stats},workerTimeouts:timeouts,messages,packets,writes,
   cacheEvents,mainThreadBlockMs:blockMainMs,
   pass:timeouts===0&&cache.stats.errors===0&&writes.every(Boolean)&&packets.every(p=>p.entries===4&&p.bytes>0)};
 }finally{await cache.close();worker.terminate();for(const p of waiting.values())clearTimeout(p.timer);}
}
export async function browserKitHealth({out,profiles=['T1','T3'],world=false,modelRoot=root,blockMainMs=0}={}){
 const result={schema:'hp-xb2chfu-worker-cache/1',scope:world?'full game, native clocks, SwiftShader/lite':'native worker/cache, no world rendering',originPolicy:'one browser context and origin; real reload per profile',profiles:[],stages:[],pageErrors:[],consoleErrors:[],httpErrors:[],failed:[],pass:false};
 const environment=await healthEnvironment();
 if(environment.skip)return {...result,skip:environment.skip};
 const payload=Buffer.from(JSON.stringify(inputs())),optionalPaths=new Set(),consoleDetails=[];let browser,page;
 // Meshy models/audio and manifest-listed horizon blobs are external inputs,
 // not kit geometry/cache inputs. Keep
 // their absent URLs visible and exercise the game's existing procedural actors.
 // Missing shipped code, kit textures, malformed models and other HTTP errors
 // remain failures. modelRoot allows the CI input set to be reproduced locally.
 const server=http.createServer((req,res)=>{try{
  const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
  if(pathname==='/health.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><link rel="icon" href="data:,"><title>Kit worker/cache health</title>');return;}
  if(pathname==='/__health_input.json'){res.setHeader('Content-Type','application/json');res.end(payload);return;}
  let file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep))throw Error('path');
  const models=world&&/^\/assets(?:_lite)?\/.*\.glb$/i.test(pathname);
  if(models)file=path.resolve(modelRoot,'.'+pathname);
  if(world&&!fs.existsSync(file)&&pathname.startsWith('/assets/'))file=path.join(models?modelRoot:root,'assets_lite',pathname.slice(8));
  if(world&&!fs.existsSync(file)&&optionalHealthAsset(pathname))optionalPaths.add(pathname);
  const mime={'.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
  res.setHeader('Content-Type',mime[path.extname(file)]??'text/javascript');
  let data=fs.readFileSync(file);
  if(world&&pathname==='/js/gfx/kits/runtime.js')data=Buffer.from(data.toString()+'\nexport const xb2chHealthSession=()=>session;\n');
  res.end(data);
 }catch{res.writeHead(404).end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const save=()=>{if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'health.json'),JSON.stringify(result,null,2)+'\n');}};
 const began=performance.now(),worldDeadlineMs=780000;
 const stageLimits={renderer:120000,'start-ready':120000,streaming:60000,'six-renders':60000};let currentLoad;
 if(world)result.deadlines={totalMs:worldDeadlineMs,defaultStageMs:30000,...stageLimits};
 const stage=async(name,action)=>{
  const row={...currentLoad,name,startMs:performance.now()-began};result.stages.push(row);save();
  try{
   const remaining=worldDeadlineMs-(performance.now()-began);
   if(world&&remaining<=0)throw Error('health deadline: total world budget');
   const value=await (world?healthDeadline(action,Math.min(stageLimits[name]??30000,remaining),currentLoad.profile+'/'+currentLoad.load+'/'+name):action());row.ok=true;return value;
  }
  catch(error){row.ok=false;row.error=String(error);throw error;}
  finally{row.durationMs=performance.now()-began-row.startMs;save();}
 };
 try{
  browser=await environment.chromium.launch({executablePath:environment.chrome,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:384,height:216}});page=await context.newPage();
  if(world)await context.addInitScript(installHealthFrames);
  if(world)await context.addInitScript(()=>{
   // Native clocks/IDB/workers keep running while the CPU renderer is held.
   // Resume for actual post-stream renders; this is not a performance lane.
   const rows=[];let previous=performance.now();globalThis.__xb2chfuStalls=rows;
   setInterval(()=>{const now=performance.now();if(rows.length<20000)rows.push({start:previous,at:now,gapMs:now-previous});previous=now;},100);
   globalThis.__xb2chfuUploads=[];
   for(const method of ['texStorage2D','texSubImage2D','generateMipmap']){
    const original=WebGL2RenderingContext.prototype[method];
    WebGL2RenderingContext.prototype[method]=function(...args){const value=original.apply(this,args),error=this.getError();if(error)__xb2chfuUploads.push({method,error,at:performance.now()});return value;};
   }
  });
  page.on('pageerror',e=>result.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push(m.text());consoleDetails.push({text:m.text(),url:m.location().url});}});
  page.on('response',r=>{if(r.status()>=400)result.httpErrors.push({url:r.url(),status:r.status(),resourceType:r.request().resourceType()});});page.on('requestfailed',r=>result.failed.push({url:r.url(),error:r.failure()?.errorText,resourceType:r.resourceType()}));
  const origin='http://127.0.0.1:'+server.address().port;
  const snapshot=async()=>{
   await stage('renderer',()=>page.waitForFunction(()=>!!window.__hp?.renderer,null,{timeout:120000,polling:1000}));
   // Same explicit software-renderer substitution as the fixed-camera probe.
   // This lane checks streaming/cache correctness, never GPU MSAA/performance.
   await stage('renderer-policy',()=>page.evaluate(()=>{const rt=__hp.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}}));
   await stage('start-ready',()=>page.waitForFunction(()=>{
    const kits=window.__hp?.gfx?.kits;if(kits?.error||kits?.workerFallback)throw Error(kits.error||kits.workerFallback);
    return kits?.ready&&!document.getElementById('startBtn')?.classList.contains('loading');
   },null,{timeout:120000,polling:1000}));
   await stage('start-click',()=>page.evaluate(()=>{
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const solo=document.getElementById('mpSolo');(solo&&!solo.disabled&&!solo.classList.contains('hidden')?solo:document.getElementById('startBtn'))?.click();
   }));
   await stage('title-hidden',()=>page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:30000,polling:1000}));
   const target=await stage('target',()=>page.evaluate(async()=>{
    const {xb2chHealthSession}=await import('/js/gfx/kits/runtime.js'),runtime=xb2chHealthSession();
    const {WORLD_BOUNDS}=await import('/js/world.js'),{KIT_RENDER}=await import('/js/gfx/kits/render_consts.js');
    globalThis.__xb2chfuRuntime=runtime;
    // Persistence needs a working set that fits the unchanged LRU caps. A
    // dense C2 round trip can evict every packet before the repeat reaches it.
    // Use a deterministic, reachable neighbourhood; keep production geometry,
    // streaming, clocks and cache policy, and require a new post-Start LOD0 cell.
    const candidate=[...runtime.cells].filter(([key,list])=>key!==runtime.bootCell&&!runtime.loaded.has('lod0:'+key)&&
     list[0].rec.cx>WORLD_BOUNDS.minX+31&&list[0].rec.cx<WORLD_BOUNDS.maxX-31&&list[0].rec.cz>WORLD_BOUNDS.minZ+31&&list[0].rec.cz<WORLD_BOUNDS.maxZ-31)
     .map(([cell,entries])=>{
      const rec=entries[0].rec;let neighbours=0;
      for(const e of runtime.records.values())if(Math.hypot(e.rec.cx-rec.cx,e.rec.cz-rec.cz)<=runtime.radius[1]+KIT_RENDER.cellM)neighbours++;
      return {cell,entries,rec,neighbours};
     }).sort((a,b)=>a.neighbours-b.neighbours||a.entries.length-b.entries.length||a.cell.localeCompare(b.cell))[0];
    if(!candidate)throw Error('health needs an unstreamed cell beyond the Start cell');
    const {cell,entries,rec,neighbours}=candidate;
    __xb2chfuFrames.hold();
    __hp.teleport(rec.cx,rec.cz,.9,0,.1);__hp.pinQuality(true);
    __hp.world.updateFarHide(rec.cx,rec.cz);
    return {cell,position:[rec.cx,rec.cz],bootCell:runtime.bootCell,cellBuildings:entries.length,neighbourBuildings:neighbours};
   }));
   await stage('streaming',()=>page.waitForFunction(cell=>{
    const s=globalThis.__xb2chfuRuntime;if(s.error||s.workerFallback)throw Error(s.error||s.workerFallback);
    return s.loaded.has('lod0:'+cell);
   },target.cell,{timeout:60000,polling:1000}));
   // Observe real post-Start world renders, then require completed writes. Merely
   // seeing Start ready (or a queued LOD0 upload) does not prove cache reuse.
   const renderedFrames=await stage('six-renders',()=>page.evaluate(renderHealthFrames));
   return stage('snapshot',()=>page.evaluate(async ({target,renderedFrames})=>{
    const {xb2chHealthSession}=await import('/js/gfx/kits/runtime.js'),runtime=xb2chHealthSession(),s=__hp.gfx.kits;
    const events=(runtime.cacheEvents??[]).map(row=>{
     if(row.phase==='start')return row;
     const gaps=__xb2chfuStalls.filter(g=>g.at>=row.start&&g.start<=row.at);
     return {...row,longestMainThreadGapMs:Math.max(0,...gaps.map(g=>g.gapMs))};
    });
    const loaded=[...runtime.loaded].map(([id,c])=>({id,lod:c.lod,indices:c.indices}));
    const predicates={ready:s.ready,titleHidden:document.getElementById('titleScreen').classList.contains('hidden'),sixRenders:renderedFrames===6,lod0:s.cells.lod0>=1,targetResident:runtime.loaded.has('lod0:'+target.cell),beyondBoot:target.cell!==runtime.bootCell,noRuntimeError:!s.error,noWorkerFallback:!s.workerFallback,noWorkerTimeout:s.worker?.timeouts===0,noCacheError:s.cache.errors===0,noUploadError:__xb2chfuUploads.length===0};
    return {profile:s.profile,renderer:{tier:__hp.tier,gpu:__hp.gpu},titleHidden:document.getElementById('titleScreen').classList.contains('hidden'),
     cells:s.cells,loaded,traversal:target,renderedFrames,boxOverrides:{msaa:0,framesHeldWhileStreaming:true,framesHeldAtBootReady:true,framesHeldAfterRenders:__xb2chfuFrames.held},ready:s.ready,error:s.error,worker:s.worker,workerFallback:s.workerFallback,workerTimeouts:s.worker?.timeouts??0,
     cache:s.cache,cacheEvents:events,stalls:__xb2chfuStalls,uploadErrors:__xb2chfuUploads,
     predicates,pass:Object.values(predicates).every(Boolean)};
   },{target,renderedFrames}));
  };
  for(const profile of profiles){
   const url=world?origin+'/index.html?qa=1&quality=lite&qaTier='+profile.slice(1)+'&qaProfile='+profile+'&gfx2=kits&server=off&aq=0&labels=0&time=19:30&timefreeze=1&traffic=off':origin+'/health.html?gfx2=kits';
   currentLoad={profile,load:'cold'};
   await stage('navigate',()=>page.goto(url,{waitUntil:'domcontentloaded',timeout:300000}));const first=world?await snapshot():await page.evaluate(loadProfile,{profile,blockMainMs});
   const row={profile,first};result.profiles.push(row);save();
   currentLoad={profile,load:'reload'};
   await stage('reload',()=>page.reload({waitUntil:'domcontentloaded',timeout:300000}));const second=world?await snapshot():await page.evaluate(loadProfile,{profile,blockMainMs});
   const exact=world?null:JSON.stringify(first.packets)===JSON.stringify(second.packets);
   Object.assign(row,{second,packetsExact:exact,pass:first.pass&&second.pass&&second.cache.hits>0&&(world||first.cache.misses===3&&exact)});save();
  }
  // Reload cancels in-flight optional fetches. Keep their full URLs in failed,
  // while requiring no completed HTTP error and no non-aborted request failure.
  Object.assign(result,classifyHealthErrors({...result,consoleDetails},optionalPaths));
  result.predicates={profiles:result.profiles.every(p=>p.pass),...Object.fromEntries(['pageErrors','unexpectedConsoleErrors','unexpectedHttpErrors','resourceFailures'].map(k=>[k,result[k].length===0]))};
  result.pass=Object.values(result.predicates).every(Boolean);
 }catch(error){
  result.error=String(error.stack||error);
  if(world&&page&&!page.isClosed())try{
   result.failureSnapshot=await healthDeadline(()=>page.evaluate(async()=>{
    const {xb2chHealthSession}=await import('/js/gfx/kits/runtime.js');
    return {kits:window.__hp?.gfx?.kits,cacheEvents:xb2chHealthSession()?.cacheEvents,stalls:globalThis.__xb2chfuStalls,uploadErrors:globalThis.__xb2chfuUploads};
   }),5000,'failure snapshot');
  }catch(snapshotError){result.snapshotError=String(snapshotError);}
 }
 finally{
  Object.assign(result,classifyHealthErrors({...result,consoleDetails},optionalPaths));
  await browser?.close();await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});result.durationMs=performance.now()-began;save();
 }
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),out=args.includes('--out')?args[args.indexOf('--out')+1]:'/work/evidence/xb2chfu/worker-cache';
 const modelRoot=args.includes('--model-root')?path.resolve(args[args.indexOf('--model-root')+1]):root;
 const result=await browserKitHealth({out,world:args.includes('--world'),modelRoot});console.log(JSON.stringify(result));if(!result.pass&&!result.skip)process.exitCode=1;
}
