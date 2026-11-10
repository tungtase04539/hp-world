#!/usr/bin/env node
/** XB5b: read-only actual-world acceptance. No runtime source substitutions. */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {spawn, execFileSync} from 'node:child_process';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {loadScenes, resolveCamera, conditionToHook} from './golden_lib.mjs';
import {virtualClockInit} from './golden.mjs';
import {goldenViews, configureSession, applyGoldenCell, readPins, pinIssues, collectWindow, evaluateWindow} from './xb10_perf_golden.mjs';
import {runProbe, standardView, parityProgramSources} from './xb10_probe.mjs';
import {programSourcesInit} from './xb10_programs.mjs';
import {decodePng, pixelStats} from './png.mjs';
import {canvasScreenshot} from './clip.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const PROFILES=['T3','T2','T2M','T1','T0'];
const sha=value=>createHash('sha256').update(value).digest('hex');
const json=value=>JSON.stringify(value);
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const equal=(a,b)=>json(a)===json(b);
const shaFile=file=>sha(fs.readFileSync(file));
const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value,null,2)+'\n');};
const zip=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,gzipSync(typeof value==='string'||Buffer.isBuffer(value)?value:json(value)));};
const git=(root,...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',timeout:30000,maxBuffer:16*1024*1024}).trim();
const deferredToGateB=Object.freeze([
  'real-GPU frame time/VRAM', 'colour/night sign emissive look', 'GPU tangle_1–3/C2 wire shots',
  'GPU T3+T1 flag-off identity', 'combined gfx2=1 via XB10b+XB2cH',
  '8 scenes on4060+890M phone', 'iPhone bench OLED Care off', 'owner review within24h of link',
]);

// Count browser parents, never renderer/GPU/crashpad subprocesses. The launch
// guard owns its counters; an imported audit cannot lower the observed count.
const chromeIdentity=row=>row.pid+'|'+row.parent+'|'+row.created;
// CIM keeps 100ns precision. Do not truncate creation times to milliseconds
// when checking ancestry, or confuse a reused PID with its earlier identity.
function chromeTime(value) {
  const m=String(value??'').match(/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?Z$/);
  return m&&Number.isFinite(Date.parse(value))?m[1]+'.'+(m[2]??'').padEnd(9,'0')+'Z':null;
}
export function classifyWindowsChrome(rows,known=new Map(),launch) {
  const observations=rows.map(row=>{
    const pid=Number(row.ProcessId),parent=Number(row.ParentProcessId),created=row.created??'';
    const key=pid+'|'+parent+'|'+created,command=row.CommandLine;
    const type=command?command.match(/--type=([^\s"]+)/)?.[1]??'browser':known.get(key)??'UNKNOWN';
    if(command)known.set(key,type);
    return {pid,parent,created,type,commandAvailable:!!command,cached:!command&&known.has(key)};
  });
  if(launch){
    const byPid=new Map(observations.map(row=>[row.pid,row]));
    // The launch window comes from Node's millisecond clock; compare it at
    // that precision. Identity and parent/child order below retain CIM ticks.
    const after=Date.parse(launch.after),before=Date.parse(launch.before??new Date().toISOString());
    if(!launch.root&&Number.isFinite(after)&&Number.isFinite(before)){
      const roots=observations.filter(row=>row.parent===launch.ownerPid&&row.type==='browser'&&row.commandAvailable&&
        chromeTime(row.created)&&Date.parse(row.created)>=after&&Date.parse(row.created)<=before);
      if(roots.length===1)launch.root={...roots[0]};
    }
    const children=launch.children??=new Set(),visiting=new Set();
    const owned=row=>{
      if(!row||visiting.has(row.pid)||!chromeTime(row.created))return false;
      if(launch.root&&chromeIdentity(row)===chromeIdentity(launch.root))return row.type==='browser';
      // An explicit browser command is never hidden as a subprocess.
      if(row.type==='browser')return false;
      const key=chromeIdentity(row);if(children.has(key))return true;
      const parent=byPid.get(row.parent);visiting.add(row.pid);
      const yes=parent&&chromeTime(parent.created)&&chromeTime(row.created)>=chromeTime(parent.created)&&owned(parent);
      visiting.delete(row.pid);if(yes)children.add(key);return !!yes;
    };
    for(const row of observations){
      row.owned=owned(row);
      if(row.owned&&row.type==='UNKNOWN')row.type='owned-child';
      row.commandLine=rows.find(r=>Number(r.ProcessId)===row.pid)?.CommandLine??null;
    }
    const foreign=observations.filter(row=>!row.owned);
    // A surviving owned child keeps the launch open even after its root exits.
    return {parents:[...new Set([...(observations.some(row=>row.owned)?[launch.root.pid]:[]),...foreign.map(row=>row.pid)])],observations,foreign};
  }
  return {parents:observations.filter(r=>r.type==='browser'||r.type==='UNKNOWN').map(r=>r.pid),observations};
}
function browserParents(launch,known) {
  if(process.platform==='win32'){
    const raw=execFileSync('powershell.exe',['-NoProfile','-Command',`@(Get-CimInstance Win32_Process -Filter "name='chrome.exe'" | Select-Object ProcessId,ParentProcessId,CommandLine,@{n='created';e={$_.CreationDate.ToUniversalTime().ToString('o')}}) | ConvertTo-Json -Compress`],{encoding:'utf8',timeout:10000}).trim();
    const data=raw?JSON.parse(raw):[],result=classifyWindowsChrome(Array.isArray(data)?data:[data],known,launch);
    if(process.env.HPW_CHROME_AUDIT)fs.appendFileSync(process.env.HPW_CHROME_AUDIT,JSON.stringify({at:new Date().toISOString(),...result})+'\n');
    return result;
  }
  return fs.readdirSync('/proc').filter(n=>/^\d+$/.test(n)).flatMap(n=>{
    try{const argv=fs.readFileSync('/proc/'+n+'/cmdline','utf8').split('\0').filter(Boolean);
      return /^(chromium|chrome|chrome-headless-shell)$/.test(path.basename(argv[0]??''))&&!argv.some(a=>a.startsWith('--type='))?[Number(n)]:[];
    }catch{return [];}
  });
}

export function createBrowserAudit(playwright,{readProcesses,onChange=()=>{}}={}) {
  const launch={ownerPid:process.pid},known=new Map();
  readProcesses??=()=>browserParents(launch,known);
  const seen=new Set(),restores=[],audit={schema:'hp.xb5b.browser-audit/1',scope:'acceptance capture through browser close; tests run afterward',ownerPid:process.pid,startedAt:new Date().toISOString(),limit:1,launchAttempts:0,blockedLaunchAttempts:0,observedBrowserProcesses:0,maxConcurrent:0,processIds:[],events:[],allBrowsersClosed:false,status:'FAIL'};
  let launched=false,finished=false;const foreign=new Map();
  const sample=()=>{
    const result=readProcesses(launch),pids=Array.isArray(result)?result:result.parents;
    for(const row of result.foreign??[])foreign.set(chromeIdentity(row),row);
    audit.foreignProcesses=[...foreign.values()];
    for(const pid of pids)if(!seen.has(pid)){seen.add(pid);audit.events.push({at:new Date().toISOString(),pid,event:'browser-parent-observed'});}
    audit.observedBrowserProcesses=seen.size;audit.processIds=[...seen];audit.maxConcurrent=Math.max(audit.maxConcurrent,pids.length);
    audit.allBrowsersClosed=finished&&pids.length===0;
    audit.status=audit.launchAttempts===1&&!audit.blockedLaunchAttempts&&!foreign.size&&seen.size===1&&audit.allBrowsersClosed?'PASS':'FAIL';
    onChange(structuredClone(audit));return pids;
  };
  if(sample().length)throw Error('Acceptance requires all previous browsers closed');
  for(const name of ['chromium','firefox','webkit'])for(const method of ['launch','launchPersistentContext','launchServer']){
    const type=playwright[name];if(typeof type?.[method]!=='function')continue;
    const original=type[method];
    type[method]=async function(...args){
      audit.launchAttempts++;
      if(launched||name!=='chromium'||method!=='launch'){
        audit.blockedLaunchAttempts++;audit.events.push({at:new Date().toISOString(),event:'launch-blocked',name,method});sample();
        throw Error('One-browser gate: second/unsupported browser launch attempted');
      }
      launched=true;sample();launch.after=new Date().toISOString();
      try{return await original.apply(this,args);}finally{launch.before=new Date().toISOString();sample();}
    };
    restores.push(()=>{type[method]=original;});
  }
  const timer=setInterval(sample,process.platform==='win32'?5000:1000);timer.unref();
  return {sample,snapshot:()=>structuredClone(audit),finish(){finished=true;audit.finishedAt=new Date().toISOString();clearInterval(timer);sample();for(const restore of restores)restore();return structuredClone(audit);}};
}

export function foldVerdicts(rows, required) {
  const failures=[],seen=new Set();
  if(!Array.isArray(rows)||!Array.isArray(required)||!required.length)return {status:'PARTIAL',failures:['missing gate inventory']};
  for(const row of rows){
    if(!row||!row.id||seen.has(row.id))failures.push('missing/duplicate verdict');
    seen.add(row?.id);
    if(row?.status!=='PASS'||row?.id==='diag'&&diagVerdict(row).status!=='PASS')failures.push(row?.id??'missing verdict');
  }
  for(const id of required)if(!seen.has(id))failures.push('missing '+id);
  return {status:failures.length?'PARTIAL':'GO',failures};
}

/** Pointwise absolute RGBA excess; one noisy pixel cannot excuse another pixel. */
export function excessOverNoise(base,repeat,final) {
  const problems=[],rows=[base,repeat,final];
  const keys=['poseKey','profile','viewport','hidePolicy','camera','projection','conditions','programSources','sceneSha256','colliderSha256','drawSha256'];
  for(const key of keys){
    if(rows.some(r=>r?.[key]==null||Array.isArray(r[key])&&!r[key].length))problems.push('missing '+key);
    else if(!rows.every(r=>equal(r[key],base[key])))problems.push('mismatch '+key);
  }
  for(const row of rows){
    if(row?.settled!==true)problems.push('unsettled');
    for(const key of ['camera','projection'])if(!Array.isArray(row?.[key])||row[key].length!==16||!row[key].every(finite))problems.push('invalid '+key);
    if(!row?.programSources?.every?.(p=>typeof p==='string'&&/^[a-f0-9]{64}$/.test(p)))problems.push('invalid program sources');
    for(const key of ['sceneSha256','colliderSha256','drawSha256'])if(!/^[a-f0-9]{64}$/.test(row?.[key]??''))problems.push('invalid '+key);
    if(!row?.pixels||!Number.isInteger(row?.viewport?.width)||!Number.isInteger(row?.viewport?.height)||row.pixels.length!==row.viewport.width*row.viewport.height*4)problems.push('missing decoded pixels');
    if(!row?.allocation||!['street','gpu','atlas'].every(k=>row.allocation[k]===0))problems.push('OFF allocation');
  }
  if(problems.length)return {status:'FAIL',problems:[...new Set(problems)],excess:null,noise:null,raw:null,label:'invalid-comparison'};
  let raw=0,noise=0,excess=0,maxExcess=0,changedPixels=0,noisyPixels=0;
  for(let i=0;i<base.pixels.length;i+=4){let changed=false,noisy=false;
    for(let c=0;c<4;c++){const d=Math.abs(final.pixels[i+c]-base.pixels[i+c]),n=Math.abs(repeat.pixels[i+c]-base.pixels[i+c]),e=Math.max(0,d-n);raw+=d;noise+=n;excess+=e;maxExcess=Math.max(maxExcess,e);changed||=d>0;noisy||=n>0;}
    changedPixels+=Number(changed);noisyPixels+=Number(noisy);
  }
  return {status:excess===0?'PASS':'FAIL',raw,noise,excess,maxExcess,changedPixels,noisyPixels,
    label:raw===0&&noise===0?'pixel-identical':excess===0?'within-measured-noise':'excess-over-noise',problems:[]};
}

/** Exclusions require counts AND the authored source; absence is never closure. */
export function visibilityPolicy(row) {
  const result={...row,status:'FAIL'};
  if(!row||!['planned','eligible','rendered','closed','policyDisabled'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0))return {...result,error:'missing visibility counts'};
  if(row.planned!==row.eligible+row.closed+row.policyDisabled||row.rendered>row.eligible)return {...result,error:'inconsistent visibility counts'};
  const source=typeof row.source==='string'&&row.source.length>0;
  const closed=source&&row.closed>0&&row.reason==='hour-curve-closed';
  const cap=source&&row.cap===0&&row.reason==='profile-cap-zero';
  const decal=source&&row.profile==='T1'&&row.category==='decals'&&row.reason==='T1-ground-decals-disabled';
  if(row.closed>0&&!closed||row.policyDisabled>0&&!cap&&!decal)return {...result,error:'missing authored exclusion provenance'};
  if(row.eligible>0)return {...result,status:row.rendered>0?'PASS':'FAIL',error:row.rendered?null:'eligible category absent/frustum-hidden'};
  return {...result,status:closed||cap||decal?'PASS':'FAIL',error:closed||cap||decal?null:'no authored exclusion for missing eligible category'};
}

export function diagVerdict(record) {
  return {...record,id:'diag',status:record?.exitCode===0&&record.assertionsPreserved===true&&!!record.sourceSha256&&!!record.outputSha256?'PASS':'FAIL'};
}

export function validateHandoff(h) {
  const errors=[];
  if(h?.schema!=='hp.gfx.street.handoff/1')errors.push('schema');
  if(!equal(h?.passIds,[1,2,3,4,5,6,7,8]))errors.push('passIds');
  for(const key of ['hashes','apis','passCounts','worldBudget','coverage','rejections','profiles','glyphs','identity','diag'])if(!h?.[key]||typeof h[key]!=='object')errors.push(key);
  if(!/^[a-f0-9]{40}$/.test(h?.hashes?.base?.commit??''))errors.push('hashes.base');
  for(const key of ['plan','evidence'])if(!/^[a-f0-9]{64}$/.test(h?.hashes?.[key]??''))errors.push('hashes.'+key);
  if(!h?.hashes?.inputs||!Object.keys(h.hashes.inputs).length||!Object.values(h.hashes.inputs).every(x=>/^[a-f0-9]{64}$/.test(x)))errors.push('hashes.inputs');
  if(!PROFILES.every(p=>h?.profiles?.[p]))errors.push('all profiles');
  if(!deferredToGateB.every(x=>h?.deferredToGateB?.includes(x)))errors.push('deferredToGateB');
  if(h?.streetDefault!=='OFF'||!['GO','PARTIAL'].includes(h?.status))errors.push('status/default');
  if(!h?.downstream?.dependencies?.includes('XB2cH')||!h.downstream.dependencies.includes('XB5b')||!h.downstream.waitFor?.includes('NOIBO_MERGED XB5b')||!['STREET_PASS_IDS','runStreetAcceptance','hp.gfx.street.handoff/1'].every(x=>h.downstream.requires?.includes(x)))errors.push('downstream');
  if(h?.status==='GO'&&(!Array.isArray(h.gates)||foldVerdicts(h.gates,['provenance','flags','offline-budget','off','program-baselines','on','warm-drive','visibility','glyphs','diag','one-browser','capture-completion']).status!=='GO'))errors.push('GO without passing gates');
  return errors;
}

export async function acceptancePlan() {
  const source=await loadScenes(),standard=JSON.parse(fs.readFileSync(new URL('../views_std.json',import.meta.url)));
  if(source.schema!=='hp-golden-scenes/1'||standard.length!==24)throw Error('Immutable source coverage changed');
  const render=p=>['T3','T2'].includes(p)?'pc':'phone';
  const golden=p=>goldenViews(source,render(p),'all');
  const viewport=p=>render(p)==='pc'?{width:640,height:360}:{width:195,height:422};
  const off=[];
  for(const role of ['base','base-repeat','final'])for(const [profile,flag] of [['T3',null],['T3','0'],['T1',null]])off.push({id:`${role}_${profile}_${flag??'absent'}`,role,profile,flag,render:render(profile),viewport:viewport(profile),poses:[...golden(profile).filter(v=>v.cam==='walk'),...standard.map(v=>({...v,standard:true}))]});
  return {schema:'hp.xb5b.acceptance-plan/1',sourceSchema:source.schema,seed:source.boot.seed,off,
    baselines:PROFILES.map(profile=>({id:'baseline_'+profile,role:'base',profile,flag:null,native:true,render:render(profile),viewport:viewport(profile),poses:golden(profile)})),
    on:PROFILES.map(profile=>({id:'on_'+profile,role:'final',profile,flag:'street',render:render(profile),viewport:viewport(profile),poses:golden(profile)})),
    cpuScale:{pc:.5,phone:.5,sourcePhone:[390,844],drawingDpr:1},source,required:['provenance','flags','offline-budget','off','program-baselines','on','warm-drive','visibility','glyphs','diag','one-browser','capture-completion']};
}

function deadline(promise,ms,label) {
  let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' deadline '+ms+'ms')),ms);})]).finally(()=>clearTimeout(timer));
}

async function child(command,args,{cwd=ROOT,log,out,ms=1200000,env={}}={}) {
  const fd=fs.openSync(log,'w'),stdout=out?fs.openSync(out,'w'):fd,started=Date.now();
  try{return await new Promise(resolve=>{
    const proc=spawn('timeout',['--signal=TERM','--kill-after=15s',Math.ceil(ms/1000)+'s',command,...args],{cwd,env:{...process.env,NODE_OPTIONS:'--max-old-space-size=1536',...env},stdio:['ignore',stdout,fd]});
    proc.once('error',error=>resolve({exitCode:null,error:error.message}));
    proc.once('exit',(exitCode,signal)=>resolve({exitCode,signal,elapsedMs:Date.now()-started,command:[command,...args]}));
  });}finally{fs.closeSync(fd);if(out)fs.closeSync(stdout);}
}

function provenance(base,inputDir) {
  const baseCommit=git(ROOT,'rev-list','--max-parents=0','HEAD'),entries=execFileSync('git',['-C',ROOT,'ls-tree','-rz',baseCommit],{encoding:'utf8',timeout:30000,maxBuffer:16*1024*1024}).split('\0').filter(Boolean);
  const failures=[],files={},archiveFilters={};
  for(const row of entries){const [,oid,rel]=row.match(/^\d+ blob ([a-f0-9]+)\t([\s\S]+)$/)??[];if(!rel)continue;
    try{const data=fs.readFileSync(path.join(base,rel)),blob=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
      if(blob!==oid){
        // git archive honors the repository's eol attributes for Windows cmd
        // files. Ask Git to apply those SAME attributes; never normalize runtime.
        const clean=git(ROOT,'hash-object','--path='+rel,path.join(base,rel));
        if(clean!==oid)failures.push('base bytes '+rel);else archiveFilters[rel]={archiveBlob:blob,gitCleanBlob:clean};
      }
      if(/^(js\/|content\/gfx\/|lib\/|tools\/qa\/gfx\/|tools\/qa\/views_std|tools\/diag|tools\/gfx\/street_budget|css\/ui3\/fonts)/.test(rel)&&rel!=='tools/qa/gfx/xb5b_accept.mjs'){
        const candidate=fs.readFileSync(path.join(ROOT,rel));files[rel]=sha(candidate);if(!data.equals(candidate))failures.push('protected source '+rel);
      }
    }catch(error){failures.push(rel+': '+error.message);}
  }
  const inputs={};for(const row of fs.readFileSync(path.join(inputDir,'SHA256SUMS'),'utf8').trim().split('\n')){const [hash,name]=row.split('  ');inputs[name]=shaFile(path.join(inputDir,name));if(hash!==inputs[name])failures.push('input '+name);}
  if(!fs.existsSync(path.join(base,'index.html')))failures.push('base index absent');
  return {id:'provenance',status:failures.length?'FAIL':'PASS',baseCommit,baseTree:git(ROOT,'rev-parse',baseCommit+'^{tree}'),sourceTree:git(ROOT,'rev-parse','HEAD'),archiveFilters,files,sourceSha256:sha(json(files)),inputs,inputManifestSha256:shaFile(path.join(inputDir,'SHA256SUMS')),failures};
}

async function serve(root,assetRoot) {
  const substitutions=new Set(),missing=new Set(),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
  const server=http.createServer((req,res)=>{
    let name;try{name=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch{res.writeHead(400).end();return;}
    if(name==='/__xb5b_atlas.html'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body></body>');return;}
    const rel=name==='/'?'index.html':name.slice(1);let file=path.resolve(root,rel);
    if(!file.startsWith(root+path.sep)||name.includes('\0')){res.writeHead(403).end();return;}
    if(!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(rel)){
      const exact=path.join(assetRoot,rel),lite=path.join(assetRoot,rel.replace(/^assets\//,'assets_lite/'));
      if(fs.existsSync(exact))file=exact;
      else if(rel.endsWith('.glb')&&fs.existsSync(lite)){file=lite;substitutions.add(rel);}
    }
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){missing.add(rel);res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {port:server.address().port,substitutions,missing,close:()=>new Promise(resolve=>server.close(resolve))};
}

function observePage(page) {
  const log={pageErrors:[],consoleErrors:[],requests:[],responses:[]};
  page.on('pageerror',e=>log.pageErrors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&log.consoleErrors.length<200)log.consoleErrors.push(m.text().slice(0,700));});
  page.on('requestfailed',r=>{if(log.requests.length<300)log.requests.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText});});
  page.on('response',r=>{if(r.status()>=400&&log.responses.length<300)log.responses.push({path:new URL(r.url()).pathname,status:r.status()});});
  return log;
}

async function enter(page,ms=300000) {
  const started=Date.now();
  await deadline(page.waitForFunction(()=>window.__hp?.teleport,null,{timeout:ms}),ms+1000,'__hp');
  const hpReadyMs=Date.now()-started;
  await deadline(page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:ms}),ms+1000,'world-ready');
  await deadline(page.evaluate(()=>{
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const s=document.getElementById('mpSolo'),b=s&&!s.disabled&&!s.classList.contains('hidden')&&getComputedStyle(s).display!=='none'?s:document.getElementById('startBtn');
    if(!b||b.disabled)throw Error('No solo/start control ready');b.click();
  }),30000,'solo choice');
  await deadline(page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:ms}),ms+1000,'entered game');
  return {hpReadyMs,startReadyMs:Date.now()-started,...await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}))};
}

/** Only the temporary diag loader calls this; it cannot launch a browser. */
export async function openBorrowedGame(options={}) {
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  return borrowDiagnosticGame(chromium,process.env.XB5B_CDP,options);
}

// Private diag transport only: no runner resume or externally supplied attach.
export async function borrowDiagnosticGame(chromium,endpoint,options={}) {
  if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(endpoint??''))throw Error('diag requires the loopback acceptance browser');
  const browser=await chromium.connectOverCDP(endpoint);
  let ctx;
  try{
    ctx=await browser.newContext({viewport:{width:640,height:360},serviceWorkers:'block'});
    const pg=await ctx.newPage(),log=observePage(pg);
    await pg.goto(`http://127.0.0.1:${options.port}/index.html?quality=lite&qa=1&server=off&aq=0${options.extra||''}`,{waitUntil:'domcontentloaded',timeout:180000});
    const state=await enter(pg);
    return {pg,...state,get errors(){return [...log.pageErrors,...log.consoleErrors];},close:()=>ctx.close()};
  }catch(error){await ctx?.close();throw error;}
}

async function runDiag(out,port,cdp) {
  const dir=path.join(out,'diag');fs.mkdirSync(dir,{recursive:true});
  const original=path.join(ROOT,'tools/qa/launch.mjs'),adapter=path.join(dir,'adapter.mjs'),loader=path.join(dir,'loader.mjs');
  write(adapter,`export {openBorrowedGame as openGame} from ${json(pathToFileURL(fileURLToPath(import.meta.url)).href)};\nexport function args(argv=process.argv.slice(2)){const get=(k,d)=>{const i=argv.indexOf('--'+k);return i>=0?argv[i+1]:d;};return {get,has:k=>argv.includes('--'+k)};}\n`);
  write(loader,`export async function resolve(s,c,next){const r=await next(s,c);return r.url===${json(pathToFileURL(original).href)}?{url:${json(pathToFileURL(adapter).href)},shortCircuit:true}:r;}\n`);
  const sourceSha256=shaFile(path.join(ROOT,'tools/diag.mjs'));
  const record=await child(process.execPath,['--experimental-loader',loader,'tools/diag.mjs','--port',String(port),'--quality','lite','--software'],{log:path.join(dir,'output.log'),ms:600000,env:{XB5B_CDP:cdp}});
  return diagVerdict({...record,sourceSha256,outputSha256:shaFile(path.join(dir,'output.log')),adapterSha256:shaFile(adapter),loaderSha256:shaFile(loader),assertionsPreserved:sourceSha256===shaFile(path.join(ROOT,'tools/diag.mjs'))});
}

function installDrawObserver() {
  const h=__hp,r=h.renderer;let rows=[];const draw=r.renderBufferDirect;
  const ref=o=>{const parts=[];for(let p=o;p;p=p.parent)parts.push((p.name||p.type)+'['+(p.parent?.children.indexOf(p)??0)+']');return parts.reverse().join('/');};
  h.hooks.on('frame',()=>{rows=[];});
  r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
    const result=draw.apply(this,arguments);
    const total=geometry.index?.count??geometry.attributes.position?.count??0,start=Math.max(0,geometry.drawRange.start,group?.start??0),end=Math.min(total,geometry.drawRange.start+geometry.drawRange.count,group?group.start+group.count:Infinity);
    rows.push({object:ref(object),camera:camera===(h._aerialCam||h.camera)?'main':'other',material:material.name||material.type,street:object.userData?.gfxSys==='street',
      submittedTriangles:object.isMesh?Math.max(0,end-start)/3*(object.isInstancedMesh?object.count:1):0,
      count:object.isInstancedMesh?object.count:1,indices:geometry.index?.count??null,vertices:geometry.attributes.position?.count??null,
      range:{start:geometry.drawRange.start,count:Number.isFinite(geometry.drawRange.count)?geometry.drawRange.count:null},group:group?{start:group.start,count:group.count,materialIndex:group.materialIndex}:null});
    return result;
  };
  window.__xb5bDrawRows=()=>rows;
}

async function identityInPage() {
  const h=__hp,cam=h._aerialCam||h.camera;
  const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
  const safe=v=>typeof v==='number'?Number.isFinite(v)?v:null:v;
  const scene=[],street={nodes:0,geometries:new Set(),textures:new Set()};
  function walk(o,ref,visible){
    const isStreet=o.userData?.gfxSys==='street'||/^street[-_]/.test(o.name??'');
    if(isStreet){street.nodes++;if(o.geometry)street.geometries.add(o.geometry);for(const m of [o.material].flat())if(m)for(const v of Object.values(m))if(v?.isTexture)street.textures.add(v);}
    const geo=o.geometry;
    scene.push({ref,type:o.type,visible:o.visible,worldVisible:visible&&o.visible,transform:o.matrixWorld?.toArray(),count:o.isInstancedMesh?o.count:null,
      geometry:geo?{index:geo.index?.count??null,position:geo.attributes.position?.count??null,drawRange:{start:geo.drawRange.start,count:safe(geo.drawRange.count)}}:null,
      materials:[o.material].flat().filter(Boolean).map(m=>({name:m.name,type:m.type,visible:m.visible,transparent:m.transparent,opacity:m.opacity,side:m.side,depthWrite:m.depthWrite}))});
    o.children.forEach((child,i)=>walk(child,ref+'/'+(child.name||child.type)+'['+i+']',visible&&o.visible));
  }
  walk(h.scene,'scene',true);
  // World colliders are plain spatial records; retain every finite scalar/vector,
  // omit methods and object links, and preserve array ordering.
  const seen=new WeakSet(),canonical=(v,depth=0)=>{
    if(v===null||['number','boolean','string'].includes(typeof v))return safe(v);
    if(!v||typeof v!=='object'||depth>8||v.isObject3D||v.isMaterial||v.isBufferGeometry)return undefined;
    if(ArrayBuffer.isView(v))return Array.from(v);if(v.toArray&&v.isVector3)return v.toArray();
    if(seen.has(v))return undefined;seen.add(v);
    const result=Array.isArray(v)?v.map(x=>canonical(x,depth+1)):Object.fromEntries(Object.keys(v).sort().filter(k=>!['parent','mesh','group','object'].includes(k)).map(k=>[k,canonical(v[k],depth+1)]).filter(([,v])=>v!==undefined));seen.delete(v);return result;
  };
  const colliders=canonical(h.world.colliders);
  const draws=window.__xb5bDrawRows?.();
  if(!Array.isArray(colliders)||!draws?.length)throw Error('Missing scene/collider/draw identity');
  const plan=h.gfx?.street?.plan,atlas=h.gfx?.street?.frameStats?.()?.diagnostics?.signs;
  return {camera:cam.matrixWorld.toArray(),projection:cam.projectionMatrix.toArray(),sceneSha256:await digest(scene),colliderSha256:await digest(colliders),drawSha256:await digest(draws),
    counts:{scene:scene.length,colliders:colliders.length,draws:draws.length},allocation:{street:Number(!!h.gfx?.street)+street.nodes,gpu:street.geometries.size+street.textures.size,atlas:atlas?.canvasCount??0},
    street:plan?{passIds:plan.passIds,passCounts:plan.passCounts}:null,draws};
}

async function boot(browser,spec,server,source,out) {
  const mobile=spec.render==='phone',ctx=await browser.newContext({viewport:spec.viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,serviceWorkers:'block'});
  const parity=spec.flag!=='street'&&!spec.native;
  await ctx.addInitScript(programSourcesInit);
  if(parity)await ctx.addInitScript(virtualClockInit,{seed:source.boot.seed});
  else await ctx.addInitScript(seed=>{let state=seed>>>0;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};try{localStorage.setItem('hp3d.coach.enabled','false');}catch{}},source.boot.seed);
  const page=await ctx.newPage(),log=observePage(page),record={id:spec.id,profile:spec.profile,flag:spec.flag,viewport:spec.viewport,log,startedAt:new Date().toISOString(),poses:[]};
  page.setDefaultTimeout(120000);
  const params=new URLSearchParams(source.boot.params);
  // Counts use the native dynamics clock. This is the sole intentional override
  // to the screenshot-only source boot parameters.
  if(!parity)params.delete('perfstatic');
  params.set('quality','lite');params.set('qaTier',String({T3:3,T2:2,T2M:1,T1:1,T0:0}[spec.profile]));params.set('qaProfile',spec.profile);
  if(spec.flag!==null)params.set('gfx2',spec.flag);else params.delete('gfx2');
  record.url=`http://127.0.0.1:${server.port}/index.html?${params}`;
  record.dynamics=parity?'source screenshot boot perfstatic=1':'native traffic/NPC; perfstatic removed for count windows';
  const checkpoint=()=>zip(path.join(out,'boots',spec.id+'.json.gz'),record);
  checkpoint();
  try{
    await deadline(page.goto(record.url,{waitUntil:'domcontentloaded',timeout:300000}),301000,'navigation');
    Object.assign(record,await enter(page));
    await deadline(page.evaluate(hardware=>{window.__xb10StandardLens={fov:__hp.camera.fov,near:__hp.camera.near,far:__hp.camera.far};__hp.pinQuality(true);
      const rt=__hp.post?.scenePass?.sceneRT;if(!hardware&&rt?.samples){rt.samples=0;rt.dispose();}
    },!!spec.hardware),30000,'quality pin');
    record.softwareOverrides=spec.hardware?null:{msaa:0,dpr:1,viewport:spec.viewport};
    await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important}'});
    await page.evaluate(installDrawObserver);
    if(parity)await page.evaluate(async()=>{await import('/js/gfx/golden_hook.js');if(!__hp.golden)throw Error('Golden install missing');});
    else {
      record.configuration=await configureSession(page,{profile:spec.profile,software:!spec.hardware});
      await page.evaluate(()=>{
        const r=__hp.renderer,shadow=r.shadowMap.render,draw=r.renderBufferDirect;let inShadow=0;
        r.shadowMap.render=function(){inShadow++;try{return shadow.apply(this,arguments);}finally{inShadow--;}};
        r.renderBufferDirect=function(){const value=draw.apply(this,arguments),row=window.__xb5bDrawRows().at(-1);if(row)row.pass=inShadow?'shadow':row.camera;return value;};
      });
    }
    record.ready=true;checkpoint();
    return {page,ctx,record,checkpoint};
  }catch(error){record.error=error.stack;checkpoint();await deadline(ctx.close(),30000,'close failed boot').catch(e=>{record.closeError=e.message;checkpoint();});return {record,checkpoint,error};}
}

async function offPose(page,spec,pose,index,source,out) {
  const result={poseKey:pose.id,profile:spec.profile,viewport:spec.viewport,hidePolicy:'unmodified golden_hook dynamics + UI; same in all three roles',conditions:pose.conditions??{time:pose.time??.55,weather:'clear',date:'2026-10-04'},settled:false};
  if(pose.standard){
    await page.evaluate(()=>{__hp.aerialOff();Object.assign(__hp.camera,window.__xb10StandardLens);__hp.camera.updateProjectionMatrix();});
    result.settle=await deadline(standardView(page,pose,index,{parity:true}),240000,'standard pose');
  }else{
    const data=structuredClone(source);
    for(const scene of data.scenes)for(const camera of Object.values(scene.cameras))for(const key of ['yaw','fov'])if(camera.renders?.[spec.render]?.[key]!==undefined)camera[key]=camera.renders[spec.render][key];
    result.settle=await deadline(page.evaluate(async({data,pose,index})=>{
      __goldenClock.beginShot(60000+index*10000);__hp.golden.load(data);
      await __hp.golden.apply(pose.scene,pose.cond,pose.cam);return __hp.golden.settle({timeoutMs:60000});
    },{data,pose,index}),165000,'golden pose');
  }
  result.settled=result.settle?.settled===true;
  const identity=await deadline(page.evaluate(identityInPage),60000,'identity');
  const {draws,...summary}=identity;Object.assign(result,summary);
  zip(path.join(out,'draws',spec.id+'_'+pose.id+'.json.gz'),draws);
  const programs=await parityProgramSources(page);
  result.programSources=programs.rawPrograms.map(p=>p.sha256).sort();
  for(const p of programs.rawPrograms){const file=path.join(out,'programs',p.sha256+'.json.gz');if(!fs.existsSync(file))zip(file,p);}
  const png=await deadline(canvasScreenshot(page),120000,'screenshot'),decoded=decodePng(png);
  const file=path.join(out,'pixels',spec.id+'_'+pose.id+'.png');write(file,png);
  result.png={file:path.relative(out,file),sha256:sha(png),rgbaSha256:sha(decoded.data),width:decoded.width,height:decoded.height,stats:pixelStats(decoded)};
  if(decoded.width!==spec.viewport.width||decoded.height!==spec.viewport.height)result.viewportMismatch=true;
  result.goldenState=await page.evaluate(()=>__hp.golden.state());
  if(!pose.standard){const actual=result.goldenState.applied?.camera,expected=pose.pose;
    result.cameraPin=!!actual&&['eye','target'].every(k=>actual[k]?.every((v,i)=>Math.abs(v-expected[k][i])<1e-6))&&actual.fov===expected.fov;
    if(!result.cameraPin)result.settled=false;
  }
  return result;
}

async function streetSampleInPage() {
  const h=__hp,owner=h.gfx?.street;
  if(!owner)throw Error('Street owner absent');
  const {DRESSING_LIMITS,validateDressingCaps}=await import('/js/gfx/street/cull.js');
  const {STREET_RULES}=await import('/js/gfx/street/street_data.js');
  const frame=owner.frameStats(),plan=owner.plan,cam=h._aerialCam||h.camera,THREE=h.THREE;
  if(!plan)return {frame,partCosts:[],caps:[],visibility:{},limits:DRESSING_LIMITS[new URLSearchParams(location.search).get('qaProfile')],planSha256:null,passIds:null,passCounts:null,error:'Street owner has no published plan; readiness failure is not an empty-world PASS'};
  const caps=Array.from(validateDressingCaps(plan),([key,count])=>({key,count,limit:STREET_RULES.caps.instances[plan.profile][key.split('|').at(-1)]}));
  const partCosts=(owner.visualOwner?.owners??[]).filter(Boolean).map(part=>part.frameStats());
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  const records=[...(plan.signs??[]),...(plan.facades??[]),...(plan.items??[]),...(plan.seats??[]),...(plan.bikes??[])];
  const seen=new Set(),categories={wires:[],signs:[],awnings:[],parkedRows:[],seating:[],umbrellas:[],stalls:[],upperClutter:[],decals:[]};
  for(const row of records){if(seen.has(row.id))continue;seen.add(row.id);
    const key=row.shopType&&row.frame?'signs':row.kind==='awning'||row.item?.startsWith('awn_')?'awnings':row.kind==='umbrella'?'umbrellas':row.item?.startsWith('stall_table')?'stalls':row.pass===5?'seating':row.kind==='facade_clutter'?'upperClutter':null;
    if(key)categories[key].push(row);
  }
  categories.wires=plan.wires??[];categories.parkedRows=plan.bikeRows??[];categories.decals=plan.decals??[];
  const views={};
  for(const [category,rows]of Object.entries(categories)){
    let rendered=0,unknown=0,closed=0;const closedRecords=[];
    for(const row of rows){
      if(row.closed===true){
        const choice=plan.choices?.[row.bayId],curve=row.hourCurve??choice?.hourCurve;
        if(curve&&STREET_RULES.hours[curve]?.[Math.floor(plan.input.hour)]===0){closed++;closedRecords.push({id:row.id,curve,hour:plan.input.hour,source:'content/gfx/street_rules.json#hours.'+curve});continue;}
      }
      let b=null;
      if(row.bounds?.min&&row.bounds?.max)b=new THREE.Box3(new THREE.Vector3().fromArray(row.bounds.min),new THREE.Vector3().fromArray(row.bounds.max));
      else if(row.pts){b=new THREE.Box3();for(let i=0;i<row.pts.length;i+=3)b.expandByPoint(new THREE.Vector3(row.pts[i],row.pts[i+1],row.pts[i+2]));}
      // The final renderer's visible ID map already used transformed bounds.
      // Never invent an axis-aligned half-metre box around an authored pose.
      const visible=Object.hasOwn(frame.visible??{},row.id);
      if(visible&&!b){rendered++;continue;} // actual transformed-frustum selection in the renderer
      if(!b){unknown++;continue;}
      if(category==='wires'){
        const mesh=owner.meshes?.find(m=>m.name==='gfx_street_wire_'+row.cell.replace(':','_'));if(mesh?.visible&&frustum.intersectsBox(b))rendered++;else if(!mesh)unknown++;
      }else if(visible&&frustum.intersectsBox(b))rendered++;
      else if(category==='parkedRows'){
        const ids=new Set(Object.values(frame.diagnostics?.bikes?.visible??{}).flat());
        if(!ids.size&&frame.perPass?.[6]?.visible>0)unknown++;
        else if(row.members?.some(id=>ids.has(id))&&frustum.intersectsBox(b))rendered++;
      }else if(category==='decals')unknown++;
    }
    const bucket={parkedRows:'bikes_mid',seating:'quan_items',upperClutter:'facade_clutter'}[category]??category;
    const cap=STREET_RULES.caps.instances[plan.profile][bucket];
    let policyDisabled=0,reason=null,source=null;
    if(cap===0){policyDisabled=rows.length;reason='profile-cap-zero';source='content/gfx/street_rules.json#caps.instances.'+plan.profile+'.'+bucket;}
    if(category==='decals'&&plan.profile==='T1'){policyDisabled=rows.length;reason='T1-ground-decals-disabled';source='js/gfx/materials/decal.js';}
    if(closed&&!policyDisabled){reason='hour-curve-closed';source='content/gfx/street_rules.json#hours';}
    if(policyDisabled)closed=0;
    views[category]={category,profile:plan.profile,planned:rows.length,eligible:rows.length-policyDisabled-closed,rendered:policyDisabled?0:unknown?null:rendered,closed,policyDisabled,cap:cap??null,reason,source,unknown,closedRecords,
      authoredHours:Object.entries(plan.choices??{}).filter(([,c])=>c.hourFactor===0).map(([id,c])=>({id,curve:c.hourCurve,factor:c.hourFactor,source:'content/gfx/street_rules.json#hours.'+c.hourCurve})),
      authoredCapRejections:(plan.capReasons??[]).filter(r=>r.failures?.some(f=>f.bucket===bucket))};
  }
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(plan)));
  return {frame,partCosts,caps,visibility:views,limits:DRESSING_LIMITS[plan.profile],planSha256:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join(''),
    passIds:plan.passIds,passCounts:plan.passCounts,coverage:owner.coverage?.()??null,rejectionCounts:plan.rejectionCounts??plan.stats?.rejectionCounts??null,legacyCoverage:frame.legacyCoverage};
}

function costVerdict(sample) {
  const failures=[],f=sample?.frame,L=sample?.limits;
  if(!f?.ready||f.failure||!L)failures.push('street not ready');
  for(const [key,value,limit]of [['session2.calls',f?.calls,L?.calls],['street.calls',f?.street?.calls,L?.callsStreetTotal],['session2.submittedTriangles',f?.submittedTriangles,L?.triangles],['street.submittedTriangles',f?.street?.submittedTriangles,L?.trianglesStreetTotal]]){
    if(!finite(value)||(limit!==null&&(!finite(limit)||value>limit)))failures.push({key,value:value??null,limit:limit??null});
  }
  if(!Array.isArray(sample?.caps)||!Array.isArray(f?.cells))failures.push('missing caps/cells');
  for(const c of sample?.caps??[])if(typeof c.limit==='number'&&c.count>c.limit)failures.push(c);
  for(const c of f?.cells??[])for(const [key,limit]of [['kitCalls',13],['bikeCalls',2],['decalCalls',1]])if(!finite(c[key])||c[key]>limit)failures.push({cell:c.cell,key,value:c[key],limit});
  for(const id of [1,2,3,4,5,6,7,8])for(const key of ['calls','submittedTriangles','shadowSubmittedTriangles'])if(!finite(f?.perPass?.[id]?.[key]))failures.push('missing pass '+id+'.'+key);
  if(f?.resources?.fits!==true)failures.push('unmeasured/excess resident resources');
  return {status:failures.length?'FAIL':'PASS',failures};
}

async function onPose(page,spec,pose,out,baseline) {
  const began=Date.now(),steps={};
  await deadline(applyGoldenCell(page,pose),120000,'apply live source pose');
  steps.applyMs=Date.now()-began;
  await deadline(page.waitForFunction(()=>{const s=__hp.gfx?.street?.frameStats();return !!s&&(s.ready||s.failure);},null,{timeout:120000}),121000,'street pose readiness');
  // Preserve every completed frame, including transient maxima, for literal caps.
  await page.evaluate(()=>{window.__xb5bFrames=[];window.__xb5bFrameOff=__hp.hooks.on('rendered',()=>{window.__xb5bFrames.push({world:__hp.gfx.stats.sample(),street:__hp.gfx.street.frameStats(),draws:window.__xb5bDrawRows().filter(r=>r.street)});});});
  let measured;
  try{measured=await deadline(collectWindow(page,{frames:spec.frames??6,deadlineMs:180000,cooperativeYield:!!spec.hardware}),275000,'count window');}
  finally{await page.evaluate(()=>window.__xb5bFrameOff?.());}
  steps.windowMs=Date.now()-began-steps.applyMs;
  const pins=await readPins(page),pinFailures=pinIssues(pins,pose);
  const frames=await page.evaluate(()=>window.__xb5bFrames),sample=await deadline(page.evaluate(streetSampleInPage),60000,'street costs');
  const costs=costVerdict(sample),world=evaluateWindow(spec.profile,measured.w,measured.bytes,baseline,{software:!spec.hardware,memoryAudit:measured.memoryAudit,profileSource:measured.profileSource});
  const required=({C2:['wires','signs','awnings','parkedRows','seating'],C3:['umbrellas','stalls'],C5:['awnings'],C8:['upperClutter']})[pose.scene]??[];
  const visibility=required.map(category=>visibilityPolicy(sample.visibility[category]??{category,profile:spec.profile,reason:'no published visibility counts'}));
  const baselineReason=baseline?null:'No completed native-clock OFF baseline for this exact profile/pose/viewport';
  if(baselineReason){const row=world.rows.find(r=>r.key==='programsOverBase');if(row){row.status='FAIL';row.reason=baselineReason;}}
  const transient=frames.map(f=>costVerdict({...sample,frame:f.street}));
  const submissions=frames.map(f=>{
    const total=pass=>({calls:f.draws.filter(r=>r.pass===pass).length,triangles:f.draws.filter(r=>r.pass===pass).reduce((n,r)=>n+r.submittedTriangles,0)});
    const main=total('main'),shadow=total('shadow'),other=total('other'),reported=f.street?.street;
    return {main,shadow,other,status:other.calls===0&&reported&&main.calls===reported.calls&&main.triangles===reported.submittedTriangles&&shadow.calls===reported.shadowCalls&&shadow.triangles===reported.shadowSubmittedTriangles?'PASS':'FAIL',reason:'actual draw submissions must reconcile with composed whole-street main/shadow rows'};
  });
  const record={pose:pose.id,profile:spec.profile,pins,pinFailures,baseline:baseline??null,baselineReason,measured,sample,costs,world,visibility,frames,transient,submissions,steps,
    status:frames.length>=6&&!pinFailures.length&&costs.status==='PASS'&&world.countPass&&visibility.every(v=>v.status==='PASS')&&transient.every(r=>r.status==='PASS')&&submissions.every(r=>r.status==='PASS')?'PASS':'FAIL'};
  // Counts above were native-clock samples. Freeze only the screenshot phase,
  // then restore traffic and normal scheduling before the next count window.
  await page.evaluate(()=>{window.__xb5bRaf=requestAnimationFrame;window.__xb5bPending=[];window.requestAnimationFrame=fn=>{window.__xb5bPending.push(fn);return -1;};});
  try{
    const png=await deadline(canvasScreenshot(page),120000,'ON screenshot');
    const name=spec.id+'_'+pose.id+'.png';write(path.join(out,'on-pixels',name),png);record.png={file:'on-pixels/'+name,sha256:sha(png),stats:pixelStats(png)};
  }finally{await page.evaluate(()=>{window.requestAnimationFrame=window.__xb5bRaf;for(const fn of window.__xb5bPending)requestAnimationFrame(fn);delete window.__xb5bPending;});}
  return record;
}

async function baselinePose(page,spec,pose,out) {
  await deadline(applyGoldenCell(page,pose),120000,'baseline source pose');
  if(spec.hardware){
    // The baseline supplies the program-count budget only. Identity GLSL/pixels
    // are captured separately; avoid exporting every linked shader at every cell.
    const measured=await page.evaluate(async frames=>{
      const h=__hp,start=performance.now();let off;
      try{await new Promise((resolve,reject)=>{let n=0;const timer=setTimeout(()=>{off?.();reject(Error('baseline frames timeout'));},180000);off=h.hooks.on('rendered',()=>{if(++n>=frames){off();clearTimeout(timer);resolve();}});});
        const elapsedMs=performance.now()-start;return {completed:frames,elapsedMs,tier:h.tier,gpu:h.gpu,w:h.gfx.stats.window(elapsedMs)};
      }finally{off?.();}
    },spec.frames??60);
    const pins=await readPins(page),pinFailures=pinIssues(pins,pose);
    return {pose:pose.id,profile:spec.profile,viewport:spec.viewport,pins,pinFailures,measured,programs:measured.w.programs,source:'same-profile/pose/viewport native-clock OFF completed window; program count only',status:measured.completed>=60&&!pinFailures.length&&finite(measured.w.programs)?'PASS':'FAIL'};
  }
  const measured=await deadline(collectWindow(page,{frames:spec.frames??6,deadlineMs:180000}),275000,'baseline completed window');
  const pins=await readPins(page),pinFailures=pinIssues(pins,pose),programs=await parityProgramSources(page);
  for(const p of programs.rawPrograms){const file=path.join(out,'programs',p.sha256+'.json.gz');if(!fs.existsSync(file))zip(file,p);}
  return {pose:pose.id,profile:spec.profile,viewport:spec.viewport,pins,pinFailures,measured,programs:measured.w.programs,programSources:programs.rawPrograms.map(p=>p.sha256).sort(),source:'same-profile/pose/viewport native-clock dispatch OFF completed window',status:measured.completed>=6&&!pinFailures.length&&finite(measured.w.programs)?'PASS':'FAIL'};
}

async function drive(page,spec,warmed) {
  // All 48 source paths must already have been visited; the drive repeats their
  // source poses with active simulation. No acceptance-only position is added.
  const before=(await parityProgramSources(page)).rawPrograms.map(p=>p.sha256),start=Date.now(),rows=[];
  let i=0;
  while(Date.now()-start<60000){
    await deadline(applyGoldenCell(page,spec.poses[i++%spec.poses.length]),60000,'drive pose');
    await page.keyboard.down('KeyW');
    try{await page.waitForTimeout(1000);}finally{await page.keyboard.up('KeyW');}
    const programs=(await parityProgramSources(page)).rawPrograms.map(p=>p.sha256);
    rows.push({atMs:Date.now()-start,programs,newSources:programs.filter(p=>!before.includes(p))});
  }
  return {profile:spec.profile,elapsedMs:Date.now()-start,before,rows,warmed,status:warmed&&rows.length&&rows.every(r=>!r.newSources.length)?'PASS':'FAIL',reason:warmed?null:'Not every source path completed with street ready',kind:'native simulation drive between immutable source poses; software count evidence'};
}

export async function captureGlyphs(browser,server,out) {
  const ctx=await browser.newContext({viewport:{width:640,height:360},serviceWorkers:'block'}),page=await ctx.newPage(),log=observePage(page);
  const rows=[],glyphs=[],artifacts=[];
  try{
    await page.goto(`http://127.0.0.1:${server.port}/__xb5b_atlas.html?qa=1`,{waitUntil:'domcontentloaded'});
    const api=await page.evaluate(async()=>{
      const THREE=await import('/lib/three.module.js'),{createStreetSignAtlas}=await import('/js/gfx/street/sign_atlas.js'),{STREET_SIGN_SYSTEM:S}=await import('/js/gfx/street/street_data.js');
      const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(16,16);
      const atlas=createStreetSignAtlas({profile:'T3',renderer});await atlas.fontsReady;
      window.__xb5bAtlas={atlas,renderer,S};
      const {STREET_PASS_IDS,PASSES}=await import('/js/gfx/street/place.js'),{DRESSING_LIMITS,dressingCosts}=await import('/js/gfx/street/cull.js'),{streetEnabled,STREET_ON}=await import('/js/gfx/street/flag.js');
      return {frames:Object.keys(S.frames),types:Object.keys(S.shop_types),passIds:STREET_PASS_IDS,passes:PASSES.map(p=>({id:p.id,name:p.name,run:typeof p.run})),limits:DRESSING_LIMITS,
        apis:{dressingCosts:typeof dressingCosts,createStreetSignAtlas:typeof createStreetSignAtlas},flags:{default:STREET_ON,cases:Object.fromEntries(['','?gfx2=0','?gfx2=unknown','?gfx2=street','?gfx2=1'].map(q=>[q,streetEnabled(q)]))}};
    });
    const requests=[...api.types.map(type=>({type,frame:'band'})),...api.frames.filter(f=>f!=='band').map(frame=>({type:'pho',frame}))];
    for(const request of requests){
      let row;try{row=await deadline(page.evaluate(async({type,frame})=>{
        const {atlas,S}=window.__xb5bAtlas,shop=S.shop_types[type],F=S.frames[frame];
        if(!shop.words.length)return {type,frame,status:'POLICY-DISABLED',reason:'authored no-sign type',source:'content/gfx/sign_system.json#shop_types.'+type,words:shop.words};
        const id=type+'/'+frame,descriptor={id,bayId:id,groupId:id,cell:'0:0',shopType:type,frame,palette:Object.keys(shop.pal)[0],substrate:F.substrate[0],age:.63,
          words:{primary:shop.words[0],secondary:shop.sub[0]??null},blade:frame==='blade',size:frame==='blade'?[.65,3]:frame==='standee'?[.6,1.1]:frame==='cube'?[.6,.6]:[3,.8],pose:{x:0,y:3,z:0,yaw:.27},lit:['lightbox','blade','cube'].includes(frame)};
        const lease=atlas.request(descriptor);try{await lease.ready;const entry=lease.entry,{rect,layout}=entry;
          const crop=document.createElement('canvas');crop.width=rect.w;crop.height=rect.h;crop.getContext('2d').drawImage(entry.texture.image,rect.x,rect.y,rect.w,rect.h,0,0,rect.w,rect.h);
          const pixels=crop.getContext('2d').getImageData(0,0,crop.width,crop.height).data;
          const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),b=>b.toString(16).padStart(2,'0')).join('');
          const allInside=layout.glyphs.every(g=>g.bounds.every(Number.isFinite)&&g.bounds[0]>=0&&g.bounds[1]>=0&&g.bounds[2]<=layout.width&&g.bounds[3]<=layout.height);
          return {type,frame,descriptor,layout,rect,allInside,rgbaSha256:digest,png:crop.toDataURL('image/png').split(',')[1],stats:atlas.frameStats(),status:allInside?'PASS':'FAIL'};
        }finally{lease.release();}
      },request),120000,'glyph raster');
      }catch(error){row={...request,status:'FAIL',error:error.message};
        row.nativeDiagnostic=await page.evaluate(({type})=>{
          const {S}=window.__xb5bAtlas,shop=S.shop_types[type],style=S.lettering.fonts[shop.font];
          const g=document.createElement('canvas').getContext('2d');g.font=`${style.weight} 64px "${style.family}"`;
          return {font:g.font,words:shop.words,metrics:[...new Set(shop.words.join(''))].map(text=>{const m=g.measureText(text);return {text,width:m.width,left:m.actualBoundingBoxLeft,right:m.actualBoundingBoxRight,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent};}),factoryAccepted:false};
        },request);
      }
      if(row.png){const file='glyphs/'+request.type+'_'+request.frame+'.png',png=Buffer.from(row.png,'base64');write(path.join(out,file),png);row.crop={file,sha256:sha(png),stats:pixelStats(png)};delete row.png;artifacts.push(row.crop);}
      rows.push(row);zip(path.join(out,'glyphs','signs.json.gz'),rows);
    }
    for(const style of ['modern','friendly','condensed','painted']){
      const row=await page.evaluate(({style})=>{
        const {atlas,S}=window.__xb5bAtlas;
        const key=style,font=S.lettering.fonts[key];let layout,error=null;
        try{layout=atlas.inspectGlyphs('ỂỘỖỮ',{style:key,width:256,height:128});}catch(e){error=e.message;}
        const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const g=canvas.getContext('2d');g.fillStyle='#f5ecd5';g.fillRect(0,0,256,128);g.fillStyle='#2b201a';g.strokeStyle='#2b201a';
        const nativeMetrics=[];
        if(layout)for(const v of layout.glyphs){g.save();g.font=`${font.weight} ${v.fontSize}px "${font.family}"`;g.textBaseline='alphabetic';g.translate(v.x,v.y);g.scale(v.canvasScaleX,1);g.rotate(v.rotation);g.scale(v.jitterScale,v.jitterScale);g.lineWidth=v.bleed*2;if(v.bleed)g.strokeText(v.text,0,0);g.fillText(v.text,0,0);g.restore();}
        else {g.font=`${font.weight} 48px "${font.family}"`;for(const [i,text]of [...'ỂỘỖỮ'].entries()){const m=g.measureText(text);nativeMetrics.push({text,width:m.width,left:m.actualBoundingBoxLeft,right:m.actualBoundingBoxRight,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent});g.fillText(text,12+i*60,85);}}
        return {style:key,layout:layout??null,error,nativeMetrics,factoryAccepted:!!layout,kind:layout?'inspectGlyphs factory metrics with native Canvas glyph raster; diagnostic sample, not a world sign':'native diagnostic only; factory rejected metrics, never acceptance PASS',png:canvas.toDataURL('image/png').split(',')[1]};
      },{style});
      const png=Buffer.from(row.png,'base64');delete row.png;row.crop={file:'glyphs/marks_'+row.style+'.png',sha256:sha(png),stats:pixelStats(png)};write(path.join(out,row.crop.file),png);glyphs.push(row);
    }
    const resources=await page.evaluate(()=>{const {atlas,renderer}=window.__xb5bAtlas,before=atlas.frameStats();atlas.dispose();const after=atlas.frameStats();renderer.dispose();return {before,after};});
    const result={id:'glyphs',status:rows.length===60&&rows.every(r=>['PASS','POLICY-DISABLED'].includes(r.status))&&glyphs.length===4&&glyphs.every(g=>g.factoryAccepted)&&!log.pageErrors.length?'PASS':'FAIL',api,rows:rows.map(({layout,...row})=>({...row,glyphCount:layout?.glyphs.length??0})),glyphs,resources,log,artifacts,
      fontSynthesis:'Be Vietnam Pro 800 synthesized from bundled 700; no downloaded fonts',worldVisibility:false};
    zip(path.join(out,'glyphs','bounds.json.gz'),{rows,glyphs});write(path.join(out,'glyphs','summary.json'),result);return result;
  }finally{await ctx.close();}
}

export function gpuCellVerdict(row) {
  const failures=[];
  if(row?.status!=='PASS')failures.push('XB5b count/visibility/submission gate');
  if(!row?.measured?.gpu||/swiftshader|software|llvmpipe|unknown/i.test(row.measured.gpu))failures.push('hardware GPU missing');
  if(!(row?.measured?.completed>=60)||!finite(row?.measured?.w?.frameP95))failures.push('60 completed frames and frame time required');
  if(!row?.world?.rows?.length||row.world.rows.some(r=>!['PASS','N/A'].includes(r.status)))failures.push('world budget failed or unmeasured');
  return {status:failures.length?'FAIL':'PASS',failures};
}

/** Hardware lane of the XB5b runner; same cells, native simulation and literal budgets. */
export async function runStreetGpuMatrix(options={}) {
  if(!process.env.HPWORLD_GPU_LOCK&&!process.env.HPWORLD_GPU_LOCK_DGPU)throw Error('Run through node tools/qa/gpulock.mjs run --');
  const {acquireGpu,gpuChromeArgs}=await import('../gpulock.mjs'),release=await acquireGpu('GBG1 XB5b matrix',120000);
  const out=path.resolve(options.out),base=path.resolve(options.base),assets=path.resolve(options.assets??ROOT);
  const plan=await acceptancePlan(),result={schema:'hp.gbg1.street-gpu/1',startedAt:new Date().toISOString(),base:git(ROOT,'rev-parse','noibo'),source:git(ROOT,'rev-parse','HEAD'),frames:60,rows:[],boots:[],plan};
  const save=()=>write(path.join(out,'matrix.json'),result),servers={};let browser,audit;
  try{
    const {PW_URL}=await import('../pw.mjs'),pw=await import(PW_URL);
    fs.mkdirSync(out,{recursive:true});process.env.HPW_CHROME_AUDIT=path.join(out,'chrome-processes.jsonl');
    audit=createBrowserAudit(pw,{onChange:a=>write(path.join(out,'browser-audit.json'),a)});
    servers.base=await serve(base,assets);servers.final=await serve(ROOT,assets);
    browser=await pw.chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:60000,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-gpu-vsync','--disable-frame-rate-limit','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    result.browserVersion=browser.version();audit.sample();save();
    const baselines=new Map();
    for(let i=0;i<plan.on.length;i++)for(const original of [plan.baselines[i],plan.on[i]]){
      const spec={...original,hardware:true,frames:60},game=await boot(browser,spec,servers[spec.role==='base'?'base':'final'],plan.source,out);
      result.boots.push({id:spec.id,file:'boots/'+spec.id+'.json.gz',error:game.record.error??null});save();
      console.log('GBG1 boot '+spec.id+' '+JSON.stringify({gpu:game.record.gpu,tier:game.record.tier,error:game.record.error}));
      if(game.error)continue;
      try{
        if(!game.record.gpu||/swiftshader|software|unknown/i.test(game.record.gpu))throw Error('Hardware renderer required');
        if(spec.flag==='street')try{await deadline(game.page.evaluate(async()=>{if(!__hp.gfx?.street)throw Error('Street owner missing');await __hp.gfx.street.ready;}),180000,'street ready');}
        catch(error){game.record.readinessError=error.stack;result.boots.at(-1).readinessError=error.stack;game.checkpoint();save();}
        for(const pose of spec.poses){
          let row;console.log('GBG1 begin '+spec.id+'/'+pose.id);
          try{
            row=spec.native?await baselinePose(game.page,spec,pose,out):await onPose(game.page,spec,pose,out,baselines.get(spec.profile+'|'+pose.id));
            if(spec.native&&row.status==='PASS')baselines.set(spec.profile+'|'+pose.id,{profile:spec.profile,pose:pose.id,viewport:spec.viewport,programs:row.programs,source:row.source});
          }catch(error){row={pose:pose.id,profile:spec.profile,status:'FAIL',error:error.stack};}
          game.record.poses.push(row);game.checkpoint();
          if(!spec.native){const verdict=gpuCellVerdict(row);result.rows.push({profile:spec.profile,pose:pose.id,...verdict,countStatus:row.status,calls:row.measured?.w?.callsP95??null,triangles:row.measured?.w?.trisP95??null,frameP95:row.measured?.w?.frameP95??null,gpuP95:row.measured?.w?.gpuP95??null,gpu:row.measured?.gpu??null,tier:row.measured?.tier??null,completed:row.measured?.completed??0,budget:row.world?.rows??null,costs:row.costs??null,pinFailures:row.pinFailures??null,error:row.error??null});}
          console.log('GBG1 '+spec.id+'/'+pose.id+' '+row.status);save();
        }
      }catch(error){game.record.error=error.stack;result.boots.at(-1).error=error.stack;}
      finally{game.record.closed=true;game.checkpoint();await deadline(game.ctx.close(),30000,'close context');save();}
    }
  }catch(error){result.error=error.stack;}
  finally{
    await browser?.close();if(audit)result.browserAudit=audit.finish();
    for(const [key,server]of Object.entries(servers)){result[key+'Assets']={substitutions:[...server.substitutions],missing:[...server.missing]};await server.close();}
    release();
  }
  result.finishedAt=new Date().toISOString();result.status=result.rows.length===240&&result.rows.every(r=>r.status==='PASS')&&result.browserAudit?.status==='PASS'&&!result.error&&!result.boots.some(b=>b.error)?'GO':'NO-GO';save();return result;
}

function compareOff(plan,boots,out) {
  const rows=[];
  for(const candidate of plan.off.filter(b=>b.role==='final'))for(const pose of candidate.poses){
    const ids=['base','base-repeat','final'].map(role=>candidate.id.replace(/^final_/,role+'_'));
    const found=ids.map(id=>boots.find(b=>b.id===id)?.poses.find(p=>p.poseKey===pose.id));
    const samples=found.map(row=>{
      if(!row?.png)return row;
      try{return {...row,pixels:decodePng(path.join(out,row.png.file)).data};}catch{return row;}
    });
    const verdict=excessOverNoise(...samples);
    rows.push({profile:candidate.profile,flag:candidate.flag,pose:pose.id,roles:ids,artifacts:found.map(r=>r?.png??null),...verdict});
  }
  return {id:'off',status:rows.length===120&&rows.every(r=>r.status==='PASS')?'PASS':'FAIL',expectedBoots:9,observedBoots:boots.filter(b=>plan.off.some(s=>s.id===b.id)).length,rows};
}

function evidenceManifest(out) {
  const rows={};let bytes=0;
  function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,ent.name),rel=path.relative(out,file);if(ent.isDirectory())walk(file);else if(ent.isFile()&&!['handoff.json','handoff.json.gz','summary.json','manifest.json','review-handoff.json.gz','review-summary.json','review-manifest.json'].includes(rel)){const n=fs.statSync(file).size;bytes+=n;rows[rel]={bytes:n,sha256:shaFile(file)};}}}
  walk(out);return {files:rows,bytes,sha256:sha(json(rows))};
}

function handoff(result) {
  const profiles=Object.fromEntries(PROFILES.map(profile=>{
    const boot=result.boots.find(b=>b.id==='on_'+profile),rows=boot?.poses??[];
    const expected=result.plan.on.find(b=>b.profile===profile).poses;
    return [profile,{status:rows.length===48&&rows.every(r=>r.status==='PASS')?'PASS':'FAIL',expected:48,measured:rows.length,bootError:boot?.error??null,
      missingPoses:expected.filter(p=>!rows.some(r=>r.pose===p.id)).map(p=>p.id),
      limits:result.glyphs?.api?.limits?.[profile]??result.worldBudget?.data?.limits?.[profile]??null,
      callsSubmittedShadowRows:expected.map(p=>{const r=rows.find(r=>r.pose===p.id);return {pose:p.id,status:r?.status??'UNMEASURED',session2:r?.sample?.frame?Object.fromEntries(['calls','submittedTriangles','shadowCalls','shadowSubmittedTriangles'].map(k=>[k,r.sample.frame[k]])):null,street:r?.sample?.frame?.street??null,world:r?.world?.rows??null,perPass:r?.sample?.frame?.perPass??null,caps:r?.sample?.caps??null,cellBatches:r?.sample?.frame?.cells??null,actualDrawSubmissions:r?.submissions??null};}),
      C4:expected.filter(p=>p.scene==='C4').map(p=>{const r=rows.find(r=>r.pose===p.id);return {pose:p.id,status:r?.status??'UNMEASURED',submitted:r?.sample?.frame?.submittedTriangles??null,shadow:r?.sample?.frame?.shadowSubmittedTriangles??null,fullPipeline:r?.measured?.w?.trisP95??null};})}];
  }));
  const source=result.provenance;
  return {schema:'hp.gfx.street.handoff/1',status:result.verdict.status,streetDefault:'OFF',software:true,lite:true,
    limitation:'CPU geometry/count/identity evidence only; not GPU timing, VRAM, full-art or Gate B certification',
    hashes:{base:{commit:source.baseCommit,tree:source.baseTree,sha256:source.sourceSha256},source:source.files,inputs:source.inputs,inputManifest:source.inputManifestSha256,plan:sha(json(result.plan)),evidence:result.manifest.sha256},
    apis:{'js/gfx/street/place.js':['STREET_PASS_IDS','PASSES','placeStreet','placeStreetAsync'],'tools/qa/gfx/xb5b_accept.mjs':['runStreetAcceptance(options)'],'tools/gfx/street_budget.mjs':['checkStreetBudget(options)'],'tools/qa/gfx/golden_lib.mjs':['resolveCamera(scene,key,LM)','conditionToHook(condition)'],'js/gfx/street/cull.js':['DRESSING_LIMITS','dressingCosts(plan,view,profile)'],importProof:result.glyphs?.api??null,runProbe:typeof runProbe,resolveCamera:typeof resolveCamera,conditionToHook:typeof conditionToHook},
    passIds:result.glyphs?.api?.passIds??null,
    passCounts:Object.fromEntries(PROFILES.map(p=>[p,result.boots.find(b=>b.id==='on_'+p)?.poses.map(r=>({pose:r.pose,counts:r.sample?.passCounts??null}))??[]])),
    worldBudget:result.worldBudget,
    coverage:PROFILES.map(profile=>{const b=result.boots.find(b=>b.id==='on_'+profile);return {profile,status:b?.poses?.length===48?'RECORDED':'UNMEASURED',expected:48,measured:b?.poses.length??0,rows:(b?.poses??[]).map(r=>({pose:r.pose,visibility:r.visibility??null,legacy:r.sample?.legacyCoverage??null,coverage:r.sample?.coverage??null}))};}),
    rejections:{runtime:PROFILES.map(profile=>{const b=result.boots.find(b=>b.id==='on_'+profile);return {profile,status:b?.poses?.length===48?'RECORDED':'UNMEASURED',rows:(b?.poses??[]).map(r=>({pose:r.pose,counts:r.sample?.rejectionCounts??null}))};}),offlineInput:result.worldBudget?.data?.facts?.input??null},
    profiles,programBaselines:{expected:240,rows:result.plan.baselines.flatMap(spec=>spec.poses.map(p=>{
      const row=result.boots.find(b=>b.id===spec.id)?.poses.find(r=>r.pose===p.id);
      return {profile:spec.profile,pose:p.id,viewport:spec.viewport,status:row?.status??'FAIL',programs:row?.status==='PASS'?row.programs:null,source:row?.source??null,reason:row?.status==='PASS'?null:row?.error??'Missing or invalid native-clock baseline for this exact profile/pose/viewport',file:'boots/'+spec.id+'.json.gz'};
    }))},glyphs:result.glyphs??{status:'FAIL',reason:'not measured'},identity:result.off??{status:'FAIL',reason:'not measured'},diag:result.diag??{status:'FAIL',reason:'not run'},warmDrive:result.drives,
    gates:result.gates,browserProcesses:result.browserProcesses,captureBrowserProcesses:result.captureBrowserProcesses??result.browserProcesses,browserAudit:result.browserAudit??null,runner:{sha256:result.runnerSha256,captureSha256:result.captureRunnerSha256??result.runnerSha256,replay:result.replay??null},manifest:{file:'manifest.json',sha256:result.manifest.sha256,bytes:result.manifest.bytes},
    deferredToGateB:[...deferredToGateB],downstream:{waitFor:'NOIBO_MERGED XB5b plus XB2cH',dependencies:['XB5b','XB2cH'],requires:['STREET_PASS_IDS','runStreetAcceptance','hp.gfx.street.handoff/1'],owner:'orchestrator; XB10b files unchanged'}};
}

/** Re-evaluate saved observations without launching or filling any missing row. */
async function replayAcceptance(base,out,inputDir,file,browserAuditFile) {
  const raw=fs.readFileSync(file),saved=JSON.parse(raw),plan=await acceptancePlan(),source=provenance(base,inputDir);
  if(saved.schema!=='hp.xb5b.acceptance/1'||source.status!=='PASS'||saved.provenance?.baseCommit!==source.baseCommit||saved.provenance?.sourceSha256!==source.sourceSha256||!equal(saved.provenance?.inputs,source.inputs)||!equal(saved.plan,plan))throw Error('Recorded source/base/input/plan mismatch');
  for(const boot of saved.boots)for(const row of boot.poses){
    if(row.png&&shaFile(path.join(out,row.png.file))!==row.png.sha256)throw Error('Recorded pixels changed: '+row.png.file);
  }
  const budget=gunzipSync(fs.readFileSync(path.join(out,'world-budget.json.gz')));
  if(sha(budget)!==saved.worldBudget?.sha256)throw Error('Recorded world-budget stdout changed');
  if(shaFile(path.join(out,'diag/output.log'))!==saved.diag?.outputSha256||shaFile(path.join(ROOT,'tools/diag.mjs'))!==saved.diag?.sourceSha256)throw Error('Recorded diag changed');
  if(!equal(JSON.parse(fs.readFileSync(path.join(out,'glyphs/summary.json'))),saved.glyphs))throw Error('Recorded glyph observations changed');
  const result={...saved,plan,provenance:source,captureRunnerSha256:saved.runnerSha256,runnerSha256:shaFile(fileURLToPath(import.meta.url)),
    replay:{mode:'captured-records-only',sourceFile:file,sourceSha256:sha(raw),at:new Date().toISOString(),browserLaunches:0,originalFatal:saved.fatal??null},
    worldBudget:{...saved.worldBudget,data:JSON.parse(budget)},diag:diagVerdict(saved.diag)};
  result.off=compareOff(plan,result.boots,out);
  const on=result.boots.filter(b=>b.id.startsWith('on_')),rows=on.flatMap(b=>b.poses),visibility=rows.flatMap(r=>r.visibility??[]);
  result.gates=[source,...saved.gates.filter(g=>['flags','glyphs'].includes(g.id)),result.diag,
    {id:'offline-budget',status:result.worldBudget.exitCode===0&&result.worldBudget.data.complete&&result.worldBudget.data.ok?'PASS':'FAIL',exitCode:result.worldBudget.exitCode},
    {id:'off',status:result.off.status,expected:120,measuredTriples:result.off.rows.filter(r=>r.artifacts.every(Boolean)).length},
    {id:'on',status:on.length===5&&rows.length===240&&rows.every(r=>r.status==='PASS')?'PASS':'FAIL',expected:240,measured:rows.length},
    {id:'warm-drive',status:result.drives.length===5&&result.drives.every(r=>r.status==='PASS')?'PASS':'FAIL',expected:5,measured:result.drives.length},
    {id:'visibility',status:rows.length===240&&visibility.length>0&&visibility.every(r=>r.status==='PASS')?'PASS':'FAIL',measured:visibility.length},
    {id:'capture-completion',status:saved.fatal||saved.closeError?'FAIL':'PASS',error:saved.fatal??saved.closeError??null}];
  const auditFile=browserAuditFile??path.join(out,'browser-audit.json');
  if(!saved.browserAudit?.sha256||shaFile(auditFile)!==saved.browserAudit.sha256)throw Error('Runner-owned browser audit mismatch');
  const audit=JSON.parse(fs.readFileSync(auditFile));
  result.browserProcesses=audit.observedBrowserProcesses;result.captureBrowserProcesses=saved.captureBrowserProcesses;
  result.browserAudit={...audit,file:auditFile,sha256:shaFile(auditFile)};
  result.gates.push({id:'one-browser',status:audit.status==='PASS'&&audit.observedBrowserProcesses===1&&audit.launchAttempts===1&&!audit.blockedLaunchAttempts&&audit.allBrowsersClosed?'PASS':'FAIL',observed:audit.observedBrowserProcesses,limit:1});
  result.gates.push({id:'program-baselines',status:result.boots.filter(b=>b.id.startsWith('baseline_')).flatMap(b=>b.poses).filter(r=>r.status==='PASS').length===240?'PASS':'FAIL'});
  result.verdict=foldVerdicts(result.gates,plan.required);write(path.join(out,'identity.json'),result.off);result.manifest=evidenceManifest(out);
  write(path.join(out,'review-manifest.json'),result.manifest);
  const final=handoff(result);final.manifest.file='review-manifest.json';
  const errors=validateHandoff(final);if(errors.length)throw Error('Recorded handoff schema: '+errors.join(', '));
  zip(path.join(out,'review-handoff.json.gz'),final);
  result.worldBudget={...result.worldBudget};delete result.worldBudget.data;write(path.join(out,'review-summary.json'),result);
  console.log('XB5B_REPLAY status='+final.status+' browserLaunches=0 recordedBoots='+result.boots.length+' failures='+result.verdict.failures.join(','));
  return final;
}

export async function runStreetAcceptance(options={}) {
  if(options.resume||options.cdp||process.env.XB5B_RESUME||process.env.XB5B_CDP)throw Error('Resume/external CDP attach removed: start a fresh acceptance process');
  if(!options.base||!fs.existsSync(path.join(options.base,'index.html')))throw Error('A pristine dispatch --base tree is required');
  const base=path.resolve(options.base),out=path.resolve(options.out??'/work/evidence/xb5b/acceptance'),inputDir=path.resolve(options.inputDir??'/work/attach/XB5b-in');
  if(base===ROOT||out.startsWith(ROOT+path.sep))throw Error('Pristine base and evidence must be outside candidate tree');
  fs.mkdirSync(out,{recursive:true});
  const replayFile=options.replay??process.env.XB5B_REPLAY;
  if(replayFile)return replayAcceptance(base,out,inputDir,path.resolve(replayFile),options.browserAudit??process.env.XB5B_BROWSER_AUDIT);
  const stopAt=Date.now()+230*60000;
  const plan=await acceptancePlan(),source=provenance(base,inputDir);
  const result={schema:'hp.xb5b.acceptance/1',startedAt:new Date().toISOString(),runnerSha256:shaFile(fileURLToPath(import.meta.url)),deadline:new Date(stopAt).toISOString(),plan,provenance:source,boots:[],drives:[],gates:[source],browserProcesses:0,phase:'provenance'};
  const checkpoint=()=>write(path.join(out,'summary.json'),result);
  write(path.join(out,'plan.json'),plan);write(path.join(out,'provenance.json'),source);checkpoint();
  if(source.status!=='PASS')throw Error('Pristine source/input provenance failed: '+source.failures.join(', '));
  console.log('XB5B offline budget: all profiles, once');result.phase='offline-budget';checkpoint();
  let run,data;
  {
    const raw=path.join(out,'world-budget.json');run=await child(process.execPath,['tools/gfx/street_budget.mjs','--profile','all','--json'],{log:path.join(out,'world-budget.log'),out:raw,ms:1800000});
    try{data=JSON.parse(fs.readFileSync(raw,'utf8'));}catch(error){data={schema:'hp.street.budget/1',complete:false,ok:false,error:'invalid/missing JSON: '+error.message};}
    result.worldBudget={...run,data,sha256:shaFile(raw),file:'world-budget.json.gz'};
    zip(path.join(out,'world-budget.json.gz'),fs.readFileSync(raw));fs.unlinkSync(raw);
  }
  result.gates.push({id:'offline-budget',status:run.exitCode===0&&data.complete===true&&data.ok===true?'PASS':'FAIL',exitCode:run.exitCode,complete:data.complete,failures:data.failures?.length??null});
  // Keep the complete JSON in the handoff, but not in every progress rewrite.
  const worldData=result.worldBudget.data;delete result.worldBudget.data;checkpoint();
  const servers={},pw=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');let browser,audit;
  try{
    audit=createBrowserAudit(pw,{onChange:value=>write(path.join(out,'browser-audit.json'),value)});
    servers.base=await serve(base,ROOT);servers.final=await serve(ROOT,ROOT);
    // CDP is loopback-only. The adapter connects to this sole launch.
    const portServer=http.createServer();await new Promise(r=>portServer.listen(0,'127.0.0.1',r));const debugPort=portServer.address().port;await new Promise(r=>portServer.close(r));
    browser=await pw.chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,
      args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-address=127.0.0.1','--remote-debugging-port='+debugPort,'--disable-background-timer-throttling','--disable-renderer-backgrounding'],timeout:60000});
    result.browserVersion=browser.version();audit.sample();result.browserProcesses=audit.snapshot().observedBrowserProcesses;result.browserLaunchesThisInvocation=audit.snapshot().launchAttempts;checkpoint();
    console.log('XB5B glyphs in the shared browser');result.phase='glyphs';checkpoint();
    try{
      result.glyphs=await captureGlyphs(browser,servers.final,out);
    }catch(error){result.glyphs={id:'glyphs',status:'FAIL',error:error.stack};}
    result.gates.push({id:'glyphs',status:result.glyphs.status});
    const flags=result.glyphs.api?.flags;
    result.gates.push({id:'flags',status:flags&&flags.default===false&&equal(Object.values(flags.cases),[false,false,false,true,true])?'PASS':'FAIL',measured:flags??null});checkpoint();
    console.log('XB5B unmodified diag borrows browser');result.phase='diag';checkpoint();
    result.diag=await runDiag(out,servers.final.port,'http://127.0.0.1:'+debugPort);
    result.gates.push(result.diag);checkpoint();
    // A disconnected CDP client must not leave a page alongside the next boot.
    for(const context of browser.contexts())await context.close();
    const baselines=new Map();
    const inventory=[...plan.off,...plan.baselines.flatMap((spec,i)=>[spec,plan.on[i]])];
    for(const spec of inventory){
      if(Date.now()>=stopAt)throw Error('Acceptance internal 230-minute deadline; remaining rows unmeasured');
      result.phase=spec.id;console.log('XB5B boot '+spec.id);checkpoint();
      const server=servers[spec.role==='final'?'final':'base'],game=await boot(browser,spec,server,plan.source,out);result.boots.push(game.record);checkpoint();
      if(game.error)continue;
      try{
        if(spec.flag==='street'){
          // Await the published factory, including its rejected readiness; a
          // present owner with zero counts cannot pass as a ready empty street.
          try{await deadline(game.page.evaluate(async()=>{const s=__hp.gfx?.street;if(!s)throw Error('Street owner missing');await s.ready;const f=s.frameStats();if(!f.ready)throw Error(JSON.stringify(f));}),180000,'ON readiness');}
          catch(error){game.record.readinessError=error.stack;game.checkpoint();}
        }
        for(const [index,pose]of spec.poses.entries()){
          if(Date.now()>=stopAt)throw Error('Acceptance internal deadline; remaining poses unmeasured');
          console.log('XB5B pose '+spec.id+'/'+pose.id);game.record.currentPose=pose.id;game.checkpoint();
          try{
            const row=spec.flag==='street'?await onPose(game.page,spec,pose,out,baselines.get(spec.profile+'|'+pose.id)):spec.native?await baselinePose(game.page,spec,pose,out):await offPose(game.page,spec,pose,index,plan.source,out);
            game.record.poses.push(row);
            if(spec.native&&row.status==='PASS')baselines.set(spec.profile+'|'+pose.id,{profile:spec.profile,pose:pose.id,viewport:spec.viewport,programs:row.programs,source:row.source,programSources:row.programSources,file:'boots/'+spec.id+'.json.gz'});
          }catch(error){game.record.poses.push({poseKey:pose.id,pose:pose.id,profile:spec.profile,status:'FAIL',error:error.stack});}
          game.checkpoint();checkpoint();
        }
        if(spec.flag==='street'){
          const warmed=game.record.poses.length===48&&game.record.poses.every(r=>r.sample?.frame?.ready&&r.measured?.completed>=6);
          result.drives.push(await drive(game.page,spec,warmed));checkpoint();
        }
      }catch(error){game.record.error=error.stack;}
      finally{
        game.record.closed=true;game.checkpoint();await deadline(game.ctx.close(),30000,'context cleanup');checkpoint();
      }
    }
    result.off=compareOff(plan,result.boots,out);result.gates.push({id:'off',status:result.off.status});
    write(path.join(out,'identity.json'),result.off);
    const on=result.boots.filter(b=>b.id.startsWith('on_')),onRows=on.flatMap(b=>b.poses);
    result.gates.push({id:'on',status:on.length===5&&onRows.length===240&&onRows.every(r=>r.status==='PASS')?'PASS':'FAIL',expected:240,measured:onRows.length});
    result.gates.push({id:'warm-drive',status:result.drives.length===5&&result.drives.every(r=>r.status==='PASS')?'PASS':'FAIL'});
    const visibility=onRows.flatMap(r=>r.visibility??[]);
    result.gates.push({id:'visibility',status:onRows.length===240&&visibility.length>0&&visibility.every(r=>r.status==='PASS')?'PASS':'FAIL',rows:visibility.length});
  }catch(error){result.fatal=error.stack;}
  finally{
    if(browser)await deadline(browser.close(),30000,'browser close').catch(error=>{result.closeError=error.message;});
    if(audit){const value=audit.finish();result.browserProcesses=value.observedBrowserProcesses;result.captureBrowserProcesses=value.observedBrowserProcesses;result.browserAudit={...value,file:'browser-audit.json',sha256:shaFile(path.join(out,'browser-audit.json'))};}
    for(const server of Object.values(servers)){result['server'+server.port]={liteSubstitutions:[...server.substitutions],missing:[...server.missing]};await server.close();}
  }
  const baselineRows=result.boots.filter(b=>b.id.startsWith('baseline_')).flatMap(b=>b.poses);
  result.gates.push({id:'program-baselines',status:baselineRows.length===240&&baselineRows.every(r=>r.status==='PASS')?'PASS':'FAIL',expected:240,measured:baselineRows.filter(r=>finite(r.programs)).length,valid:baselineRows.filter(r=>r.status==='PASS').length});
  result.gates.push({id:'one-browser',status:result.browserAudit?.status??'FAIL',observed:result.browserProcesses,limit:1});
  result.gates.push({id:'capture-completion',status:!result.fatal&&!result.closeError&&result.boots.length===19&&result.boots.every(b=>b.closed&&b.poses.length===(b.id.startsWith('base_')||b.id.startsWith('base-repeat_')||b.id.startsWith('final_')?40:48))?'PASS':'FAIL',error:result.fatal??result.closeError??null});
  const visibilityRows=result.boots.filter(b=>b.id.startsWith('on_')).flatMap(b=>b.poses.flatMap(r=>(r.visibility??[]).map(v=>({pose:r.pose,...v}))));
  zip(path.join(out,'visibility.json.gz'),{schema:'hp.xb5b.visibility/1',rows:visibilityRows});
  // Even a deadline or failed readiness must produce all expected OFF verdicts.
  if(!result.off){result.off=compareOff(plan,result.boots,out);write(path.join(out,'identity.json'),result.off);result.gates.push({id:'off',status:result.off.status});}
  result.worldBudget.data=worldData;result.verdict=foldVerdicts(result.gates,plan.required);result.phase='complete';result.finishedAt=new Date().toISOString();
  result.manifest=evidenceManifest(out);write(path.join(out,'manifest.json'),result.manifest);
  if(result.manifest.bytes>80*1024*1024){result.gates.push({id:'evidence-size',status:'FAIL',bytes:result.manifest.bytes});result.verdict=foldVerdicts(result.gates,plan.required);}
  const final=handoff(result);write(path.join(out,'handoff.json'),final);zip(path.join(out,'handoff.json.gz'),final);
  result.worldBudget={...result.worldBudget};delete result.worldBudget.data;checkpoint();
  console.log('XB5B_ACCEPT status='+result.verdict.status+' boots='+result.boots.length+' browserProcesses='+result.browserProcesses+' failures='+result.verdict.failures.join(','));
  return final;
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const args=process.argv.slice(2),options={};
  try{
    for(let i=0;i<args.length;i++){if(!['--base','--out'].includes(args[i])||!args[i+1])throw Error('Usage: xb5b_accept.mjs --base <pristine tree> --out <dir>');options[args[i].slice(2)]=args[++i];}
    const result=await runStreetAcceptance(options);process.exitCode=result.status==='GO'?0:1;
  }catch(error){console.error(error.stack);process.exitCode=1;}
}
