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

export function isExternalAsset(pathname){
 return /^\/assets(?:_lite)?\/.*\.glb$/i.test(pathname)||/^\/assets(?:_lite)?\/audio\/.*\.(?:ogg|mp3|wav)$/i.test(pathname);
}

// Conservative per-operation limits; the tests sum every occurrence, including
// both real loads of both profiles, before adding the CI file margin.
export const XB2C_HEALTH_PHASES=Object.freeze([
 'launch','goto','renderer','kits_ready','start_click','title_hidden',
 'teleport','lod0_cell','post_frames','snapshot','reload','profile_close','close'
]);
export const XB2C_HEALTH_BUDGET_MS=Object.freeze({
 launch:10_000,goto:5_000,renderer:60_000,kits_ready:240_000,
 start_click:5_000,title_hidden:10_000,teleport:5_000,lod0_cell:5_000,
 post_frames:15_000,snapshot:10_000,reload:5_000,profile_close:5_000,close:10_000
});
// Keep the public phase -> milliseconds shape. Its readiness value is the
// maximum; T1 needs a smaller allowance than T3's world shader warm-up.
export function healthPhaseDeadlineMs(phase,profile){
 return phase==='kits_ready'&&profile==='T1'?150_000:XB2C_HEALTH_BUDGET_MS[phase];
}
const phaseTimeout=(phase,ms)=>Error('xb2c_phase_timeout:'+phase+':'+ms);

export function formatHealthPhases(result){
 const line=(profile,load,phase,ms,deadline,ok)=>[
  String(profile??'-').padEnd(8),String(load??'-').padEnd(8),String(phase).padEnd(17),
  String(ms).padStart(11),String(deadline).padStart(13),String(ok).padStart(7)
 ].join('');
 return ['XB2C HEALTH PHASES',line('PROFILE','LOAD','PHASE','MS','DEADLINE_MS','OK'),
  ...result.phases.map(r=>line(r.profile,r.load,r.phase,r.ms.toFixed(1),r.deadlineMs,r.ok)),
  line(null,null,'total',result.totalMs.toFixed(1),result.budgetMs,result.pass)
 ].join('\n');
}

// This is the original neighbourhood ordering with redundant distance work
// removed. The grid only excludes points farther away than the search radius;
// the final Math.hypot predicate and all deterministic tie breaks stay exact.
export function selectHealthTraversal(runtime,bounds,cellM){
 const radius=runtime.radius[1]+cellM,buckets=new Map();
 for(const e of runtime.records.values()){
  const rec=e.rec,key=Math.floor(rec.cx/radius)+','+Math.floor(rec.cz/radius);
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(rec);
 }
 return [...runtime.cells].filter(([key,list])=>key!==runtime.bootCell&&!runtime.loaded.has('lod0:'+key)&&
  list[0].rec.cx>bounds.minX+31&&list[0].rec.cx<bounds.maxX-31&&list[0].rec.cz>bounds.minZ+31&&list[0].rec.cz<bounds.maxZ-31)
  .map(([cell,entries])=>{
   const rec=entries[0].rec,bx=Math.floor(rec.cx/radius),bz=Math.floor(rec.cz/radius);let neighbours=0;
   for(let x=bx-1;x<=bx+1;x++)for(let z=bz-1;z<=bz+1;z++)
    for(const other of buckets.get(x+','+z)??[])if(Math.hypot(other.cx-rec.cx,other.cz-rec.cz)<=radius)neighbours++;
   return {cell,entries,rec,neighbours};
  }).sort((a,b)=>a.neighbours-b.neighbours||a.entries.length-b.entries.length||a.cell.localeCompare(b.cell))[0];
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
export async function browserKitHealth({out,profiles=['T1','T3'],world=false,modelRoot=root,blockMainMs=0,budgetMs=840_000,environment:injectedEnvironment,testHooks}={}){
 const began=performance.now();
 const result={schema:'hp-xb2chfu-worker-cache/1',scope:world?'full game, native clocks, SwiftShader/lite':'native worker/cache, no world rendering',originPolicy:world?'one origin; separate context per profile with a real same-context reload':'one browser context and origin; real reload per profile',profiles:[],pageErrors:[],consoleErrors:[],httpErrors:[],failed:[],phases:[],totalMs:0,budgetMs,pass:false};
 let environment=injectedEnvironment;
 const save=()=>{result.totalMs=performance.now()-began;if(out&&!result.skip){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'health.json'),JSON.stringify(result,null,2)+'\n');}};
 const deadlineFor=(phase,profile)=>Math.min(healthPhaseDeadlineMs(phase,profile),
  !testHooks?.deadlinePhase||testHooks.deadlinePhase===phase?testHooks?.deadlineMs??Infinity:Infinity);
 const phase=async(id,meta,operation)=>{
  const start=performance.now(),deadlineMs=deadlineFor(id,meta?.profile),row={profile:meta?.profile??null,load:meta?.load??null,phase:id,ms:0,deadlineMs,ok:false};
  result.phases.push(row);let timer;
  try{
   // Reserve teardown as well, so an exhausted run can still close Chromium.
   const remaining=budgetMs-(start-began)-(id==='close'?0:deadlineFor('close'));
   if(remaining<deadlineMs)throw Error('xb2c_budget_exhausted:'+id);
   const value=await Promise.race([
    Promise.resolve().then(()=>testHooks?.stallPhase===id&&id!=='post_frames'?new Promise(()=>{}):operation(deadlineMs)),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(phaseTimeout(id,deadlineMs)),deadlineMs);})
   ]);
   row.ok=true;return value;
  }catch(error){if(error.name==='TimeoutError')throw phaseTimeout(id,deadlineMs);throw error;}
  finally{clearTimeout(timer);row.ms=performance.now()-start;save();}
 };
 let payload,browser,page,context;const optionalPaths=new Set(),consoleDetails=[];
 // Meshy models/audio are external inputs, not kit geometry/cache inputs. Keep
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
  if(world&&!fs.existsSync(file)&&isExternalAsset(pathname))optionalPaths.add(pathname);
  const mime={'.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
  res.setHeader('Content-Type',mime[path.extname(file)]??'text/javascript');
  let data=fs.readFileSync(file);
  // __hp is published after world/actor construction. Observe the same real
  // renderer at construction so that work belongs to kits_ready, not renderer.
  if(world&&pathname==='/js/main.js'){
   const source=data.toString(),constructor=/const renderer = new THREE\.WebGLRenderer\(\{[\s\S]*?\n\}\);/;
   if(!constructor.test(source))throw Error('health renderer hook missing');
   data=Buffer.from(source.replace(constructor,'$&\nglobalThis.__xb2chfuRenderer=renderer;'));
  }
  if(world&&pathname==='/js/gfx/kits/runtime.js')data=Buffer.from(data.toString()+'\nexport const xb2chHealthSession=()=>session;\n');
  res.end(data);
 }catch{res.writeHead(404).end();}});

 const preparePage=async()=>{
   context=await browser.newContext({serviceWorkers:'block',viewport:{width:384,height:216}});page=await context.newPage();
  if(world)await context.addInitScript(({holdTitleFrames,earlyMSAA})=>{
   // Native clocks/IDB/workers keep running while the CPU renderer is held.
   // Resume for actual post-stream renders; this is not a performance lane.
   // Apply the existing software-only MSAA=0 substitution as soon as the
   // renderer is exposed, before an unnecessary multisampled title render.
   if(earlyMSAA)Object.defineProperty(globalThis,'__hp',{configurable:true,set(value){
    const rt=value?.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}
    Object.defineProperty(globalThis,'__hp',{value,writable:true,enumerable:true,configurable:true});
   }});
   const nativeRAF=requestAnimationFrame.bind(globalThis),nativeCancel=cancelAnimationFrame.bind(globalThis),frames=new Map();
   let held=false,serial=0,booting=holdTitleFrames;
   const schedule=row=>{row.native=null;if(held||booting&&row.callback.name==='animate')return;row.native=nativeRAF(at=>{row.native=null;if(held||booting&&row.callback.name==='animate')return;frames.delete(row.id);row.callback(at);});};
   globalThis.requestAnimationFrame=callback=>{const row={id:++serial,callback};frames.set(row.id,row);schedule(row);return row.id;};
   globalThis.cancelAnimationFrame=id=>{const row=frames.get(id);if(row?.native!==null)nativeCancel(row?.native);frames.delete(id);};
   globalThis.__xb2chfuFrames={hold(){held=true;},resume(){held=false;booting=false;for(const row of frames.values())if(row.native===null)schedule(row);}};
   const rows=[];let previous=performance.now();globalThis.__xb2chfuStalls=rows;
   setInterval(()=>{const now=performance.now();if(rows.length<20000)rows.push({start:previous,at:now,gapMs:now-previous});previous=now;},100);
   globalThis.__xb2chfuUploads=[];
   for(const method of ['texStorage2D','texSubImage2D','generateMipmap']){
    const original=WebGL2RenderingContext.prototype[method];
    WebGL2RenderingContext.prototype[method]=function(...args){const value=original.apply(this,args),error=this.getError();if(error)__xb2chfuUploads.push({method,error,at:performance.now()});return value;};
   }
  },{holdTitleFrames:testHooks?.holdTitleFrames!==false,earlyMSAA:testHooks?.earlyMSAA!==false});
  if(world)await context.addInitScript({content:'globalThis.__xb2chfuSelectTraversal='+selectHealthTraversal.toString()+';'});
  page.on('pageerror',e=>result.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error'){result.consoleErrors.push(m.text());consoleDetails.push({text:m.text(),url:m.location().url});}});
  page.on('response',r=>{if(r.status()>=400)result.httpErrors.push({url:r.url(),status:r.status(),resourceType:r.request().resourceType()});});page.on('requestfailed',r=>result.failed.push({url:r.url(),error:r.failure()?.errorText,resourceType:r.resourceType()}));
 };
 let current=null;
 try{
  await phase('launch',null,async deadlineMs=>{
   environment??=await healthEnvironment();
   if(environment.skip){result.skip=environment.skip;return;}
   if(!world)payload=Buffer.from(JSON.stringify(inputs()));
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
   browser=await environment.chromium.launch({executablePath:environment.chrome,timeout:deadlineMs,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  });
  if(result.skip)return result;
  const origin='http://127.0.0.1:'+server.address().port;
  const snapshot=async meta=>{
   await phase('renderer',meta,async deadlineMs=>{
    await page.waitForFunction(()=>!!(window.__xb2chfuRenderer??window.__hp?.renderer),null,{timeout:deadlineMs,polling:100});
    // Existing CPU-only MSAA substitution, identical to the fixed-camera probe.
    await page.evaluate(async()=>{
     const {xb2chHealthSession}=await import('/js/gfx/kits/runtime.js');globalThis.__xb2chfuSession=xb2chHealthSession;
     const rt=window.__hp?.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}
    });
   });
   await phase('kits_ready',meta,deadlineMs=>page.waitForFunction(()=>{
    if(!window.__hp?.gfx?.kits?.ready||document.getElementById('startBtn')?.classList.contains('loading'))return false;
    // Start publishes four buildings, then drain immediately expands that same
    // cell. Join this startup work here; otherwise it owns the worker while a
    // different post-Start cell is measured by the short traversal phase.
    const runtime=globalThis.__xb2chfuSession(),boot=runtime.loaded.get('lod0:'+runtime.bootCell);
    return boot?.indices.length===runtime.cells.get(runtime.bootCell)?.length;
   },null,{timeout:deadlineMs,polling:100}));
   await phase('start_click',meta,()=>page.evaluate(()=>{
    // Do not render the title world repeatedly while entering solo and choosing
    // the traversal. Native timers, workers, IDB and CSS animations still run.
    __xb2chfuFrames.hold();
    const male=document.querySelector('#appearanceChoice button[data-gender="male"]');
    if(male?.getAttribute('aria-pressed')!=='true')male?.click();
    const solo=document.getElementById('mpSolo');(solo&&!solo.disabled&&!solo.classList.contains('hidden')?solo:document.getElementById('startBtn'))?.click();
   }));
   await phase('title_hidden',meta,deadlineMs=>page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:deadlineMs,polling:100}));
   const target=await phase('teleport',meta,()=>page.evaluate(async()=>{
    const {xb2chHealthSession}=await import('/js/gfx/kits/runtime.js'),runtime=xb2chHealthSession();
    const {WORLD_BOUNDS}=await import('/js/world.js'),{KIT_RENDER}=await import('/js/gfx/kits/render_consts.js');
    globalThis.__xb2chfuRuntime=runtime;
    // Persistence needs a working set that fits the unchanged LRU caps. A
    // dense C2 round trip can evict every packet before the repeat reaches it.
    // Use a deterministic, reachable neighbourhood; keep production geometry,
    // streaming, clocks and cache policy, and require a new post-Start LOD0 cell.
    const candidate=__xb2chfuSelectTraversal(runtime,WORLD_BOUNDS,KIT_RENDER.cellM);
    if(!candidate)throw Error('health needs an unstreamed cell beyond the Start cell');
    const {cell,entries,rec,neighbours}=candidate;
    __xb2chfuFrames.hold();
    __hp.teleport(rec.cx,rec.cz,.9,0,.1);__hp.pinQuality(true);
    __hp.world.updateFarHide(rec.cx,rec.cz);
    return {cell,position:[rec.cx,rec.cz],bootCell:runtime.bootCell,cellBuildings:entries.length,neighbourBuildings:neighbours};
   }));
   await phase('lod0_cell',meta,deadlineMs=>page.waitForFunction(cell=>{
    // animate is held in this CPU lane. Keep the production rescan/fade tick
    // alive, including when teleport's first tick fell inside its scan interval.
    const {x,z}=__hp.pState.pos;__hp.world.updateFarHide(x,z);
    return globalThis.__xb2chfuRuntime.loaded.has('lod0:'+cell);
   },target.cell,{timeout:deadlineMs,polling:100}));
   // Observe all six real world renders. The page has its own watchdog as well
   // as the host phase timer, and restores the hook on either outcome.
   await phase('post_frames',meta,deadlineMs=>page.evaluate(({deadlineMs,stall})=>new Promise((resolve,reject)=>{
    const scene=__hp.scene,previous=scene.onAfterRender;let frames=0;
    const finish=error=>{scene.onAfterRender=previous;clearTimeout(timer);__xb2chfuFrames.hold();error?reject(error):resolve();};
    const timer=setTimeout(()=>finish(Error('xb2c_phase_timeout:post_frames:'+deadlineMs)),deadlineMs);
    scene.onAfterRender=function(...args){previous?.apply(this,args);if(++frames>=6)finish();};
    if(!stall)__xb2chfuFrames.resume();
   }),{deadlineMs,stall:testHooks?.stallPhase==='post_frames'}));
   return phase('snapshot',meta,()=>page.evaluate(async target=>{
    const {xb2chHealthSession}=await import('/js/gfx/kits/runtime.js'),runtime=xb2chHealthSession(),s=__hp.gfx.kits;
    const events=(runtime.cacheEvents??[]).map(row=>{
     if(row.phase==='start')return row;
     const gaps=__xb2chfuStalls.filter(g=>g.at>=row.start&&g.start<=row.at);
     return {...row,longestMainThreadGapMs:Math.max(0,...gaps.map(g=>g.gapMs))};
    });
    const loaded=[...runtime.loaded].map(([id,c])=>({id,lod:c.lod,indices:c.indices}));
    return {profile:s.profile,renderer:{tier:__hp.tier,gpu:__hp.gpu},titleHidden:document.getElementById('titleScreen').classList.contains('hidden'),
     cells:s.cells,loaded,traversal:target,boxOverrides:{msaa:0,framesHeldWhileStreaming:true,titleFramesHeld:true,framesHeldAfterObservation:true},ready:s.ready,error:s.error,worker:s.worker,workerFallback:s.workerFallback,workerTimeouts:s.worker?.timeouts??0,
     cache:s.cache,cacheEvents:events,stalls:__xb2chfuStalls,uploadErrors:__xb2chfuUploads,
     pass:s.ready&&s.cells.lod0>=1&&runtime.loaded.has('lod0:'+target.cell)&&target.cell!==runtime.bootCell&&!s.error&&!s.workerFallback&&s.worker?.timeouts===0&&s.cache.errors===0&&__xb2chfuUploads.length===0};
   },target));
  };
  for(const profile of profiles){
   const url=world?origin+'/index.html?qa=1&quality=lite&qaTier='+profile.slice(1)+'&qaProfile='+profile+'&gfx2=kits&server=off&aq=0&labels=0&time=19:30&timefreeze=1&traffic=off':origin+'/health.html?gfx2=kits';
   current={profile,load:'first'};
   await phase('goto',current,async deadlineMs=>{if(world||!page)await preparePage();await page.goto(url,{waitUntil:'domcontentloaded',timeout:deadlineMs});});
   const first=world?await snapshot(current):await phase('snapshot',current,()=>page.evaluate(loadProfile,{profile,blockMainMs}));
   const row={profile,first};result.profiles.push(row);save();
   current={profile,load:'second'};
   await phase('reload',current,deadlineMs=>page.reload({waitUntil:'domcontentloaded',timeout:deadlineMs}));
   const second=world?await snapshot(current):await phase('snapshot',current,()=>page.evaluate(loadProfile,{profile,blockMainMs}));
   const exact=world?null:JSON.stringify(first.packets)===JSON.stringify(second.packets);
   Object.assign(row,{second,packetsExact:exact,pass:first.pass&&second.pass&&second.cache.hits>0&&(world||first.cache.misses===3&&exact)});save();
   if(world){await phase('profile_close',{profile,load:null},()=>context.close());context=null;}
  }
  // Reload cancels in-flight optional fetches. Keep their full URLs in failed,
  // while requiring no completed HTTP error and no non-aborted request failure.
  result.resourceFailures=result.failed.filter(row=>row.error!=='net::ERR_ABORTED');
  result.optionalAssetErrors=result.httpErrors.filter(row=>row.status===404&&optionalPaths.has(new URL(row.url).pathname));
  const optionalURLs=new Set(result.optionalAssetErrors.map(row=>row.url));
  result.unexpectedHttpErrors=result.httpErrors.filter(row=>!result.optionalAssetErrors.includes(row));
  const optionalConsole=row=>optionalURLs.has(row.url)||/^asset load assets(?:_lite)?\/[^:]+: bỏ cuộc/.test(row.text)&&[...optionalPaths].some(p=>row.text.includes(p.slice(1)));
  result.optionalConsoleErrors=consoleDetails.filter(optionalConsole);
  result.unexpectedConsoleErrors=consoleDetails.filter(row=>!optionalConsole(row));
  result.pass=result.profiles.every(p=>p.pass)&&['pageErrors','unexpectedConsoleErrors','unexpectedHttpErrors','resourceFailures'].every(k=>result[k].length===0);
 }catch(error){
  result.error=String(error.stack||error);
  if(world&&page&&!page.isClosed())try{
   result.failureSnapshot=await phase('snapshot',current,()=>page.evaluate(async()=>{
    const {xb2chHealthSession}=await import('/js/gfx/kits/runtime.js');
    return {kits:window.__hp?.gfx?.kits,cacheEvents:xb2chHealthSession()?.cacheEvents,stalls:globalThis.__xb2chfuStalls,uploadErrors:globalThis.__xb2chfuUploads,
     titleClass:document.getElementById('titleScreen')?.className,startClass:document.getElementById('startBtn')?.className};
   }));
  }catch(snapshotError){result.snapshotError=String(snapshotError);}
 }finally{
  if(browser||server.listening)try{
   await phase('close',null,async()=>{await browser?.close();await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});});
  }catch(error){result.pass=false;result.error??=String(error.stack||error);server.closeAllConnections();server.close();}
  save();
 }
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),out=args.includes('--out')?args[args.indexOf('--out')+1]:'/work/evidence/xb2chfu/worker-cache';
 const modelRoot=args.includes('--model-root')?path.resolve(args[args.indexOf('--model-root')+1]):root;
 const result=await browserKitHealth({out,world:args.includes('--world'),modelRoot});
 console.error(formatHealthPhases(result));console.log(JSON.stringify(result));if(!result.pass&&!result.skip)process.exitCode=1;
}
