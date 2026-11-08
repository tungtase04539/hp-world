// Real module-worker + IndexedDB protocol, across page reloads at ONE origin.
// The default isolates worker/cache correctness; --world also streams a street.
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
export async function healthEnvironment({chrome=process.env.CHROME_PATH??'/usr/bin/chromium',playwright=process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs'}={}){
 try{fs.accessSync(chrome,fs.constants.X_OK);}catch{return {available:false,reason:'ENV: CPU Chromium unavailable: '+chrome};}
 const location=playwright.startsWith('file:')?fileURLToPath(playwright):playwright;
 if(!fs.existsSync(location))return {available:false,reason:'ENV: playwright-core unavailable: '+playwright};
 try{return {available:true,chrome,chromium:(await import(playwright)).chromium};}
 catch(error){if(['ERR_MODULE_NOT_FOUND','ENOENT','EACCES'].includes(error.code))return {available:false,reason:'ENV: playwright-core unavailable: '+error.message};throw error;}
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
async function loadProfile(profile){
 const {openKitCache,kitCacheKey}=await import('/js/gfx/kits/cache.js');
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
 const cache=await openKitCache(JSON.stringify({...signature,profile}),indexedDB,{profile});
 const packets=[],writes=[];
 try{
  await ready;await request({op:'init',data:{raw:payload.raw,variants:payload.variants,catalog:payload.catalog,cards}});
  const states=Object.fromEntries(payload.buildings.map(b=>[b.rec.index,{0:{state:'open'}}]));
  for(const lod of [0,1,2]){
   const cell='health:0,0:'+payload.buildings.map(b=>b.rec.index).join(','),key=kitCacheKey({...signature,profile,lod,cell,hour:lod<2?JSON.stringify(states):null});
   let packet=await cache.get(key);
   if(!packet){packet=await request({op:'lod'+lod,cell,profile,buildings:payload.buildings,hour:19.5,states});writes.push(await cache.put(key,packet));}
   const bytes=[];const seen=new Set();
   const scan=v=>{if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(ArrayBuffer.isView(v)){bytes.push(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));return;}for(const x of Object.values(v))scan(x);};scan(packet.chunks);
   const joined=new Uint8Array(bytes.reduce((n,a)=>n+a.length,0));let at=0;for(const a of bytes){joined.set(a,at);at+=a.length;}
   const digest=await crypto.subtle.digest('SHA-256',joined);
   packets.push({lod,entries:packet.entries.length,bytes:joined.length,hash:[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')});
  }
  return {profile,code:KIT_RUNTIME.codeVersion,cache:{...cache.stats},workerTimeouts:timeouts,messages,packets,writes,
   pass:timeouts===0&&cache.stats.errors===0&&writes.every(Boolean)&&packets.every(p=>p.entries===4&&p.bytes>0)};
 }finally{worker.terminate();cache.close();for(const p of waiting.values())clearTimeout(p.timer);}
}
export async function browserKitHealth({out,profiles=['T1','T3'],world=false}={}){
 const environment=await healthEnvironment();
 if(!environment.available)return {pass:false,skipped:true,environment:environment.reason};
 const result={schema:'hp-xb2chfu-worker-cache/1',scope:world?'full game, native clocks, SwiftShader/lite':'native worker/cache, no world rendering',originPolicy:'one browser context and origin; real reload per profile',profiles:[],pageErrors:[],consoleErrors:[],httpErrors:[],failed:[],pass:false};
 const payload=Buffer.from(JSON.stringify(inputs()));let browser;
 const server=http.createServer((req,res)=>{try{
  const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
  if(pathname==='/health.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><link rel="icon" href="data:,"><title>Kit worker/cache health</title>');return;}
  if(pathname==='/__health_input.json'){res.setHeader('Content-Type','application/json');res.end(payload);return;}
  let file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep))throw Error('path');
  if(world&&!fs.existsSync(file)&&pathname.startsWith('/assets/'))file=path.join(root,'assets_lite',pathname.slice(8));
  const mime={'.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
  res.setHeader('Content-Type',mime[path.extname(file)]??'text/javascript');
  let source=fs.readFileSync(file);
  if(world&&pathname==='/js/gfx/kits/runtime.js')source=Buffer.concat([source,Buffer.from('\nexport const xb2chHealthSession=()=>session;\n')]);
  res.end(source);
 }catch{res.writeHead(404).end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const save=()=>{if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'health.json'),JSON.stringify(result,null,2)+'\n');}};
 try{
  browser=await environment.chromium.launch({executablePath:environment.chrome,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:384,height:216}}),page=await context.newPage();
  if(world)await context.addInitScript(()=>{
   const rows=[];let previous=performance.now();globalThis.__xb2chfuStalls=rows;
   setInterval(()=>{const now=performance.now();if(now-previous>1000)rows.push({at:now,gapMs:now-previous});previous=now;},100);
   globalThis.__xb2chfuUploads=[];
   const prototype=WebGL2RenderingContext.prototype;
   for(const method of ['texStorage2D','texSubImage2D','generateMipmap']){
    const original=prototype[method];prototype[method]=function(...args){
     const value=original.apply(this,args),error=this.getError();
     if(error)__xb2chfuUploads.push({method,error,at:performance.now()});
     return value;
    };
   }
  });
  page.on('pageerror',e=>result.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')result.consoleErrors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)result.httpErrors.push({url:r.url(),status:r.status()});});page.on('requestfailed',r=>result.failed.push({url:r.url(),error:r.failure()?.errorText}));
  const origin='http://127.0.0.1:'+server.address().port;
  const snapshot=async()=>{
   await page.waitForFunction(()=>window.__hp?.gfx?.kits?.ready&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000,polling:1000});
   const start=await page.evaluate(async()=>{
    const state=(await import('/js/gfx/kits/runtime.js')).xb2chHealthSession();
    globalThis.__xb2chHealthState=state;
    return {at:performance.now(),cells:__hp.gfx.kits.cells,cache:structuredClone(__hp.gfx.kits.cache),
     resident:[...state.loaded.values()].filter(cell=>cell.lod===0).map(cell=>({cell:cell.packet.cell,buildings:[...cell.indices]}))};
   });
   await page.evaluate(()=>{
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const solo=document.getElementById('mpSolo');
    (solo&&!solo.disabled&&!solo.classList.contains('hidden')?solo:document.getElementById('startBtn'))?.click();
   });
   await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000,polling:1000});
   await page.evaluate(()=>__hp.teleport(0,202,.9,0,8));
   await page.waitForFunction(start=>{
    const s=globalThis.__xb2chHealthState;
    return s.error||[...s.loaded.values()].some(cell=>cell.lod===0&&cell.indices.some(index=>!start.resident.find(before=>before.cell===cell.packet.cell)?.buildings.includes(index)));
   },start,{timeout:900000,polling:1000});
   return page.evaluate(async start=>{
    const state=(await import('/js/gfx/kits/runtime.js')).xb2chHealthSession(),s=__hp.gfx.kits;
    const resident=[...state.loaded.values()].filter(cell=>cell.lod===0).map(cell=>({cell:cell.packet.cell,buildings:cell.indices}));
    const streamed=resident.filter(cell=>cell.buildings.some(index=>!start.resident.find(before=>before.cell===cell.cell)?.buildings.includes(index)));
    return {profile:s.profile,renderer:{tier:__hp.tier,gpu:__hp.gpu},start,at:performance.now(),
     traversal:{target:[0,202],bootCell:s.bootCell,resident,streamed},signFace:s.signFace,
     ready:s.ready,error:s.error,worker:s.worker,workerFallback:s.workerFallback,workerTimeouts:s.worker?.timeouts??0,
     cache:s.cache,stalls:__xb2chfuStalls,uploadErrors:__xb2chfuUploads,
     pass:streamed.length>0&&s.ready&&!s.error&&!s.workerFallback&&s.worker?.timeouts===0&&s.cache.errors===0&&__xb2chfuUploads.length===0};
   },start);
  };
  for(const profile of profiles){
   const row={profile,pass:false};result.profiles.push(row);save();
   const url=world?origin+'/index.html?qa=1&quality=lite&qaTier='+profile.slice(1)+'&qaProfile='+profile+'&gfx2=kits&server=off&aq=0&labels=0&time=19:30&timefreeze=1&traffic=off':origin+'/health.html?gfx2=kits';
   await page.goto(url);const first=row.first=world?await snapshot():await page.evaluate(loadProfile,profile);save();
   await page.reload();const second=row.second=world?await snapshot():await page.evaluate(loadProfile,profile);
   const exact=world?null:JSON.stringify(first.packets)===JSON.stringify(second.packets);
   Object.assign(row,{packetsExact:exact,pass:first.pass&&second.pass&&second.cache.hits>0&&(world||first.cache.misses===3&&exact)});save();
  }
  result.resourceFailures=result.failed.filter(r=>r.error!=='net::ERR_ABORTED');
  result.pass=result.profiles.every(p=>p.pass)&&['pageErrors','consoleErrors','httpErrors','resourceFailures'].every(k=>result[k].length===0);
 }catch(error){result.error=String(error.stack||error);}
 finally{await browser?.close();await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});save();}
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),out=args.includes('--out')?args[args.indexOf('--out')+1]:'/work/evidence/xb2chfu/worker-cache';
 const result=await browserKitHealth({out,world:args.includes('--world')});console.log(JSON.stringify(result));if(!result.pass&&!result.skipped)process.exitCode=1;
}
