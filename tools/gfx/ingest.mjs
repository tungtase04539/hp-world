// Offline, resumable ingestion. Only verified rows are published to the output manifest.
import fs from 'node:fs/promises';
import syncfs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BUDGET } from '../../js/gfx/budget.js';
import { variantSize, rowMapKinds, mipCount } from '../../js/gfx/tex_formats.js';
import { readRules, readImage, processPixels, writeImage, resizeImage, sharp, toLinear, toSRGB } from './texproc.mjs';
import { encodeKtx2 } from './ktx2_pack.mjs';
import { verifyKtx2, decodeKtx2 } from './ktx2_verify.mjs';
import { readDesign, collisions } from './ingest_adapters.mjs';
import { budgetTable } from './tex_budget.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
function stable(value) {if(Array.isArray(value))return value.map(stable);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));return value;}
let fingerprint;
function toolHash() {
  fingerprint??=hash(['basis_node','texproc','ktx2_pack','ktx2_verify','ingest_adapters','ingest','tex_budget'].map(n=>syncfs.readFileSync(new URL('./'+n+'.mjs',import.meta.url))).concat([syncfs.readFileSync(new URL('../../js/gfx/tex_formats.js',import.meta.url)),syncfs.readFileSync(new URL('../vendor/basis/VENDOR.json',import.meta.url))]).map(b=>b.toString()).join('\n'));return fingerprint;
}
export function cacheKey(row,rules,profiles=BUDGET) {return hash(JSON.stringify(stable({source:row.srcSha256,row,rules,profiles,tool:toolHash(),encoder:rules.encoder.tag})));}
export function workerLimit(requested,{cpus=os.availableParallelism?.()??os.cpus().length,availableBytes=process.availableMemory?.()??os.freemem()}={}) {
  if(!Number.isInteger(requested)||requested<1)throw Error('--jobs must be a positive integer');
  // 286 MiB encoder + Float32 planes/PNG buffers + runtime decoder + working headroom.
  return Math.max(1,Math.min(requested,Math.max(1,cpus-1),Math.floor((availableBytes-256*1024**2)/(768*1024**2))));
}
export function outputPath(row,map,variant) {if(!/^[a-z0-9_-]+$/i.test(row.pkg)||!/^([a-z0-9_][a-z0-9_.-]*)$/i.test(row.id)||!['albedo','nrao','mask'].includes(map)||!['full','lite'].includes(variant))throw Error('Unsafe texture output path');return `${variant==='full'?'assets':'assets_lite'}/gfx/tex/${row.pkg.toLowerCase()}/${row.id}.${map}.ktx2`;}
async function atomic(file,bytes) {await fs.mkdir(path.dirname(file),{recursive:true});const temp=file+'.part-'+process.pid;await fs.writeFile(temp,bytes);await fs.rename(temp,file);}
async function readJSON(file,fallback=null){try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}}
async function cached(row,rules,out) {
  const cache=await readJSON(path.join(out,'.cache',row.pkg,row.id+'.json'));
  if(!cache||cache.key!==cacheKey(row,rules))return null;
  for(const f of cache.files){try{const b=await fs.readFile(path.join(out,f.path));if(b.length!==f.bytes||hash(b)!==f.sha256)return null;}catch{return null;}}
  return cache;
}
export function contactPreview(image,alphaMeaning='coverage',premultiplied=false) {
  const data=new Uint8Array(image.data),background=toLinear(32/255);
  for(let i=0;i<data.length;i+=4){
    if(['cutout','coverage'].includes(alphaMeaning)){
      const alpha=data[i+3]/255;
      for(let c=0;c<3;c++)data[i+c]=Math.round(Math.min(1,toSRGB(toLinear(data[i+c]/255)*(premultiplied?1:alpha)+background*(1-alpha)))*255);
    }
    data[i+3]=255; // Metal/AO data must never become preview opacity.
  }
  return {...image,data};
}
async function contact(row,source,processed,out,fullImages,decoded) {
  const size=256,panels=[],first=fullImages.albedo??fullImages.mask,nrao=fullImages.nrao;
  const panel=async image=>sharp(image.data,{raw:{width:image.w,height:image.h,channels:4}}).resize(size,size,{fit:'contain',background:{r:32,g:32,b:32,alpha:1}}).png().toBuffer();
  const channel=(map,c)=>{const d=new Uint8Array(map.w*map.h*4);for(let i=0;i<map.w*map.h;i++){const v=map.data[i*4+c];d.set([v,v,v,255],i*4);}return {data:d,w:map.w,h:map.h};};
  const normal=nrao?{data:new Uint8Array(nrao.data),w:nrao.w,h:nrao.h}:null;
  if(normal)for(let i=0;i<normal.w*normal.h;i++){const x=normal.data[i*4]/127.5-1,y=normal.data[i*4+1]/127.5-1;normal.data[i*4+2]=Math.round(Math.sqrt(Math.max(0,1-x*x-y*y))*255);normal.data[i*4+3]=255;}
  const white={data:new Uint8Array([255,255,255,255]),w:1,h:1};
  const preview=image=>contactPreview(image,processed.qc.alphaMeaning,row.kind==='decal');
  const images=[contactPreview(source),preview(first),normal??white,nrao?channel(nrao,2):white,nrao?channel(nrao,3):white,preview(decoded)];
  for(let i=0;i<images.length;i++)panels.push({input:await panel(images[i]),left:(i%3)*size,top:Math.floor(i/3)*size});
  if(row.tiling){const tile=await panel(preview(first));for(let y=0;y<2;y++)for(let x=0;x<2;x++)panels.push({input:tile,left:x*size,top:size*2+y*size});}
  const file=path.join(out,'contacts',row.pkg.toLowerCase()+'_'+row.id+'.png');await fs.mkdir(path.dirname(file),{recursive:true});await sharp({create:{width:size*3,height:size*(row.tiling?4:2),channels:4,background:{r:32,g:32,b:32,alpha:1}}}).composite(panels).png().toFile(file);
  return path.relative(out,file).split(path.sep).join('/');
}
export async function runRow({row,rules,srcRoot,out,checkDeterminism=false,contacts=false}) {
  const taskKey=cacheKey(row,rules),started=performance.now(),sourceFile=path.isAbsolute(row.srcFile)?row.srcFile:path.join(srcRoot,row.pkg,row.srcFile),sourceBytes=await fs.readFile(sourceFile);
  if(hash(sourceBytes)!==row.srcSha256)throw Error(`SOURCE_SHA_MISMATCH:${row.uid}`);
  const source=await readImage(sourceBytes);if(source.w!==row.w||source.h!==row.h||row.hasAlpha!=null&&source.hasAlpha!==row.hasAlpha)throw Error(`SOURCE_SIZE_OR_ALPHA_MISMATCH:${row.uid}`);
  const processed=processPixels(source,row,rules),budget={profiles:BUDGET,rules},qc=processed.qc;
  qc.mipWrapping=row.tiling===true?'uv':'clamp';
  const qcPath=path.join(out,'qc',row.pkg,row.id+'.json');
  if(qc.status!=='ok'){await atomic(qcPath,JSON.stringify(qc,(_k,v)=>v===Infinity?'Infinity':v,2));return {status:qc.status,uid:row.uid,qc};}
  const files=[],maps={},metrics={},fullImages={},timings={process:qc.timings.total,encode:0,verify:0,determinism:0},pending=[];let firstDecoded;
  for(const variant of ['full','lite']) {
    const size=variantSize(row,variant,budget);
    for(const [map,image]of Object.entries(processed.maps)) {
      const resized=await resizeImage(image,size.w,size.h,map!=='albedo');
      resized.hasAlpha=map==='albedo'&&qc.alphaMeaning!=='none'||map==='nrao';
      const encodeAt=performance.now(),bytes=await encodeKtx2([resized],map,rules,{tiling:row.tiling,premultipliedAlpha:row.kind==='decal'&&map==='albedo'}),encodeSeconds=(performance.now()-encodeAt)/1000;
      let deterministic=null,determinismSeconds=0;
      if(checkDeterminism){const repeatAt=performance.now(),again=await encodeKtx2([resized],map,rules,{tiling:row.tiling,premultipliedAlpha:row.kind==='decal'&&map==='albedo'});determinismSeconds=(performance.now()-repeatAt)/1000;timings.determinism+=determinismSeconds;deterministic=hash(bytes)===hash(again);if(!deterministic)throw Error(`NON_DETERMINISTIC:${row.uid}:${variant}:${map}`);}
      const verifyAt=performance.now(),verify=await verifyKtx2(bytes,resized,map,rules,{kind:row.kind,alphaMeaning:qc.alphaMeaning}),verifySeconds=(performance.now()-verifyAt)/1000;
      const rel=outputPath(row,map,variant),info={path:rel,bytes:bytes.length,sha256:hash(bytes)};
      metrics[variant]??={};metrics[variant][map]={...verify,encodeSeconds,verifySeconds,determinismSeconds,deterministic,bytes:bytes.length,w:size.w,h:size.h};timings.encode+=encodeSeconds;timings.verify+=verifySeconds;
      if(!verify.pass){qc.status='quality_reject';qc.metrics=metrics;await atomic(qcPath,JSON.stringify(qc,(_k,v)=>v===Infinity?'Infinity':v,2));return {status:qc.status,uid:row.uid,qc};}
      files.push(info);pending.push({file:path.join(out,rel),bytes});
      maps[map]??={w:variantSize(row,'full',budget).w,h:variantSize(row,'full',budget).h,levels:mipCount(variantSize(row,'full',budget).w,variantSize(row,'full',budget).h),layers:1};maps[map][variant]=rel;
      if(variant==='full'){
        fullImages[map]=resized;await writeImage(resized,path.join(out,'processed',row.pkg,row.id+'.'+map+'.png'));
        if(map==='albedo'||map==='mask')firstDecoded=(await decodeKtx2(bytes,[0]))[0];
      }
    }
  }
  const manifestRow={uid:row.uid,kind:row.kind,class:row.class,tiling:row.tiling,tileM:row.tileM??null,hero:row.hero,lite:row.lite??null,alphaMeaning:qc.alphaMeaning,...(qc.strips?{strips:qc.strips}:{}),maps,provenance:row.provenance};
  let sheet;if(contacts)sheet=await contact(row,source,processed,out,fullImages,firstDecoded);
  qc.metrics=metrics;qc.timings=timings;qc.timings.total=(performance.now()-started)/1000;if(sheet)qc.contact=sheet;
  await atomic(qcPath,JSON.stringify(qc,(_k,v)=>v===Infinity?'Infinity':v,2));
  for(const p of pending)await atomic(p.file,p.bytes);
  const result={status:'ok',key:taskKey,input:row,row:manifestRow,source:{w:source.w,h:source.h,sha256:row.srcSha256},files,qc};
  await atomic(path.join(out,'.cache',row.pkg,row.id+'.json'),JSON.stringify(result,(_k,v)=>v===Infinity?'Infinity':v,2));return result;
}
export async function runIngest(rows,options) {
  const rules=options.rules??await readRules(),out=path.resolve(options.out),jobs=workerLimit(options.jobs??Math.min(4,Math.max(1,(os.availableParallelism?.()??os.cpus().length)-1))),results=[],queue=[];
  const collision=collisions(rows);if(collision.ids.length)throw Error('UID/path collisions: '+JSON.stringify(collision.ids));
  for(const row of rows){const check=row.provenance?.visualTextCheck;if(!check?.by||!check.at||check.result!=='pass')throw Error(`NO_VISUAL_CHECK:${row.uid}`);outputPath(row,'albedo','full');const hit=await cached(row,rules,out);if(hit&&(!options.checkDeterminism||Object.values(hit.qc.metrics).every(maps=>Object.values(maps).every(m=>m.deterministic===true)))&&(!options.contacts||hit.qc.contact&&syncfs.existsSync(path.join(out,hit.qc.contact)))){results.push({...hit,skipped:true});console.log('SKIP '+row.uid);}else queue.push(row);}
  const workers=[];let next=0;
  try {
    await Promise.all(Array.from({length:Math.min(jobs,queue.length)},async()=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:{ingestWorker:true}});workers.push(worker);
      while(next<queue.length){const row=queue[next++];console.log('START '+row.uid);
        const result=await new Promise((resolve,reject)=>{const onMessage=m=>{cleanup();m.error?reject(Error(m.error)):resolve(m.result);},onError=e=>{cleanup();reject(e);},onExit=c=>{cleanup();reject(Error('Encoder worker exited '+c));},cleanup=()=>{worker.off('message',onMessage);worker.off('error',onError);worker.off('exit',onExit);};worker.once('message',onMessage);worker.once('error',onError);worker.once('exit',onExit);worker.postMessage({row,rules,srcRoot:options.srcRoot,out,checkDeterminism:options.checkDeterminism,contacts:options.contacts});});
        results.push(result);console.log(result.status.toUpperCase()+' '+row.uid);await atomic(path.join(out,'progress.json'),JSON.stringify({jobs,done:results.length,total:rows.length,last:row.uid,status:result.status}));
      }
    }));
  } finally {await Promise.all(workers.map(w=>w.terminate()));}
  results.sort((a,b)=>(a.uid??a.row.uid).localeCompare(b.uid??b.row.uid));
  const accepted=results.filter(r=>r.status==='ok'),vendor=await readJSON(new URL('../vendor/basis/VENDOR.json',import.meta.url));
  // A targeted rerun preserves other rows only if their complete cache still validates.
  const current=new Set(rows.map(r=>r.uid));
  let oldEntries=[];try{oldEntries=await fs.readdir(path.join(out,'.cache'),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}
  for(const rel of oldEntries.filter(p=>p.endsWith('.json'))){const old=await readJSON(path.join(out,'.cache',rel));if(old?.input&&!current.has(old.input.uid)){const hit=await cached(old.input,rules,out);if(hit)accepted.push(hit);}}
  accepted.sort((a,b)=>a.row.uid.localeCompare(b.row.uid));
  const manifest={version:1,rulesHash:hash(JSON.stringify(stable(rules))),encoder:{tag:vendor.tag,sha256:vendor.files.find(f=>f.path==='basis_encoder.wasm').sha256},files:accepted.flatMap(r=>r.files).sort((a,b)=>a.path.localeCompare(b.path)),rows:accepted.map(r=>r.row)};
  await atomic(path.join(out,'textures_manifest.json'),JSON.stringify(manifest,null,2));await atomic(path.join(out,'samples_table.json'),JSON.stringify({version:1,jobs,toolHash:toolHash(),results},(_k,v)=>v===Infinity?'Infinity':v,2));
  return {manifest,results,jobs,pass:results.length===rows.length&&results.every(r=>r.status==='ok')};
}
export function estimates(rows,rules,calibration) {
  const sums={};
  for(const result of calibration?.results??[]){if(result.status!=='ok')continue;for(const variant of ['full','lite'])for(const [map,m]of Object.entries(result.qc.metrics[variant])){const alpha=result.row.alphaMeaning!=='none'&&map==='albedo',key=map==='albedo'?(alpha?'albedoA':'albedo'):map,s=sums[key]??={bytes:0,pixels:0,seconds:0,topBytes:0,topPixels:0};s.bytes+=m.bytes;s.pixels+=m.w*m.h;s.seconds+=m.encodeSeconds;if(variant==='full'){s.topBytes+=m.header.levels[0].bytes;s.topPixels+=m.w*m.h;}}}
  const rates=Object.fromEntries(Object.entries(sums).map(([k,v])=>[k,{bytesPerPixel:v.bytes/v.pixels,secondsPerMegapixel:v.seconds/v.pixels*1e6,topLevelBytesPerPixel:v.topBytes/v.topPixels}]));
  let fullBytes=0,liteBytes=0,seconds=0;const outputs=[];
  for(const row of rows)for(const variant of ['full','lite']){const size=variantSize(row,variant,{profiles:BUDGET,rules});for(const map of rowMapKinds(row)){
    const key=map==='albedo'&&(row.hasAlpha||row.alphaFromDark||row.metalMask)?'albedoA':map,rate=rates[key];if(!rate)return {available:false,reason:'MISSING_SAMPLE_CALIBRATION:'+key,rates};
    const bytes=Math.round(size.w*size.h*rate.bytesPerPixel);if(variant==='full')fullBytes+=bytes;else liteBytes+=bytes;seconds+=size.w*size.h/1e6*rate.secondsPerMegapixel;outputs.push({uid:row.uid,map,variant,path:outputPath(row,map,variant),...size,estimatedBytes:bytes});
  }}
  return {available:true,rates,fullBytes,liteBytes,encodeSeconds:seconds,encodeHours:seconds/3600,outputs,hostTiming:'Box CPU encode calibration, single core total; remeasure encoder on host, no GPU performance claim'};
}
export async function planIngest(design,rules,calibration) {
  const catalog=await readDesign(design,rules,BUDGET),duplicates=collisions(catalog.rows),estimate=estimates(catalog.rows,rules,calibration),budget=budgetTable(catalog.rows,rules);
  return {version:1,...catalog,duplicates,estimate,budget,coverage:catalog.packages.map(p=>({pkg:p.pkg,listed:p.listed,accounted:catalog.rows.filter(r=>r.pkg===p.pkg).length+catalog.exclusions.filter(r=>r.pkg===p.pkg).length})),t2HeroDownload:catalog.rows.filter(r=>r.hero).map(r=>{const full=variantSize(r,'full',{profiles:BUDGET,rules});let estimatedDownloadedBytes=0,estimatedDroppedTopBytes=0;
      for(const map of rowMapKinds(r)){const key=map==='albedo'&&(r.hasAlpha||r.alphaFromDark||r.metalMask)?'albedoA':map,rate=estimate.rates?.[key];if(rate){estimatedDownloadedBytes+=full.w*full.h*rate.bytesPerPixel;estimatedDroppedTopBytes+=full.w*full.h*rate.topLevelBytesPerPixel;}}
      return {uid:r.uid,...full,droppedTopPixels:full.w*full.h,estimatedDownloadedBytes:estimate.available?Math.round(estimatedDownloadedBytes):null,estimatedDroppedTopBytes:estimate.available?Math.round(estimatedDroppedTopBytes):null};})};
}
if(!isMainThread&&workerData?.ingestWorker) {
  parentPort.on('message',async args=>{try{parentPort.postMessage({result:await runRow(args)});}catch(e){parentPort.postMessage({error:e.stack??e.message});}});
}
if(isMainThread&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2),get=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined,list=k=>{const i=args.indexOf(k),a=[];if(i>=0)for(let j=i+1;j<args.length&&!args[j].startsWith('--');j++)a.push(args[j]);return a;};
  if(!get('--out')||!args.includes('--plan')&&!args.includes('--run'))throw Error('Usage: --plan --design dir --out plan.json [--measurements samples_table.json], or --run --design dir --src-root dir --out dir [--catalog rows.json] [--jobs N] [--only uid ...]');
  const rules=await readRules();
  if(args.includes('--plan')){const plan=await planIngest(get('--design'),rules,get('--measurements')?await readJSON(get('--measurements')):null);await atomic(get('--out'),JSON.stringify(plan,null,2));console.log(JSON.stringify({packages:plan.packages,errors:plan.errors.length,estimatedBytes:plan.estimate.available?plan.estimate.fullBytes+plan.estimate.liteBytes:null,encodeHours:plan.estimate.encodeHours}));if(plan.errors.length||!plan.budget.pass)process.exitCode=1;}
  else {
    let catalog=get('--catalog')?await readJSON(get('--catalog')):await readDesign(get('--design'),rules,BUDGET);const only=list('--only');let rows=catalog.rows??catalog;
    if(only.length){for(const uid of only)if(!rows.some(r=>r.uid===uid||r.id===uid))throw Error(`Unknown --only uid: ${uid}`);rows=rows.filter(r=>only.includes(r.uid)||only.includes(r.id));}
    if(!only.length&&catalog.errors?.length)throw Error('Refused catalogue rows: '+JSON.stringify(catalog.errors));
    const result=await runIngest(rows,{out:get('--out'),srcRoot:path.resolve(get('--src-root')??get('--design')??'.'),jobs:get('--jobs')?Number(get('--jobs')):undefined,rules,checkDeterminism:args.includes('--check-determinism'),contacts:args.includes('--contacts')});console.log(JSON.stringify({jobs:result.jobs,rows:result.results.length,files:result.manifest.files.length,pass:result.pass}));if(!result.pass)process.exitCode=1;
  }
}
