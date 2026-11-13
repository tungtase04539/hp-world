// Local QA only. Importing this module creates no server, browser, or GPU lease.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const LABEL='Apple M5 Ultra Metal, not phone, not laptop';
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const save=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(value,null,2)+'\n');fs.renameSync(file+'.tmp',file);};
const median=a=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y),n=s.length;return n?n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2:null;};
const max=a=>a.length?Math.max(...a):null;
const p95=a=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y);return s.length?s[Math.ceil(.95*s.length)-1]:null;};
const phaseOwner={fetch:'RS2',inflate:'RS2',parse:'RS2',base64:'RS2',unshuffle:'RS2',assemble:'RS2',bounds:'RS2',pack:'RS3',material:'RS6',compileSync:'RS1',compileWait:'RS1',upload1x1:'three-internal',attach:'three-internal',firstFrame:'three-internal',unattributed:'three-internal',receipt:'three-internal',wrap:'three-internal',dispose:'three-internal'};
const syncPhases=['receipt','wrap','bounds','pack','material','compileSync','upload1x1','attach','firstFrame','dispose','unattributed'];
const dominant=phases=>{const [phase,ms]=Object.entries(phases??{}).sort((a,b)=>b[1]-a[1])[0]??['unattributed',0];return {phase,ms,removableBy:phaseOwner[phase]??'three-internal'};};
const mainMs=row=>syncPhases.reduce((n,k)=>n+(row.phases?.[k]??0),0);
function slowSlice(row){return (row.slices??[]).reduce((a,s)=>(s.withoutCompileMs??s.ms)>(a?.withoutCompileMs??a?.ms??-1)?s:a,null);}
export function summarizeHitch(full){
 const rows=(full.rows??[]).filter(r=>r.status==='ok'),groups=new Map();for(const r of rows){const key=[r.profile,r.kind,r.id].join('/');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 const cells=[];
 for(const rs of groups.values()){
  const first=rs[0],cohorts=new Map();for(const r of rs){const k=[r.schedule,r.base64??'legacy',r.lod??0].join('/');if(!cohorts.has(k))cohorts.set(k,[]);cohorts.get(k).push(r);}
  const configs=[...cohorts].map(([config,a])=>{const p=Object.fromEntries(syncPhases.map(k=>[k,median(a.map(r=>r.phases?.[k]??0))]));const slices=a.map(slowSlice).filter(Boolean),sp=Object.fromEntries(syncPhases.filter(k=>k!=='compileSync').map(k=>[k,median(slices.map(s=>s.phases?.[k]??0))]));sp.unattributed=median(slices.map(s=>Math.max(0,(s.withoutCompileMs??s.ms)-Object.entries(s.phases??{}).filter(([k])=>k!=='compileSync').reduce((n,[,v])=>n+v,0))));
   return {config,schedule:a[0].schedule,base64:a[0].base64??null,lod:a[0].lod??null,reps:a.length,mainMs:median(a.map(mainMs)),mainMaxMs:max(a.map(mainMs)),maxSliceMs:median(a.map(r=>max((r.slices??[]).map(s=>s.ms))??0)),maxSliceExclCompileMs:median(a.map(r=>max((r.slices??[]).map(s=>s.withoutCompileMs??s.ms))??0)),compileWaitMs:median(a.map(r=>r.compileWaitMs??0)),upload1x1Ms:median(a.map(r=>r.phases?.upload1x1??0)),longtaskMaxMs:median(a.map(r=>r.longtaskMaxMs??0)),rafMaxMs:median(a.map(r=>r.raf?.maxMs??0)),rafOverIdleMs:median(a.map(r=>(r.raf?.maxMs??0)-(r.idle?.maxMs??0))),programsAfterStart:median(a.map(r=>r.programsAfterStart??0)),dominant:dominant(p),pacedDominant:dominant(sp),phases:p};
  });
  const burst=configs.filter(c=>c.schedule==='burst').sort((a,b)=>b.mainMs-a.mainMs)[0],paced=configs.filter(c=>c.schedule==='paced').sort((a,b)=>b.maxSliceExclCompileMs-a.maxSliceExclCompileMs)[0];
  cells.push({id:first.id,key:first.key,kind:first.kind,profile:first.profile,tier:first.tier,gpu:first.gpu,valid:rs.every(r=>r.valid!==false),burstMainMs:burst?.mainMs??null,burstMainMaxMs:max(rs.filter(r=>r.schedule==='burst').map(mainMs)),pacedMaxSliceMs:paced?.maxSliceMs??null,pacedMaxSliceExclCompileMs:paced?.maxSliceExclCompileMs??null,pacedMaxSliceMaxMs:max(rs.filter(r=>r.schedule==='paced').map(r=>max((r.slices??[]).map(s=>s.ms))??0)),compileWaitMs:max(configs.map(c=>c.compileWaitMs)),upload1x1Ms:max(configs.map(c=>c.upload1x1Ms)),longtaskMaxMs:max(configs.map(c=>c.longtaskMaxMs)),longtaskObservedMaxMs:max(rs.map(r=>r.longtaskMaxMs??0)),rafMaxMs:max(configs.map(c=>c.rafMaxMs)),rafOverIdleMs:max(configs.map(c=>c.rafOverIdleMs)),programsAfterStart:max(configs.map(c=>c.programsAfterStart)),dominant:burst?.dominant??null,pacedDominant:paced?.pacedDominant??null,workerMs:Object.fromEntries(['from','fromBase64','legacy'].map(v=>[v,median(rs.filter(r=>(r.base64??'legacy')===v).map(r=>r.workerMs))])),burstCohort:burst?.config??null,pacedCohort:paced?.config??null});
 }
 const driveGroups=new Map();for(const r of full.drive??[]){const k=r.profile+'/'+r.id;if(!driveGroups.has(k))driveGroups.set(k,[]);driveGroups.get(k).push(r);}
 const drive=[...driveGroups.values()].map(a=>({id:a[0].id,key:a[0].key,kind:a[0].kind,profile:a[0].profile,tier:a[0].tier,gpu:a[0].gpu,reps:a.length,status:[...new Set(a.map(r=>r.status))].join(','),notReloaded:a.some(r=>r.notReloaded),centreClamped:a.some(r=>r.centreClamped),centreErrorM:max(a.map(r=>r.centreErrorM??0)),rafMaxMs:median(a.map(r=>r.raf.maxMs)),rafMaxObservedMs:max(a.map(r=>r.raf.maxMs)),rafP95Ms:median(a.map(r=>r.raf.p95Ms)),longtaskMaxMs:median(a.map(r=>r.longtaskMaxMs)),rafMaxP95Ms:p95(a.map(r=>r.raf.maxMs)),limitMs:p95(a.map(r=>r.raf.maxMs))*1.15}));
 const legacyDrive=Object.fromEntries([...new Set((full.drive??[]).filter(r=>r.kind==='legacy').map(r=>r.profile))].map(profile=>{const a=(full.drive??[]).filter(r=>r.kind==='legacy'&&r.profile===profile),value=p95(a.map(r=>r.raf.maxMs));return [profile,{observations:a.length,rafMaxP95Ms:value,limitMs:value*1.15}];}));
 return {schema:'hp.gfx.ring-hitch/1',label:full.label,measuredTree:full.measuredTree,inputs:full.inputs,profiles:full.profiles,cells,drive,legacyDrive,errors:[...new Set(full.errors??[])].slice(0,8),errorCount:full.errors?.length??0,fullEvidence:'ring_hitch_full.json',gaps:full.gaps??[],complete:full.complete===true,gpuLease:full.gpuLease};
}
export function classifyK1(summary){
 const r=summary.cells?.find(r=>r.id==='ring_9'&&r.kind==='ring'&&r.profile==='T3'&&/ANGLE.*Metal/i.test(r.gpu??'')&&!/SwiftShader|software/i.test(r.gpu));let branch='none';if(r?.valid!==false&&r?.pacedMaxSliceExclCompileMs>50&&r.pacedDominant?.removableBy==='three-internal')branch='a';else if(r?.valid!==false&&r?.burstMainMs!==null&&r?.burstMainMs<=10)branch='b';
 const legacy=(summary.drive??[]).filter(r=>r.kind==='legacy'&&r.profile==='T3');return {branch,c:'RFRAME',d:'RFRAME',cell:'ring_9',profile:'T3',burstMainMs:r?.burstMainMs??null,pacedMaxSliceExclCompileMs:r?.pacedMaxSliceExclCompileMs??null,pacedMaxSliceInclCompileMs:r?.pacedMaxSliceMs??null,dominant:r?.dominant??null,pacedDominant:r?.pacedDominant??null,workerMs:r?.workerMs??null,rafOverIdleMs:r?.rafOverIdleMs??null,longtaskMaxMs:r?.longtaskMaxMs??null,programsAfterStart:r?.programsAfterStart??null,valid:r?.valid??false,legacyDriveRafP95Ms:summary.legacyDrive?.T3?.rafMaxP95Ms??p95(legacy.map(r=>r.rafMaxMs)),legacyLimitMs:summary.legacyDrive?.T3?.limitMs??(legacy.length?p95(legacy.map(r=>r.rafMaxMs))*1.15:null)};
}
export function isPermittedAssetError(record){
 const text=record?.text??'',url=record?.location?.url??record?.url??'';
 return /\/assets(?:_lite)?\//.test(url)||/(?:^|[\s'"/])assets(?:_lite)?\//.test(text)&&/Failed to load resource|HttpError|HTTP[ :]+[45][0-9]{2}|ERR_/i.test(text);
}
export function parseArgs(argv,{platform=process.platform,arch=process.arch,env=process.env}={}){
 const o={inputs:null,out:null,gpu:platform==='darwin'?'metal':'d3d11',base:ROOT,profiles:['T3'],reps:3,drive:'both'};
 for(let i=0;i<argv.length;i++){const arg=argv[i];if(arg==='--help'){o.help=true;continue;}if(!['--inputs','--out','--gpu','--base','--profiles','--reps','--drive'].includes(arg)||!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Invalid CLI argument '+arg);const k=arg.slice(2),value=argv[++i];o[k]=k==='profiles'?value.split(','):k==='reps'?Number(value):value;}
 if(!['metal','d3d11'].includes(o.gpu))throw Error('--gpu must be metal or d3d11; software rendering refused');
 if(o.gpu==='metal'&&(platform!=='darwin'||arch!=='arm64'))throw Error('metal requires darwin arm64');
 if(o.gpu==='d3d11'&&(platform!=='win32'||env.HPW_GPU!=='dgpu'))throw Error('d3d11 requires win32 and HPW_GPU=dgpu');
 if(!Number.isInteger(o.reps)||o.reps<1||o.reps>20)throw Error('--reps must be 1..20');
 if(!o.profiles.length||o.profiles.some(p=>!['T3','T2'].includes(p))||new Set(o.profiles).size!==o.profiles.length)throw Error('--profiles must be T3[,T2]');
 if(!['legacy','ring','both','none'].includes(o.drive))throw Error('--drive must be legacy|ring|both|none');
 o.base=path.resolve(o.base);if(!fs.existsSync(path.join(o.base,'js/cityx_worker.js'))||!fs.existsSync(path.join(o.base,'lib/three.module.js')))throw Error('--base must name a game checkout');
 return o;
}
export function validatePayloads(value){
 if(!Array.isArray(value?.rows)||value.rows.length!==20)throw Error('payload SHA manifest requires 20 cells');
 const verified=[];for(const kind of ['ring','legacy'])for(let i=0;i<10;i++){const r=value.rows.find(r=>r.id===kind+'_'+i);if(!r||r.kind!==kind)throw Error('payload identity mismatch '+kind+'_'+i);for(const [key,h]of [['file','sha256'],['fullFile','fullSha256']]){if(key==='fullFile'&&kind==='legacy')continue;if(!r[key]||!/^[a-f0-9]{64}$/.test(r[h]??''))throw Error('payload SHA missing '+r.id+'/'+key);let bytes;try{bytes=fs.readFileSync(r[key]);}catch{throw Error('payload SHA cannot read '+r.id+'/'+key);}const actual=sha(bytes);if(actual!==r[h])throw Error('payload SHA mismatch '+r.id+'/'+key);verified.push({id:r.id,part:key,sha256:actual,bytes:bytes.length});}}
 return verified;
}
export function validateBaseSpans(base){
 const runtime=fs.readFileSync(path.join(base,'js/gfx/kits/runtime.js'),'utf8'),page=fs.readFileSync(new URL('./ring_hitch_page.js',import.meta.url),'utf8');
 const span=(source,name,next)=>{const start=source.indexOf('function '+name+'('),end=source.indexOf('\nfunction '+next+'(',start);if(start<0||end<=start)throw Error('--base runtime span missing '+name);return source.slice(start,end);};
 for(const [name,next]of [['packGeometry','packedMaterial'],['packedMaterial','geometry']])if(span(runtime,name,next)!==span(page,name,next))throw Error('--base runtime span SHA mismatch '+name);
 return true;
}
function treeIdentity(base){const git=args=>execFileSync('git',args,{cwd:base,encoding:'utf8',timeout:10000,maxBuffer:8e6}).trim();return {root:base,head:git(['rev-parse','HEAD']),dirty:!!git(['status','--porcelain']),sources:Object.fromEntries(['js/cityx_worker.js','js/gfx/kits/runtime.js','js/gfx/materials/facade_card.js','lib/three.module.js'].map(p=>[p,sha(fs.readFileSync(path.join(base,p)))]))};}
const isGpu=(value,gpu)=>!/SwiftShader|software|llvmpipe/i.test(value??'')&&(gpu==='metal'?/ANGLE.*Metal/i.test(value??''):/NVIDIA/i.test(value??'')&&!/Intel/i.test(value??''));
async function assetsFor(base,out){
 const {createAssetFallback}=await import('../mac/ring_env_probe.mjs'),{parseGlbPartBytes}=await import('../../asset_urls.mjs');
 const pin=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync(path.join(base,'js/assets.js'),'utf8'))?.[1],partBytes=parseGlbPartBytes(fs.readFileSync(path.join(base,'js/glbparts.js'),'utf8')),blobs=new Map();
 const resolver=createAssetFallback({pin,partBytes,exists:relative=>fs.existsSync(path.join(base,relative)),readBlob(relative){if(blobs.has(relative))return blobs.get(relative);const git=args=>execFileSync('git',args,{cwd:base,timeout:60000,maxBuffer:256*1048576,env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'},stdio:['ignore','pipe','ignore']});const object=pin+':'+relative,oid=git(['rev-parse',object]).toString().trim(),body=git(['cat-file','blob',object]);if(createHash('sha1').update('blob '+body.length+'\0').update(body).digest('hex')!==oid)throw Error('asset Git object SHA mismatch');blobs.set(relative,body);return body;}});
 return {...resolver,save(){const v={pin,served:[...resolver.served.values()],missing:[...resolver.missing]};save(path.join(out,'assets.json'),v);return v;}};
}
export async function runHitch(o){
 if(!o.inputs||!o.out)throw Error('--inputs and --out are required');const inputBytes=fs.readFileSync(o.inputs);const input=JSON.parse(inputBytes),verified=validatePayloads(input);validateBaseSpans(o.base); // MUST precede the GPU lease.
 const full={schema:'hp.gfx.ring-hitch-full/1',label:o.gpu==='metal'?LABEL:'NVIDIA D3D11, physical host only',startedAt:new Date().toISOString(),measuredTree:treeIdentity(o.base),toolTree:treeIdentity(ROOT),toolSources:Object.fromEntries(['ring_hitch.mjs','ring_hitch_page.js','ring_hitch_worker.js','ring_hitch_decode.js'].map(p=>[p,sha(fs.readFileSync(new URL(p,import.meta.url)))])),inputs:{sha256:sha(inputBytes),payloads:verified},profiles:o.profiles,reps:o.reps,rows:[],drive:[],errors:[],assetLoadErrors:[],gaps:[],gpuLease:{provider:'tools/qa/gpulock.mjs',acquires:0,released:false,browserClosed:false},complete:false};
 fs.mkdirSync(o.out,{recursive:true});const output=path.join(o.out,'ring_hitch_full.json');let browser,context,release,served,assets;const errors=full.errors,subs=[];let interrupted=false;
 const persist=()=>save(output,full);persist();const onSignal=()=>{interrupted=true;void browser?.close().catch(()=>{});};process.once('SIGTERM',onSignal);process.once('SIGINT',onSignal);const deadline=setTimeout(onSignal,3500000);
 try{
  const {createRb1Server,markSplitNavigation}=await import('../mac/rb1_gpu.mjs');assets=await assetsFor(o.base,o.out);served=await createRb1Server(input.rows,errors,subs,o.base);
  // Own routes precede the base tree handler. No ring JSON decode on the server.
  const original=served.server.listeners('request')[0];served.server.removeListener('request',original);served.server.on('request',(req,res)=>{const pathname=new URL(req.url,served.origin).pathname;
   if(pathname.startsWith('/__rhitch/')){const parts=pathname.slice('/__rhitch/'.length).split('/');if(parts[0]==='raw'){const row=input.rows.find(r=>r.id===parts[1]),file=parts[2]==='full'?row?.fullFile:row?.file;if(!file){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':'application/gzip','Cache-Control':'no-store'});const stream=fs.createReadStream(file);stream.on('error',e=>{errors.push('raw '+e.message);res.destroy();});stream.pipe(res);return;}if(parts.length===1&&['ring_hitch_page.js','ring_hitch_worker.js','ring_hitch_decode.js'].includes(parts[0])){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(fs.readFileSync(new URL(parts[0],import.meta.url)));return;}res.writeHead(404).end();return;}
   if(pathname.startsWith('/__xb8c1_decode/')){res.writeHead(403).end();return;}original(req,res);
  });
  const {acquireGpu,gpuChromeArgs}=await import('../gpulock.mjs'),{PW_URL}=await import('../pw.mjs'),{chromium}=await import(PW_URL);
  const args=[...gpuChromeArgs(o.gpu==='d3d11'?'dgpu':undefined)].filter(a=>!/^--use-angle=/.test(a));args.push('--use-angle='+o.gpu,'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--no-first-run','--mute-audio');if(args.some(a=>/swiftshader/i.test(a)))throw Error('SwiftShader refused');
  console.log(JSON.stringify({stage:'gpu-lease-wait',gpu:o.gpu}));release=await acquireGpu('RHITCH main-thread evidence',1200000);full.gpuLease.acquires++;if(interrupted)throw Error('interrupted');
  const temp=path.join(o.out,'browser-temp');fs.mkdirSync(temp,{recursive:true});browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,env:{...process.env,TMPDIR:temp},timeout:120000});full.launch={args,browserSessions:1,viewport:{width:1280,height:720},dpr:1};
  context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});await context.route('**/*',async route=>{const url=new URL(route.request().url());if(url.origin===served.origin){const response=assets.resolve(route.request().url());if(response){await route.fulfill(response);return;}}await route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push('page '+e.message));page.on('console',m=>{if(m.type()==='error'){const record={text:m.text(),location:m.location()};if(isPermittedAssetError(record)||/Failed to load resource/.test(record.text)&&full.assetLoadErrors.some(e=>e.url===record.location.url))full.assetLoadErrors.push(record);else errors.push('console '+JSON.stringify(record));}});page.on('response',r=>{if(r.status()>=400){const rec={url:r.url(),status:r.status()};if(/\/assets(?:_lite)?\//.test(r.url()))full.assetLoadErrors.push(rec);else errors.push('HTTP '+r.status()+' '+r.url());}});page.on('requestfailed',r=>{const rec={url:r.url(),error:r.failure()?.errorText};if(/\/assets(?:_lite)?\//.test(r.url()))full.assetLoadErrors.push(rec);else if(!interrupted)errors.push('request '+JSON.stringify(rec));});
  const golden=read(path.join(o.base,'tools/qa/gfx/golden_scenes.json')),pose=golden.scenes.find(s=>s.id==='C8').cameras.walk,manifest=read(path.join(o.base,'content/cityx/manifest.json'));
  for(const profile of o.profiles){
   console.log(JSON.stringify({stage:'boot',profile}));await markSplitNavigation(page,served.origin);const params=new URLSearchParams({...golden.boot.params,seed:String(golden.boot.seed),qaTier:profile==='T3'?'3':'2',qaProfile:profile,gfx2:'1',cityx:'1',dynres:'off'});
   await page.goto(served.origin+'/index.html?'+params,{waitUntil:'domcontentloaded',timeout:300000});await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading')||document.getElementById('bootLoopDialog')?.isConnected,null,{timeout:600000});
   const failed=await page.evaluate(()=>document.getElementById('bootLoopDialog')?.isConnected?document.getElementById('bootLoopDialog').innerText:null);if(failed)throw Error('boot '+failed);
   await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled)solo.click();else document.getElementById('startBtn')?.click();});await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
   await page.evaluate(async()=>{await __hp.world?.lmProc?.done;const kits=await import('/js/gfx/kits/runtime.js');await kits.kitsReady();});await page.waitForFunction(()=>{const s=__hp.cityx?.stats();return !s||!s.pending&&!s.retiring&&!s.handoff?.transitioning;},null,{timeout:120000});
   await page.evaluate(async p=>{window.__rhitch=await import('/__rhitch/ring_hitch_page.js');window.__rhitchIdentity=await __rhitch.initialize(p);},profile);await page.evaluate(p=>__rhitch.place(p),pose);await page.waitForTimeout(5000);
   // Final mark follows pose settling and all bank initialization.
   await page.evaluate(async()=>{const {programJournal}=await import('/js/gfx/warmup.js');await __rhitch.mark();});const identity=await page.evaluate(()=>window.__rhitchIdentity);if(identity.profile!==profile||identity.tier!==(profile==='T3'?3:2)||!isGpu(identity.gpu,o.gpu))throw Error('GPU/profile mismatch '+JSON.stringify(identity));full.identities??={};full.identities[profile]=identity;
   full.idle??={};full.idle[profile]=await page.evaluate(()=>__rhitch.idle(10000));console.log(JSON.stringify({stage:'idle',profile,gpu:identity.gpu,baseline:full.idle[profile].raf}));persist();
   for(const row of input.rows.filter(r=>r.kind==='ring'))for(const base64 of ['from','fromBase64'])for(const schedule of ['burst','paced'])for(const lod of [1,2])for(let rep=0;rep<o.reps;rep++){if(interrupted)throw Error('interrupted');const value=await page.evaluate(options=>__rhitch.ring(options),{id:row.id,key:row.key,kind:'ring',base64,schedule,lod,rep});if(value.status==='unavailable'&&!full.gaps.includes('Uint8Array.fromBase64 unavailable'))full.gaps.push('Uint8Array.fromBase64 unavailable');full.rows.push(value);if(value.valid===false)errors.push('non-runnable ring program '+row.id+'/'+base64+'/'+schedule+'/'+lod+'/'+rep);if(!isGpu(value.gpu,o.gpu))throw Error('row GPU mismatch');persist();}
   console.log(JSON.stringify({stage:'ring-complete',profile,rows:full.rows.length}));
   // Real drive publishes the material owners used immediately by the replica.
   for(const row of input.rows.filter(r=>r.kind==='legacy'))for(let rep=0;rep<o.reps;rep++){
    if(['both','legacy'].includes(o.drive)){const drive=await page.evaluate(options=>__rhitch.drive(options),{id:row.id,key:row.key,kind:row.kind,rep,published:true});full.drive.push(drive);if(drive.status!=='ok'||drive.notReloaded||drive.framesAfterPublish<30)errors.push('legacy drive '+row.id+' '+drive.status+' notReloaded='+drive.notReloaded);}
    // Keep the live cell loaded while its unchanged materials are measured;
    // return the camera to the identical idle pose without moving the player.
    await page.evaluate(p=>__rhitch.place(p,false),pose);const value=await page.evaluate(options=>__rhitch.legacy(options),{id:row.id,key:row.key,kind:'legacy',rep});full.rows.push(value);if(value.valid===false)errors.push('non-runnable legacy program '+row.id+'/'+rep);persist();
   }
   if(['both','ring'].includes(o.drive))for(const row of input.rows.filter(r=>r.kind==='ring'))for(let rep=0;rep<o.reps;rep++){const published=manifest.tiles.some(t=>t.key===row.key),value=await page.evaluate(options=>__rhitch.drive(options),{id:row.id,key:row.key,kind:'ring',rep,published});full.drive.push(value);if(value.status!=='not-published')errors.push('ring drive unexpectedly published '+row.id);persist();}
   full.profileEnd??={};full.profileEnd[profile]=await page.evaluate(()=>__rhitch.finish());
  }
  full.complete=full.rows.length===o.profiles.length*10*o.reps*9&&errors.length===0;
 }catch(e){errors.push(String(e.stack??e));console.error(String(e.message??e));}
 finally{
  clearTimeout(deadline);if(context)await context.close().catch(e=>errors.push('context close '+e.message));if(browser){await browser.close().then(()=>{full.gpuLease.browserClosed=true;},e=>errors.push('browser close '+e.message));}if(served){served.server.closeIdleConnections?.();await new Promise(resolve=>served.server.close(resolve));}if(release){await release();full.gpuLease.released=true;}full.substitutions=subs;full.assets=assets?.save();full.finishedAt=new Date().toISOString();full.complete=full.complete&&errors.length===0&&full.gpuLease.released&&full.gpuLease.browserClosed;process.removeListener('SIGTERM',onSignal);process.removeListener('SIGINT',onSignal);persist();
 }
 const summary=summarizeHitch(full);summary.k1=classifyK1(summary);const compact=JSON.stringify(summary)+'\n';if(Buffer.byteLength(compact)>65536)throw Error('compact ring_hitch.json exceeds 64 KiB');fs.mkdirSync(path.join(ROOT,'docs/gfx'),{recursive:true});fs.writeFileSync(path.join(ROOT,'docs/gfx/ring_hitch.json'),compact);save(path.join(o.out,'summary.json'),summary);return {full,summary};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{const options=parseArgs(process.argv.slice(2));if(options.help)console.log('ring_hitch --inputs <stream-inputs.json> --out <dir> [--gpu metal|d3d11] [--base <checkout>] [--profiles T3[,T2]] [--reps 3] [--drive legacy|ring|both|none]');else{const {full,summary}=await runHitch(options);console.log('K1_RHITCH '+JSON.stringify(summary.k1));if(!full.complete)process.exitCode=1;}}catch(e){console.error(String(e.message??e));process.exitCode=1;}
}
