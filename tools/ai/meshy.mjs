// Meshy client: bounded spending, no POST retries, immediate asset archival.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { guardText } from './ds_min.mjs';

const ROOT = 'C:/Users/Admin/hp-world-work/meshy';
const KEY = 'C:/Users/Admin/.meshy/key';
const API = 'https://api.meshy.ai';
export const BANNED = /\b(mu online|naraka|bladepoint|genshin|honkai|zelda|fortnite|pubg|free ?fire|valorant|league of legends|lol skin|overwatch|final fantasy|disney|pixar|marvel|ghibli|nintendo|pok[eé]mon|nike|adidas|gucci|louis vuitton|supreme|chanel|starbucks|coca[- ]?cola|in the style of)\b/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const safe = s => String(s).replace(/[^a-zA-Z0-9_.-]/g, '_').replace(/^\.+$/, '_').slice(0, 150) || '_';
const retryDelay = (value, fallback = 10000) => {
  const delay = value ? (/^\d+(\.\d+)?$/.test(value) ? Number(value)*1000 : Date.parse(value)-Date.now()) : fallback;
  return Number.isFinite(delay) ? Math.max(0,delay) : fallback;
};
const endpointPath = e => {
  if (!/^\/openapi\/v[12]\/[a-z0-9/-]+$/.test(e)) throw Error('Invalid Meshy endpoint');
  return e;
};
export function estimateCredits(endpoint, p = {}) {
  const e = endpointPath(endpoint).split('/').at(-1);
  if (['image-to-3d', 'multi-image-to-3d'].includes(e)) {
    if (p.model_type && p.model_type !== 'standard') throw Error('Unsupported pricing model_type');
    if (p.ai_model && !['meshy-7.1', 'latest'].includes(p.ai_model)) throw Error('Only verified meshy-7.1/latest pricing enabled');
    if (p.geometry_resolution && !['standard','2k','4k'].includes(p.geometry_resolution)) throw Error('Unsupported geometry resolution');
    return 20 + (['2k','4k'].includes(p.geometry_resolution) || (!p.geometry_resolution && p.ultra_mode === true) ? 5 : 0) + (p.should_texture === false ? 0 : p.texture_resolution === '8k' ? 15 : 10);
  }
  if (e === 'retexture') return p.texture_resolution === '8k' ? 15 : 10;
  if (['rigging', 'remesh', 'uv-unwrap'].includes(e)) return 5;
  if (e === 'text-to-motion') {
    if (!['prime','swift'].includes(p.mode) || typeof p.prompt !== 'string' || !p.prompt.trim() || p.prompt.length > 400 || !Number.isFinite(p.duration) || p.duration < 2 || p.duration > 10 || p.duration * 2 % 1) throw Error('Invalid text-to-motion mode, prompt or duration');
    return p.mode === 'prime' ? 10 : 3;
  }
  if (e === 'animations') {
    const selectors=['action_id','action_ids','motion_task_id'].filter(k=>p[k]!==undefined);
    if(selectors.length!==1)throw Error('Animations require exactly one motion selector');
    if(p.motion_task_id!==undefined) {
      if(typeof p.motion_task_id!=='string'||!p.motion_task_id.trim())throw Error('Invalid motion task ID');
      return 3;
    }
    const ids=Array.isArray(p.action_id)?p.action_id:Array.isArray(p.action_ids)?p.action_ids:[p.action_id];
    if (!ids.length||ids.length>8||ids.some(id=>!Number.isInteger(id)||id<0)) throw Error('Animations require 1–8 numeric action IDs');
    return 3 * ids.length;
  }
  if (['convert', 'resize'].includes(e)) return 1;
  throw Error('Endpoint has no verified price; refusing creation');
}
export function sanitizeParams(value, name = '') {
  if (Array.isArray(value)) return value.map(v => sanitizeParams(v, name));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, sanitizeParams(v,k)]));
  if (typeof value !== 'string') return value;
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
  if (/image.*url/i.test(name)) throw Error('Images must use data URI');
  if (BANNED.test(value)) throw Error('Prompt contains prohibited brand, game, person/style reference');
  return guardText(value, 'meshy');
}
function summary(v) {
  if (typeof v === 'string' && v.startsWith('data:')) return { data_uri: true, bytes: v.length, sha256: crypto.createHash('sha256').update(v).digest('hex') };
  if (Array.isArray(v)) return v.map(summary);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k,x]) => [k,summary(x)]));
  return v;
}
const canonical = v => JSON.stringify((function sort(x) {
  if(Array.isArray(x))return x.map(sort);
  if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])]));
  return x;
})(v));
function atomicWrite(file,data) {
  const temporary=file+'.'+crypto.randomUUID()+'.part';
  fs.writeFileSync(temporary,data,{flag:'wx'});
  // Windows scanners can briefly hold the existing manifest open. Retry only
  // the local atomic rename, never the paid HTTP POST or a partial promotion.
  for(let attempt=0;;attempt++) {
    try {fs.renameSync(temporary,file);break;}
    catch(e) {if(!['EPERM','EACCES','EBUSY'].includes(e.code)||attempt>=39)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50);}
  } // An error retains the unique partial file for inspection.
}
function manifestFile(file) {return path.join(path.dirname(file),'archive-manifest.json');}
function readManifest(file) {
  try {const m=JSON.parse(fs.readFileSync(manifestFile(file),'utf8'));return m.version===1&&m.files?m:{version:1,files:{}};}
  catch {return {version:1,files:{}};}
}
function saveReceipt(file,receipt) {
  const manifest=readManifest(file);manifest.files[path.basename(file)]=receipt;
  atomicWrite(manifestFile(file),JSON.stringify(manifest,null,2));
}
function fileReceipt(file) {
  if(!fs.lstatSync(file).isFile())throw Error('Archive entry must be a regular file');
  const hash=crypto.createHash('sha256'),buffer=Buffer.allocUnsafe(1024*1024),fd=fs.openSync(file,'r');let bytes=0;
  try {for(;;){const n=fs.readSync(fd,buffer,0,buffer.length,null);if(!n)break;hash.update(buffer.subarray(0,n));bytes+=n;}}finally{fs.closeSync(fd);}
  if(!bytes)throw Error('Empty archive entry');
  return {bytes,sha256:hash.digest('hex')};
}
export function validateArchive(files) {
  if(!Array.isArray(files)||!files.length)return false;
  try {return files.every(file=>{
    const expected=readManifest(file).files[path.basename(file)];
    if(!expected)return false;
    const actual=fileReceipt(file);
    return actual.bytes===expected.bytes&&actual.sha256===expected.sha256;
  });}catch{return false;}
}
// Explicit offline migration: attest current local bytes, without asserting past HTTP integrity.
export function sealArchive(files) {
  if(!Array.isArray(files)||!files.length)throw Error('Expected nonempty archive files');
  const receipts=files.map(file=>({file,...fileReceipt(file),source:'local_attestation',length_verified:false,at:new Date().toISOString()}));
  for(const {file,...receipt} of receipts)saveReceipt(file,receipt);
  return receipts;
}
export function sealArchiveFromReceipt(task) {
  if(task?.status!=='SUCCEEDED'||!Array.isArray(task.files)||!task.files.length)throw Error('Migration requires a successful completed task receipt with files');
  const files=task.files.map(f=>path.resolve(f));
  if(new Set(files).size!==files.length||new Set(files.map(f=>path.dirname(f))).size!==1)throw Error('Migration requires distinct files from one completed task archive');
  const dir=path.dirname(files[0]);
  const recordedFiles=JSON.parse(fs.readFileSync(path.join(dir,'files.json'),'utf8'));
  if(!Array.isArray(recordedFiles)||canonical(recordedFiles.map(f=>path.resolve(f)).sort())!==canonical([...files].sort()))throw Error('Migration files do not match completed files.json');
  const recordedTask=JSON.parse(fs.readFileSync(path.join(dir,'task.json'),'utf8'));
  const taskId=task.id??task.task_id;
  if(!taskId||recordedTask.status!=='SUCCEEDED'||(recordedTask.id??recordedTask.task_id)!==taskId)throw Error('Migration task identity/status does not match task.json');
  let existingManifest={version:1,files:{}};
  const existingManifestPath=manifestFile(files[0]);
  if(fs.existsSync(existingManifestPath)) {
    existingManifest=JSON.parse(fs.readFileSync(existingManifestPath,'utf8'));
    if(existingManifest.version!==1||!existingManifest.files||typeof existingManifest.files!=='object'||Array.isArray(existingManifest.files))throw Error('Migration cannot replace an invalid existing integrity manifest');
  }
  const receipts=files.map(file=>{
    const actual=fileReceipt(file);
    const recorded=existingManifest.files[path.basename(file)];
    if(recorded) {
      if(recorded.bytes!==actual.bytes||recorded.sha256!==actual.sha256)throw Error('Completed receipt cannot reseal an asset that contradicts its existing integrity manifest');
      return {file,...recorded};
    }
    return {file,...actual,source:'migrated-completed-receipt',task_id:taskId,length_verified:false,at:new Date().toISOString()};
  });
  if(validateArchive(files))return receipts;
  for(const {file,...receipt}of receipts)saveReceipt(file,receipt);
  return receipts;
}
export function ledgerState(rows) {
  const tasks = new Map();
  for (const r of rows) if (r.reservation) tasks.set(r.reservation, {...tasks.get(r.reservation), ...r});
  return { used: [...tasks.values()].reduce((s,r) => {
    const estimate=Math.max(0,r.estimate||0),actual=Number.isFinite(r.consumed_credits)?Math.max(0,r.consumed_credits):estimate;
    const terminal=['SUCCEEDED','FAILED','CANCELED'].includes(r.status)||r.event==='rejected';
    return s+(terminal?actual:Math.max(estimate,actual));
  },0), uncertain: [...tasks.values()].filter(r => ['reserved','uncertain'].includes(r.event)), tasks };
}
export function makeClient({ root = ROOT, keyFile = KEY, fetchFn = globalThis.fetch, lockPort = 19579, sleepFn = sleep } = {}) {
  const ledger = path.join(root, 'spend.jsonl');
  let nextRequestAt = 0;
  const downloads = new Map();
  const append = row => { fs.mkdirSync(root,{recursive:true}); fs.appendFileSync(ledger,JSON.stringify({at:new Date().toISOString(),...row})+'\n'); };
  const rows = () => fs.existsSync(ledger) ? fs.readFileSync(ledger,'utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s)) : [];
  async function locked(fn) {
    // A local listening socket is a cross-process mutex, released by close/crash; no lock-file deletion.
    for (;;) {
      const server = net.createServer();
      const acquired = await new Promise((resolve,reject)=>{server.once('error',e=>e.code==='EADDRINUSE'?resolve(false):reject(e));server.listen(lockPort,'127.0.0.1',()=>resolve(true));});
      if (!acquired) { await sleep(250); continue; }
      try { return await fn(); } finally { await new Promise(r=>server.close(r)); }
    }
  }
  async function request(endpoint, method='GET', body) {
    endpointPath(endpoint.split('?')[0]);
    const key = fs.readFileSync(keyFile,'utf8').trim();
    if (!key) throw Error('Empty Meshy key');
    if (nextRequestAt > Date.now()) await sleepFn(nextRequestAt-Date.now());
    let r;
    try { r = await fetchFn(API + endpoint, {method,headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(120000)}); }
    catch { const error=Error(`Meshy ${method} transport failure; ${method==='POST'?'uncertain creation, do not resend':'read may be retried'}`);error.network=true;throw error; }
    const retry = r.headers.get('retry-after');
    const retryMs = retryDelay(retry);
    if (retry) nextRequestAt = Math.max(nextRequestAt,Date.now()+retryMs);
    const json = await r.json().catch(()=>null);
    if (!r.ok) { const error = Error(`Meshy HTTP ${r.status} (${method}); ${method==='POST'?'do not retry creation':'read may be retried'}`); Object.assign(error,{status:r.status,retryMs});throw error; }
    return {json,retryMs};
  }
  async function get(endpoint,{deadline=Date.now()+7200000}={}) {
    for (;;) {
      if(Date.now()>=deadline)throw Error('GET retry timeout; resume the saved read/handle, never repeat POST');
      if(nextRequestAt>deadline)throw Error('Retry-After exceeds read deadline; resume later, never repeat POST');
      try { return await request(endpoint); }
      catch(e) {
        if (e.network || [429,500,502,503,504].includes(e.status)) {
          await sleepFn(Math.min(Math.max(1000,e.retryMs??10000),Math.max(0,deadline-Date.now())));continue;
        }
        throw e;
      }
    }
  }
  const balance = async () => (await get('/openapi/v1/balance')).json;
  const listTasks = async (endpoint, query={}) => (await get(endpointPath(endpoint)+'?'+new URLSearchParams({page_size:'20',sort_by:'-created_at',...query}))).json;
  function validateHandle(handle,endpoint,params) {
    endpointPath(endpoint);
    const row=ledgerState(rows()).tasks.get(handle.reservation);
    if(!row||row.task_id!==handle.id||row.endpoint!==endpoint||handle.endpoint!==endpoint||row.tag!==safe(handle.tag)||canonical(row.params)!==canonical(summary(sanitizeParams(params))))throw Error('Cached task handle does not match endpoint, tag, or requested parameters');
    return true;
  }
  async function createTask(endpoint, params, {tag='task',maxCredits=40,runCap=600}={}) {
    endpointPath(endpoint); params=sanitizeParams(params); const estimate=estimateCredits(endpoint,params);
    if (!Number.isFinite(maxCredits)||!Number.isFinite(runCap)||maxCredits<estimate||runCap>600||runCap<0) throw Error('Invalid credit cap or estimate exceeds per-call cap');
    return locked(async()=>{
      const state=ledgerState(rows());
      const tagged=[...state.tasks.values()].filter(r=>r.tag===safe(tag));
      const intended=canonical(summary(params));
      if(tagged.some(r=>r.endpoint!==endpoint||canonical(r.params)!==intended))throw Error('Tag already exists with different endpoint or parameters; choose a new tag');
      const existing=tagged.filter(r=>r.task_id).at(-1);
      if(existing) {
        if(['FAILED','CANCELED'].includes(existing.status))throw Error('Tag belongs to a failed/canceled task; choose a new tag');
        return {id:existing.task_id,endpoint:existing.endpoint,tag:existing.tag,reservation:existing.reservation,estimate:existing.estimate};
      }
      if (state.uncertain.length) throw Error('Uncertain creation: list recent tasks after >=60 seconds and recover before any new POST');
      if (state.used+estimate>runCap) throw Error('Run credit cap exceeded');
      const b=await balance(); const available=Number(b.balance ?? b.result?.balance);
      if (!Number.isFinite(available)||available<estimate) throw Error('Insufficient or unknown Meshy balance');
      const reservation=crypto.randomUUID();
      append({event:'reserved',reservation,endpoint,params:summary(params),tag:safe(tag),estimate,balance_before:available,reserved_at:new Date().toISOString()});
      let result;
      try { result=(await request(endpoint,'POST',params)).json; }
      catch(e) { append({event:e.status && e.status<500 && e.status!==408?'rejected':'uncertain',reservation,...(e.status && e.status<500 && e.status!==408?{consumed_credits:0}:{}),status:e.status??'network'});if(e.status===429)await sleepFn(Math.max(1000,e.retryMs));throw e; }
      const id=typeof result?.result==='string'?result.result:result?.result?.id??result?.id;
      if (!id) {append({event:'uncertain',reservation});throw Error('Creation response has no task id; recovery required');}
      append({event:'created',reservation,task_id:id,endpoint,tag:safe(tag),params:summary(params),estimate});
      return {id,endpoint,tag:safe(tag),reservation,estimate};
    });
  }
  async function downloadTask(task,{tag='task',id=task.id??task.task_id??'task'}={}) {
    const out=path.join(root,'out',safe(tag),safe(id));fs.mkdirSync(out,{recursive:true});
    atomicWrite(path.join(out,'task.json'),JSON.stringify(task,null,2));
    const urls=new Map();
    function walk(v,parts=[]) { if(typeof v==='string'&&/^https:\/\//.test(v)) {if(!urls.has(v))urls.set(v,parts.join('_'));} else if(Array.isArray(v))v.forEach((x,i)=>walk(x,[...parts,i]));else if(v&&typeof v==='object')for(const [k,x]of Object.entries(v))walk(x,[...parts,k]); }
    walk(task);const files=[];
    for (const [url,label] of urls) {
      const ext=path.extname(new URL(url).pathname).replace(/[^.a-zA-Z0-9]/g,'').slice(0,12)||'.bin';
      const file=path.join(out,safe(label)+'-'+crypto.createHash('sha256').update(url).digest('hex').slice(0,10)+ext);
      if (!downloads.has(file)) downloads.set(file,(async()=>{
       if (!validateArchive([file])) {
        let r;
        for(let attempt=0;attempt<5;attempt++) {
          try { r=await fetchFn(url,{signal:AbortSignal.timeout(300000)}); }
          catch { if(attempt===4)throw Error('Asset download transport failure; resume downloadTask');await sleepFn(10000);continue; }
          if(r.ok)break;
          if(![429,500,502,503,504].includes(r.status))throw Error(`Asset download HTTP ${r.status}`);
          const retry=r.headers.get('retry-after');
          await sleepFn(Math.max(1000,retryDelay(retry)));
        }
        if(!r.ok)throw Error(`Asset download HTTP ${r.status}`);
        const rawLength=r.headers.get('content-length');
        const contentEncoding=r.headers.get('content-encoding');
        const expected=rawLength!==null&&(!contentEncoding||contentEncoding==='identity')?Number(rawLength):null;
        if(expected!==null&&(!Number.isSafeInteger(expected)||expected<0))throw Error('Invalid asset Content-Length');
        const temporary=file+'.'+crypto.randomUUID()+'.part';
        const fd=fs.openSync(temporary,'wx');
        const hash=crypto.createHash('sha256');let bytes=0;
        try {
          if(!r.body)throw Error('Empty asset response body');
          for await(const chunk of r.body) {
            const buffer=Buffer.from(chunk);let offset=0;
            while(offset<buffer.length)offset+=fs.writeSync(fd,buffer,offset,buffer.length-offset);
            hash.update(buffer);bytes+=buffer.length;
          }
          if(!bytes)throw Error('Empty asset response');
          if(expected!==null&&bytes!==expected)throw Error('Asset Content-Length mismatch; partial retained, final archive unchanged');
          fs.fsyncSync(fd);
        }finally {fs.closeSync(fd);}
        const receipt={bytes,sha256:hash.digest('hex'),source:'download',content_length:rawLength===null?null:Number(rawLength),content_encoding:contentEncoding,length_verified:expected!==null,at:new Date().toISOString()};
        fs.renameSync(temporary,file);
        saveReceipt(file,receipt);
       }
      })().finally(()=>{downloads.delete(file);}));
      await downloads.get(file);files.push(file);
    }
    atomicWrite(path.join(out,'files.json'),JSON.stringify(files,null,2));return files;
  }
  function recordTask(handle,task) {
    if(!['SUCCEEDED','FAILED','CANCELED'].includes(task?.status))throw Error('Canonical record requires a terminal task');
    const state=ledgerState(rows());
    const previous=handle.reservation?state.tasks.get(handle.reservation):[...state.tasks.values()].find(r=>r.task_id===handle.id&&r.endpoint===handle.endpoint);
    if(!previous||previous.task_id!==handle.id||previous.endpoint!==handle.endpoint)throw Error('Terminal record must match an existing task reservation');
    if((task.id??task.task_id??handle.id)!==handle.id)throw Error('Terminal response task ID does not match handle');
    const apiCredits=Number.isFinite(task.consumed_credits)&&task.consumed_credits>=0;
    const consumed_credits=task.status==='FAILED'?0:apiCredits?task.consumed_credits:Number.isFinite(previous.consumed_credits)?previous.consumed_credits:previous.estimate;
    if(!Number.isFinite(consumed_credits)||consumed_credits<0)throw Error('Terminal record has no conservative cost');
    const reservedAt=Date.parse(previous.reserved_at??previous.at);
    const row={event:'terminal',reservation:previous.reservation,task_id:handle.id,endpoint:previous.endpoint,params:previous.params??{},tag:previous.tag??safe(handle.tag??'task'),status:task.status,consumed_credits,credits_source:task.status==='FAILED'?'documented_refund':apiCredits?'api':'conservative',estimate:previous.estimate,created_at:task.created_at??null,started_at:task.started_at??null,finished_at:task.finished_at??null,duration_ms:Number.isFinite(reservedAt)?Math.max(0,Date.now()-reservedAt):null};
    append(row);return row;
  }
  async function reconcile(handle) {
    endpointPath(handle.endpoint);
    const task=(await get(handle.endpoint+'/'+encodeURIComponent(handle.id))).json;
    return recordTask(handle,task);
  }
  async function waitTask(handle,{timeoutMs=7200000,pollMs=10000}={}) {
    const h=typeof handle==='string'?{id:handle}:handle;
    endpointPath(h.endpoint);const start=Date.now();
    while(Date.now()-start<timeoutMs) {
      const response=await get(h.endpoint+'/'+encodeURIComponent(h.id),{deadline:start+timeoutMs});const task=response.json;
      // Docs guarantee FAILED refunds; CANCELED is Creative Lab only and has no general refund guarantee.
      const consumed_credits=task.status==='FAILED'?0:task.consumed_credits;
      if (Number.isFinite(consumed_credits)&&h.reservation) append({event:'observed',reservation:h.reservation,task_id:h.id,consumed_credits,status:task.status});
      if(['SUCCEEDED','FAILED','CANCELED'].includes(task.status)) {
        recordTask(h,task);
        const files=await downloadTask(task,{tag:h.tag,id:h.id});
        if(task.status!=='SUCCEEDED')throw Error(`Task ${h.id}: ${task.status}`);
        return {...task,files};
      }
      await sleepFn(Math.max(pollMs,response.retryMs));
    }
    throw Error('Polling timeout; resume waitTask with saved handle, never repeat POST');
  }
  async function recover(reservation,taskId) {
    return locked(async()=>{
      const history=rows();const state=ledgerState(history);const row=state.tasks.get(reservation);
      if(!row||!['uncertain','reserved'].includes(row.event))throw Error('Reservation not uncertain');
      if(Date.now()-Date.parse(row.at)<60000)throw Error('Wait >=60 seconds before recovery');
      const recent=await listTasks(row.endpoint);
      const candidates=Array.isArray(recent)?recent:recent.result??recent.data??[];
      const candidate=candidates.find(t=>(t.id??t.task_id)===taskId);
      if(!candidate)throw Error('Task must be present in latest list; inspect manually before adoption');
      if([...state.tasks.values()].some(r=>r.reservation!==reservation&&r.task_id===taskId))throw Error('Task already belongs to a different reservation');
      const reservedAt=Date.parse(row.reserved_at??history.find(r=>r.reservation===reservation&&r.event==='reserved')?.at);
      const raw=candidate.created_at;
      const createdAt=typeof raw==='number'?(raw<1e12?raw*1000:raw):Date.parse(raw);
      if(!Number.isFinite(createdAt)||!Number.isFinite(reservedAt)||createdAt<reservedAt-10000||createdAt>reservedAt+180000)throw Error('Candidate creation timestamp does not match uncertain request window; do not adopt an older unrelated task');
      append({event:'recovered',reservation,task_id:taskId});
      return {id:taskId,endpoint:row.endpoint,tag:row.tag,reservation,estimate:row.estimate};
    });
  }
  return {balance,createTask,listTasks,waitTask,downloadTask,recover,recordTask,reconcile,validateHandle,validateArchive,sealArchive,sealArchiveFromReceipt,get:async e=>(await get(e)).json,state:()=>ledgerState(rows())};
}
const client=makeClient();
export const {balance,createTask,listTasks,waitTask,downloadTask,recover,recordTask,reconcile,validateHandle}=client;
export function imageData(file) { const ext=path.extname(file).toLowerCase();const mime={'.png':'png','.jpg':'jpeg','.jpeg':'jpeg','.webp':'webp'}[ext];if(!mime)throw Error('Unsupported input image');return `data:image/${mime};base64,${fs.readFileSync(file).toString('base64')}`; }
if(process.argv[1]&&path.resolve(process.argv[1]).toLowerCase()===fileURLToPath(import.meta.url).toLowerCase()) {
  const [cmd,...args]=process.argv.slice(2);
  try {
    let result;
    if(cmd==='balance')result=await balance();
    else if(cmd==='state') {const s=client.state();result={used:s.used,uncertain:s.uncertain};}
    else if(cmd==='list')result=await listTasks(args[0]);
    else if(cmd==='get')result=await client.get(args[0]);
    else if(cmd==='create')result=await createTask(args[0],JSON.parse(fs.readFileSync(args[1],'utf8')),args[2]?JSON.parse(args[2]):{});
    else if(cmd==='wait')result=await waitTask(JSON.parse(fs.readFileSync(args[0],'utf8')));
    else if(cmd==='reconcile')result=await reconcile(JSON.parse(fs.readFileSync(args[0],'utf8')));
    else if(cmd==='record')result=recordTask(JSON.parse(fs.readFileSync(args[0],'utf8')),JSON.parse(fs.readFileSync(args[1],'utf8')));
    else if(cmd==='recover')result=await recover(args[0],args[1]);
    else throw Error('Usage: meshy.mjs balance|state|list endpoint|get endpoint|create endpoint params.json [optionsJSON]|wait handle.json|reconcile handle.json|record handle.json cached-task.json|recover reservation taskId');
    console.log(JSON.stringify(result));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
