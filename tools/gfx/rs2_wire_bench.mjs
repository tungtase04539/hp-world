import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync,spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {decodeCityxDocument} from './cityx_schema.mjs';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const BASE='194f5a7b33163f27693f21fbf68795b3a9a66194';
const pointer=(p,k)=>p+'/'+String(k).replaceAll('~','~0').replaceAll('/','~1');

// Import-safe: no corpus reads, decoder calls or CLI work during evaluation.
export function compareWire(ref,wire){
  let diff=null,buffers=0,bytes=0;
  const aliases=new WeakMap();
  const fail=(p,message,extra={})=>{diff={pointer:p,message,...extra};return false;};
  const visit=(a,b,p)=>{
    if(!a||typeof a!=='object')return Object.is(a,b)||fail(p,'value',{expected:a,actual:b});
    if(!b||typeof b!=='object')return fail(p,'object expected');
    const shared=aliases.get(a);if(shared&&shared!==b)return fail(p,'shared reference identity');aliases.set(a,b);
    const typed=typeof a.type==='string'&&typeof a.data==='string'&&Number.isInteger(a.size);
    if(typed){
      if(!ArrayBuffer.isView(b.array)||b.array.constructor.name!==a.type)return fail(pointer(p,'array'),'typed array type');
      const expected=Buffer.from(a.data,'base64'),actual=new Uint8Array(b.array.buffer,b.array.byteOffset,b.array.byteLength);
      if(expected.length!==actual.length)return fail(pointer(p,'array'),'byte length',{expected:expected.length,actual:actual.length});
      for(let i=0;i<expected.length;i++)if(expected[i]!==actual[i])return fail(pointer(p,'array'),'byte',{byte:i,expected:expected[i],actual:actual[i]});
      buffers++;bytes+=actual.length;
    }else if(Array.isArray(a)!==Array.isArray(b))return fail(p,'array shape');
    if(Array.isArray(a)&&a.length!==b.length)return fail(p,'array length',{expected:a.length,actual:b.length});
    const ak=Object.keys(a).filter(k=>!typed||k!=='data'&&k!=='codec'),bk=Object.keys(b).filter(k=>!typed||k!=='array');
    if(ak.length!==bk.length||ak.some(k=>!Object.hasOwn(b,k)))return fail(p,'keys',{expected:ak,actual:bk});
    for(const k of ak)if(!visit(a[k],b[k],pointer(p,k)))return false;
    return true;
  };
  const ok=visit(ref,wire,'');return {ok,diff,buffers,bytes};
}

const sha=b=>createHash('sha256').update(b).digest('hex');
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const save=(dir,name,value)=>{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,name),JSON.stringify(value,null,2)+'\n');};
const gitFile=file=>execFileSync('git',['show',`${BASE}:${file}`],{cwd:ROOT,maxBuffer:32*1024*1024,stdio:['ignore','pipe','ignore']});
const jobsRoot=()=>path.resolve(ROOT,'../../../jobs-out');
const isPack=d=>d?.encoding==='hp.gfx.cityx.pack/1';

function payload(file,expected){
  const bytes=fs.readFileSync(file),actual=sha(bytes);
  if(actual!==expected)throw Error(`hash mismatch ${file}: ${actual} != ${expected}`);
  return {bytes:bytes.length,rawBytes:gunzipSync(bytes).length};
}

export function census(out){
  const rows=[],passthrough=[],mismatches=[],sources=[],seen=new Set();
  function sector(source,q,dir,index,indexSha){
    let verified=0;
    for(const [key,cell]of Object.entries(index.cells||{})){
      const resolve=f=>path.join(dir,f.includes('/')?f:`cells/${key}/${f}`);
      const main=cell.files?.find(f=>path.basename(f.path)===key.replace(',','_')+'.json.gz');
      const full=cell.files?.find(f=>path.basename(f.path)===key.replace(',','_')+'.full.json.gz');
      if(!main){mismatches.push({source,q,key,error:'indexed main missing'});continue;}
      try{
        for(const f of cell.files){const actual=sha(fs.readFileSync(resolve(f.path)));if(actual!==f.sha256Raw)throw Error(`index hash ${f.path}: ${actual} != ${f.sha256Raw}`);}
        const file=resolve(main.path),fullFile=full?resolve(full.path):null,m=payload(file,main.sha256Raw),f=full?payload(fullFile,full.sha256Raw):null;
        const identity=[source,q,key,main.sha256Raw,full?.sha256Raw||''].join(':');
        if(seen.has(identity))continue;seen.add(identity);
        rows.push({id:`${source}/${q}/${key}`,source,quadrant:q,key,file,fullFile,sha256:main.sha256Raw,fullSha256:full?.sha256Raw||null,bytes:m.bytes,fullBytes:f?.bytes||0,rawBytes:m.rawBytes,fullRawBytes:f?.rawBytes||0,records:cell.records??null,indexSha256:indexSha});verified++;
      }catch(e){mismatches.push({source,q,key,error:e.message});}
    }
    sources.push({source,quadrant:q,indexSha256:indexSha,indexed:Object.keys(index.cells||{}).length,verified});
  }
  for(const [q,job]of Object.entries({nw:'R1aF',ne:'R1bFU',sw:'R1cR',se:'R1dR'})){
    const bytes=gitFile(`content/cityx/ring_a/${q}/sector.json`);
    sector('ring_a',q,path.join(jobsRoot(),job,'ring_a',q),JSON.parse(bytes),sha(bytes));
  }
  // Only the explicitly authorized jobs-out/*/ring_b/*/cells pattern is probed.
  for(const job of fs.readdirSync(jobsRoot(),{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort()){
    const ring=path.join(jobsRoot(),job,'ring_b');if(!fs.existsSync(ring))continue;
    for(const q of fs.readdirSync(ring,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort()){
      const dir=path.join(ring,q);if(!fs.existsSync(path.join(dir,'cells')))continue;
      try{
        let bytes;try{bytes=gitFile(`content/cityx/ring_b/${q}/sector.json`);}catch{bytes=fs.readFileSync(path.join(dir,'sector.json'));}
        const index=JSON.parse(bytes);if(!index.cells)throw Error('no cell index');
        sector('ring_b',q,dir,index,sha(bytes));
      }catch(e){mismatches.push({source:'ring_b',job,quadrant:q,error:e.message});}
    }
  }
  const rb1=json(path.join(jobsRoot(),'RB1/run/stream/stream-inputs.json'));
  for(const r of rb1.rows){
    try{
      const m=payload(r.file,r.sha256),f=r.fullFile?payload(r.fullFile,r.fullSha256):null;
      const row={...r,id:`RB1/${r.id}`,name:r.id,source:r.kind==='ring'?'RB1_ring':'RB1_legacy',rawBytes:m.rawBytes,fullRawBytes:f?.rawBytes||0};
      if(r.kind==='ring')rows.push(row);else passthrough.push(row);
    }catch(e){mismatches.push({source:'RB1',key:r.key,name:r.id,error:e.message});}
  }
  rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const result={schema:'hp.gfx.rs2-corpus/1',base:BASE,counts:{ring_a:rows.filter(r=>r.source==='ring_a').length,ring_b:rows.filter(r=>r.source==='ring_b').length,RB1_ring:rows.filter(r=>r.source==='RB1_ring').length,RB1_legacy:passthrough.length,total:rows.length},sources,mismatches,rows,passthrough};
  save(out,'corpus.json',result);console.log(`RS2_CENSUS: ${JSON.stringify(result.counts)} mismatches=${mismatches.length}`);
  if(result.counts.ring_a<400)throw Error('fewer than 400 verified ring A cells');
  return result;
}

function readCell(row){
  // Re-check hashes on every invocation: a stale corpus never authorizes new bytes.
  const mainBytes=fs.readFileSync(row.file),fullBytes=row.fullFile?fs.readFileSync(row.fullFile):null;
  if(sha(mainBytes)!==row.sha256||fullBytes&&sha(fullBytes)!==row.fullSha256)throw Error('corpus hash changed: '+row.id);
  return {mainBytes,fullBytes};
}
function parseCell({mainBytes,fullBytes}){
  return {main:JSON.parse(gunzipSync(mainBytes)),full:fullBytes?JSON.parse(gunzipSync(fullBytes)):null};
}
function reference(main,full){return {main:decodeCityxDocument(main),full:full===null?null:decodeCityxDocument(full,main)};}

// Model the post-reference atob/base64-to-typed conversion once per descriptor.
function hydrate(value,memo=new WeakMap()){
  if(!value||typeof value!=='object')return value;
  if(memo.has(value))return memo.get(value);
  if(typeof value.type==='string'&&typeof value.data==='string'&&Number.isInteger(value.size)){
    const {data,codec,...rest}=value,bytes=Uint8Array.from(Buffer.from(data,'base64'));
    const out={...rest,array:new globalThis[value.type](bytes.buffer)};memo.set(value,out);return out;
  }
  const out=Array.isArray(value)?[]:{};memo.set(value,out);
  for(const [k,v]of Object.entries(value))Object.defineProperty(out,k,{value:hydrate(v,memo),enumerable:true,writable:true,configurable:true});
  return out;
}
function referenceTyped(main,full){const r=reference(main,full);return {main:hydrate(r.main),full:hydrate(r.full)};}

function arrayFingerprint(value){
  const rows=[],cache=new WeakMap();
  function walk(v,p){
    if(!v||typeof v!=='object')return;
    if(ArrayBuffer.isView(v.array)){
      let digest=cache.get(v.array);if(!digest){digest=sha(new Uint8Array(v.array.buffer,v.array.byteOffset,v.array.byteLength));cache.set(v.array,digest);}
      rows.push([p,v.type,v.size,v.array.byteLength,digest]);return;
    }
    for(const [k,x]of Object.entries(v))walk(x,pointer(p,k));
  }
  walk(value,'');rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  return {sha256:sha(JSON.stringify(rows)),arrays:rows.length};
}

function nativeProbe(w){
  if(w.hasNativeBase64())return {available:true,method:'Uint8Array.fromBase64'};
  const p=spawnSync(process.execPath,['--js-base64','-e','console.log(typeof Uint8Array.fromBase64)'],{encoding:'utf8',timeout:15000});
  return {available:false,flagAvailable:p.status===0&&p.stdout.trim()==='function',reason:(p.stderr||p.error?.message||'Uint8Array.fromBase64 unavailable').trim().replaceAll(process.execPath,'node')};
}

export async function verify(corpusFile,out){
  const corpus=json(corpusFile),w=await import('../../js/gfx/cityx/wire.js'),native=nativeProbe(w);
  if(native.flagAvailable){
    const child=spawnSync(process.execPath,['--js-base64',fileURLToPath(import.meta.url),'--verify','--corpus',corpusFile,'--out',out],{stdio:'inherit',timeout:3500000});
    if(child.status!==0)throw Error('native-flag verification failed');return json(path.join(out,'verify.json'));
  }
  const rows=[],legacy=[];
  for(const row of corpus.rows){
    try{
      const {main,full}=parseCell(readCell(row)),ref=reference(main,full),modes={};let expected;
      for(const impl of ['lut',...(native.available?['native']:[])]){
        const result=w.decodeCityxWire(main,{full,impl}),m=compareWire(ref.main,result.main),f=compareWire(ref.full,result.packed?result.full:null);
        modes[impl]={status:m.ok&&f.ok?'PASS':'FAIL',main:m,full:f};
        expected??=arrayFingerprint({main:result.main,full:result.packed?result.full:null});
      }
      if(!native.available)modes.native={status:'unavailable',reason:native.reason};
      const pass=Object.values(modes).every(m=>m.status==='PASS'||m.status==='unavailable');
      rows.push({id:row.id,key:row.key,status:pass?'PASS':'FAIL',modes,referenceArrayHash:expected.sha256,arrays:expected.arrays});
    }catch(e){rows.push({id:row.id,key:row.key,status:'FAIL',error:e.message});}
    if(rows.length%50===0)console.log(`RS2_VERIFY: ${rows.length}/${corpus.rows.length}`);
  }
  for(const row of corpus.passthrough){
    try{const {main,full}=parseCell(readCell(row)),r=w.decodeCityxWire(main),f=full===null?null:w.decodeCityxWire(full);legacy.push({id:row.id,status:r.packed===false&&r.main===main&&(f===null||f.packed===false&&f.main===full)?'PASS':'FAIL'});}
    catch(e){legacy.push({id:row.id,status:'FAIL',error:e.message});}
  }
  const result={schema:'hp.gfx.rs2-verify/1',node:process.version,corpusSha256:sha(fs.readFileSync(corpusFile)),native,total:rows.length,passed:rows.filter(r=>r.status==='PASS').length,failed:rows.filter(r=>r.status==='FAIL').length,rows,passthrough:legacy,nativePendingChrome:!native.available};
  save(out,'verify.json',result);
  console.log(`RS2_K2_NODE: ${result.failed?'FAIL':'PASS'} ${result.passed}/${result.total}; native=${native.available?'PASS':'unavailable (Chrome required)'}`);
  if(result.failed||legacy.some(r=>r.status!=='PASS'))throw Error('byte verification failed');return result;
}

export function distribution(values){
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
  if(!a.length)return null;
  const at=p=>a[Math.max(0,Math.ceil(a.length*p)-1)];
  return {p50:at(.5),p95:at(.95),max:a.at(-1)};
}
function summarizeRows(rows){
  const metrics=[...new Set(rows.flatMap(r=>Object.keys(r.metrics||{})))];
  return Object.fromEntries(metrics.map(k=>[k,distribution(rows.map(r=>r.metrics?.[k]?.p50))]));
}
function residualBytes(r){
  return Buffer.byteLength(JSON.stringify({main:r.main,full:r.full},(_k,v)=>ArrayBuffer.isView(v)?{byteLength:v.byteLength}:v));
}

export async function time(corpusFile,out,runs=5){
  const corpus=json(corpusFile),w=await import('../../js/gfx/cityx/wire.js'),native=nativeProbe(w),rows=[];
  for(const row of corpus.rows){
    const bytes=readCell(row),samples={},add=(k,v)=>(samples[k]??=[]).push(v);
    let transferMiB=0,residualJsonKiB=0;
    for(let run=-1;run<runs;run++){
      let start=performance.now();const mainText=gunzipSync(bytes.mainBytes).toString(),fullText=bytes.fullBytes?gunzipSync(bytes.fullBytes).toString():null;const gzipMs=performance.now()-start;
      start=performance.now();const main=JSON.parse(mainText),full=fullText===null?null:JSON.parse(fullText),parseMs=performance.now()-start;
      start=performance.now();const ref=referenceTyped(main,full),refMs=performance.now()-start;
      // Retain a reference to ensure this measurement includes real allocation.
      if(!ref.main)throw Error('missing reference tree');
      let wire,decodeMs=0;
      for(const impl of [...(native.available?['native']:[]),'lut']){
        start=performance.now();const result=w.decodeCityxWire(main,{full,impl}),elapsed=performance.now()-start;
        if(run>=0){add(`wire_${impl}_ms`,elapsed);add(`bounds_${impl}_ms`,result.stats?.ms.bounds||0);}
        wire=result;decodeMs=elapsed;
      }
      transferMiB=(wire.stats?.bytes||0)/1048576;
      if(run===0)residualJsonKiB=residualBytes(wire)/1024;
      start=performance.now();const cloned=structuredClone(wire,{transfer:wire.transfer||[]}),cloneMs=performance.now()-start;
      if(!cloned.main)throw Error('clone failed');
      if(run>=0){add('gunzip_ms',gzipMs);add('parse_ms',parseMs);add('ref_ms',refMs);add('recv_clone_ms',cloneMs);add('worker_total_lut_ms',gzipMs+parseMs+decodeMs);}
    }
    rows.push({id:row.id,key:row.key,name:row.name||null,source:row.source,rawBytes:row.rawBytes+row.fullRawBytes,transferMiB,residualJsonKiB,metrics:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,{...distribution(v),samples:v}]))});
    if(rows.length%50===0)console.log(`RS2_TIME: ${rows.length}/${corpus.rows.length}`);
  }
  const largest=[...rows].sort((a,b)=>b.rawBytes-a.rawBytes||a.id.localeCompare(b.id));
  const result={schema:'hp.gfx.rs2-time/1',label:'Apple M5 Ultra CPU, not phone, not laptop',node:process.version,runs,native,corpusSha256:sha(fs.readFileSync(corpusFile)),summary:summarizeRows(rows),top20:largest.slice(0,20).map(r=>r.id),named:rows.filter(r=>r.source==='RB1_ring').map(r=>r.id),rows};
  save(out,'time.json',result);console.log('RS2_TIME: complete '+rows.length);return result;
}

function chromeSelection(corpus){
  const top=[...corpus.rows].sort((a,b)=>(b.rawBytes+b.fullRawBytes)-(a.rawBytes+a.fullRawBytes)||a.id.localeCompare(b.id)).slice(0,20);
  return [...new Map([...top,...corpus.rows.filter(r=>r.source==='RB1_ring')].map(r=>[r.id,r])).values()];
}

export async function chrome(corpusFile,out,runs=5){
  const corpus=json(corpusFile),verification=json(path.join(out,'verify.json'));
  const {PW_URL}=await import('../qa/pw.mjs');
  let browser,server,artifact;
  try{
    if(!process.env.CHROME_PATH||!fs.existsSync(process.env.CHROME_PATH))throw Error('CHROME_PATH executable unavailable');
    const {chromium}=await import(PW_URL);
    const files=new Map(corpus.rows.flatMap((r,i)=>[[`/payload/${i}/main`,r.file],...(r.fullFile?[[`/payload/${i}/full`,r.fullFile]]:[])]));
    const allowed=new Map([
      ['/tools/gfx/rs2_wire_worker.mjs',path.join(ROOT,'tools/gfx/rs2_wire_worker.mjs')],
      ['/js/gfx/cityx/wire.js',path.join(ROOT,'js/gfx/cityx/wire.js')]
    ]);
    server=createServer((req,res)=>{
      const url=new URL(req.url,'http://127.0.0.1');
      if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><title>RS2 CPU bench</title>');return;}
      const file=files.get(url.pathname)||allowed.get(url.pathname);
      if(!file){res.writeHead(404);res.end();return;}
      res.writeHead(200,{'Content-Type':file.endsWith('.gz')?'application/gzip':'text/javascript','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
    });
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const origin=`http://127.0.0.1:${server.address().port}`;
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--headless=new','--disable-gpu'],timeout:60000});
    const page=await browser.newPage();await page.goto(origin,{waitUntil:'load',timeout:30000});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const environment=await page.evaluate(async()=>{
      const w=await import('/js/gfx/cityx/wire.js'),failures=[];
      const valid=['','AB==','A/==','AAB=','AA/=','AAAA','aB09+/ab','////'];
      const invalid=['A','AA','AAA','A===','====','AA=A','AA==AAAA','AAAA\n',' AAAA','AA-_','\u0100AAA'];
      if(w.hasNativeBase64()){
        for(const s of valid)if(String(w.base64Bytes(s,{impl:'native'}))!==String(w.base64Bytes(s,{impl:'lut'})))failures.push(s);
        for(const s of invalid)for(const impl of ['native','lut']){let rejected=false;try{w.base64Bytes(s,{impl});}catch(e){rejected=e.message.startsWith('packing:');}if(!rejected)failures.push(impl+':'+JSON.stringify(s));}
      }
      return {userAgent:navigator.userAgent,hasNativeBase64:w.hasNativeBase64(),base64Edges:{valid:valid.length,invalid:invalid.length,failures}};
    });
    await page.evaluate(()=>{
      const worker=new Worker('/tools/gfx/rs2_wire_worker.mjs',{type:'module'});let next=0;const pending=new Map();
      worker.onmessage=({data})=>{const job=pending.get(data.id);if(!job)return;pending.delete(data.id);data.error?job.reject(Error(data.error)):job.resolve(data);};
      worker.onerror=e=>{for(const p of pending.values())p.reject(Error(e.message));pending.clear();};
      globalThis.rs2Request=async request=>{const id=++next;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});worker.postMessage({...request,id});});};
      globalThis.rs2Stop=()=>worker.terminate();
    });
    const shaRows=[],expected=new Map(verification.rows.map(r=>[r.id,r]));
    // Native is unavailable in Node 24 here. Every verified cell still reaches Chrome.
    for(let i=0;i<corpus.rows.length;i++){
      const row=corpus.rows[i],result=await page.evaluate(async({index,expected})=>{
        const r=await globalThis.rs2Request({mode:'verify',mainURL:`/payload/${index}/main`,fullURL:expected.full?`/payload/${index}/full`:null,expected:expected.hash});
        return r;
      },{index:i,expected:{hash:expected.get(row.id)?.referenceArrayHash,full:!!row.fullFile}});
      shaRows.push({...result,id:row.id,key:row.key,requestId:result.id});
      if((i+1)%50===0)console.log(`RS2_CHROME_SHA: ${i+1}/${corpus.rows.length}`);
    }
    const selected=chromeSelection(corpus),rows=[];
    for(const row of selected){
      const index=corpus.rows.findIndex(r=>r.id===row.id),samples={},add=(k,v)=>{if(Number.isFinite(v))(samples[k]??=[]).push(v);};
      let transferMiB=0,residualJsonKiB=0;
      for(let run=-1;run<runs;run++){
        const r=await page.evaluate(async index=>{
          const start=performance.now(),result=await globalThis.rs2Request({mode:'measure',mainURL:`/payload/${index}/main`,fullURL:`/payload/${index}/full`});
          const receiveProxyMs=Math.max(0,performance.now()-start-result.elapsedMs);
          let t=performance.now();const copy=structuredClone(result.wire,{transfer:result.wire.transfer}),cloneMs=performance.now()-t;
          t=performance.now();const refCopy=structuredClone(result.refShape),cloneRefMs=performance.now()-t;
          if(!copy.main||!refCopy.main)throw Error('receive clone failed');
          return {metrics:{...result.metrics,recv_clone_ms:cloneMs,recv_clone_ref_ms:cloneRefMs,receive_proxy_ms:receiveProxyMs},transferMiB:result.transferMiB,residualJsonKiB:result.residualJsonKiB};
        },index);
        transferMiB=r.transferMiB;residualJsonKiB=r.residualJsonKiB;
        if(run>=0)for(const [k,v]of Object.entries(r.metrics))add(k,v);
      }
      rows.push({id:row.id,key:row.key,name:row.name||null,source:row.source,rawBytes:row.rawBytes+row.fullRawBytes,transferMiB,residualJsonKiB,metrics:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,{...distribution(v),samples:v}]))});
      console.log(`RS2_CHROME_TIME: ${rows.length}/${selected.length} ${row.id}`);
    }
    await page.evaluate(()=>globalThis.rs2Stop());
    const failed=shaRows.filter(r=>r.status!=='PASS');
    const result={schema:'hp.gfx.rs2-chrome/1',label:'Apple M5 Ultra CPU, not phone, not laptop',available:true,...environment,runs,launchArgs:['--headless=new','--disable-gpu'],corpusSha256:sha(fs.readFileSync(corpusFile)),shaTotal:shaRows.length,shaPassed:shaRows.length-failed.length,shaFailed:failed.length,shaRows,summary:summarizeRows(rows),top20:selected.slice(0,20).map(r=>r.id),named:rows.filter(r=>r.source==='RB1_ring').map(r=>r.id),rows,errors};
    artifact=result;
    const pass=verification.failed===0&&failed.length===0&&environment.hasNativeBase64&&environment.base64Edges.failures.length===0&&errors.length===0;
    if(pass){
      const checked=new Map(shaRows.map(r=>[r.id,r]));
      save(out,'verify.json',{
        ...verification,nativePendingChrome:false,
        nativeChrome:{status:'PASS',total:shaRows.length,passed:shaRows.length,userAgent:environment.userAgent},
        rows:verification.rows.map(row=>{
          const proof=checked.get(row.id);
          return {...row,modes:{...row.modes,native:verification.native.available?row.modes.native:{status:'PASS',method:'Chrome per-array SHA-256',sha256:proof.nativeSha256}}};
        })
      });
    }
    save(out,'chrome.json',{...result,status:pass?'PASS':'FAIL'});
    console.log(`RS2_K2: ${pass?'PASS':'FAIL'} ${result.shaPassed}/${result.shaTotal}`);
    if(!pass)throw Error('Chrome whole-corpus verification failed');return result;
  }catch(e){
    save(out,'chrome.json',artifact?{...artifact,status:'FAIL',fatal:e.message}:{schema:'hp.gfx.rs2-chrome/1',available:false,status:'unavailable',reason:e.message,rows:[]});
    console.error('RS2_CHROME: '+e.message);if(browser)throw e;
    return {available:false,reason:e.message};
  }finally{
    if(browser)await browser.close();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  }
}

export function render(out,destination=path.join(ROOT,'docs/gfx/rs2_wire.json')){
  const corpus=json(path.join(out,'corpus.json')),verification=json(path.join(out,'verify.json')),timing=json(path.join(out,'time.json')),browser=json(path.join(out,'chrome.json'));
  const nativeOK=verification.native.available||browser.available&&browser.status==='PASS'&&browser.hasNativeBase64&&browser.shaTotal===corpus.rows.length&&browser.shaFailed===0;
  const compact=r=>({key:r.key,id:r.id,...(r.name?{name:r.name}:{}),transferMiB:r.transferMiB,residualJsonKiB:r.residualJsonKiB,ms:Object.fromEntries(Object.entries(r.metrics).map(([k,v])=>[k,{p50:v.p50,p95:v.p95,max:v.max}]))});
  const select=(data,ids)=>ids.map(id=>data.rows.find(r=>r.id===id)).filter(Boolean).map(compact);
  const namedKeys=new Set([...timing.top20,...timing.named,...(browser.top20||[])]);
  const result={schema:'hp.gfx.rs2-wire/1',label:'Apple M5 Ultra CPU, not phone, not laptop',base:corpus.base,corpus:{counts:corpus.counts,sha256:sha(fs.readFileSync(path.join(out,'corpus.json'))),mismatches:corpus.mismatches.length},keys:corpus.rows.filter(r=>namedKeys.has(r.id)).map(r=>({key:r.id,sha256:r.sha256,fullSha256:r.fullSha256})),K2:{status:verification.failed===0&&nativeOK?'PASS':'FAIL',cells:verification.passed,total:verification.total,native:verification.native.available?'Node':browser.available?'Chrome':'unavailable'},node:{version:timing.node,runs:timing.runs,native:timing.native,summary:timing.summary,top20:select(timing,timing.top20),named:select(timing,timing.named)},chrome:browser.available?{status:browser.status,userAgent:browser.userAgent,hasNativeBase64:browser.hasNativeBase64,runs:browser.runs,shaPassed:browser.shaPassed,shaTotal:browser.shaTotal,summary:browser.summary,top20:select(browser,browser.top20),named:select(browser,browser.named)}:{available:false,reason:browser.reason}};
  // Millisecond tables need three decimals; full-precision samples stay in E.
  const bytes=JSON.stringify(result,(_k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)+'\n';if(Buffer.byteLength(bytes)>65536)throw Error('rs2_wire.json exceeds 64 KiB');
  fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,bytes);console.log(`RS2_RENDER: ${Buffer.byteLength(bytes)} bytes sha256=${sha(bytes)}`);return result;
}

async function cli(){
  const args=process.argv.slice(2),get=(flag,fallback)=>{const i=args.indexOf(flag);return i<0?fallback:args[i+1];};
  const out=path.resolve(get('--out',path.join(jobsRoot(),'RWIRE/run'))),corpus=path.resolve(get('--corpus',path.join(out,'corpus.json'))),runs=Number(get('--runs','5'));
  if(!Number.isInteger(runs)||runs<1)throw Error('--runs must be a positive integer');
  if(args.includes('--census'))census(out);
  else if(args.includes('--verify'))await verify(corpus,out);
  else if(args.includes('--time'))await time(corpus,out,runs);
  else if(args.includes('--chrome'))await chrome(corpus,out,runs);
  else if(args.includes('--render'))render(out,get('--destination',undefined));
  else throw Error('expected --census, --verify, --time, --chrome, or --render');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error(e.stack);process.exitCode=1;});
