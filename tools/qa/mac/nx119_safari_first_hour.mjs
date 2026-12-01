#!/usr/bin/env node
// NX119: native Safari only. Importing the verdict never starts host work.
import {pathToFileURL} from 'node:url';

const BASE_SHA = '6156f82476de218774a3a04bb98bed17aa4e4237';
const STEP_IDS = Object.freeze(['origin','ch0','accept-job','eat','rest']);
const APP_IDS = Object.freeze(['jobs4','shop4','fleet','house','so','album','rep','origin','npc-contacts']);
const QUERY = '?qa=1&gfx2=core&qaTier=1&qaProfile=T1&quality=lite&v2=1&server=off&time=10:00&timefreeze=1&weather=clear';
const MiB = 1024 * 1024;

/** Deliberately accepts the published minimal DTO. Capture-only gates are
 * additional evidence, never replacements for all fourteen successful rows. */
export function evaluateFirstHour(result) {
  const reasons = [];
  if (!result || typeof result !== 'object' || Array.isArray(result)) return {ok:false,reasons:['result must be an object']};
  if (result.complete !== true) reasons.push('complete must be true');
  for (const [key,ids] of [['steps',STEP_IDS],['apps',APP_IDS]]) {
    const rows = result[key];
    if (!Array.isArray(rows)) { reasons.push(`${key} must be an array`); continue; }
    if (rows.length !== ids.length) reasons.push(`${key} must contain exactly ${ids.length} rows`);
    const seen = new Set();
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) { reasons.push(`${key}: invalid row`); continue; }
      if (!ids.includes(row.id)) reasons.push(`${key}: unknown id ${String(row.id)}`);
      if (seen.has(row.id)) reasons.push(`${key}: duplicate id ${String(row.id)}`);
      seen.add(row.id);
      if (row.ok !== true) reasons.push(`${key}: ${String(row.id)} did not pass`);
    }
    for (const id of ids) if (!seen.has(id)) reasons.push(`${key}: missing ${id}`);
  }
  if (!Array.isArray(result.pageErrors)) reasons.push('pageErrors must be an array');
  else if (result.pageErrors.length) reasons.push(`pageErrors: ${result.pageErrors.length}`);
  // Minimal analyzer DTOs remain supported. Measured captures must agree with
  // this dispatch pin; an otherwise green route from an older tree is invalid.
  if (result.sourceSha !== undefined && result.sourceSha !== BASE_SHA) reasons.push('sourceSha must match the pinned dispatch commit');
  if (result.context !== undefined) {
    if (result.context?.tier !== 1) reasons.push('actual tier must be 1');
    if (result.context?.profile !== 'T1') reasons.push('effective profile must be T1');
    if (result.context?.sourceSha !== undefined && result.context.sourceSha !== BASE_SHA) reasons.push('context sourceSha must match the pinned dispatch commit');
  }
  return {ok:reasons.length === 0,reasons};
}

function evaluateFixture(value) {
  const reasons = [];
  if (value?.schema !== 'nx119.fixture/1' || value.complete !== true) reasons.push('fixture incomplete');
  if (value?.observerInstalled !== true) reasons.push('early observer absent');
  if (!Array.isArray(value?.events)) reasons.push('fixture events absent');
  else if (value.events.length) reasons.push(`fixture page errors: ${value.events.length}`);
  return {ok:reasons.length === 0,reasons};
}

// Stringified into an inline script immediately after <head>. This observes
// errors without suppressing them, replacing responses, or changing game state.
function installObservers(scope, endpoint) {
  const nativeError = console.error, NativeWorker = window.Worker;
  const listeners = [], workers = new Set(), events = [], interactions = [];
  let serial = 0, overflow = false, disposed = false;
  const value = v => {
    if (v instanceof Error) return {name:v.name,message:v.message,stack:v.stack};
    if (typeof v === 'string') return v.slice(0,12000);
    try { return JSON.parse(JSON.stringify(v)); } catch { return String(v).slice(0,12000); }
  };
  const send = (type, detail) => {
    if (disposed) return;
    if (events.length >= 2000) {
      if (overflow) return;
      overflow = true; type = 'observer-overflow'; detail = {message:'event limit reached; capture invalid'};
    }
    const row = {scope,seq:++serial,type,at:new Date().toISOString(),monoMs:performance.now(),url:location.href,...detail};
    events.push(row);
    // Keep an in-page copy too, so failed delivery cannot turn a red row green.
    void fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(row),keepalive:true}).catch(()=>{});
  };
  const listen = (target,type,fn,options) => {target.addEventListener(type,fn,options);listeners.push(()=>target.removeEventListener(type,fn,options));};
  listen(window,'click',event=>{
    if(interactions.length>=1000)interactions.shift();
    const target=event.target,control=target?.closest?.('button,input,[role="radio"]')??target;
    interactions.push({at:new Date().toISOString(),type:'click',trusted:event.isTrusted,tag:control?.tagName??null,
      id:control?.id??null,coach:control?.dataset?.coach??null,text:control?.textContent?.trim().slice(0,200)??null,x:event.clientX,y:event.clientY});
  },true);
  listen(window,'error',event => send('error',{message:event.message ?? 'resource error',filename:event.filename ?? event.target?.src ?? null,
    line:event.lineno ?? null,column:event.colno ?? null,error:value(event.error)}));
  listen(window,'unhandledrejection',event => send('unhandledrejection',{reason:value(event.reason)}));
  const consoleError = function(...args) {send('console.error',{args:args.map(value)});return nativeError.apply(this,args);};
  console.error = consoleError;
  if (NativeWorker) window.Worker = new Proxy(NativeWorker,{construct(Target,args,newTarget) {
    const worker = Reflect.construct(Target,args,newTarget); workers.add(worker);
    listen(worker,'error',event => send('worker.error',{workerURL:String(args[0]),message:event.message,
      filename:event.filename,line:event.lineno,column:event.colno}));
    listen(worker,'message',event => {
      if (event.data?.type === 'error' || event.data?.kind === 'error') send('worker.reply.error',{workerURL:String(args[0]),reply:value(event.data)});
    });
    return worker;
  }});
  window.__nx119 = {events,interactions,scope,installedAt:performance.now(),
    dispose() {disposed=true;for (const off of listeners.splice(0)) off();console.error=consoleError===console.error?nativeError:console.error;
      if (NativeWorker) window.Worker=NativeWorker;workers.clear();},
  };
}

function alive(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return false;
  try { process.kill(pid,0); return true; } catch (error) { return error.code !== 'ESRCH'; }
}

function desktopState(host) {
  // Read only the console lock booleans; never persist the registry dump or
  // attempt to unlock/login, quit Safari globally, or alter host preferences.
  const text=host.execFileSync('/usr/sbin/ioreg',['-n','Root','-d','1','-a'],{encoding:'utf8',timeout:5000,maxBuffer:MiB});
  const flag=key=>{const value=new RegExp(`<key>${key}</key>\\s*<(true|false)\\s*/>`).exec(text)?.[1];return value===undefined?null:value==='true';};
  const consoleLocked=flag('IOConsoleLocked'),screenLocked=flag('CGSSessionScreenIsLocked');
  // Current macOS omits both lock keys for an unlocked, logged-in console.
  // An active console is required before interpreting their absence as unlocked.
  const activeConsole=flag('kCGSSessionOnConsoleKey')===true&&flag('kCGSessionLoginDoneKey')===true;
  const supported=consoleLocked!==null||screenLocked!==null||activeConsole;
  const power=host.execFileSync('/usr/bin/pmset',['-g','assertions'],{encoding:'utf8',timeout:5000,maxBuffer:MiB});
  const displayAwake=/Powerd - Prevent sleep while display is on/.test(power)?true:null;
  return {at:new Date().toISOString(),consoleLocked,screenLocked,locked:supported?consoleLocked===true||screenLocked===true:null,
    activeConsole,displayAwake,displayReason:displayAwake?null:'powerd did not confirm an awake display',
    supported,reason:supported?null:'IORegistry active console/lock state unavailable'};
}

// Shared NYD wire protocol: safari.lock/owner.json {pid,token,pids}.
// Same dead-owner/child/token checks as mac-kit/mac_gpulock.mjs:27-63.
async function takeDirectoryLock(host, dir, who, timeoutMs, signal) {
  const {fs,path,crypto,pause,record} = host;
  const processAlive=host.alive??alive;
  const read = target => {try {return JSON.parse(fs.readFileSync(path.join(target,'owner.json'),'utf8'));} catch {return null;}};
  const valid = owner => owner && Number.isSafeInteger(owner.pid) && owner.pid > 0 && typeof owner.token === 'string' && owner.token.length > 0 &&
    (owner.pids === undefined || Array.isArray(owner.pids) && owner.pids.every(p => Number.isSafeInteger(p) && p > 0));
  const same = (a,b) => valid(a) && valid(b) && a.pid === b.pid && a.token === b.token;
  const living = owner => !valid(owner) || processAlive(owner.pid) || (owner.pids ?? []).some(processAlive);
  const childrenLive = target => {
    let child = path.join(target,'child');
    for (let depth=0;fs.existsSync(child);depth++,child=path.join(child,'child')) {
      if (depth >= 32 || living(read(child))) return true;
    }
    return false;
  };
  const deadline = Date.now() + Math.min(timeoutMs,20*60*1000);
  fs.mkdirSync(path.dirname(dir),{recursive:true,mode:0o700});
  for (;;) {
    signal?.throwIfAborted();
    try {
      fs.mkdirSync(dir);
      const owner = {dir,pid:process.pid,token:crypto.randomUUID(),pids:[],who,at:new Date().toISOString()};
      fs.writeFileSync(path.join(dir,'owner.json'),JSON.stringify(owner),{mode:0o600});
      let released = false;
      const release = () => {
        if (released) return true;
        if (release.preventRelease) {record('lock-retained',{dir,reason:'session cleanup unconfirmed'});return false;}
        if (owner.pids.some(processAlive) || childrenLive(dir)) {record('lock-retained',{dir,reason:'tracked child alive'});return false;}
        if (!same(read(dir),owner)) {record('lock-retained',{dir,reason:'ownership changed'});return false;}
        fs.rmSync(dir,{recursive:true,force:true});released=true;
        process.removeListener('exit',release);record('lock-release',{dir,pid:owner.pid,ownerId:host.hash(owner.token)});return true;
      };
      release.track = pid => {
        if (!same(read(dir),owner)) throw Error('lock ownership changed before driver tracking');
        if (!owner.pids.includes(pid)) owner.pids.push(pid);
        fs.writeFileSync(path.join(dir,'owner.json'),JSON.stringify(owner),{mode:0o600});
        record('lock-track',{dir,pid});
      };
      release.lease = owner;process.once('exit',release);
      record('lock-acquire',{dir,pid:owner.pid,ownerId:host.hash(owner.token),waitLimitMs:Math.min(timeoutMs,20*60*1000)});
      return release;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const observed = read(dir);
      if (valid(observed) && !living(observed) && !childrenLive(dir)) {
        const reaper = `${dir}.reap`;
        try {
          fs.mkdirSync(reaper);
          try {
            const current = read(dir);
            if (same(current,observed) && !living(current) && !childrenLive(dir)) {
              fs.rmSync(dir,{recursive:true,force:true});record('lock-reclaim',{dir,pid:observed.pid,ownerId:host.hash(observed.token)});
            }
          } finally {fs.rmdirSync(reaper);}
          continue;
        } catch (re) {if (!['EEXIST','ENOENT'].includes(re.code)) throw re;}
      }
      if (Date.now() >= deadline) throw Error(`lock timeout: ${dir}; owner/children must be confirmed dead; age is not authority`);
      await pause(Math.min(250,Math.max(1,deadline-Date.now())),signal);
    }
  }
}

async function assetPreflight(host, root, base) {
  const {fs,path,git,record} = host;
  const changed = git(['diff','--name-only',base,'--','js','css','content','assets','assets_lite','lib','server','packages','index.html','sw.js','package.json','package-lock.json']);
  if (changed.trim()) throw Error(`SOURCE_PREFLIGHT: game inputs differ from ${base}: ${changed.trim()}`);
  const text = fs.readFileSync(path.join(root,'js/assets.js'),'utf8');
  const sha = /export const ASSETS_SHA\s*=\s*['"]([a-f0-9]{40})['"]/.exec(text)?.[1];
  if (!sha) throw Error('ASSET_PREFLIGHT: ASSETS_SHA is not a full commit');
  git(['cat-file','-e',`${sha}^{commit}`]);
  const refs = [];
  for (const ref of ['refs/heads/assets-storage','refs/remotes/origin/assets-storage']) {
    try {const tip=git(['rev-parse','--verify',ref]).trim();git(['merge-base','--is-ancestor',sha,ref]);refs.push({ref,tip});} catch {}
  }
  const result = {sha,sourceSha:base,refs,ok:refs.length>0};host.assetCheck=result;record('asset-preflight',result);
  if (!result.ok) throw Error(`ASSET_PREFLIGHT: ${sha} exists, but no permitted assets-storage ref proves ancestry`);
  return result;
}

async function prepareAssets(host, assets, work, signal) {
  const {fs,path,crypto,record,pause,spawn} = host;
  const started = Date.now(),deadline = started+900000;
  const cacheRoot = path.join(work,'macq','asset-cache'),target=path.join(cacheRoot,assets.sha);
  const complete = () => {
    try {return fs.readFileSync(path.join(target,'.complete'),'utf8').trim()===assets.sha &&
      ['assets','assets_lite'].every(p=>fs.statSync(path.join(target,p)).isDirectory());} catch {return false;}
  };
  if (complete()) {record('asset-cache-reuse',{target,sha:assets.sha});return target;}
  fs.mkdirSync(cacheRoot,{recursive:true});
  // NYDc uses this same per-SHA namespace, including concurrent cold starts.
  const release = await takeDirectoryLock(host,path.join(cacheRoot,`${assets.sha}.lock`),'NX119 asset publication',900000,signal);
  let temp;
  try {
    if (complete()) {record('asset-cache-reuse',{target,sha:assets.sha});return target;}
    if (fs.existsSync(target)) throw Error('ASSET_PREFLIGHT: incomplete cache exists; refusing to overwrite');
    if (Date.now() >= deadline) throw Error('asset publication exceeded 900 seconds');
    temp=path.join(cacheRoot,`.${assets.sha}.${process.pid}.${crypto.randomUUID()}.tmp`);fs.mkdirSync(temp);
    // Stream directly to disk. Neither archive nor asset bodies enter evidence/RAM.
    const archive=spawn('git',['archive',assets.sha,'assets/','assets_lite/'],{cwd:host.root,stdio:['ignore','pipe','pipe']});
    const tar=spawn('/usr/bin/tar',['-xf','-','-C',temp],{stdio:['pipe','ignore','pipe']});
    release.track(archive.pid);release.track(tar.pid);
    let stderr='';for(const child of [archive,tar])child.stderr.on('data',b=>{stderr=(stderr+b).slice(-65536);});
    archive.stdout.on('error',()=>{});tar.stdin.on('error',()=>{});archive.stdout.pipe(tar.stdin);
    const stop=()=>{for(const child of [archive,tar])if(child.exitCode===null)child.kill('SIGKILL');};
    signal.addEventListener('abort',stop,{once:true});const timer=setTimeout(stop,Math.max(1,deadline-Date.now()));
    try {
      const exits=await Promise.all([archive,tar].map(child=>new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code)=>resolve(code));})));
      if (exits.some(code=>code!==0)) throw Error(`asset export failed: ${JSON.stringify(exits)} ${stderr}`);
      signal.throwIfAborted();if(Date.now()>deadline)throw Error('asset publication exceeded 900 seconds');
    } finally {clearTimeout(timer);signal.removeEventListener('abort',stop);stop();}
    for(const p of ['assets','assets_lite'])if(!fs.statSync(path.join(temp,p)).isDirectory())throw Error(`asset export missing ${p}`);
    fs.writeFileSync(path.join(temp,'.complete'),assets.sha+'\n');fs.renameSync(temp,target);temp=null;
    record('asset-cache-publish',{target,sha:assets.sha,elapsedMs:Date.now()-started});return target;
  } finally {if(temp)fs.rmSync(temp,{recursive:true,force:true});release();}
}

function injectHead(html, scope) {
  const script=`<script>(${installObservers.toString()})(${JSON.stringify(scope)},"/__nx119/events");</script>`;
  if (!/<head(?:\s[^>]*)?>/i.test(html)) throw Error('overlay HTML has no head');
  return html.replace(/<head(?:\s[^>]*)?>/i,head=>head+script);
}

async function overlayServer(host, cache, signal) {
  const {fs,path,http,root,record} = host;
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
    '.css':'text/css; charset=utf-8','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary',
    '.gltf':'model/gltf+json','.ktx2':'image/ktx2','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp',
    '.avif':'image/avif','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.ogg':'audio/ogg','.mp3':'audio/mpeg',
    '.wav':'audio/wav','.m4a':'audio/mp4','.opus':'audio/ogg; codecs=opus','.mp4':'video/mp4','.webm':'video/webm',
    '.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.bin':'application/octet-stream'};
  const access=fs.createWriteStream(path.join(host.out,'server-access.jsonl'),{flags:'wx'});
  const raw=fs.createWriteStream(path.join(host.out,'page-events.jsonl'),{flags:'wx'});
  const buckets=new Map(),seen=new Set();let eventBytes=0,overLimit=false;
  const add = row => {
    if (!row || !['fixture-clean','fixture-throw','game'].includes(row.scope) || !Number.isSafeInteger(row.seq)) throw Error('invalid event');
    const key=`${row.scope}:${row.seq}`;if(seen.has(key))return;
    const bytes=JSON.stringify(row);if(eventBytes+Buffer.byteLength(bytes)>8*MiB || seen.size>=6003){overLimit=true;return;}
    seen.add(key);eventBytes+=Buffer.byteLength(bytes);raw.write(bytes+'\n');
    if(!buckets.has(row.scope))buckets.set(row.scope,[]);buckets.get(row.scope).push(row);
  };
  const contained = (base,rel) => {
    const candidate=path.resolve(base,rel),inside=file=>file===base||file.startsWith(base+path.sep);
    if(!inside(candidate))throw Error('path outside root');
    const real=fs.realpathSync(candidate);if(!inside(real))throw Error('symlink outside root');return real;
  };
  const fixture = name => '<!doctype html><html><head><meta charset="utf-8"><title>NX119 fixture</title></head><body>'+
    '<main><h1>NX119 observer control</h1><p id="ready">'+name+'</p></main>'+ (name==='throw'?'<script>'+
    'setTimeout(()=>{throw new Error("NX119 fixture throw")},0);'+
    'setTimeout(()=>Promise.reject(new Error("NX119 fixture rejection")),30);'+
    'setTimeout(()=>console.error("NX119 fixture console error"),60);'+
    'setTimeout(()=>new Worker("/__nx119/worker.js"),90);</script>':'')+'</body></html>';
  const server=http.createServer(async(req,res)=>{
    const started=new Date().toISOString();let source=null,pathname=null;
    res.setHeader('Cache-Control','no-store');
    res.once('finish',()=>access.write(JSON.stringify({at:started,method:req.method,path:req.url,status:res.statusCode,source})+'\n'));
    try {
      pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
      if(pathname.split('/').some(p=>p.startsWith('.')) || pathname.includes('\\') || pathname.includes('\0')){res.writeHead(403);res.end('Forbidden');return;}
      if(pathname==='/__nx119/events' && req.method==='POST') {
        let body='',size=0;for await(const chunk of req){size+=chunk.length;if(size>65536)throw Error('event body too large');body+=chunk;}
        add(JSON.parse(body));res.writeHead(204);res.end();return;
      }
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
      if(pathname==='/__nx119/worker.js'){res.setHeader('Content-Type',types['.js']);res.end('throw new Error("NX119 fixture worker error");');return;}
      let body,file;
      if(pathname==='/__nx119/clean.html'||pathname==='/__nx119/throw.html') {
        const name=pathname.includes('clean')?'clean':'throw';source='fixture';body=injectHead(fixture(name),'fixture-'+name);
      } else {
        const rel=pathname.replace(/^\/+/, '')||'index.html';
        try {file=contained(root,rel);source='worktree';} catch(error) {
          if(!['ENOENT','ENOTDIR'].includes(error.code))throw error;
          if(!/^(assets|assets_lite)\//.test(rel))throw error;
          file=contained(cache,rel);source='pinned-cache';
        }
        if(!fs.statSync(file).isFile())throw Object.assign(Error('not a file'),{code:'ENOENT'});
        if(rel==='index.html')body=injectHead(fs.readFileSync(file,'utf8'),'game');
      }
      res.setHeader('Content-Type',types[path.extname(pathname)]||'application/octet-stream');
      if(body!==undefined){res.setHeader('Content-Length',Buffer.byteLength(body));res.end(req.method==='HEAD'?undefined:body);}
      else {
        res.setHeader('Content-Length',fs.statSync(file).size);if(req.method==='HEAD')res.end();
        else {const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.once('close',()=>stream.destroy());stream.pipe(res);}
      }
    } catch(error) {res.statusCode=['ENOENT','ENOTDIR'].includes(error.code)?404:403;res.end('Not found');}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const port=server.address().port;record('server-start',{host:'127.0.0.1',port});
  return {port,add,events:scope=>buckets.get(scope)??[],overLimit:()=>overLimit,
    async close(){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await Promise.all([access,raw].map(stream=>new Promise(resolve=>stream.end(resolve))));record('server-close',{port});},
  };
}

// Browser functions below are serialized into WebDriver execute commands. They
// read published state only; all activation and movement uses native actions.
function snapshot() {
  const hp=window.__hp,game=window.__nx119Game,ready=window.__nx119Ready;
  const visible=el=>!!el&&!el.hidden&&!el.classList.contains('hidden')&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
  const state = fn => {try{return fn()??null;}catch(error){return {readError:String(error)};}};
  const needs=state(()=>ready?.solo?.store?.get('v2needs:solo:state'));
  const quan=state(()=>JSON.parse(localStorage.getItem('hp3d.quan.solo.v1')??'null'));
  const story=document.querySelector('#v2-story-scene'),origin=document.querySelector('.v2-origin-layer .v2-origin');
  const gl=hp?.renderer?.getContext(),ext=gl?.getExtension('WEBGL_debug_renderer_info');
  const description=state(()=>hp?.gfx?.pipeline?.describe());
  return {at:new Date().toISOString(),monoMs:performance.now(),elapsedMs:window.__nx119T0===undefined?null:performance.now()-window.__nx119T0,
    url:location.href,sourceSha:window.__nx119SourceSha??null,
    machine:window.__nx119Machine??null,configId:window.__nx119ConfigId??null,
    tier:hp?.tier??null,gpu:hp?.gpu??null,profile:description?.profile??null,pipeline:description,
    browser:{userAgent:navigator.userAgent,webdriver:navigator.webdriver,platform:navigator.platform},
    viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
    renderer:gl?gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER):null,webgl2:hp?.renderer?.capabilities?.isWebGL2??null,
    calls:hp?.renderer?.info?.render?.calls??null,
    titleHidden:document.querySelector('#titleScreen')?.classList.contains('hidden')??null,
    readiness:ready?{enabled:ready.enabled,current:ready.current?.()??null}:null,online:game?.net?.online??false,
    origin:state(()=>game?.v2Origin?.state?.()),
    originUI:{visible:visible(origin),selected:origin?.querySelector('[aria-checked="true"]')?.dataset.origin??null},
    story:{visible:visible(story),questId:story?.dataset.questId??null,status:story?.dataset.status??null,stepId:story?.dataset.stepId??null},
    jobs:state(()=>game?.jobs4?.state?.()),wallet:state(()=>ready?.solo?.wallet?.balance?.()),
    needs:needs?{bungNo:needs.hunger,suc:needs.energy,mode:needs.mode,at:needs.at,writtenAt:needs.writtenAt}:null,
    needsHUD:[...document.querySelectorAll('.v2-needs [role="progressbar"]')].map(el=>({label:el.getAttribute('aria-label'),value:el.getAttribute('aria-valuenow'),
      preciseValue:Number(el.style.getPropertyValue('--need-fraction'))*100})),
    quan:quan?{stall:quan.stall,food:quan.food,localBalance:quan.balance}:null,
    interior:state(()=>({active:game?.interior?.active??false,location:game?.interior?.snapshot?.location??null})),
    player:game?.pState?{x:game.pState.pos.x,y:game.pState.pos.y,z:game.pState.pos.z,sit:game.pState.sit===true,
      mounted:!!game.pState.mounted,phoneOpen:game.pState.phoneOpen===true,yaw:game.cam?.yaw??hp?.camYaw?.()??null}:null,
    weather:state(()=>({state:hp?.weather?.current?.state??null,clock:hp?.dayNight?.clockString??null,hours:hp?.dayNight?.hours??null})),
    phone:{visible:visible(document.querySelector('#phone')),title:document.querySelector('#phoneTitle')?.textContent??null,
      apps:[...document.querySelectorAll('#phoneHome [data-app]')].map(el=>({id:el.dataset.app,visible:visible(el),disabled:el.disabled||el.getAttribute('aria-disabled')==='true'})),
      mounted:[...document.querySelectorAll('#phoneScreen .i1-phone')].map(el=>el.dataset.app),
      skeletons:[...document.querySelectorAll('#phoneScreen [data-component="SkeletonRows"]')].filter(visible).length,
      errors:[...document.querySelectorAll('#phoneScreen [data-error],#phoneScreen [data-component="ErrorChip"]')].map(el=>({error:el.dataset.error??null,text:el.textContent})),
      foodName:document.querySelector('#phoneScreen [data-coach="quan.name"]')?.value??null,
      notices:[...document.querySelectorAll('#phoneScreen [role="status"]')].filter(visible).map(el=>el.textContent),
    },
    controls:[...document.querySelectorAll('button,[role="radio"]')].filter(visible).slice(0,150).map(el=>({id:el.id||null,
      text:el.textContent?.trim().slice(0,200),action:el.dataset.action??null,key:el.dataset.i1Key??null,disabled:!!el.disabled})),
    observer:{scope:window.__nx119?.scope??null,installedAt:window.__nx119?.installedAt??null,eventCount:window.__nx119?.events.length??null},
    interactions:window.__nx119?.interactions?.slice(-25)??[],
  };
}

async function safariDriver(host, signal, releaseSafari, releaseGpu) {
  const {fs,path,net,spawn,pause,record} = host;
  const reservation=net.createServer();
  await new Promise((resolve,reject)=>{reservation.once('error',reject);reservation.listen(0,'127.0.0.1',resolve);});
  const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  const log=fs.createWriteStream(path.join(host.out,'safaridriver.log'),{flags:'wx'});
  let logBytes=0,driver,session,closed=false,exited=false,exitPromise,requests=0;
  const tracked=new Set();
  const call = async(method,suffix,body,ms=15000,cleanup=false)=>{
    if(!cleanup)signal.throwIfAborted();
    const at=Date.now();requests++;
    try {
      const response=await fetch(`http://127.0.0.1:${port}${suffix}`,{method,headers:{'Content-Type':'application/json'},
        body:body===undefined?undefined:JSON.stringify(body),signal:cleanup?AbortSignal.timeout(ms):AbortSignal.any([signal,AbortSignal.timeout(ms)])});
      const text=await response.text();if(text.length>32*MiB)throw Error('WebDriver response exceeds capture limit');
      const json=JSON.parse(text);
      record('webdriver',{method,suffix,status:response.status,elapsedMs:Date.now()-at,error:json.value?.error??null});
      if(!response.ok||json.value?.error)throw Error(`Safari WebDriver ${suffix}: ${JSON.stringify(json.value)}`);
      return json.value;
    } catch(error) {record('webdriver-error',{method,suffix,elapsedMs:Date.now()-at,error:String(error)});throw error;}
  };
  const track = pid => {if(!tracked.has(pid)){releaseSafari.track(pid);releaseGpu.track?.(pid);tracked.add(pid);}};
  const trackChildren = () => {
    if(!driver?.pid||exited)return;
    const rows=host.execFileSync('/bin/ps',['-axo','pid=,ppid=,comm='],{encoding:'utf8',timeout:5000,maxBuffer:2*MiB}).trim().split('\n')
      .map(line=>/^\s*(\d+)\s+(\d+)\s+(.+)$/.exec(line)).filter(Boolean).map(m=>({pid:+m[1],parent:+m[2]}));
    const owned=new Set([driver.pid]);
    for(let depth=0;depth<32;depth++){const before=owned.size;for(const row of rows)if(owned.has(row.parent))owned.add(row.pid);if(before===owned.size)break;}
    for(const pid of owned)track(pid);
  };
  const close = async()=>{
    if(closed)return;closed=true;let deleteOK=!session;
    try {
      if(session?.sessionId){await call('DELETE',`/session/${session.sessionId}`,undefined,15000,true);deleteOK=true;record('session-delete',{id:session.sessionId});}
    } catch(error){record('cleanup-error',{action:'DELETE session',error:String(error)});}
    finally {
      if(driver&&!exited){driver.kill('SIGTERM');await Promise.race([exitPromise,pause(3000)]);}
      if(driver&&!exited){driver.kill('SIGKILL');await Promise.race([exitPromise,pause(3000)]);}
      await new Promise(resolve=>log.end(resolve));
    }
    const living=[...tracked].filter(alive);record('driver-cleanup',{pid:driver?.pid??null,exited,deleteOK,living,requests});
    if(!deleteOK)releaseSafari.preventRelease=true;
    if(living.length||!exited)throw Error('owned driver cleanup incomplete; Safari lock retained');
    if(!deleteOK)throw Error('DELETE Safari session failed');
  };
  try {
    // No osascript/global quit: only this returned session is ours to close.
    driver=spawn('/usr/bin/safaridriver',['-p',String(port)],{stdio:['ignore','pipe','pipe']});
    exitPromise=new Promise(resolve=>{driver.once('exit',(code,term)=>{exited=true;record('driver-exit',{pid:driver.pid,code,signal:term});resolve();});driver.once('error',error=>{exited=true;record('driver-error',{error:String(error)});resolve();});});
    for(const stream of [driver.stdout,driver.stderr])stream.on('data',b=>{
      if(logBytes+b.length<=MiB){log.write(b);logBytes+=b.length;}else{record('driver-log-overflow',{limit:MiB});host.overflow=true;}
    });
    if(driver.pid)track(driver.pid);record('driver-spawn',{pid:driver.pid??null,port});
    await host.until('Safari driver status',async()=>{if(exited)throw Error('safaridriver exited before readiness');try{return await call('GET','/status',undefined,2000);}catch{return null;}},20000);
    session=await call('POST','/session',{capabilities:{alwaysMatch:{browserName:'safari','safari:automaticInspection':false,'safari:automaticProfiling':false}}},90000);
    if(!session?.sessionId)throw Error('Safari returned no sessionId');
    host.sessionCount++;record('session-create',{id:session.sessionId,capabilities:session.capabilities});trackChildren();
    const prefix=`/session/${session.sessionId}`;
    await call('POST',prefix+'/timeouts',{pageLoad:600000,script:180000,implicit:0});
    await call('POST',prefix+'/window/rect',{width:1280,height:900,x:0,y:0});
    const execute = async(fn,args=[],ms=15000) => call('POST',prefix+'/execute/sync',{script:`return (${fn.toString()})(...arguments);`,args},ms);
    const executeAsync = async(fn,args=[],ms=180000) => {
      const value=await call('POST',prefix+'/execute/async',{script:`const done=arguments[arguments.length-1];Promise.resolve().then(()=>(${fn.toString()})(...Array.from(arguments).slice(0,-1))).then(v=>done(v??null),e=>done({__nx119Error:String(e),stack:e?.stack}));`,args},ms);
      if(value?.__nx119Error)throw Object.assign(Error(value.__nx119Error+'\n'+value.stack),{pageScriptError:true,pageStack:value.stack});return value;
    };
    const actions = async list => {
      try {return await call('POST',prefix+'/actions',{actions:list},30000);}
      finally {await call('DELETE',prefix+'/actions',undefined,15000,true).catch(error=>record('action-release-error',{error:String(error)}));}
    };
    return {session,execute,executeAsync,actions,close,
      navigate:url=>call('POST',prefix+'/url',{url},660000),
      async screenshot(name){const png=await call('GET',prefix+'/screenshot',undefined,30000);const bytes=Buffer.from(png,'base64');host.save(name,bytes);return name;},
      async key(key,duration=80){await actions([{type:'key',id:'nx119-keyboard',actions:[{type:'keyDown',value:key},{type:'pause',duration},{type:'keyUp',value:key}]}]);},
      async text(selector,value){
        const element=await call('POST',prefix+'/element',{using:'css selector',value:selector});
        const id=element?.['element-6066-11e4-a52e-4f735466cecf'];
        if(!id)throw Error('native text input element unavailable');
        await call('POST',prefix+'/element/'+encodeURIComponent(id)+'/value',{text:value,value:Array.from(value)});
        const actual=await execute(sel=>document.querySelector(sel)?.value,[selector]);
        if(actual!==value)throw Error('native text entry was not retained');
        record('native-text',{selector,length:value.length,verified:true});
      },
      async click(selector,text=null,method='actions') {
        const hit=await execute((sel,text)=>{
          const candidates=[...document.querySelectorAll(sel)].filter(el=>!el.hidden&&!el.disabled&&el.getAttribute('aria-disabled')!=='true'&&getComputedStyle(el).visibility!=='hidden'&&el.getClientRects().length&&
            (text===null||el.textContent.trim()===text));
          if(candidates.length!==1)throw Error(`expected one visible enabled control (${sel}), got ${candidates.length}`);
          const el=candidates[0];el.scrollIntoView({block:'center',inline:'nearest'});const r=el.getBoundingClientRect();
          const x=Math.floor(r.x+r.width/2),y=Math.floor(r.y+r.height/2),top=document.elementFromPoint(x,y);
          if(x<0||y<0||x>=innerWidth||y>=innerHeight||!top||top!==el&&!el.contains(top))throw Error(`control is clipped or covered: ${sel}`);
          const parts=[];for(let node=el;node&&node!==document.body;node=node.parentElement)parts.unshift(node.tagName.toLowerCase()+':nth-child('+([...node.parentElement.children].indexOf(node)+1)+')');
          return {x,y,tag:el.tagName,id:el.id,action:el.dataset.action??null,text:el.textContent?.trim().slice(0,200),elementPath:'body > '+parts.join(' > '),bounds:{x:r.x,y:r.y,width:r.width,height:r.height}};
        },[selector,text]);
        record('native-click',{selector,method,...hit});
        if(method==='element'||method==='keys'){
          const element=await call('POST',prefix+'/element',{using:'css selector',value:hit.elementPath});
          const elementURL=prefix+'/element/'+encodeURIComponent(element['element-6066-11e4-a52e-4f735466cecf']);
          if(method==='keys')await call('POST',elementURL+'/value',{text:'\uE007',value:['\uE007']});
          else await call('POST',elementURL+'/click',{});
        }else await actions([{type:'pointer',id:'nx119-pointer',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',duration:0,origin:'viewport',x:hit.x,y:hit.y},{type:'pointerDown',button:0},{type:'pointerUp',button:0}]}]);
        record('native-click-receipt',{selector,method,event:await execute(()=>window.__nx119?.interactions?.at(-1)??null)});return hit;
      },
    };
  } catch(error) {await close().catch(cleanup=>record('cleanup-error',{error:String(cleanup)}));throw error;}
}

async function captureFixtures(host, browser, server) {
  const results=[];
  for(const name of ['clean','throw']) {
    const scope='fixture-'+name,url=`http://127.0.0.1:${server.port}/__nx119/${name}.html`;
    await browser.navigate(url);
    await host.until(scope,()=>browser.execute(expected=>window.__nx119?.scope===expected,[scope]),10000);
    if(name==='throw')await host.until('all fixture observers',()=>browser.execute(()=>{
      const kinds=new Set(window.__nx119.events.map(e=>e.type));return ['error','unhandledrejection','console.error','worker.error'].every(type=>kinds.has(type));
    }),15000);
    await host.pause(500,host.signal);
    const observed=await browser.execute(()=>({events:window.__nx119?.events??null,observerInstalled:!!window.__nx119,at:new Date().toISOString(),
      scope:window.__nx119?.scope,url:location.href,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},userAgent:navigator.userAgent}));
    for(const event of observed.events??[])server.add(event);
    const fixture={schema:'nx119.fixture/1',name,complete:true,...observed,events:server.events(scope),screenshot:await browser.screenshot(`fixture-${name}.png`),sourceSha:host.base,
      machine:host.machine,tier:null,gpu:null,effectiveProfile:null,measurementReason:'self-made HTML observer fixture; no game/WebGL context',
      configId:host.hash(JSON.stringify({url,viewport:observed.viewport,sourceSha:host.base,scope}))};
    host.save(`fixture-${name}.json`,fixture);
    // Re-enter the real CLI for its exit verdict, without opening a browser.
    const cli=host.runNode([host.entry,'--fixture-result',host.path.join(host.out,`fixture-${name}.json`),'--out',host.path.join(host.out,`fixture-${name}-cli`)],30000);
    host.save(`fixture-${name}-cli.log`,cli.stdout+cli.stderr);fixture.cliExit=cli.status;
    fixture.verdict=evaluateFixture(fixture);results.push(fixture);
    if((name==='clean'&&cli.status!==0)||(name==='throw'&&cli.status!==1)||cli.error)throw Error(`native fixture ${name} failed CLI exit control: ${cli.status}; ${cli.error??''}`);
    await browser.execute(()=>window.__nx119?.dispose());
  }
  return results.map(({events,...row})=>({...row,eventCount:events.length}));
}

async function openApp(browser,host,id) {
  const current=await browser.execute(snapshot);
  if(current.originUI.visible || current.story.visible)throw Error('blocking first-hour UI remains; do not dismiss it to reach phone apps');
  if(current.phone.errors.length)throw Error('broken phone UI remains; preserving it');
  if(current.phone.visible)await browser.click('#phoneClose');
  await browser.click('#phoneLauncher');
  await host.until('phone home',()=>browser.execute(()=>{const el=document.querySelector('#phoneHome');return el&&!el.hidden&&el.getClientRects().length>0;}),10000);
  await browser.click(`#phoneHome [data-app="${id}"]`);
  return host.until(`mounted ${id}`,async()=>{
    const probe=await browser.execute(app=>{
      const root=document.querySelector(`#phoneScreen .i1-phone[data-app="${app}"]`);
      if(!root)return null;
      const visible=el=>!!el&&!el.hidden&&el.getClientRects().length>0;
      const errors=[...root.querySelectorAll('[data-error],[data-component="ErrorChip"]')].filter(visible).map(el=>({error:el.dataset.error??null,text:el.textContent}));
      if(errors.length)return {ready:true,ok:false,errors};
      if([...root.querySelectorAll('[data-component="SkeletonRows"]')].some(visible)||root.getAttribute('aria-busy')==='true')return null;
      const content=root.querySelector('.i1-phone-content');
      if(!visible(root)||!content?.children.length)return null;
      const locked=app==='rep'&&[...root.querySelectorAll('[data-component="SoloOnlyCard"],[data-component="LockedNote"]')].some(visible);
      return {ready:true,ok:app==='rep'?locked:true,locked,components:[...root.querySelectorAll('[data-component]')].map(el=>el.dataset.component),text:content.textContent.slice(0,6000)};
    },[id]);
    if(probe?.ready && !probe.ok)throw Error(`app ${id} has unexpected surface: ${JSON.stringify(probe)}`);
    return probe;
  },30000);
}

async function openFoodStall(browser,host) {
  const state=await browser.execute(snapshot);
  if(state.phone.errors.length||state.originUI.visible||state.story.visible)throw Error('broken or blocking UI prevents food controls');
  if(state.phone.visible)await browser.click('#phoneClose');
  if(state.interior.active)await browser.click('.interiorControls button','Thực đơn / Nấu và phục vụ','keys');
  else {await browser.click('#phoneLauncher');await browser.click('#phoneHome [data-app="quan"]');}
  await host.until('food stall controls',()=>browser.execute(()=>!!document.querySelector('#phoneScreen .u3-apps4-quan')),15000);
}

async function leaveInterior(browser,host) {
  const state=await browser.execute(snapshot);
  if(state.phone.errors.length||state.originUI.visible||state.story.visible)throw Error('broken or blocking UI prevents returning to street');
  if(state.phone.visible)await browser.click('#phoneClose');
  if(state.interior.active){
    await browser.click('.interiorControls button','Ra phố','keys');
    await host.until('back on street',()=>browser.execute(()=>!window.__nx119Game.interior.active),15000);
  }
}

async function eatThroughControls(browser,host,row) {
  const state=await browser.execute(snapshot);
  if(state.phone.errors.length)throw Error('broken phone UI blocks eating');
  if(state.phone.visible)await browser.click('#phoneClose');
  row.destination=await browser.executeAsync(async()=>{
    const game=window.__nx119Game,p=game.pState.pos,{placeById}=await import('/js/shared/interior.js');
    return game.interior.places.filter(v=>placeById(v.id)).map(v=>({id:v.id,x:v.x,z:v.z,kind:v.kind}))
      .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]??null;
  });
  if(!row.destination)throw Error('no published indoor food-stall entrance');
  await walkTo(browser,host,row.destination,'food stall entrance',240000,4.2);
  await openFoodStall(browser,host);
  row.foodControls=await browser.screenshot('eat-controls.png');
  await browser.click('#phoneScreen [data-coach="quan.name"]');await browser.text('#phoneScreen [data-coach="quan.name"]','Route QA');
  row.dishId=await browser.execute(()=>document.querySelector('#phoneScreen select')?.value);
  if(row.dishId!=='banh_da_cua')throw Error('fresh food-stall default recipe is unexpected');
  row.rent=await browser.click('#phoneScreen button','Thuê gian trong nhà · 5.000 đ','keys');
  row.rentResult=await browser.execute(snapshot);host.save('eat-rent-result.json',row.rentResult);
  await host.until('owned indoor stall opened',async()=>{const s=await browser.execute(snapshot);return s.quan?.stall?.open&&s.quan.stall.mode!=='cart';},15000);
  row.enter=await browser.click('#phoneScreen button','Vào quán trong nhà','keys');
  await host.until('inside owned food stall',async()=>{const s=await browser.execute(snapshot);return s.interior.location==='quan:solo';},30000);
  await openFoodStall(browser,host);
  row.ingredients=await browser.click('#phoneScreen [data-coach="quan.ingredients"]',null,'keys');
  await host.until('real ingredients purchase',async()=>{const s=await browser.execute(snapshot);return s.quan?.stall?.ingredients===5;},15000);
  row.cook=await browser.click('#phoneScreen [data-coach="quan.cook"]',null,'keys');
  await host.until('actual food minigame',()=>browser.execute(()=>!document.querySelector('#minigame')?.classList.contains('hidden')),15000);
  row.gameplayScreenshot=await browser.screenshot('eat-gameplay.png');
  row.recipe=[];
  for(let index=1;index<=5;index++)row.recipe.push(await browser.click(`#mgGrid .mgItem:nth-child(${index})`));
  row.cookConfirm=await browser.click('#mgCook');
  await host.until('cooking minigame completed',()=>browser.execute(()=>document.querySelector('#minigame')?.classList.contains('hidden')),15000);
  await host.until('real cooked serving',async()=>{const s=await browser.execute(snapshot);return s.quan?.stall?.stock===1;},15000);
  await openFoodStall(browser,host);row.cookedScreenshot=await browser.screenshot('eat-cooked.png');
  row.pack=await browser.click('#phoneScreen button','Cất một phần vào túi','keys');
  await host.until('food bag contains serving',async()=>{const s=await browser.execute(snapshot);return s.quan?.food?.[row.dishId]===1;},15000);
  row.beforeConsume=await browser.execute(snapshot);row.beforeConsumeScreenshot=await browser.screenshot('eat-consume-before.png');
  row.control=await browser.click('#phoneScreen button','Ăn một phần','keys');
  await host.until('actual serving consumed',async()=>{const s=await browser.execute(snapshot);return s.quan?.food?.[row.dishId]===0;},15000);
  await host.pause(2200,host.signal);
  row.afterConsume=await browser.execute(snapshot);row.afterConsumeScreenshot=await browser.screenshot('eat-consume-after.png');
  row.consumption={confirmed:true,dishId:row.dishId,before:row.beforeConsume.quan.food[row.dishId],after:row.afterConsume.quan.food[row.dishId],
    fullnessBefore:row.beforeConsume.needsHUD[0]?.preciseValue??null,fullnessAfter:row.afterConsume.needsHUD[0]?.preciseValue??null};
  if(!(row.consumption.fullnessAfter>row.consumption.fullnessBefore))throw Object.assign(
    Error('G10/I1: food bag consumed but fullness did not recover: '+JSON.stringify(row.consumption)),
    {gameDefect:true,owner:'G10/I1 — js/phone/quan.js:107; js/v2/integration/solo.js:130-131'});
}

function planNativeWalk(target,arrival) {
  const game=window.__nx119Game,hp=window.__hp,start=game.pState.pos,step=1;
  const minX=Math.floor(Math.min(0,target.x-start.x)-24),maxX=Math.ceil(Math.max(0,target.x-start.x)+24);
  const minZ=Math.floor(Math.min(0,target.z-start.z)-24),maxZ=Math.ceil(Math.max(0,target.z-start.z)+24);
  const point=(x,z)=>({x:start.x+x*step,z:start.z+z*step});
  const free=p=>game.surfaceY(p.x,p.z,start.y)>.32&&Math.abs(game.surfaceY(p.x,p.z,start.y)-start.y)<=1.2&&
    !hp.footprints.blocked(p.x,p.z)&&game.world.isFree(p.x,p.z,.6);
  const clear=(a,b)=>{const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.35);for(let i=1;i<=n;i++)if(!free({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}))return false;return true;};
  const heap=[],push=node=>{let i=heap.length;heap.push(node);while(i){const p=(i-1)>>1;if(heap[p].f<=node.f)break;heap[i]=heap[p];i=p;}heap[i]=node;};
  const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let k=i*2+1;if(k+1<heap.length&&heap[k+1].f<heap[k].f)k++;if(last.f<=heap[k].f)break;heap[i]=heap[k];i=k;}heap[i]=last;}return first;};
  const nodes=new Map(),key=(x,z)=>x+','+z,heuristic=p=>Math.hypot(p.x-target.x,p.z-target.z);
  const first={x:0,z:0,g:0,f:heuristic(start),parent:null};nodes.set(key(0,0),first);push(first);
  let found=null,visited=0;
  while(heap.length&&visited++<20000){
    const node=pop();if(nodes.get(key(node.x,node.z))!==node)continue;
    const p=point(node.x,node.z);if(heuristic(p)<arrival){found=node;break;}
    for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const x=node.x+dx,z=node.z+dz;if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
      const next=point(x,z),g=node.g+Math.hypot(dx,dz),id=key(x,z);
      if((nodes.get(id)?.g??Infinity)<=g||!free(next)||!clear(p,next))continue;
      const row={x,z,g,f:g+heuristic(next),parent:node};nodes.set(id,row);push(row);
    }
  }
  if(!found)return {ok:false,visited,reason:'no collision-free local walking path within 20000 nodes'};
  const path=[];for(let n=found;n;n=n.parent)path.push(point(n.x,n.z));path.reverse();
  const waypoints=[];let i=0;
  while(i<path.length-1){let j=i+1;while(j+1<path.length&&clear(path[i],path[j+1]))j++;waypoints.push(path[j]);i=j;}
  return {ok:true,visited,waypoints,target,arrival,source:'published footprints, world.isFree and surfaceY; read only'};
}

async function walkTo(browser,host,target,label,maxMs=240000,arrival=1.6) {
  const begin=Date.now();let stalled=0,lastDistance=Infinity,waypoint=0;
  const plan=await browser.execute(planNativeWalk,[target,arrival],30000);host.record('walk-plan',{label,...plan});
  if(!plan.ok)throw Error('native walking plan unavailable: '+plan.reason);
  while(Date.now()-begin<maxMs) {
    host.signal.throwIfAborted();
    const state=await browser.execute(snapshot),p=state.player;
    if(!p||!Number.isFinite(p.yaw))throw Error('published player/camera state unavailable for native walking');
    if(state.originUI.visible||state.story.visible||state.phone.visible)throw Error('modal blocks walking; no scripted dismissal');
    if(Math.hypot(target.x-p.x,target.z-p.z)<arrival){host.record('walk-arrive',{label,target,position:p,elapsedMs:Date.now()-begin});return;}
    while(waypoint<plan.waypoints.length-1&&Math.hypot(plan.waypoints[waypoint].x-p.x,plan.waypoints[waypoint].z-p.z)<1.2)waypoint++;
    const aim=plan.waypoints[waypoint]??target,dx=aim.x-p.x,dz=aim.z-p.z,distance=Math.hypot(dx,dz);
    stalled=distance>=lastDistance-.08?stalled+1:0;lastDistance=distance;
    if(stalled>=18)throw Error(`native walking blocked en route to ${label}: ${distance.toFixed(2)}m remain`);
    const forward=dx*-Math.sin(p.yaw)+dz*-Math.cos(p.yaw),right=dx*Math.cos(p.yaw)+dz*-Math.sin(p.yaw);
    const key=Math.abs(forward)>=Math.abs(right)?forward>0?'w':'s':right>0?'d':'a';
    // Safari's native key ticks add real time. Walk at the normal gameplay speed
    // near obstacles; a held sprint modifier overshoots short approach points.
    const duration=Math.min(600,Math.max(40,Math.floor(distance/3*1000)-250));
    await browser.key(key,duration);
    await host.pause(80,host.signal);
  }
  throw Error(`walking deadline: ${label}`);
}

function startControl() {
  const enabled=el=>!!el&&!el.hidden&&!el.disabled&&!el.classList.contains('loading')&&el.getAttribute('aria-disabled')!=='true'&&
    el.getClientRects().length>0&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden';
  return enabled(document.querySelector('#mpSolo'))?'#mpSolo':enabled(document.querySelector('#startBtn'))?'#startBtn':null;
}

async function captureRoute(host,browser,server,result) {
  const url=`http://127.0.0.1:${server.port}/index.html${QUERY}`;result.url=url;
  // Unique ephemeral origin + empty storage. No origins, wallet, needs, seed,
  // preferences or tutorial success are seeded by this harness.
  await browser.navigate(`http://127.0.0.1:${server.port}/__nx119/clean.html`);
  result.storage=await browser.executeAsync(async()=>{
    const before={localKeys:localStorage.length,sessionKeys:sessionStorage.length};
    localStorage.clear();sessionStorage.clear();
    for(const registration of await navigator.serviceWorker?.getRegistrations?.()??[])await registration.unregister();
    for(const key of await caches.keys())await caches.delete(key);
    const databases=typeof indexedDB.databases==='function'?await indexedDB.databases():[];
    for(const db of databases)if(db.name)await new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase(db.name);request.onsuccess=resolve;request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('owned database deletion blocked'));});
    return {fresh:true,before,after:{localKeys:localStorage.length,sessionKeys:sessionStorage.length},databasesRemoved:databases.length,at:new Date().toISOString()};
  });
  host.save('storage.json',result.storage);
  await browser.navigate(url);
  await browser.execute((sourceSha,machine)=>{window.__nx119SourceSha=sourceSha;window.__nx119Machine=machine;},[host.base,host.machine]);
  await host.until('appearance and Start',()=>browser.execute(()=>{
    const hp=window.__hp;if(!hp?.renderer)return false;
    const el=document.querySelector('#appearanceChoice button[data-gender="male"]');
    return !!el&&!el.disabled&&el.getClientRects().length>0;
  }),600000);
  await host.until('Start boot readiness',()=>browser.execute(startControl),600000);
  result.bootContext=await browser.execute(snapshot);host.save('boot-context.json',result.bootContext);
  await browser.screenshot('appearance-before.png');
  await browser.click('#appearanceChoice button[data-gender="male"]');
  const start=await host.until('visible enabled Solo/Start',()=>browser.execute(startControl),600000);
  if(!start)throw Error('appearance chosen but no visible enabled Solo/Start control');
  result.start=await browser.click(start);
  await host.until('titleScreen hidden',()=>browser.execute(()=>document.querySelector('#titleScreen')?.classList.contains('hidden')),600000);
  await browser.executeAsync(async()=>{
    const hooks=await import('/js/gamehooks.js');
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{off();reject(Error('frame hook deadline'));},15000);
      const off=hooks.on('frame',(_dt,_time,game)=>{window.__nx119Game=game;off();clearTimeout(timer);resolve();});
    });
    const game=window.__nx119Game;
    if(typeof game?.v2?.whenV2Ready!=='function')throw Error('enabled v2 readiness method absent');
    const ready=await game.v2.whenV2Ready(game);
    if(ready?.enabled!==true||ready.current?.()===false)throw Error('enabled v2 readiness failed');
    window.__nx119Ready=ready;window.__nx119T0=performance.now();
    return {enabled:ready.enabled,current:ready.current?.(),at:new Date().toISOString()};
  });
  await browser.execute((sourceSha,machine)=>{window.__nx119SourceSha=sourceSha;window.__nx119Machine=machine;},[host.base,host.machine]);
  result.context=await browser.execute(snapshot);host.save('game-context.json',result.context);
  await browser.screenshot('ready.png');
  if(result.context.tier!==1||result.context.profile!=='T1')throw Error(`tier/profile mismatch: ${result.context.tier}/${result.context.profile}`);
  if(!result.context.webgl2||!(/apple/i.test(result.context.renderer??''))||/software|swiftshader|llvmpipe/i.test(result.context.renderer??''))throw Error('native Apple WebGL2 renderer not established');
  if(result.context.online)throw Error('server=off did not produce solo mode');
  if(result.context.weather.state!=='clear')throw Error('effective weather is not clear');
  result.config={viewport:result.context.viewport,flags:QUERY,storage:result.storage,seed:null,seedReason:'game-owned RNG; exact task URL has no seed override',
    weather:result.context.weather,route:STEP_IDS,sourceSha:host.base,tier:result.context.tier,gpu:result.context.gpu,
    browser:result.context.browser,machine:result.machine,profile:result.context.profile,server:'off'};
  result.config.id=host.hash(JSON.stringify(result.config));host.save('config.json',result.config);
  await browser.execute(id=>{window.__nx119ConfigId=id;},[result.config.id]);
  result.context=await browser.execute(snapshot);host.save('game-context.json',result.context);
  let blocked=null;
  for(const id of STEP_IDS) {
    const row=result.steps.find(step=>step.id===id);
    if(blocked){row.reason=`not attempted after ${blocked}`;continue;}
    row.startedAt=new Date().toISOString();row.reason=null;
    try {
      row.before=await browser.execute(snapshot);row.beforeScreenshot=await browser.screenshot(`step-${id}-before.png`);
      if(id==='origin') {
        if(row.before.origin?.origin)throw Error('fresh origin already chosen; no pre-seeding permitted');
        await host.until('origin picker',()=>browser.execute(()=>!!document.querySelector('.v2-origin-layer .v2-origin')),60000);
        row.choice='sinh_vien';row.control=await browser.click('.v2-origin-layer .v2-origin-card[data-origin="sinh_vien"]');
        row.confirm=await browser.click('.v2-origin-layer .v2-origin-footer > button');
        await host.until('committed origin',async()=>{const s=await browser.execute(snapshot);return !s.originUI.visible&&s.origin?.origin===row.choice;},60000);
      } else if(id==='ch0') {
        const scene=await host.until('visible ch0',async()=>{const s=await browser.execute(snapshot);return s.story.visible?s.story:null;},60000);
        if(scene.questId!==`v2story.ch0_${result.steps[0].choice}.s01`)throw Error(`wrong ch0 id: ${scene.questId}`);
        row.scene=scene;row.visibleScreenshot=await browser.screenshot('ch0-visible.png');
        // The task asks for visible ch0, not invented chapter completion.
        row.control=await browser.click('#v2-story-scene > button:first-child');
        await host.until('ch0 closed through its own control',()=>browser.execute(()=>document.querySelector('#v2-story-scene')?.hidden===true),10000);
      } else if(id==='accept-job') {
        row.mount=await openApp(browser,host,'jobs4');
        row.offer=await browser.execute(()=>{
          const el=[...document.querySelectorAll('#phoneScreen [data-task-id]')].find(el=>{const b=el.querySelector('[data-action="accept"]');return b&&!b.disabled&&b.getClientRects().length;});
          return el?{taskId:el.dataset.taskId,jobId:el.dataset.jobId}:null;
        });
        if(!row.offer?.taskId||!row.offer.jobId)throw Error('jobs board has no real enabled offer');
        const selector=await browser.execute(taskId=>`#phoneScreen [data-task-id="${CSS.escape(taskId)}"] [data-action="accept"]`,[row.offer.taskId]);
        row.control=await browser.click(selector);
        await host.until('accepted job state',async()=>{const s=await browser.execute(snapshot);if(s.phone.errors.length)throw Error(JSON.stringify(s.phone.errors));return s.jobs?.active?.taskId===row.offer.taskId;},30000);
      } else if(id==='eat') {
        await eatThroughControls(browser,host,row);
      } else if(id==='rest') {
        await leaveInterior(browser,host);
        const seat=await browser.executeAsync(async()=>{
          const {activeBenches,benchSeatWorld}=await import('/js/shared/benches.js'),p=window.__nx119Game.pState.pos;
          const rows=activeBenches().flatMap((bench,index)=>bench.seats.map((_,seat)=>({id:bench.id,index,seat,...benchSeatWorld(index,seat)})));
          return rows.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]??null;
        });
        if(!seat)throw Error('published bench geometry unavailable');
        row.seat=seat;await walkTo(browser,host,seat,'rest bench');await browser.key('e');
        await host.until('real sitting pose',async()=>{const s=await browser.execute(snapshot);return s.player?.sit&&s.needs?.mode==='bench';},15000);
        row.seated=await browser.execute(snapshot);row.seatedScreenshot=await browser.screenshot('rest-seated.png');
        if(row.seated.needsHUD[1]?.preciseValue===100)row.restRecovery={measured:null,reason:'energy already at cap; actual sitting and bench mode measured; no recovery claim'};
        else {
          await host.until('energy recovers while sitting',async()=>{const s=await browser.execute(snapshot);return s.player?.sit&&s.needsHUD[1]?.preciseValue>row.seated.needsHUD[1]?.preciseValue+.5;},70000);
          row.restRecovery={measured:true};
        }
      }
      row.after=await browser.execute(snapshot);
      if(row.after.tier!==1||row.after.profile!=='T1')throw Error('tier/profile changed during action');
      row.ok=true;
    } catch(error) {
      row.error={message:String(error),stack:error.stack};row.reason=String(error);blocked=id;result.earliestStep??=id;
      row.failureKind=error.gameDefect?'GAME_DEFECT':'CAPTURE';row.likelyOwner=error.owner??null;
      // A consumed serving with failed needs recovery leaves healthy controls.
      // Preserve the failed row and independently measure real bench recovery.
      if(id==='eat'&&row.consumption?.confirmed){blocked=null;row.continueReason='actual consumption completed; needs recovery failed; UI remains usable';}
    }
    finally {
      row.finishedAt=new Date().toISOString();
      try {row.after??=await browser.execute(snapshot);row.afterScreenshot=await browser.screenshot(`step-${id}-after.png`);}catch(error){row.ok=false;row.captureError=String(error);blocked=id;}
      host.save(`step-${id}.json`,row);
    }
  }
  let appBlock=null;
  try {await leaveInterior(browser,host);}catch(error){appBlock='street return';result.appPreparationFailure=String(error);}
  for(const row of result.apps) {
    row.startedAt=new Date().toISOString();row.reason=null;
    try {
      row.before=await browser.execute(snapshot);row.beforeScreenshot=await browser.screenshot(`app-${row.id}-before.png`);
      if(appBlock)throw Error(`not attempted after broken app ${appBlock}; preserving its UI`);
      row.surface=await openApp(browser,host,row.id);row.after=await browser.execute(snapshot);
      if(row.after.tier!==1||row.after.profile!=='T1')throw Error('tier/profile changed during app capture');
      row.ok=true;
      if(row.id==='rep')row.onlineFunctionality={measured:null,reason:'expected locked solo surface; no online claim'};
    } catch(error) {
      row.error={message:String(error),stack:error.stack};row.reason=String(error);result.earliestStep??='app:'+row.id;
      const current=await browser.execute(snapshot);
      if(row.id==='rep'&&!current.online&&!current.phone.mounted.length&&!current.phone.errors.length){
        row.expectedSoloPolicy={soloOk:false,observed:'launcher entry absent; no locked panel is exposed',onlineFunctionality:null};
      }else appBlock??=row.id;
    }
    finally {
      row.finishedAt=new Date().toISOString();
      try {row.after??=await browser.execute(snapshot);row.afterScreenshot=await browser.screenshot(`app-${row.id}-after.png`);}catch(error){row.ok=false;row.captureError=String(error);appBlock??=row.id;}
      host.save(`app-${row.id}.json`,row);
    }
  }
  const buffered=await browser.execute(()=>window.__nx119?.events??[]);for(const event of buffered)server.add(event);
  result.pageErrors=server.events('game');result.complete=result.steps.every(row=>row.ok)&&result.apps.every(row=>row.ok);
}

async function selfTest() {
  const {default:assert}=await import('node:assert/strict');
  const vm=await import('node:vm');
  let passed=0;
  const check=async(name,fn)=>{await fn();passed++;console.log(`NX119_SELF_TEST ok ${passed} ${name}`);};
  const good=()=>({complete:true,steps:STEP_IDS.map(id=>({id,ok:true})),apps:APP_IDS.map(id=>({id,ok:true})),pageErrors:[]});
  await check('staged regression: only the complete route passes',()=>{
    assert.deepEqual(evaluateFirstHour(good()),{ok:true,reasons:[]});
    for(const mutate of [r=>r.steps.pop(),r=>r.apps.pop(),r=>r.steps[2].ok=false,r=>r.pageErrors.push('fixture page error'),
      r=>r.complete=false,r=>r.apps.push(r.apps[0]),r=>r.apps[0].ok=false,r=>r.steps.push(r.steps[0]),r=>r.steps[0].id='unknown']){
      const r=good();mutate(r);assert.equal(evaluateFirstHour(r).ok,false);
    }
  });
  await check('malformed, missing, duplicate, extra and truthy rows fail closed',()=>{
    for(const value of [null,undefined,false,[],{},'route'])assert.equal(evaluateFirstHour(value).ok,false);
    for(const field of ['steps','apps','pageErrors','complete']){const r=good();delete r[field];assert.equal(evaluateFirstHour(r).ok,false);}
    for(const field of ['steps','apps'])for(const bad of [null,{},'rows',[null],Array(5)]){const r=good();r[field]=bad;assert.equal(evaluateFirstHour(r).ok,false);}
    for(const field of ['steps','apps']){
      const duplicate=good();duplicate[field][1]={...duplicate[field][0]};assert.equal(evaluateFirstHour(duplicate).ok,false);
      const extra=good();extra[field].push({id:'unexpected',ok:true});assert.equal(evaluateFirstHour(extra).ok,false);
      const truthy=good();truthy[field][0].ok=1;assert.equal(evaluateFirstHour(truthy).ok,false);
    }
    const errors=good();errors.pageErrors={length:0};assert.equal(evaluateFirstHour(errors).ok,false);
  });
  await check('verdict is deterministic and does not mutate frozen input',()=>{
    const r=good();for(const rows of [r.steps,r.apps]){rows.forEach(Object.freeze);Object.freeze(rows);}Object.freeze(r.pageErrors);Object.freeze(r);
    const before=JSON.stringify(r);assert.deepEqual(evaluateFirstHour(r),evaluateFirstHour(r));assert.equal(JSON.stringify(r),before);
    assert.equal(evaluateFirstHour({...good(),context:{tier:1,profile:'T1'}}).ok,true);
    for(const context of [{tier:3,profile:'T1'},{tier:1,profile:'T3'},null])assert.equal(evaluateFirstHour({...good(),context}).ok,false);
  });
  await check('fixture error/clean verdicts and incomplete observer controls',()=>{
    const clean={schema:'nx119.fixture/1',complete:true,observerInstalled:true,events:[]};
    assert.equal(evaluateFixture(clean).ok,true);
    for(const type of ['error','unhandledrejection','console.error','worker.error','worker.reply.error','observer-overflow'])assert.equal(evaluateFixture({...clean,events:[{type}]}).ok,false);
    for(const bad of [null,{}, {...clean,events:null},{...clean,observerInstalled:false},{...clean,complete:false}])assert.equal(evaluateFixture(bad).ok,false);
  });
  await check('rerun provenance rejects obsolete source and context pins',async()=>{
    const measured=()=>({...good(),sourceSha:BASE_SHA,context:{tier:1,profile:'T1',sourceSha:BASE_SHA}});
    assert.equal(evaluateFirstHour(measured()).ok,true);
    for(const sourceSha of ['184485a6785ab14bccdf12b9ca5f164cd81ef5ca','ad37da55eb9216e1214e1d3bed643e2f106bee81','noibo','',null]) {
      assert.equal(evaluateFirstHour({...measured(),sourceSha}).ok,false);
      assert.equal(evaluateFirstHour({...measured(),context:{tier:1,profile:'T1',sourceSha}}).ok,false);
    }
    await assert.rejects(()=>main(['--base','ad37da55eb9216e1214e1d3bed643e2f106bee81','--out','unused']),/must match the pinned dispatch commit/);
  });
  await check('G10/I1 recorded consumption failure stays red even if complete is asserted',()=>{
    const route=good();route.steps.find(row=>row.id==='eat').ok=false;
    assert.equal(evaluateFirstHour(route).ok,false);
    route.complete=false;assert.equal(evaluateFirstHour(route).ok,false);
  });
  await check('locked desktop is detected without a browser or host writes',()=>{
    const read=(text,power='Powerd - Prevent sleep while display is on')=>desktopState({execFileSync:(command,args,options)=>{
      assert.ok(options.timeout<=5000);
      if(command==='/usr/bin/pmset'){assert.deepEqual(args,['-g','assertions']);return power;}
      assert.equal(command,'/usr/sbin/ioreg');assert.deepEqual(args,['-n','Root','-d','1','-a']);return text;
    }});
    assert.equal(read('<key>IOConsoleLocked</key><true/>').locked,true);
    assert.equal(read('<key>CGSSessionScreenIsLocked</key><true/>').locked,true);
    assert.equal(read('<key>IOConsoleLocked</key><false/>').locked,false);
    const unsupported=read('<dict/>');assert.equal(unsupported.supported,false);assert.equal(unsupported.locked,null);assert.ok(unsupported.reason);
    const active=read('<key>kCGSSessionOnConsoleKey</key><true/><key>kCGSessionLoginDoneKey</key><true/>');
    assert.equal(active.supported,true);assert.equal(active.locked,false);assert.equal(active.displayAwake,true);
    const asleep=read('<key>IOConsoleLocked</key><false/>','');assert.equal(asleep.displayAwake,null);assert.ok(asleep.displayReason);
  });
  await check('head overlay precedes scripts and preserves all other HTML bytes',()=>{
    const original='<!doctype html><html><HEAD data-test="1"><script src="game.js"></script></HEAD><body>control</body></html>';
    const overlaid=injectHead(original,'game'),start=overlaid.indexOf('<script>'),end=overlaid.indexOf('</script>',start)+9;
    assert.equal(overlaid.slice(0,start)+overlaid.slice(end),original);
    assert.ok(start<overlaid.indexOf('src="game.js"'));assert.throws(()=>injectHead('<body>missing head</body>','game'));
  });
  await check('native Start waits for loading and aria-disabled readiness',()=>{
    const button=({loading=false,aria=false,hidden=false,disabled=false}={})=>({hidden,disabled,classList:{contains:()=>loading},
      getAttribute:()=>aria?'true':'false',getClientRects:()=>hidden?[]:[{}]});
    const select=(solo,start)=>vm.runInNewContext(`(${startControl.toString()})()`,{
      document:{querySelector:id=>id==='#mpSolo'?solo:start},getComputedStyle:()=>({display:'block',visibility:'visible'}),
    },{timeout:1000});
    assert.equal(select(null,button({loading:true,aria:true})),null);
    assert.equal(select(null,button({aria:true})),null);
    assert.equal(select(null,button({loading:true})),null);
    assert.equal(select(null,button()),'#startBtn');
    assert.equal(select(button(),button()),'#mpSolo');
    assert.equal(select(button({hidden:true}),button()),'#startBtn');
  });
  await check('walking plans go around measured obstacles without writing the player',()=>{
    const p=Object.freeze({x:0,y:2,z:0}),world={isFree:(x,z)=>!(x>3&&x<5&&z<4&&z>-4)};
    const run=target=>vm.runInNewContext(`(${planNativeWalk.toString()})(target,1.2)`,{
      window:{__nx119Game:{pState:{pos:p},world,surfaceY:()=>2},__hp:{footprints:{blocked:()=>false}}},target,
    },{timeout:1000});
    const plan=run({x:8,z:0});assert.equal(plan.ok,true);assert.ok(plan.waypoints.some(v=>Math.abs(v.z)>=4));
    assert.ok(Math.hypot(plan.waypoints.at(-1).x-8,plan.waypoints.at(-1).z)<1.2);assert.deepEqual(p,{x:0,y:2,z:0});
  });
  await check('early observers retain error/rejection/console/worker events without suppression',()=>{
    const win=new EventTarget();class WorkerStub extends EventTarget {constructor(url){super();this.url=url;}}
    win.Worker=WorkerStub;let nativeCalls=0;
    const nativeConsole={error:()=>{nativeCalls++;}},original=nativeConsole.error;
    const sandbox={window:win,console:nativeConsole,location:{href:'http://127.0.0.1/control'},performance:{now:()=>1},fetch:()=>Promise.resolve(),Date,Error,Proxy,Reflect};
    vm.runInNewContext(`(${installObservers.toString()})('game','/events');`,sandbox,{timeout:1000});
    win.dispatchEvent(Object.assign(new Event('error'),{message:'early bootstrap throw',filename:'game.js',lineno:2,colno:3,error:new Error('early bootstrap throw')}));
    win.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason:new Error('rejected')}));
    nativeConsole.error('console raw',new Error('console detail'));
    const worker=new win.Worker('own-worker.js');assert.ok(worker instanceof WorkerStub);
    worker.dispatchEvent(Object.assign(new Event('error'),{message:'worker raw'}));
    worker.dispatchEvent(Object.assign(new Event('message'),{data:{type:'error',error:'caught worker reply'}}));
    const types=Array.from(win.__nx119.events,e=>e.type);
    assert.deepEqual(types,['error','unhandledrejection','console.error','worker.error','worker.reply.error']);assert.equal(nativeCalls,1);
    const route=good();route.pageErrors=win.__nx119.events;assert.equal(evaluateFirstHour(route).ok,false);
    win.__nx119.dispose();assert.equal(nativeConsole.error,original);assert.equal(win.Worker,WorkerStub);
    win.dispatchEvent(new Event('error'));assert.equal(win.__nx119.events.length,5);
  });
  await check('asset commit alone never bypasses the required ancestry proof',async()=>{
    const fs={readFileSync:()=>`export const ASSETS_SHA = '${'a'.repeat(40)}';`};
    const path=(await import('node:path')).posix;
    const fake={fs,path,record:()=>{},git:args=>{if(args[0]==='rev-parse')throw Error('ref absent');return '';}};
    await assert.rejects(()=>assetPreflight(fake,'/owned','base'),/no permitted assets-storage ref/);
    fake.git=args=>args[0]==='rev-parse'?'b'.repeat(40):'';
    assert.equal((await assetPreflight(fake,'/owned','base')).ok,true);
    fake.git=args=>{if(args[0]==='diff')return 'js/main.js';return '';};
    await assert.rejects(()=>assetPreflight(fake,'/owned','base'),/game inputs differ/);
  });
  const virtualLock=async()=>{
    const path=(await import('node:path')).posix,dirs=new Set(['/virtual']),files=new Map(),events=[],live=new Set([process.pid]);
    let serial=0,onMkdir=()=>{};
    const error=code=>Object.assign(Error(code),{code});
    const fs={
      mkdirSync(p,options){if(dirs.has(p)){if(options?.recursive)return;throw error('EEXIST');}dirs.add(p);onMkdir(p);},
      writeFileSync(p,value){files.set(p,String(value));},readFileSync(p){if(!files.has(p))throw error('ENOENT');return files.get(p);},
      existsSync:p=>dirs.has(p)||files.has(p),
      rmSync(p){for(const key of [...dirs])if(key===p||key.startsWith(p+'/'))dirs.delete(key);for(const key of [...files.keys()])if(key===p||key.startsWith(p+'/'))files.delete(key);},
      rmdirSync:p=>dirs.delete(p),
    };
    const host={fs,path,crypto:{randomUUID:()=>`test-owner-${++serial}`},pause:async()=>{},record:(type,detail)=>events.push({type,...detail}),hash:x=>x,alive:pid=>live.has(pid)};
    const dir='/virtual/safari.lock',put=(owner,child='')=>{dirs.add(dir+child);files.set(dir+child+'/owner.json',JSON.stringify(owner));};
    return {host,dir,put,dirs,files,live,events,setMkdir:fn=>{onMkdir=fn;}};
  };
  await check('Safari lock retains a live tracked child and releases only its matching owner',async()=>{
    const v=await virtualLock(),release=await takeDirectoryLock(v.host,v.dir,'control',0);
    v.live.add(42);release.track(42);assert.equal(release(),false);assert.ok(v.dirs.has(v.dir));
    v.live.delete(42);assert.equal(release(),true);assert.equal(v.dirs.has(v.dir),false);
    assert.deepEqual(v.events.filter(e=>['lock-acquire','lock-release'].includes(e.type)).map(e=>e.type),['lock-acquire','lock-release']);
    const next=await takeDirectoryLock(v.host,v.dir,'control',0);
    v.put({pid:process.pid,token:'replacement',pids:[]});assert.equal(next(),false);assert.ok(v.dirs.has(v.dir));process.removeListener('exit',next);
  });
  await check('old live owners, live nested children and malformed owners cannot be stolen',async()=>{
    for(const kind of ['old-live','live-driver','nested-live','missing-owner','malformed-owner']) {
      const v=await virtualLock();v.live.add(42);
      if(kind==='old-live')v.put({pid:42,token:'old',pids:[],at:'1970-01-01T00:00:00Z'});
      if(kind==='live-driver')v.put({pid:41,token:'dead-parent',pids:[42]});
      if(kind==='nested-live'){v.put({pid:41,token:'dead-parent',pids:[]});v.put({pid:42,token:'nested',pids:[]},'/child');}
      if(kind==='missing-owner')v.dirs.add(v.dir);
      if(kind==='malformed-owner')v.put({pid:0,token:'malformed',pids:[]});
      await assert.rejects(()=>takeDirectoryLock(v.host,v.dir,'control',0),/lock timeout/);assert.ok(v.dirs.has(v.dir));
      assert.equal(v.events.some(e=>e.type==='lock-reclaim'),false);
    }
  });
  await check('dead owners are reclaimed only after token and child rechecks',async()=>{
    const v=await virtualLock();v.put({pid:41,token:'dead',pids:[42]});
    const release=await takeDirectoryLock(v.host,v.dir,'control',0);assert.equal(v.events[0].type,'lock-reclaim');assert.equal(release(),true);
    const race=await virtualLock();race.put({pid:41,token:'observed',pids:[]});race.live.add(42);
    race.setMkdir(p=>{if(p===race.dir+'.reap')race.put({pid:42,token:'replaced-during-recheck',pids:[]});});
    await assert.rejects(()=>takeDirectoryLock(race.host,race.dir,'control',0),/lock timeout/);
    assert.equal(JSON.parse(race.files.get(race.dir+'/owner.json')).token,'replaced-during-recheck');assert.equal(race.events.length,0);
  });
  console.log(`NX119_SELF_TEST pass=${passed} fail=0 browser=none`);
  const {test}=await import('node:test');
  test.todo('G10/I1: actual food-stall consumption must recover solo fullness');
  test.todo('NX119/QA: native bench approach still needs a successful seated capture');
}

async function main(argv) {
  if(argv.includes('--self-test')){await selfTest();return 0;}
  const options={};
  for(let i=0;i<argv.length;i++) {
    if(!['--out','--base','--fixture-result'].includes(argv[i])||!argv[i+1]||argv[i+1].startsWith('--'))throw Error('usage: nx119_safari_first_hour.mjs --out DIR [--base SHA] | --self-test | --fixture-result JSON --out DIR');
    if(options[argv[i]])throw Error('duplicate option: '+argv[i]);options[argv[i]]=argv[++i];
  }
  if(options['--base']!==undefined && options['--base']!==BASE_SHA)throw Error('--base must match the pinned dispatch commit '+BASE_SHA);
  if(!options['--out'])throw Error('--out is required; evidence must be outside the checkout');
  const [{default:fs},{default:path},{default:os},{default:crypto},http,net,child,url]=await Promise.all([
    import('node:fs'),import('node:path'),import('node:os'),import('node:crypto'),import('node:http'),import('node:net'),import('node:child_process'),import('node:url'),
  ]);
  const root=path.resolve(url.fileURLToPath(new URL('../../../',import.meta.url))),out=path.resolve(options['--out']);
  if(out===root||out.startsWith(root+path.sep))throw Error('evidence output is inside checkout');
  fs.mkdirSync(out,{recursive:true});
  const realOut=fs.realpathSync(out),realRoot=fs.realpathSync(root);
  if(realOut===realRoot||realOut.startsWith(realRoot+path.sep))throw Error('evidence output resolves inside checkout');
  if(fs.readdirSync(out).length)throw Error('evidence directory must be empty; preserve previous captures');
  const save=(name,value)=>{
    if(path.basename(name)!==name)throw Error('invalid evidence name');
    const bytes=Buffer.isBuffer(value)?value:Buffer.from(typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
    host.fileCount++;host.bytes+=bytes.length;
    if(host.fileCount>380||host.bytes>480*MiB)throw Error('evidence budget exceeded');
    fs.writeFileSync(path.join(out,name),bytes);
  };
  const hash=text=>crypto.createHash('sha256').update(text).digest('hex');
  if(options['--fixture-result']) {
    const value=JSON.parse(fs.readFileSync(path.resolve(options['--fixture-result']),'utf8')),verdict=evaluateFixture(value);
    fs.writeFileSync(path.join(out,'fixture-verdict.json'),JSON.stringify({verdict,exit:verdict.ok?0:1,source:options['--fixture-result'],browserSessionsCreated:0},null,2)+'\n');
    console.log(`NX119_FIXTURE ok=${verdict.ok} events=${value?.events?.length??'missing'} exit=${verdict.ok?0:1}`);return verdict.ok?0:1;
  }
  const controller=new AbortController(),signal=controller.signal;
  const abort=()=>controller.abort(Error('capture interrupted'));
  process.once('SIGTERM',abort);process.once('SIGINT',abort);
  const watchdog=setTimeout(()=>controller.abort(Error('NX119 capture watchdog: 85 minute deadline')),85*60*1000);
  const pause=(ms,waitSignal)=>new Promise((resolve,reject)=>{
    if(waitSignal?.aborted){reject(waitSignal.reason);return;}
    const done=()=>{waitSignal?.removeEventListener('abort',onAbort);resolve();};
    const timer=setTimeout(done,ms),onAbort=()=>{clearTimeout(timer);waitSignal.removeEventListener('abort',onAbort);reject(waitSignal.reason);};
    waitSignal?.addEventListener('abort',onAbort,{once:true});
  });
  let recordCount=0;
  const record=(type,detail={})=>{
    if(recordCount++>20000){host.overflow=true;return;}
    fs.appendFileSync(path.join(out,'run-events.jsonl'),JSON.stringify({at:new Date().toISOString(),type,...detail})+'\n');
  };
  const host={fs,path,os,crypto,http,net,...child,root,out,signal,pause,hash,record,save,fileCount:0,bytes:0,overflow:false,sessionCount:0,
    base:options['--base']??BASE_SHA,entry:url.fileURLToPath(import.meta.url),
    git:args=>child.execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:8*MiB,stdio:['ignore','pipe','pipe']}),
    runNode:(args,ms)=>child.spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:ms,maxBuffer:MiB,windowsHide:true}),
    async until(label,fn,ms){const deadline=Date.now()+ms;while(Date.now()<deadline){signal.throwIfAborted();const value=await fn();if(value)return value;await pause(350,signal);}throw Error('deadline: '+label);},
  };
  const result={schema:'nx119.first-hour/1',sourceSha:host.base,startedAt:new Date().toISOString(),complete:false,
    steps:STEP_IDS.map(id=>({id,ok:false,before:null,after:null,reason:'not attempted'})),
    apps:APP_IDS.map(id=>({id,ok:false,before:null,after:null,reason:'not attempted'})),pageErrors:[],
    machine:{platform:os.platform(),arch:os.arch(),release:os.release(),cpu:os.cpus()[0]?.model??null,logicalCPUs:os.cpus().length,memoryBytes:os.totalmem()},
    fixtures:null,toolVerified:{pureControls:'run --self-test separately',nativeFixtureControls:null},
    measurement:{tier:null,gpu:null,browser:null,effectiveProfile:null,configId:null,reason:'browser not launched'},
    assets:null,browserSessionsCreated:0,earliestStep:null,
  };
  host.machine=result.machine;
  let server,browser,releaseSafari,releaseGpu,stage='source preflight',cleanupOK=true;
  try {
    if(!/^[a-f0-9]{40}$/.test(host.base))throw Error('--base must be a full dispatch commit SHA');
    host.git(['cat-file','-e',`${host.base}^{commit}`]);
    record('capture-start',{sourceSha:host.base,toolSha256:hash(fs.readFileSync(host.entry)),machine:result.machine});
    stage='ASSET_PREFLIGHT';result.assets=await assetPreflight(host,root,host.base);
    if(process.platform!=='darwin'||process.arch!=='arm64')throw Error('native arm64 macOS is required for Safari capture');
    stage='desktop preflight';result.desktop=desktopState(host);host.save('desktop-state.json',result.desktop);record('desktop-state',result.desktop);
    if(result.desktop.locked)throw Error('HOST_ENV: desktop locked; native Safari requires an unlocked console');
    if(!result.desktop.supported)throw Error('HOST_ENV: '+result.desktop.reason);
    if(result.desktop.displayAwake!==true)throw Error('HOST_ENV: '+result.desktop.displayReason);
    stage='asset publication';
    const work=path.resolve(process.env.HPW_WORK??path.join(os.homedir(),'hp-world-work'));
    const cache=await prepareAssets(host,result.assets,work,signal);result.assets.cache=cache;
    stage='Safari lock';
    const lockRoot=path.resolve(process.env.HPW_MAC_LOCK_ROOT??path.join(work,'.locks'));
    releaseSafari=await takeDirectoryLock(host,path.join(lockRoot,'safari.lock'),'NYDacc NX119 native Safari',20*60*1000,signal);
    stage='GPU lease';
    const {acquireGpu,gpuChromeArgs}=await import('../gpulock.mjs');
    if(!gpuChromeArgs().includes('--use-angle=metal'))throw Error('Mac gpulock compatibility preload is missing; preserve NODE_OPTIONS');
    releaseGpu=await acquireGpu('NX119 native Safari first-hour',60000);
    record('gpu-acquire',{dir:releaseGpu.lockDir??null,inherited:!!process.env.HPW_MAC_GPU_LEASE,
      chromeAdapterArgs:gpuChromeArgs(),safariFlags:null,safariFlagsReason:'native Safari does not use Chromium launch flags'});
    stage='static server';server=await overlayServer(host,cache,signal);
    stage='Safari session';browser=await safariDriver(host,signal,releaseSafari,releaseGpu);result.browserSessionsCreated=1;
    stage='native fixture controls';result.fixtures=await captureFixtures(host,browser,server);result.toolVerified.nativeFixtureControls=true;
    stage='boot';await captureRoute(host,browser,server,result);
    result.measurement={tier:result.context?.tier??null,gpu:result.context?.gpu??null,browser:browser.session.capabilities??null,
      effectiveProfile:result.context?.profile??null,configId:result.config?.id??null,reason:null};
  } catch(error) {
    if(process.platform==='darwin'&&(browser||stage==='desktop preflight'))try {result.desktopAtFailure=desktopState(host);record('desktop-state-at-failure',result.desktopAtFailure);}catch(readError){record('desktop-state-error',{error:String(readError)});}
    result.assets??=host.assetCheck??null;
    result.failure={stage,message:String(error),stack:error.stack,pageScriptError:error.pageScriptError??false,pageStack:error.pageStack??null};result.complete=false;
    result.earliestStep??=stage==='boot'&&error.pageScriptError?'origin':stage;record('capture-failure',result.failure);
    if(stage==='ASSET_PREFLIGHT')host.save('preflight.json',{sourceSha:host.base,assets:result.assets,failure:result.failure,browserSessionsCreated:host.sessionCount});
  } finally {
    if(browser) {
      if(result.failure)try {result.failureState=await browser.execute(snapshot);host.save('failure-state.json',result.failureState);await browser.screenshot('failure.png');}catch(error){record('failure-capture-error',{error:String(error)});}
      try {const buffered=await browser.execute(()=>window.__nx119?.events??[]);for(const event of buffered)server.add(event);await browser.execute(()=>window.__nx119?.dispose());}
      catch(error){record('observer-cleanup-error',{error:String(error)});cleanupOK=false;}
      try {await browser.close();}catch(error){record('cleanup-error',{error:String(error)});cleanupOK=false;}
    }
    if(server){result.pageErrors=server.events('game');if(server.overLimit())host.overflow=true;await server.close().catch(error=>{record('cleanup-error',{error:String(error)});cleanupOK=false;});}
    if(releaseSafari){const released=releaseSafari();if(!released)cleanupOK=false;}
    if(releaseGpu){releaseGpu();record('gpu-release',{dir:releaseGpu.lockDir??null});}
    result.browserSessionsCreated=host.sessionCount;
    clearTimeout(watchdog);process.removeListener('SIGTERM',abort);process.removeListener('SIGINT',abort);
  }
  if(result.context)result.measurement={tier:result.context.tier,gpu:result.context.gpu,browser:browser?.session.capabilities??null,
    effectiveProfile:result.context.profile,configId:result.config?.id??null,reason:result.config?null:'route stopped before config resolved'};
  else if(browser)result.measurement={tier:result.bootContext?.tier??null,gpu:result.bootContext?.gpu??null,browser:browser.session.capabilities??null,
    effectiveProfile:result.bootContext?.profile??null,configId:null,reason:result.bootContext?'pre-Start snapshot only; enabled-v2 frame context not established':'session created; game context unavailable'};
  result.cleanupOK=cleanupOK;result.finishedAt=new Date().toISOString();
  result.verdict=evaluateFirstHour(result);
  if(result.failure)result.verdict.reasons.push(`${result.failure.stage}: ${result.failure.message}`);
  if(result.toolVerified.nativeFixtureControls!==true)result.verdict.reasons.push('native fixture controls unverified');
  if(!cleanupOK)result.verdict.reasons.push('owned resource cleanup failed');
  if(host.overflow)result.verdict.reasons.push('capture overflow; raw evidence incomplete');
  result.verdict.ok=result.verdict.reasons.length===0;
  const earliest=result.steps.find(row=>row.id===result.earliestStep);
  result.status=result.verdict.ok?'GO':result.desktopAtFailure?.locked||result.failure?.message?.includes('HOST_ENV:')?'NO-GO: HOST_ENV '+result.failure?.message:result.failure?.stage==='ASSET_PREFLIGHT'?'NO-GO: ASSET_PREFLIGHT':result.failure?.pageScriptError?'NO-GO: GAME_DEFECT '+result.earliestStep:result.failure?'NO-GO: CAPTURE '+result.earliestStep:
    `NO-GO: ${earliest?.failureKind==='GAME_DEFECT'||result.pageErrors.length?'GAME_DEFECT':'CAPTURE'} `+(result.earliestStep??(result.pageErrors.length?'page-errors':'incomplete'));
  if(!result.verdict.ok&&result.steps.every(row=>row.ok)&&result.apps.every(row=>row.ok)&&!result.pageErrors.length)result.status='NO-GO: CAPTURE '+(result.failure?.stage??'validation');
  host.save('result.json',result);record('capture-end',{status:result.status,cleanupOK,browserSessionsCreated:result.browserSessionsCreated});
  console.log(`NX119 ok=${result.verdict.ok} sessions=${result.browserSessionsCreated} steps=${result.steps.filter(r=>r.ok).length}/5 apps=${result.apps.filter(r=>r.ok).length}/9 pageErrors=${result.pageErrors.length}`);
  console.log('STATUS: '+result.status);return result.verdict.ok?0:1;
}

if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(code=>{process.exitCode=code;},error=>{console.error(error.stack??String(error));process.exitCode=1;});
}
