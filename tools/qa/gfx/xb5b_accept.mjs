#!/usr/bin/env node
/** Golden street acceptance. CPU evidence only; never a GPU certificate.
 * No runtime source is rewritten or intercepted. A single owned browser serves
 * the entire matrix, the original diag and the final lettering factory.
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {gzipSync,gunzipSync,createGzip} from 'node:zlib';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadScenes,resolveCamera,conditionToHook} from './golden_lib.mjs';
import {virtualClockInit} from './golden.mjs';
import {canvasScreenshot} from './clip.mjs';
import {decodePng,pixelStats} from './png.mjs';
import {programSourcesInit} from './xb10_programs.mjs';
import {parityClockInit,parityProgramSources,standardView,runProbe} from './xb10_probe.mjs';
import {goldenViews,configureSession,applyGoldenCell,readPins,pinIssues,collectWindow} from './xb10_perf_golden.mjs';
import {BUDGET,PROFILES,evaluate} from '../../../js/gfx/budget.js';
import {LM} from '../../../js/mapdata.js';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const SCENES=JSON.parse(fs.readFileSync(new URL('./golden_scenes.json',import.meta.url)));
const STANDARD=JSON.parse(fs.readFileSync(new URL('../views_std.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const hashFile=f=>hash(fs.readFileSync(f));
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const nonnegative=n=>finite(n)&&n>=0;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)&&!ArrayBuffer.isView(x)
  ?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const same=(a,b)=>canonical(a)===canonical(b);
const clone=v=>structuredClone(v);
const safe=s=>s.replace(/[^A-Za-z0-9._-]/g,'_');
const json=(file,data)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');};
const compressed=(file,data)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,gzipSync(JSON.stringify(data)));};

export function foldVerdicts(rows,expected=null) {
  const failures=[],seen=new Set();
  if(!Array.isArray(rows)||!rows.length)failures.push({id:'missing',reason:'missing gate rows'});
  for(const row of Array.isArray(rows)?rows:[]) {
    if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id))failures.push({id:row?.id??'missing',reason:'invalid/duplicate gate ID'});
    else seen.add(row.id);
    if(row?.pass!==true)failures.push({...row,reason:row?.reason??'missing or failed measurement'});
  }
  for(const id of expected??[])if(!seen.has(id))failures.push({id,reason:'missing required gate'});
  return {pass:failures.length===0,status:failures.length?'FAIL':'PASS',failures};
}

/** Per-channel positive excess: no cancellation, thresholds or cross-pose noise. */
export function excessOverNoise(base,repeat,final) {
  const issues=[],rows=[base,repeat,final],keys=['pose','profile','viewport','hidePolicy','condition','camera','stateSchema'];
  for(const [i,r]of rows.entries()) {
    if(!r||r.settled!==true)issues.push('unsettled/missing record '+i);
    if(r?.identityComplete!==true)issues.push('incomplete scene/geometry audit '+i);
    if(r?.stateSchema!=='hp.gfx.street.identity-state/1')issues.push('missing identity state schema '+i);
    for(const key of keys)if(r?.[key]==null)issues.push('missing '+key+' '+i);
    if(typeof r?.pose!=='string'||!r.pose||!PROFILES.includes(r?.profile)||typeof r?.hidePolicy!=='string'||!r.hidePolicy||
      !r?.condition||typeof r.condition!=='object'||!Object.keys(r.condition).length)issues.push('invalid source pose/profile/policy/condition '+i);
    if(!Number.isSafeInteger(r?.viewport?.width)||r.viewport.width<1||!Number.isSafeInteger(r?.viewport?.height)||r.viewport.height<1)issues.push('missing viewport dimensions '+i);
    if(!Array.isArray(r?.camera?.eye)||r.camera.eye.length!==3||!r.camera.eye.every(finite)||
      !Array.isArray(r?.camera?.projection)||r.camera.projection.length!==16||!r.camera.projection.every(finite)||
      !Array.isArray(r?.camera?.matrix)||r.camera.matrix.length!==16||!r.camera.matrix.every(finite))issues.push('missing camera/projection '+i);
    if(!Array.isArray(r?.programSources)||!r.programSources.length||!r.programSources.every(sha))issues.push('missing linked program SHA set '+i);
    for(const k of ['sceneSha256','colliderSha256','drawSha256'])if(!sha(r?.[k]))issues.push('missing '+k+' '+i);
    for(const k of ['streetMeshes','streetGpuBytes','streetAtlasPages'])if(r?.allocations?.[k]!==0)issues.push('missing/nonzero OFF '+k+' '+i);
    if(r?.allocations?.streetApi!==false||!Array.isArray(r?.allocations?.observedStreetAllocations)||r.allocations.observedStreetAllocations.length)issues.push('missing/nonzero observed OFF allocations '+i);
    const p=r?.pixels;
    if(!p||!Number.isSafeInteger(p.width)||p.width<1||!Number.isSafeInteger(p.height)||p.height<1||
      !p.data||p.data.length!==p.width*p.height*4||Array.from(p.data).some(n=>!Number.isInteger(n)||n<0||n>255))issues.push('missing decoded pixels '+i);
    if(p?.width!==r?.viewport?.width||p?.height!==r?.viewport?.height)issues.push('pixels do not match recorded viewport '+i);
  }
  if(issues.length)return {pass:false,issues,raw:null,noise:null,excess:null,pixelIdentical:false};
  for(const key of keys)if(!same(base[key],repeat[key])||!same(base[key],final[key]))issues.push(key+' mismatch');
  for(const key of ['sceneSha256','colliderSha256','drawSha256'])if(base[key]!==repeat[key]||base[key]!==final[key])issues.push(key+' mismatch');
  const set=r=>[...new Set(r.programSources)].sort();
  if(!same(set(base),set(repeat))||!same(set(base),set(final)))issues.push('program-source SHA set mismatch');
  if(rows.some(r=>r.pixels.width!==base.pixels.width||r.pixels.height!==base.pixels.height))issues.push('decoded viewport mismatch');
  if(issues.length)return {pass:false,issues,raw:null,noise:null,excess:null,pixelIdentical:false};
  const raw={sum:0,max:0,changedChannels:0},noise={sum:0,max:0,changedChannels:0},excess={sum:0,max:0,changedChannels:0};
  for(let i=0;i<base.pixels.data.length;i++) {
    const n=Math.abs(repeat.pixels.data[i]-base.pixels.data[i]),d=Math.abs(final.pixels.data[i]-base.pixels.data[i]),e=Math.max(0,d-n);
    for(const [a,v]of [[raw,d],[noise,n],[excess,e]]){a.sum+=v;a.max=Math.max(a.max,v);a.changedChannels+=+(v>0);}
  }
  return {pass:excess.sum===0,issues:excess.sum?['nonzero excess over same-pose noise']:[],raw,noise,excess,
    pixelIdentical:raw.sum===0&&noise.sum===0,label:raw.sum===0&&noise.sum===0?'pixel-identical':excess.sum===0?'within measured noise':'excess'};
}

export function visibilityPolicy(row) {
  const issues=[],r=row??{},p=r.policy;
  for(const k of ['planned','eligible','rendered','policyDisabled'])if(!Number.isSafeInteger(r[k])||r[k]<0)issues.push('missing/invalid '+k);
  if(!PROFILES.includes(r.profile)||typeof r.category!=='string'||!r.category.trim())issues.push('missing profile/category');
  if(typeof r.required!=='boolean')issues.push('missing required-category policy');
  if(r.planned!==r.eligible+r.policyDisabled)issues.push('planned != eligible + policyDisabled');
  let authoredPolicy=false;
  if(r.policyDisabled>0||p) {
    const before=issues.length;
    if(!p||typeof p.reason!=='string'||!p.reason.trim()||typeof p.source!=='string'||!p.source.trim())issues.push('missing authored policy reason/source');
    else if(p.kind==='zero-cap') {if(r.cap!==0)issues.push('zero-cap requires literal authored 0');}
    else if(p.kind==='T1-decal') {if(r.profile!=='T1'||r.category!=='decals')issues.push('invalid T1 ground-decal policy');}
    else if(p.kind==='closed') {if(!['quan','stalls'].includes(r.category))issues.push('invalid closed category');}
    else issues.push('unknown authored policy');
    authoredPolicy=before===issues.length;
  }
  if(r.required&&r.eligible===0&&r.policyDisabled===0&&!authoredPolicy)issues.push('missing required planned category');
  if(r.required&&r.eligible>0&&r.rendered===0)issues.push('eligible required category missing/frustum hidden');
  if(r.rendered>r.eligible)issues.push('rendered exceeds eligible');
  return {...clone(r),pass:issues.length===0,issues,reason:p?.reason??(issues[0]||'eligible category visible')};
}

export function diagVerdict(result) {
  const pass=result?.completed===true&&result?.borrowedBrowser===true&&result?.sourceUnchanged===true&&result?.exitCode===0&&!result?.signal&&
    typeof result.stdout==='string'&&result.stdout.length>0&&typeof result.stderr==='string'&&sha(result.sourceSha256);
  return {id:'diag',pass,reason:pass?'unmodified diag exit 0':'diag failure/missing completion propagated',...clone(result??{}),pass};
}

const DEFERRED=[
  'real-GPU frame time/VRAM','colour/night sign emissive look','GPU tangle1–3/C2 wire shots',
  'GPU T3+T1 flag-off identity','combined gfx2=1 via XB10b+XB2cH','8 scenes on4060+890M phone',
  'iPhone bench OLED Care off','owner review within24h of link',
];
const APIS={STREET_PASS_IDS:'js/gfx/street/place.js',checkStreetBudget:'tools/gfx/street_budget.mjs',
  resolveCamera:'tools/qa/gfx/golden_lib.mjs',conditionToHook:'tools/qa/gfx/golden_lib.mjs',
  runProbe:'tools/qa/gfx/xb10_probe.mjs',install:'js/gfx/golden_hook.js',DRESSING_LIMITS:'js/gfx/street/cull.js',
  dressingCosts:'js/gfx/street/cull.js',runStreetAcceptance:'tools/qa/gfx/xb5b_accept.mjs'};
const requiredGateIds=plan=>['world-budget','diag','required-callables','flag-default',
  ...plan.off.map(s=>'session/'+s.id),...plan.on.map(s=>'session/'+s.id),
  'OFF-coverage','OFF-identity','ON-coverage','glyphs','single-browser','immutable-runtime-source',...PROFILES.map(p=>'warm/'+p)];

export function buildHandoff(input={}) {
  const gates=Array.isArray(input.gates)?clone(input.gates):[],identity=clone(input.identity??{pass:false});
  if(Array.isArray(identity.comparisons)) {
    identity.attempted=identity.comparisons.length;
    identity.measured=identity.comparisons.filter(r=>[r?.raw?.sum,r?.noise?.sum,r?.excess?.sum].every(nonnegative)).length;
    identity.decodedPairs=identity.comparisons.filter(r=>nonnegative(r?.rawDecoded?.sum)&&nonnegative(r?.baseRepeatDecoded?.sum)).length;
  }
  const world=input.worldBudget?.data??input.worldBudget;
  const complete=world?.ok===true&&world?.complete===true&&world.scope==='real-world'&&input.worldBudget?.exitCode===0&&
    identity.pass===true&&identity.measured===120&&identity.comparisons?.length===120&&identity.comparisons.every(r=>r.pass===true&&r.excess?.sum===0)&&
    input.glyphs?.pass===true&&new Set(input.glyphs.types??[]).size===52&&new Set(input.glyphs.frames??[]).size===9&&input.glyphs.glyphs?.length===4&&
    input.profiles?.length===5&&same(input.profiles.map(r=>r.profile).sort(),[...PROFILES].sort())&&
    input.profiles.every(p=>p.measured===48&&p.pass===true&&p.calls?.length===48&&
      p.calls.every(r=>['session2','street','submitted','shadow'].every(k=>nonnegative(r[k]))))&&
    sha(input.hashes?.plan)&&sha(input.hashes?.evidence?.manifestSha256);
  const previous=gates.find(r=>r?.id==='handoff-evidence-complete');
  if(!previous)gates.push({id:'handoff-evidence-complete',pass:complete,reason:complete?'all required measured fields present':'missing/failed box evidence remains a failure'});
  else if(previous.pass===true&&!complete)gates.push({id:'handoff-evidence-contradiction',pass:false,reason:'claimed completion contradicts measured fields'});
  for(const failure of foldVerdicts(gates,requiredGateIds(acceptancePlan())).failures)
    if(!gates.some(g=>g?.id===failure.id))gates.push({...failure,pass:false});
  const verdict=foldVerdicts(gates);
  return {schema:'hp.gfx.street.handoff/1',status:verdict.pass?'GO':'PARTIAL',software:true,art:'lite',flagDefault:'OFF',
    apis:clone(APIS),passIds:[1,2,3,4,5,6,7,8],passCounts:clone(input.passCounts??null),
    passCountsScope:'Sums of published per-cell planning rows; not deduplicated whole-world identities. Runtime per-view plan counts are retained in acceptance/summary.json.',
    hashes:clone(input.hashes??{}),worldBudget:clone(input.worldBudget??{complete:false,ok:false,reason:'unmeasured'}),
    profiles:clone(input.profiles??[]),coverage:clone(input.coverage??[]),rejections:clone(input.rejections??[]),
    glyphs:clone(input.glyphs??{pass:false}),identity,gates,verdict,
    deferredToGateB:DEFERRED.map(item=>({item,status:'DEFERRED'})),
    downstream:{requires:['STREET_PASS_IDS','runStreetAcceptance','hp.gfx.street.handoff/1'],
      dependencies:['XB5b','XB2cH'],waitFor:['NOIBO_MERGED XB5b','XB2cH'],
      instruction:'XB10b must REQUIRES these APIs/schema and wait for both dependencies; XB10b files are untouched.'}};
}

export function validateHandoff(h) {
  const issues=[];
  if(h?.schema!=='hp.gfx.street.handoff/1')issues.push('schema');
  for(const k of ['apis','hashes','worldBudget','glyphs','identity'])if(!h?.[k]||typeof h[k]!=='object')issues.push(k);
  for(const k of ['profiles','coverage','rejections','gates'])if(!Array.isArray(h?.[k]))issues.push(k);
  if(!same(h?.passIds,[1,2,3,4,5,6,7,8]))issues.push('passIds');
  if(!same(h?.apis,APIS)||h?.flagDefault!=='OFF')issues.push('APIs/flag');
  if(!Array.isArray(h?.deferredToGateB)||h.deferredToGateB.length!==DEFERRED.length||DEFERRED.some(item=>!h.deferredToGateB.some(r=>r.item===item&&r.status==='DEFERRED')))issues.push('deferredToGateB');
  if(!['GO','PARTIAL'].includes(h?.status)||h.status!==(foldVerdicts(h?.gates).pass?'GO':'PARTIAL'))issues.push('verdict');
  if(h?.status==='GO'&&buildHandoff(h).status!=='GO')issues.push('unsubstantiated GO');
  if(!h?.downstream?.waitFor?.includes('NOIBO_MERGED XB5b')||!h.downstream.waitFor.includes('XB2cH'))issues.push('downstream');
  return {pass:issues.length===0,issues};
}

function goldenPoses(render,walkOnly=false) {
  return goldenViews(SCENES,render,'all').filter(c=>!walkOnly||c.cam==='walk').map(c=>{
    const source=clone(SCENES.scenes.find(s=>s.id===c.scene));
    for(const camera of Object.values(source.cameras))for(const [key,value]of Object.entries(camera.renders?.[render]??{}))camera[key]=value;
    // Both authoritative helpers are exercised here, before the ground offset.
    const relative=resolveCamera(source,c.cam,LM);
    if(!same(conditionToHook(source.conditions[c.cond]),c.pins))throw Error('Condition resolver disagreement');
    return {...c,id:`${c.scene}/${c.cond}/${c.cam}`,source,relative};
  });
}
export function acceptancePlan(_options={}) {
  const session=(profile,flag,role,on=false)=>{
    const render=['T2M','T1','T0'].includes(profile)?'phone':'pc';
    return {id:`${role}_${profile}_${flag??'absent'}`,profile,flag,role,render,
      viewport:render==='phone'?{width:195,height:422}:{width:640,height:360},dpr:1,
      sourceViewport:render==='phone'?{width:390,height:844}:{width:1280,height:720},cpuScale:.5,
      poses:on?goldenPoses(render):[...goldenPoses(render,true),...STANDARD.map((view,index)=>({id:'std/'+view.id,kind:'standard',view:clone(view),index}))]};
  };
  return {schema:'hp.gfx.street.acceptance-plan/1',seed:SCENES.boot.seed,
    off:['base','base-repeat','final'].flatMap(role=>[['T3',null],['T3','0'],['T1',null]].map(([p,f])=>session(p,f,role))),
    on:PROFILES.map(p=>session(p,'street','final',true)),browserProcesses:1,driveMs:60000,
    countDynamics:'native clocks, source traffic/NPC enabled; freeze screenshot phase only',
    offCaptureSessionDeadlineMs:600000,
    deadlinePolicy:'Unmeasured source poses remain FAIL; reserve time for all boot/profile attempts within the command deadline.',
    evidenceLimitMiB:80,sourceScenesSha256:hashFile(new URL('./golden_scenes.json',import.meta.url)),
    stdViewsSha256:hashFile(new URL('../views_std.json',import.meta.url))};
}

const BUDGET_SOURCES=['tools/gfx/street_budget.mjs','js/gfx/street/place.js','js/gfx/street/cull.js',
  'js/gfx/street/meshes.js','js/gfx/street/index.js','js/gfx/street/street_data.js','js/gfx/budget.js'];
const sourcePins=(root,files)=>Object.fromEntries(files.map(f=>[f,hashFile(path.join(root,f))]));
function git(root,args,encoding='utf8') {
  return execFileSync('git',['-C',root,...args],{encoding,timeout:30000,maxBuffer:32*1024*1024});
}
function verifyPristine(base,root) {
  if(!fs.existsSync(path.join(base,'index.html')))throw Error('Pristine base must contain index.html');
  const commit=git(root,['rev-list','--max-parents=0','HEAD']).trim(),files=[],mismatches=[];
  for(const entry of git(root,['ls-tree','-rz',commit]).split('\0').filter(Boolean)) {
    const [header,name]=entry.split('\t'),[mode,,object]=header.split(' '),file=path.join(base,name);
    if(mode==='160000')throw Error('Pristine base contains an unsupported gitlink: '+name);
    try {
      const bytes=mode==='120000'?Buffer.from(fs.readlinkSync(file)):fs.readFileSync(file);
      const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
      let archiveEol=null;
      if(blob(bytes)!==object) {
        // git archive applies the tracked eol=crlf conversion. Accept only that
        // declared conversion, while retaining the hash of actual served bytes.
        const attr=git(root,['check-attr','-z','eol','--',name]).split('\0')[2];
        const normalized=Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n'));
        if(attr==='crlf'&&blob(normalized)===object)archiveEol='crlf';else mismatches.push(name);
      }
      files.push({path:name,gitBlob:object,sha256:hash(bytes),...(archiveEol?{archiveEol}:{})});
    }catch(e){mismatches.push(name+': '+e.code);}
  }
  if(mismatches.length)throw Error('Pristine base differs from dispatch: '+mismatches.slice(0,12).join(', '));
  return {commit,files,manifestSha256:hash(canonical(files))};
}

async function command(root,out,name,argv,{gzip=false,env={},seconds=1200}={}) {
  const stdout=path.join(out,name+(gzip?'.json.gz':'.stdout.log')),stderr=path.join(out,name+'.stderr.log');
  const start=Date.now(),cmd=['timeout',seconds+'s',...argv];
  const proc=spawn(cmd[0],cmd.slice(1),{cwd:root,env:{...process.env,NODE_OPTIONS:'--max-old-space-size=1536',...env},stdio:['ignore','pipe','pipe']});
  let spawnError=null;proc.once('error',e=>{spawnError=String(e);});
  const finished=new Promise(resolve=>proc.once('close',(exitCode,signal)=>resolve({exitCode,signal})));
  await Promise.all([pipeline(proc.stdout,...(gzip?[createGzip()]:[]),fs.createWriteStream(stdout)),pipeline(proc.stderr,fs.createWriteStream(stderr))]);
  const status=await finished;
  return {command:cmd,cwd:root,...status,completed:!spawnError,error:spawnError,durationS:(Date.now()-start)/1000,
    stdout:path.basename(stdout),stderr:path.basename(stderr),stdoutSha256:hashFile(stdout),stderrSha256:hashFile(stderr)};
}
async function worldBudget(root,out) {
  const metadata=path.join(out,'world-budget-command.json'),pins=sourcePins(root,BUDGET_SOURCES);
  let record;
  if(fs.existsSync(metadata)) {
    record=JSON.parse(fs.readFileSync(metadata));
    if(!same(record.sourceHashes,pins)||record.executions!==1||
      record.stdoutSha256!==hashFile(path.join(out,record.stdout))||record.stderrSha256!==hashFile(path.join(out,record.stderr)))
      throw Error('Retained world-budget provenance mismatch; refusing an implicit rerun');
  }else {
    record={...await command(root,out,'world-budget',['node','tools/gfx/street_budget.mjs','--profile','all','--json'],{gzip:true,seconds:1200}),
      sourceHashes:pins,executions:1};json(metadata,record);
  }
  let data;
  try{data=JSON.parse(gunzipSync(fs.readFileSync(path.join(out,record.stdout))));}
  catch(e){data={schema:'hp.street.budget/1',ok:false,complete:false,error:e.message};}
  record.stdoutSha256=hashFile(path.join(out,record.stdout));
  try{record.decodedJsonSha256=hash(gunzipSync(fs.readFileSync(path.join(out,record.stdout))));}
  catch(error){record.decodedJsonSha256=null;record.decodingError=String(error);}
  return {record,data,gate:{id:'world-budget',pass:record.exitCode===0&&data.ok===true&&data.complete===true&&data.scope==='real-world',
    reason:record.exitCode===0&&data.ok===true?'complete real-world budget':'absolute offline failures or missing rows; exit '+record.exitCode}};
}

/** Read-only fallback: tracked bytes always come from the requested tree;
 * only ignored supplied lite art is shared with the pristine archive. */
async function serveTree(tree,assets) {
  const fallback=[],missing=[];
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
    '.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg',
    '.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
  const server=http.createServer((req,res)=>{
    let rel;
    try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';}
    catch{res.writeHead(400).end();return;}
    if(!['GET','HEAD'].includes(req.method)||rel.includes('\0')||rel.includes('\\')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
    if(rel==='__xb5b_lettering'){
      res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'}).end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><canvas id="scene" width="160" height="120"></canvas>');return;
    }
    let file=path.join(tree,rel);
    if(/^(assets|assets_lite)\//.test(rel)) {
      const lite=path.join(assets,rel.replace(/^assets\//,'assets_lite/'));
      if(fs.existsSync(lite)){file=lite;if(!fallback.includes(rel))fallback.push(rel);}
    }
    let stat;try{stat=fs.statSync(file);if(!stat.isFile())throw Error('not regular');}
    catch{if(missing.length<200&&!missing.includes(rel))missing.push(rel);res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-store'});
    if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {port:server.address().port,fallback,missing,close:()=>new Promise(r=>{server.close(r);server.closeAllConnections();})};
}

async function borrowedDiag(root,out,endpoint,port) {
  const adapter=path.join(out,'diag-borrow.mjs'),loader=path.join(out,'diag-loader.mjs'),register=path.join(out,'diag-register.mjs');
  const pw=process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs';
  // The original launch module, diag assertions and process.exit are untouched.
  // Its Playwright boundary returns a connection to our already running process.
  fs.writeFileSync(adapter,`import {chromium as real} from ${JSON.stringify(pw)};
import fs from 'node:fs';
import {enterSolo} from ${JSON.stringify(pathToFileURL(path.join(root,'tools/qa/gfx/perf_gate_lib.mjs')).href)};
export const chromium={async launch(){
 const browser=await real.connect(${JSON.stringify(endpoint)}),contexts=[];
 fs.writeFileSync(${JSON.stringify(path.join(out,'diag-borrow.json'))},JSON.stringify({borrowedBrowser:true,newBrowserProcesses:0}));
 return {async newContext(options){
  const context=await browser.newContext({...options,viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});contexts.push(context);
  const newPage=context.newPage.bind(context);context.newPage=async()=>{const page=await newPage(),goto=page.goto.bind(page);
   page.goto=async(...args)=>{const response=await goto(...args);await enterSolo(page);return response;};return page;};return context;
 },async close(){for(const context of contexts)await context.close();}};
}};\n`);
  fs.writeFileSync(loader,`export async function load(url,context,next){
 if(url===${JSON.stringify(pathToFileURL(path.join(root,'tools/qa/pw.mjs')).href)})return {format:'module',shortCircuit:true,source:${JSON.stringify('export const PW_URL='+JSON.stringify(pathToFileURL(adapter).href)+';')}};
 return next(url,context);
}\n`);
  fs.writeFileSync(register,`import {register} from 'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url);\n`);
  const before=hashFile(path.join(root,'tools/diag.mjs'));
  const record=await command(root,out,'diag',['node','--import',register,'tools/diag.mjs','--port',String(port),'--quality','lite','--software','--server','off'],{seconds:1200});
  const result={...record,stdout:fs.readFileSync(path.join(out,record.stdout),'utf8'),stderr:fs.readFileSync(path.join(out,record.stderr),'utf8'),
    sourceSha256:before,sourceUnchanged:hashFile(path.join(root,'tools/diag.mjs'))===before,
    borrowedBrowser:fs.existsSync(path.join(out,'diag-borrow.json'))&&JSON.parse(fs.readFileSync(path.join(out,'diag-borrow.json'))).newBrowserProcesses===0};
  json(path.join(out,'diag-result.json'),result);
  return diagVerdict(result);
}

function allocationAuditInit() {
  const rows=window.__xb5bAllocations=[];
  window.__xb5bProgramLinks=0;
  const note=kind=>{const stack=new Error().stack||'';if(/\/js\/gfx\/street\//.test(stack)&&rows.length<100)rows.push({kind,stack});};
  for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C)for(const key of ['createBuffer','createTexture','createRenderbuffer']){
    const original=C.prototype[key];C.prototype[key]=function(...args){note(key);return original.apply(this,args);};
  }
  for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C){
    const link=C.prototype.linkProgram;C.prototype.linkProgram=function(...args){const value=link.apply(this,args);window.__xb5bProgramLinks++;return value;};
  }
  const original=document.createElement.bind(document);document.createElement=function(tag,...args){if(String(tag).toLowerCase()==='canvas')note('canvas');return original(tag,...args);};
  if(window.OffscreenCanvas){const Original=window.OffscreenCanvas;window.OffscreenCanvas=new Proxy(Original,{construct(target,args){note('offscreen-canvas');return Reflect.construct(target,args);}});}
}

function drawAuditInitInPage() {
  const h=window.__hp,r=h.renderer,gl=r.getContext(),original=r.renderBufferDirect,names=new WeakMap();
  window.__xb5bDrawAuditSchema='hp.gfx.street.identity-state/1';
  window.__xb5bDraws=[];
  const off=h.hooks.on('frame',()=>{window.__xb5bDraws=[];});
  r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
    const value=original.apply(this,arguments);
    const program=gl.getParameter(gl.CURRENT_PROGRAM),uniforms={};
    if(program) {
      let active=names.get(program);
      if(!active){active=Array.from({length:gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(program,i).name);names.set(program,active);}
      for(const name of active){const v=gl.getUniform(program,gl.getUniformLocation(program,name));uniforms[name]=ArrayBuffer.isView(v)?Array.from(v):v;}
    }
    window.__xb5bDraws.push({object,geometry,material,group:group?{...group}:null,
      count:object.count??1,matrix:object.matrixWorld.toArray(),world:camera===(h._aerialCam||h.camera),
      shadow:scene===h.scene&&camera!==(h._aerialCam||h.camera),target:r.getRenderTarget()?'render-target':'screen',uniforms,
      state:{blend:gl.isEnabled(gl.BLEND),depthTest:gl.isEnabled(gl.DEPTH_TEST),depthWrite:gl.getParameter(gl.DEPTH_WRITEMASK),
        depthFunc:gl.getParameter(gl.DEPTH_FUNC),cull:gl.isEnabled(gl.CULL_FACE),cullFace:gl.getParameter(gl.CULL_FACE_MODE),
        frontFace:gl.getParameter(gl.FRONT_FACE),colorWrite:Array.from(gl.getParameter(gl.COLOR_WRITEMASK)),
        viewport:Array.from(gl.getParameter(gl.VIEWPORT)),scissor:Array.from(gl.getParameter(gl.SCISSOR_BOX)),scissorTest:gl.isEnabled(gl.SCISSOR_TEST)}});
    return value;
  };
  window.__xb5bReleaseDrawAudit=()=>{off();r.renderBufferDirect=original;};
}

function attributeLedgerInitInPage() {
  // Observe bytes before the authored onUpload callback releases its CPU array.
  // Retain hashes only; the original callback, allocation and release still run.
  if(!['http:','https:'].includes(location.protocol))return;
  const ledger=window.__xb5bAttributeLedger=new WeakMap();
  window.__xb5bAttributeLedgerReady=(async()=>{
    const {BufferAttribute,InterleavedBuffer}=await import('/lib/three.core.js');
    for(const Type of [BufferAttribute,InterleavedBuffer]) {
      const original=Type.prototype.onUpload;
      Type.prototype.onUpload=function(callback) {
        return original.call(this,function(...args) {
          const array=this.array;
          if(ArrayBuffer.isView(array))ledger.set(this,{version:this.version??0,byteLength:array.byteLength,
            sha256:crypto.subtle.digest('SHA-256',new Uint8Array(array.buffer,array.byteOffset,array.byteLength))
              .then(bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join(''))});
          return callback.apply(this,args);
        });
      };
    }
    return {installed:true,source:'authored upload bytes before CPU release; hashes only'};
  })();
  window.__xb5bAttributeLedgerReady.catch(()=>{}); // boot awaits and records any rejection.
}

async function identityStateInPage() {
  const h=window.__hp,c=h._aerialCam||h.camera;
  if(!Array.isArray(h.world.colliders)||!Array.isArray(window.__xb5bDraws)||!window.__xb5bDraws.length)throw Error('Missing collider/draw state');
  const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const encode=new TextEncoder(),jsonHash=v=>digest(encode.encode(JSON.stringify(v)));
  const cache=window.__xb5bAttributeHashes??=new WeakMap(),missing=[];
  const attribute=async a=>{
    if(!a)return null;
    const source=a.isInterleavedBufferAttribute?a.data:a,array=source.array;
    if(!ArrayBuffer.isView(array)) {
      const retained=window.__xb5bAttributeLedger?.get(source);
      if(retained?.version===(source.version??0))return {itemSize:a.itemSize,count:a.count,normalized:a.normalized,sha256:await retained.sha256};
      missing.push({itemSize:a.itemSize,count:a.count,type:a.constructor.name,reason:'CPU bytes released before QA observation; GPU bytes unavailable'});
      return {itemSize:a.itemSize,count:a.count,normalized:a.normalized,sha256:null,missing:true};
    }
    const version=source.version??0,old=cache.get(source);let sha256=old?.version===version?old.sha256:null;
    if(!sha256){sha256=await digest(new Uint8Array(array.buffer,array.byteOffset,array.byteLength));cache.set(source,{version,sha256});}
    return {itemSize:a.itemSize,count:a.count,normalized:a.normalized,sha256};
  };
  const geometries=new Map(),geometry=async g=>{
    if(geometries.has(g))return geometries.get(g);
    const attributes={};for(const key of Object.keys(g.attributes).sort())attributes[key]=await attribute(g.attributes[key]);
    const data={attributes,index:await attribute(g.index),drawRange:g.drawRange,groups:g.groups};
    const value=await jsonHash(data);geometries.set(g,value);return value;
  };
  const material=m=>({name:m.name,type:m.type,color:m.color?.toArray(),emissive:m.emissive?.toArray(),emissiveIntensity:m.emissiveIntensity,
    opacity:m.opacity,transparent:m.transparent,side:m.side,depthTest:m.depthTest,depthWrite:m.depthWrite,alphaTest:m.alphaTest,
    maps:Object.fromEntries(Object.entries(m).filter(([,v])=>v?.isTexture).map(([k,v])=>[k,{name:v.name,width:v.image?.width,height:v.image?.height,depth:v.image?.depth,colorSpace:v.colorSpace}]))});
  const objects=[];h.scene.traverse(o=>objects.push(o));
  const scene=[];
  for(const o of objects)scene.push({name:o.name,type:o.type,matrix:o.matrixWorld.toArray(),count:o.count,
    geometry:o.geometry?await geometry(o.geometry):null,instanceMatrix:await attribute(o.instanceMatrix),instanceColor:await attribute(o.instanceColor),
    visible:o.visible,layers:o.layers.mask,renderOrder:o.renderOrder,frustumCulled:o.frustumCulled,morphTargetInfluences:o.morphTargetInfluences??null,
    material:o.material?[o.material].flat().map(material):null,castShadow:o.castShadow,receiveShadow:o.receiveShadow});
  scene.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const colliders=h.world.colliders.map(row=>Object.fromEntries(Object.keys(row).sort().filter(k=>typeof row[k]!=='function').map(k=>[k,row[k]])))
    .sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const draws=[];
  for(const d of window.__xb5bDraws)draws.push({name:d.object.name,type:d.object.type,geometry:await geometry(d.geometry),
    instances:await attribute(d.object.instanceMatrix),count:d.count,matrix:d.matrix,group:d.group,world:d.world,shadow:d.shadow,target:d.target,
    uniforms:d.uniforms??null,state:d.state??null,material:material(d.material)});
  const street=objects.filter(o=>o.userData?.gfxSys==='street'||o.name?.startsWith('gfx_street_'));
  const allocations={streetMeshes:street.length,streetGpuBytes:0,streetAtlasPages:0,streetApi:!!h.gfx?.street,observedStreetAllocations:window.__xb5bAllocations??[]};
  if(street.length||h.gfx?.street){const resources=h.gfx?.street?.frameStats?.()?.resources;allocations.streetGpuBytes=resources?.gpuBytes??null;allocations.streetAtlasPages=resources?.canvases??null;}
  if(allocations.observedStreetAllocations.length)allocations.streetAtlasPages=allocations.observedStreetAllocations.filter(r=>r.kind.includes('canvas')).length;
  return {stateSchema:window.__xb5bDrawAuditSchema??null,
    identityComplete:missing.length===0&&window.__xb5bDrawAuditSchema==='hp.gfx.street.identity-state/1',identityIssues:missing,
    camera:{eye:c.position.toArray(),matrix:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray(),fov:c.fov??null},
    sceneSha256:await jsonHash(scene),colliderSha256:await jsonHash(colliders),drawSha256:await jsonHash(draws),allocations,
    stateCounts:{objects:scene.length,colliders:colliders.length,draws:draws.length,geometries:geometries.size},
    canonicalState:{scene,colliders,draws}};
}

async function withDeadline(promise,ms,label) {
  let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' deadline ('+ms+' ms)')),ms);})]);}
  finally{clearTimeout(timer);}
}
async function enter(page,timeoutMs=600000) {
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:timeoutMs});
  await page.evaluate(()=>{
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const b=document.getElementById('mpSolo');
    if(b&&!b.disabled&&!b.classList.contains('hidden')&&getComputedStyle(b).display!=='none')b.click();
    else document.getElementById('startBtn')?.click();
  });
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:timeoutMs});
}
async function boot(browser,server,spec,{off=false,save=()=>{}}={}) {
  const context=await browser.newContext({viewport:spec.viewport,deviceScaleFactor:1,serviceWorkers:'block',
    isMobile:spec.render==='phone',hasTouch:spec.render==='phone'});
  const record={id:spec.id,profile:spec.profile,flag:spec.flag,role:spec.role,render:spec.render,viewport:spec.viewport,
    sourceViewport:spec.sourceViewport,cpuScale:spec.cpuScale,dpr:1,pageerrors:[],consoleErrors:[],requestFailures:[],httpErrors:[],closed:false,phase:'boot'};
  let page;
  try {
    await context.addInitScript(allocationAuditInit);await context.addInitScript(programSourcesInit);
    if(off)await context.addInitScript(attributeLedgerInitInPage);
    if(off)await context.addInitScript(parityClockInit,{seed:SCENES.boot.seed,virtualSource:virtualClockInit.toString()});
    else await context.addInitScript(seed=>{let n=seed;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{localStorage.setItem('hp3d.coach.enabled','false');}catch{}},SCENES.boot.seed);
    page=await context.newPage();page.setDefaultTimeout(180000);
    page.on('pageerror',e=>{if(record.pageerrors.length<100)record.pageerrors.push(e.message);save();});
    page.on('console',m=>{if(m.type()==='error'&&record.consoleErrors.length<100)record.consoleErrors.push(m.text().slice(0,500));});
    page.on('response',r=>{if(r.status()>=400&&record.httpErrors.length<200)record.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
    page.on('requestfailed',r=>{if(record.requestFailures.length<200)record.requestFailures.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText});});
    const params=new URLSearchParams(SCENES.boot.params);
    params.set('qaProfile',spec.profile);params.set('qaTier',String(({T3:3,T2:2,T2M:1,T1:1,T0:0})[spec.profile]));
    if(!off)params.delete('perfstatic');
    if(spec.flag!==null)params.set('gfx2',spec.flag);else params.delete('gfx2');
    record.url=`http://127.0.0.1:${server.port}/index.html?${params}`;save();
    await page.goto(record.url,{waitUntil:'domcontentloaded',timeout:300000});
    if(off)record.attributeLedger=await page.evaluate(()=>window.__xb5bAttributeLedgerReady);
    await withDeadline(enter(page),600000,'world/solo readiness');
    await page.evaluate(async()=>{
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      (await import('/js/ui3/activity-overlay.js')).closeActivity();
      (await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();
      document.querySelector('[data-coach="resident.later"]')?.click();
      for(const id of ['hud','dialogue','prompt','toast','banner','touchControls','gpuWarn','minimap','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}
      window.__xb10StandardLens={fov:__hp.camera.fov,near:__hp.camera.near,far:__hp.camera.far};__hp.pinQuality(true);
    });
    await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important}'});
    Object.assign(record,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,profileActual:__hp.gfx?.profile??null,
      webgl2:__hp.renderer.getContext() instanceof WebGL2RenderingContext,streetPresent:!!__hp.gfx?.street})));
    if(off) {
      await page.evaluate(drawAuditInitInPage);
      await page.evaluate(async()=>{const {install}=await import('/js/gfx/golden_hook.js');install();});
    }else {
      await configureSession(page,{profile:spec.profile,software:true});
      record.phase='street-readiness';save();
      await withDeadline(page.evaluate(async()=>{const s=__hp.gfx?.street;if(!s)throw Error('Enabled street API absent');await s.ready;if(s.frameStats().ready!==true)throw Error('Street ready without published factory');}),600000,'enabled street factory');
    }
    record.phase='ready';save();
    return {page,context,record};
  }catch(e){record.error=String(e.stack||e);record.phase='failed';record.closed=true;save();await context.close();throw Object.assign(e,{session:record});}
}
async function endSession(g) {
  try {
    g.record.assetFetch=await withDeadline(g.page.evaluate(()=>{
      if(typeof __hp.assetFetchLog!=='function')return {missing:true,failed:[]};
      const last=new Map();for(const row of __hp.assetFetchLog())if(row?.url)last.set(row.url,row);
      return {entries:last.size,failed:[...last].filter(([,r])=>r.error).map(([u,r])=>({path:new URL(u,location.href).pathname,error:r.error}))};
    }),30000,'asset log');
  }catch(e){g.record.assetFetch={error:e.message};}
  await g.context.close();g.record.closed=true;
  const badPath=r=>/\.(m?js|glb)$/i.test(r.path)&&!String(r.error).includes('ERR_ABORTED');
  g.record.pass=!g.record.error&&g.record.pageerrors.length===0&&!g.record.httpErrors.some(badPath)&&
    !g.record.requestFailures.some(badPath)&&!g.record.assetFetch?.missing&&!g.record.assetFetch?.error&&g.record.assetFetch?.failed?.length===0;
  return {id:'session/'+g.record.id,pass:g.record.pass,reason:g.record.pass?'entered, no JS/GLB failures':'boot/pageerror/JS/GLB failure'};
}

async function offPose(g,spec,pose,index,out) {
  g.record.captureStartedAtMs??=Date.now();
  if(Date.now()-g.record.captureStartedAtMs>=600000) return {id:pose.id,pose:pose.id,profile:spec.profile,
    flag:spec.flag,role:spec.role,settled:false,unmeasured:true,
    reason:'OFF capture session wall deadline 600000 ms; original pose retained, no identity certificate'};
  let settle;
  if(pose.kind==='standard')settle=await standardView(g.page,pose.view,pose.index,{parity:true});
  else settle=await g.page.evaluate(async({pose,index})=>{
    const h=__hp;__goldenClock.beginShot(60000+index*10000);
    h.golden.load({schema:'hp-golden-scenes/1',scenes:[pose.source]});
    const applied=await h.golden.apply(pose.scene,pose.cond,pose.cam),settle=await h.golden.settle();
    return {...settle,applied};
  },{pose,index});
  const programs=await parityProgramSources(g.page);
  for(const p of programs.rawPrograms??programs.programs){const file=path.join(out,'programs',p.sha256+'.json.gz');if(!fs.existsSync(file))compressed(file,p);}
  const state=await g.page.evaluate(identityStateInPage),full=state.canonicalState;delete state.canonicalState;
  if(index===0)compressed(path.join(out,'off',spec.id,'canonical-first.json.gz'),full);
  const file=path.join(out,'off',spec.id,safe(pose.id)+'.png');fs.mkdirSync(path.dirname(file),{recursive:true});
  await canvasScreenshot(g.page,file);
  const pixels=decodePng(file),stats=pixelStats(pixels);
  const applied=settle.applied?.applied,condition=pose.kind==='standard'?{time:pose.view.time??.55,weather:'clear',date:'2026-10-04'}:pose.conditions;
  const sourceIssues=[];
  if(pose.kind!=='standard') {
    if(!same(applied?.condition,pose.conditions))sourceIssues.push('source condition mismatch');
    const wanted={eye:pose.pose.eye,target:pose.pose.target,fov:pose.pose.fov,aspect:spec.viewport.width/spec.viewport.height};
    if(!same(applied?.camera,wanted))sourceIssues.push('source camera/phone override mismatch');
  }else if(!same(settle.standardCamera?.projection,state.camera.projection)||!same(settle.standardCamera?.matrix,state.camera.matrix))sourceIssues.push('source standard projection mismatch');
  return {id:pose.id,pose:pose.id,profile:spec.profile,flag:spec.flag,role:spec.role,viewport:spec.viewport,hidePolicy:'golden_hook source dynamics hidden; HUD hidden',
    condition,settled:settle.settled===true&&sourceIssues.length===0,...state,
    programSources:(programs.rawPrograms??programs.programs).map(p=>p.sha256).sort(),programAudit:programs.audit,
    sourceIssues,settle,image:{file:path.relative(out,file),sha256:hashFile(file),stats,retained:true},
    pixelsMeta:{width:pixels.width,height:pixels.height,rgbaSha256:hash(pixels.data)},blank:stats.std<4||stats.colors<16};
}

function screenshotClockInitInPage({virtualSource,seed}) {
  const h=__hp;
  window.__xb10NativeClock={now:performance.now.bind(performance),date:Date.now.bind(Date),raf:requestAnimationFrame.bind(window),
    cancel:cancelAnimationFrame.bind(window),parityActive:true,clockFrozen:false,clocks:new Set(),clockPatches:[]};
  (0,eval)('('+virtualSource+')')({seed});
  for(const type of ['Timer','Clock']){
    const proto=h.THREE[type]?.prototype;if(!proto)continue;
    __xb10NativeClock.clockPatches.push({proto,getDelta:proto.getDelta});
    proto.getDelta=function(){__xb10NativeClock.clocks.add(this);return 0;};
  }
  __xb10NativeClock.clockFrozen=true;
}

async function streetStateInPage({cell,sample}) {
  const h=__hp,s=h.gfx?.street;
  if(!s||s.frameStats().ready!==true)throw Error('Actual street factory is not ready');
  const {DRESSING_LIMITS,dressingCosts,validateDressingCaps}=await import('/js/gfx/street/cull.js');
  const {STREET_RULES}=await import('/js/gfx/street/street_data.js');
  const {WIRE_RADIUS}=await import('/js/gfx/street/wires.js');
  const camera=h._aerialCam||h.camera,shadowPasses=[];
  h.scene.traverse(o=>{if(o.isLight&&o.castShadow&&h.renderer.shadowMap.enabled)shadowPasses.push(o.isPointLight?6:1);});
  const shadows=shadowPasses.reduce((a,b)=>a+b,0),plan=s.plan;
  s.visualOwner.update(camera,{night:h.dayNight.night,shadowPasses:shadows,worldSample:sample});
  const frame=s.visualOwner.frameStats(),cost=dressingCosts(plan,{camera,shadowPasses:shadows,worldSample:sample,costModel:{measure:()=>frame}});
  const capValues=Object.fromEntries(validateDressingCaps(plan)),caps=STREET_RULES.caps.instances[plan.profile];
  const capRows=Object.entries(capValues).map(([key,actual])=>{const [cx,cz,bucket]=key.split('|')[0].split(':');return {key,actual,limit:caps[key.split('|')[1]],cell:cx+':'+cz,bucket};});
  const visible=cost.visible??{},all=[...plan.items,...plan.facades,...plan.seats];
  const frustum=new h.THREE.Frustum().setFromProjectionMatrix(new h.THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const byId=new Map(plan.bikes.map(b=>[b.id,b])),bikeIds=new Set(),wireBatches=new Set();
  const visibleObject=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
  h.scene.traverse(o=>{
    if(!visibleObject(o))return;
    if(o.name.startsWith('gfx_street_wire_'))wireBatches.add(o.name);
    if(!o.userData.parkedRanges)return;
    const g=o.geometry,index=g.index,position=g.attributes.position,start=g.drawRange.start,end=Math.min(index?.count??position.count,start+g.drawRange.count),submitted=new Set();
    for(let i=start;i<end;i++)submitted.add(index?index.getX(i):i);
    for(const r of o.userData.parkedRanges){
      const box=new h.THREE.Box3(),v=new h.THREE.Vector3();
      for(let i=r.vertexOffset;i<r.vertexOffset+r.vertexCount;i++)if(submitted.has(i))box.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld));
      if(box.isEmpty()||!frustum.intersectsBox(box))continue;
      if(r.kind==='card'){for(const b of plan.bikeRows.find(b=>b.id===r.id)?.members??[])bikeIds.add(typeof b==='string'?b:b.id);}
      else if(byId.has(r.id))bikeIds.add(r.id);
    }
  });
  const wireVisible=w=>{
    if(!wireBatches.has('gfx_street_wire_'+w.cell.replace(':','_')))return false;
    for(let i=0;i+5<w.pts.length;i+=3){
      const a=new h.THREE.Vector3(...w.pts.slice(i,i+3)),b=new h.THREE.Vector3(...w.pts.slice(i+3,i+6));
      const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((camera.position.x-a.x)*dx+(camera.position.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      if(!camera.isOrthographicCamera&&Math.hypot(a.x+t*dx-camera.position.x,a.z+t*dz-camera.position.z)>WIRE_RADIUS[plan.profile][1])continue;
      let lo=0,hi=1;
      for(const plane of frustum.planes){const da=plane.distanceToPoint(a),db=plane.distanceToPoint(b);if(da<0&&db<0){hi=-1;break;}if(da<0)lo=Math.max(lo,da/(da-db));else if(db<0)hi=Math.min(hi,da/(da-db));}
      if(lo<=hi)return true;
    }
    return false;
  };
  const unique=rows=>[...new Map(rows.map(r=>[r.id,r])).values()];
  const categories={
    wires:{planned:plan.wires.length,rendered:plan.wires.filter(wireVisible).length},
    signs:{rows:plan.signs},awnings:{rows:all.filter(r=>r.kind==='awning')},
    umbrellas:{rows:all.filter(r=>r.kind==='umbrella'||r.item?.endsWith('_umb'))},
    stalls:{rows:all.filter(r=>r.kind==='stall'||r.item?.startsWith('stall_table'))},
    quan:{rows:plan.seats.filter(r=>!r.closed)},
    parkedRows:{planned:plan.bikeRows.length,rendered:plan.bikeRows.filter(r=>r.members?.some(id=>bikeIds.has(typeof id==='string'?id:id.id))).length},
    upperClutter:{rows:all.filter(r=>r.kind==='facade_clutter')},decals:{rows:plan.decals},
    frenchAwnings:{rows:all.filter(r=>r.kind==='awning'&&plan.input.bays.find(b=>b.id===r.bayId)?.family==='french_shophouse')},
  };
  const required=cell.scene==='C2'?['wires','signs','awnings','parkedRows','quan']:cell.scene==='C3'?['umbrellas','stalls']:
    cell.scene==='C5'?['frenchAwnings']:cell.scene==='C8'?['upperClutter']:[];
  const buckets={quan:'quan_items',upperClutter:'facade_clutter',frenchAwnings:'awnings',parkedRows:'bikes_mid'};
  const visibility=[];
  for(const [category,value]of Object.entries(categories)) {
    const rows=unique(value.rows??[]),planned=value.planned??rows.length,rendered=value.rendered??rows.filter(r=>visible[r.id]!==undefined).length;
    const cap=caps[buckets[category]??category];let policy=null,policyDisabled=0;
    const omitted=(plan.capReasons??[]).filter(r=>r.profile===plan.profile).flatMap(r=>r.failures??[])
      .filter(r=>r.bucket===(buckets[category]??category)&&r.cap===0).reduce((n,r)=>n+r.count,0);
    if(cap===0){policyDisabled=omitted;policy={kind:'zero-cap',source:'content/gfx/street_rules.json#caps/instances/'+plan.profile+'/'+(buckets[category]??category),reason:'literal authored cap 0'};}
    if(category==='decals'&&plan.profile==='T1'){policyDisabled=planned;policy={kind:'T1-decal',source:'js/gfx/materials/decal.js',reason:'T1 ground decals excluded by XB3'};}
    if(category==='quan'&&!policy&&plan.seats.some(r=>r.closed)){
      policyDisabled=plan.seats.filter(r=>r.closed).length;
      policy={kind:'closed',source:'js/gfx/street/stalls.js#quanGroups + content/gfx/street_rules.json#hours',reason:'authored hour curve closed: stools_stack'};
    }
    const eligible=category==='decals'&&plan.profile==='T1'?0:planned;
    visibility.push({profile:plan.profile,category,required:required.includes(category),planned:eligible+policyDisabled,eligible,rendered,policyDisabled,cap:typeof cap==='number'?cap:null,policy,
      authoredClosed:category==='quan'?all.filter(r=>r.item==='stools_stack').length:0});
  }
  return {sourceCell:cell.id,limits:DRESSING_LIMITS[plan.profile],frame:cost,capRows,visibility,
    passCounts:plan.passCounts,passIds:plan.passIds,legacyCoverage:s.frameStats().legacyCoverage,coverage:s.coverage(),
    rejections:plan.rejectionCounts,capReasons:plan.capReasons,diagnostics:plan.decisionDiagnostics,
    plan,shadowPasses:shadows,resources:frame.resources??null,
    visibilityMethod:'factory frustum/LOD IDs; parked submitted indices + transformed bounds; submitted wire batches + source segments/frustum/radius; occlusion is not inferred'};
}

function countVerdict(profile,measurement,street,baselinePrograms,pinProblems) {
  // The caller supplies the unique-source count for older QA records. A raw
  // linked-program baseline is mandatory; never infer it from a SHA set.
  baselinePrograms=street.programBaseline?.rawProgramCount??null;
  const sample={...measurement.w,programsBase:baselinePrograms},budget=evaluate(profile,sample),required=['callsTotal','trisTotal','gpuMemMiB','gfx2TexMiB','programsOverBase',...(BUDGET[profile].callsMain===null?[]:['callsMain'])];
  const rows=required.map(key=>{const r=budget.rows.find(r=>r.key===key);return {id:'world.'+key,pass:typeof r?.ok==='boolean'&&r.ok,actual:r?.value??null,limit:r?.limit??null};});
  const f=street.frame,l=street.limits;
  rows.push({id:'requested-profile',pass:measurement.profile===profile&&f.profile===profile,
    actual:{window:measurement.profile??null,street:f.profile??null},requested:profile});
  for(const [id,value,limit]of [['session2.calls',f.calls,l.calls],['street.calls',f.street?.calls,l.callsStreetTotal],
    ['session2.submittedTriangles',f.submittedTriangles,l.triangles],['street.submittedTriangles',f.street?.submittedTriangles,l.trianglesStreetTotal]])
    if(limit!==null)rows.push({id,actual:value??null,limit,pass:nonnegative(value)&&value<=limit});
  for(const cell of f.cells??[])for(const [field,limit]of [['kitCalls',13],['bikeCalls',2],['decalCalls',1]])
    rows.push({id:'batch/'+cell.cell+'/'+field,actual:cell[field]??null,limit,pass:nonnegative(cell[field])&&cell[field]<=limit});
  for(const r of street.capRows)if(typeof r.limit==='number')rows.push({id:'cap/'+r.key,actual:r.actual,limit:r.limit,pass:nonnegative(r.actual)&&r.actual<=r.limit});
  rows.push({id:'count-window',pass:measurement.completed>=8&&measurement.w.n>0&&pinProblems.length===0,reason:pinProblems.join('; ')});
  const actualStreet=measurement.w.subsystems?.street;
  rows.push({id:'actual-street-draw-window',actual:actualStreet??null,
    pass:nonnegative(actualStreet?.callsMain)&&nonnegative(actualStreet?.trisMain)&&(f.street?.calls===0||actualStreet.callsMain>0)});
  rows.push({id:'world-allocation-accounting',actual:measurement.memoryAudit??null,
    pass:['texMiB','geoMiB','rtMiB'].every(k=>nonnegative(sample[k]))&&measurement.bytes?.unknownTextures===0&&
      measurement.memoryAudit?.unknownTextureCountMatches===true&&measurement.memoryAudit.unknownTextureIds?.length===0,
    reason:'CPU allocation accounting only; physical VRAM remains deferred to Gate B'});
  rows.push({id:'actual-street-complete',pass:f.ready===true&&f.complete===true&&Array.isArray(f.cells)&&f.cells.length>0&&street.resources?.fits===true});
  for(const pass of [1,2,3,4,5,6,7,8])for(const field of ['calls','submittedTriangles','shadowCalls','shadowSubmittedTriangles'])
    rows.push({id:'pass/'+pass+'/'+field,pass:nonnegative(f.perPass?.[pass]?.[field]),actual:f.perPass?.[pass]?.[field]??null});
  return {rows,world:budget,pass:foldVerdicts(rows).pass,sourceDynamics:measurement.w.n>0};
}

async function glyphEvidence(browser,server,out) {
  const retained=browser.__xb5bGlyphEvidence;
  if(retained?.record?.captureRevision===2) {
    if(retained.out!==out||retained.port!==server.port)throw Error('Glyph evidence browser/output provenance mismatch');
    return retained.record;
  }
  if(retained)json(path.join(out,'glyphs','previous-attempt-'+(retained.record.captureRevision??1)+'.json'),retained.record);
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
  const record={schema:'hp.gfx.street.glyph-evidence/1',captureRevision:2,id:'glyphs',pass:false,types:[],frames:[],glyphs:[],errors:[],scope:'final atlas factory, real Canvas2D/FontFace and WebGL upload; separate from world visibility'};
  try {
    const page=await context.newPage();page.setDefaultTimeout(180000);page.on('pageerror',e=>record.errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.port}/__xb5b_lettering`,{waitUntil:'domcontentloaded'});
    const captured=await page.evaluate(async()=>{
      const THREE=await import('three'),{createStreetSignAtlas}=await import('/js/gfx/street/sign_atlas.js'),
        {STREET_SIGN_SYSTEM:S}=await import('/js/gfx/street/street_data.js');
      const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('scene'),antialias:false});
      const atlas=createStreetSignAtlas({profile:'T3',renderer}),types=[],frames=[],samples=[],diagnostics=[];
      let proof=null;
      const raster=(canvas,x=0,y=0,w=canvas.width,h=canvas.height)=>{
        const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(canvas,x,y,w,h,0,0,w,h);
        return c.toDataURL('image/png').split(',')[1];
      };
      try {
        await atlas.fontsReady;await document.fonts.ready;
        const requests=Object.entries(S.shop_types).filter(([,shop])=>shop.words.length).map(([type,shop],i)=>({type,frame:Object.keys(shop.frames)[i%Object.keys(shop.frames).length]}));
        const unmappedFrames=[];
        for(const frame of Object.keys(S.frames))if(!requests.some(r=>r.frame===frame)){
          const match=Object.entries(S.shop_types).find(([,shop])=>shop.words.length&&shop.frames[frame]>0);
          if(match)requests.push({type:match[0],frame});
          else {unmappedFrames.push(frame);requests.push({type:'cua_hang',frame,benchOnly:true,
            reason:'Factory layout exemplar with an authored generic word; no production shop/frame weight join and no world coverage claim'});}
        }
        for(const [i,{type,frame,benchOnly=false,reason=null}]of requests.entries()) {
          const shop=S.shop_types[type],f=S.frames[frame],id='atlas-proof/'+i+'/'+type;
          const midpoint=value=>Array.isArray(value)?(value[0]+value[1])/2:value;
          const width=typeof f.w_m==='number'||Array.isArray(f.w_m)?midpoint(f.w_m):
            3-midpoint(JSON.parse(f.w_m.match(/\[[\d.,]+\]/)[0]))*(f.w_m.includes('2×')?2:1);
          const size=[width,midpoint(f.h_m)];
          const descriptor={id,bayId:id,groupId:id,cell:'0:0',shopType:type,frame,palette:Object.keys(shop.pal)[0],substrate:f.substrate[0],age:.2,
            words:{primary:shop.words[0],secondary:null},blade:frame==='blade',size,pose:{x:0,y:3,z:0,yaw:0},lit:false};
          let lease;
          try {
            lease=atlas.request(descriptor);const entry=await lease.ready;
            const crop=raster(entry.texture.image,entry.rect.x,entry.rect.y,entry.rect.w,entry.rect.h);
            samples.push({descriptor,layout:entry.layout,rect:entry.rect,page:entry.page,kind:entry.kind,uploaded:true,crop,benchOnly,reason});
            if(!types.includes(type))types.push(type);if(!frames.includes(frame))frames.push(frame);
          }catch(error){samples.push({descriptor,uploaded:false,error:String(error),benchOnly,reason});}
          finally{lease?.release();}
        }
        for(const [type,shop]of Object.entries(S.shop_types))if(!shop.words.length) {
          types.push(type);samples.push({shopType:type,planned:0,rendered:0,policyDisabled:1,reason:shop.note,source:'content/gfx/sign_system.json#shop_types/'+type});
        }
        for(const [style,font]of Object.entries(S.lettering.fonts)) {
          const canvas=document.createElement('canvas');let layout=null,factoryError=null;
          canvas.width=512;canvas.height=128;const g=canvas.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,512,128);g.fillStyle='#000';g.strokeStyle='#000';
          const rawBrowserBounds=[];g.font=`${font.weight} 64px "${font.family}"`;
          for(const text of 'ỂỘỖỮ'){const m=g.measureText(text);rawBrowserBounds.push({text,fontSize:64,
            advance:m.width,left:m.actualBoundingBoxLeft,right:m.actualBoundingBoxRight,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent});}
          try{layout=atlas.inspectGlyphs('ỂỘỖỮ',{style,width:512,height:128});}catch(error){factoryError=String(error);}
          // Diagnostic raster follows the measured factory glyph transforms;
          // it never introduces an unauthored word into a sign descriptor.
          for(const glyph of layout?.glyphs??[]){g.save();g.font=`${font.weight} ${glyph.fontSize}px "${font.family}"`;g.textBaseline='alphabetic';g.textAlign='left';
            g.translate(glyph.x,glyph.y);g.scale(glyph.canvasScaleX,1);g.rotate(glyph.rotation);g.scale(glyph.jitterScale,glyph.jitterScale);
            g.lineWidth=glyph.bleed*2;if(glyph.bleed)g.strokeText(glyph.text,0,0);g.fillText(glyph.text,0,0);g.restore();}
          if(!layout){g.font=`${font.weight} 64px "${font.family}"`;g.textBaseline='alphabetic';for(const [i,text]of [...'ỂỘỖỮ'].entries())g.fillText(text,32+i*115,96);}
          diagnostics.push({style,font,layout,factoryError,rawBrowserBounds,
            rasterSource:layout?'factory measured transforms':'browser metrics diagnostic only; factory rejected this sample',
            fontReady:document.fonts.check(`${font.weight} 32px "${font.family}"`),crop:raster(canvas)});
        }
        proof={types,frames,samples,diagnostics,unmappedFrames,testedTypes:Object.keys(S.shop_types),testedFrames:Object.keys(S.frames),
          sizeSource:'authored frame numeric midpoints; bay-derived widths use a source 3m bay and midpoint insets',
          stats:atlas.frameStats(),fontSynthesis:'Be Vietnam Pro 800 synthesized from bundled 700'};
        return proof;
      }finally{atlas.dispose();if(proof)proof.afterDispose=atlas.frameStats();renderer.dispose();}
    });
    const dir=path.join(out,'glyphs');fs.mkdirSync(dir,{recursive:true});
    for(const [i,row]of captured.samples.entries())if(row.crop){
      const file='type_'+String(i).padStart(2,'0')+'_'+row.descriptor.shopType+'_'+row.descriptor.frame+'.png';
      fs.writeFileSync(path.join(dir,file),Buffer.from(row.crop,'base64'));delete row.crop;
      row.image={file:'glyphs/'+file,sha256:hashFile(path.join(dir,file)),stats:pixelStats(path.join(dir,file))};
    }
    for(const row of captured.diagnostics){
      const file='marks_'+row.style+'.png';fs.writeFileSync(path.join(dir,file),Buffer.from(row.crop,'base64'));delete row.crop;
      row.image={file:'glyphs/'+file,sha256:hashFile(path.join(dir,file))};
    }
    Object.assign(record,captured);
    record.glyphs=captured.diagnostics;
    const bounded=layout=>layout?.glyphs?.length>0&&layout.glyphs.every(g=>[g.left,g.right,g.ascent,g.descent,...g.bounds].every(finite)&&g.scaleX>=.88&&
      g.bounds[0]>=0&&g.bounds[1]>=0&&g.bounds[2]<=layout.width&&g.bounds[3]<=layout.height);
    record.pass=record.types.length===52&&new Set(record.types).size===52&&record.frames.length===9&&record.errors.length===0&&
      captured.samples.filter(r=>r.descriptor).every(r=>r.uploaded&&bounded(r.layout)&&r.image.stats.std>=4)&&
      captured.diagnostics.length===4&&captured.diagnostics.every(r=>r.fontReady&&bounded(r.layout)&&r.layout.glyphs.map(g=>g.text).join('')==='ỂỘỖỮ');
  }catch(e){record.errors.push(String(e.stack||e));}
  finally{await context.close();}
  json(path.join(out,'glyphs','glyph-bounds.json'),record);
  browser.__xb5bGlyphEvidence={out,port:server.port,record};return record;
}

async function onScreenshot(g,spec,pose,index,out) {
  const {restoreParityClockInPage}=await import('./xb10_probe.mjs');
  await g.page.evaluate(()=>{window.__xb10CellRelease?.();__hp.gfx.stats.stop();});
  await g.page.evaluate(screenshotClockInitInPage,{seed:SCENES.boot.seed,virtualSource:virtualClockInit.toString()});
  try {
    const settled=await g.page.evaluate(async({pose,index})=>{
      const {install}=await import('/js/gfx/golden_hook.js');install();__goldenClock.beginShot(60000+index*10000);
      __hp.golden.load({schema:'hp-golden-scenes/1',scenes:[pose.source]});await __hp.golden.apply(pose.scene,pose.cond,pose.cam);return __hp.golden.settle();
    },{pose,index});
    const file=path.join(out,'on',spec.profile,safe(pose.id)+'.png');fs.mkdirSync(path.dirname(file),{recursive:true});await canvasScreenshot(g.page,file);
    return {settled:settled.settled===true,file:path.relative(out,file),sha256:hashFile(file),stats:pixelStats(file)};
  }finally{
    await g.page.evaluate(restoreParityClockInPage);
    await configureSession(g.page,{profile:spec.profile,software:true});
  }
}

async function warmDrive(g,spec) {
  const programs=[];
  // Use the existing runProbe land-vehicle drive, after every authored path.
  // Golden measurements are finished; normal vehicle controls own this camera.
  const baseline=await parityProgramSources(g.page),before=(baseline.rawPrograms??baseline.programs).map(p=>p.sha256).sort();
  const beforeCount=baseline.audit.rawProgramCount,beforeLinks=await g.page.evaluate(()=>window.__xb5bProgramLinks);
  await g.page.evaluate(()=>{
    if(window.__goldenClock||__hp.golden||__hp.perfStatic)throw Error('Warm drive requires native dynamics');
    window.__xb10CellRelease?.();__hp.aerialOff();const v=__hp.vehicles.find(v=>v.land);
    if(!v)throw Error('No existing land vehicle for warm drive');
    __hp.teleport(v.pos.x,v.pos.z,0,.25,12);__hp.mount(v);
    if(!__hp.pState.mounted)throw Error('Existing runProbe drive mount rejected');
    window.__xb5bDriveFrames=0;window.__xb5bDriveOff=__hp.hooks.on('rendered',()=>window.__xb5bDriveFrames++);
  });
  const initialPosition=await g.page.evaluate(()=>__hp.pState.pos.toArray());
  const started=Date.now();let final=null;
  try {
    await g.page.keyboard.down('ArrowUp');
    do {
      await g.page.waitForTimeout(Math.max(1,Math.min(5000,60000-(Date.now()-started))));
      const linked=await parityProgramSources(g.page),set=(linked.rawPrograms??linked.programs).map(p=>p.sha256).sort();
      const state=await g.page.evaluate(()=>({position:__hp.pState.pos.toArray(),mounted:!!__hp.pState.mounted,
        frames:window.__xb5bDriveFrames,imageClock:!!window.__goldenClock,perfStatic:!!__hp.perfStatic,links:window.__xb5bProgramLinks}));
      programs.push({elapsedMs:Date.now()-started,count:linked.audit.rawProgramCount,sourceCount:set.length,set,
        added:set.filter(s=>!before.includes(s)),...state});
    }while(Date.now()-started<60000);
  }finally {
    await g.page.keyboard.up('ArrowUp');
    final=await g.page.evaluate(()=>{window.__xb5bDriveOff?.();return {frames:window.__xb5bDriveFrames,position:__hp.pState.pos.toArray()};});
  }
  const durationMs=Date.now()-started;
  let drivenMetres=0,previousPosition=initialPosition;
  for(const position of [...programs.map(r=>r.position),final.position]) {
    drivenMetres+=Math.hypot(position[0]-previousPosition[0],position[2]-previousPosition[2]);previousPosition=position;
  }
  return {id:'warm/'+spec.profile,pass:durationMs>=60000&&final.frames>0&&programs.length>0&&drivenMetres>0&&nonnegative(beforeCount)&&nonnegative(beforeLinks)&&
    programs.every(r=>r.added.length===0&&r.count<=beforeCount&&r.links===beforeLinks&&!r.imageClock&&!r.perfStatic&&r.mounted),durationMs,initialPosition,drivenMetres,before,beforeCount,beforeLinks,programs,final,
    warmedPaths:spec.poses.map(p=>p.id),reason:'60s existing land-vehicle scripted drive with native clocks after all 48 paths; zero program growth required'};
}

/** Callable entry. The pristine base is verified before browser allocation.
 * Output is incremental, including failure rows for every unmeasured pose.
 */
export async function runStreetAcceptance(options={}) {
  const root=path.resolve(options.root??ROOT),base=path.resolve(options.base??''),out=path.resolve(options.out??'/work/evidence/xb5b/acceptance');
  if(!options.base||base===root)throw Error('A separate pristine dispatch base is required');
  const pristine=verifyPristine(base,root);
  if(process.env.HPW_QA_EXTRA)throw Error('Inherited HPW_QA_EXTRA would alter source conditions');
  fs.mkdirSync(out,{recursive:true});
  const plan=acceptancePlan(),started=Date.now(),result={schema:'hp.gfx.street.acceptance/1',pass:false,software:true,art:'lite',
    base:pristine.commit,startedAt:new Date().toISOString(),plan,sessions:[],off:[],on:[],identity:[],gates:[],profiles:[],
    glyphs:{pass:false,reason:'unmeasured'},browserProcesses:0,closed:false,fatal:null};
  compressed(path.join(out,'base-manifest.json.gz'),pristine);
  const runtimeFiles=pristine.files.map(r=>r.path).filter(p=>/^(js\/|lib\/|content\/gfx\/|css\/ui3\/fonts\.css$|tools\/qa\/gfx\/|tools\/diag\.mjs$|tools\/qa\/views_std\.json$|index\.html$)/.test(p));
  const before=sourcePins(root,runtimeFiles.filter(f=>!f.endsWith('xb5b_accept.mjs'))),inputDir=options.inputs??'/work/attach/XB5b-in';
  const inputs=Object.fromEntries(['COMMON.md','XD3_SPEC.md','FACTS.json','CONTRACTS.json','FINAL_ACCEPTANCE.md','SHA256SUMS','check.mjs'].map(f=>[f,hashFile(path.join(inputDir,f))]));
  result.hashes={base:pristine.commit,baseManifest:pristine.manifestSha256,input:inputs,source:before,plan:hash(canonical(plan)),evidence:{}};
  json(path.join(out,'plan.json'),plan);json(path.join(out,'source-pins.json'),before);
  let phase='world-budget',active='',stopping=false,serverBase,serverFinal,browserServer,browser;
  const save=()=>{json(path.join(out,'progress.json'),{phase,active,elapsedS:(Date.now()-started)/1000,sessions:result.sessions.length,off:result.off.length,on:result.on.length,identity:result.identity.length,browserProcesses:result.browserProcesses});json(path.join(out,'summary.json'),result);};
  const heartbeat=setInterval(()=>{save();console.log('XB5B_PROGRESS '+JSON.stringify({phase,active,off:result.off.length,on:result.on.length,elapsedS:Math.round((Date.now()-started)/1000)}));},30000);
  const watchdog=setTimeout(()=>{stopping=true;result.fatal='internal 14100s acceptance deadline';save();browserServer?.close().catch(()=>{});},14100000);
  const records=new Map(),key=(spec,id)=>[spec.profile,spec.flag??'absent',id].join('|'),keyRole=(role,spec,id)=>role+'|'+key(spec,id);
  try {
    const budget=await worldBudget(root,out);result.worldBudget={...budget.record,data:budget.data};result.gates.push(budget.gate);save();
    serverBase=await serveTree(base,root);serverFinal=await serveTree(root,root);
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browserServer=await chromium.launchServer({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,
      args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking',
        '--disable-component-update','--no-first-run','--disable-sync','--mute-audio','--disable-background-timer-throttling',
        '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--renderer-process-limit=1']});
    browser=await chromium.connect(browserServer.wsEndpoint());result.browserProcesses=1;result.chromium=browser.version();
    json(path.join(out,'browser-process.json'),{browserProcesses:1,pid:browserServer.process().pid,chromium:result.chromium,sequentialContexts:true,software:true});
    phase='diag';save();result.gates.push(await borrowedDiag(root,out,browserServer.wsEndpoint(),serverFinal.port));save();
    phase='glyphs';active='final atlas';save();
    result.glyphs=await withDeadline(glyphEvidence(browser,serverFinal,out),900000,'glyph factory');
    // No nested launcher: runProbe's contract is imported/callable, and its
    // camera/GLSL helpers above borrow our page. runProbe itself owns a launcher.
    result.gates.push({id:'required-callables',pass:[runProbe,resolveCamera,conditionToHook].every(f=>typeof f==='function')});
    for(const spec of plan.off) {
      if(stopping)break;phase='OFF';active=spec.id;save();let g;
      try {
        g=await boot(browser,spec.role==='final'?serverFinal:serverBase,spec,{off:true,save});result.sessions.push(g.record);save();
        if(!result.flagPolicy) {
          result.flagPolicy=await g.page.evaluate(async()=>{const {streetEnabled}=await import('/js/gfx/street/flag.js');return ['', '?gfx2=0','?gfx2=unknown','?gfx2=street','?gfx2=1'].map(search=>({search,enabled:streetEnabled(search)}));});
          result.gates.push({id:'flag-default',pass:same(result.flagPolicy.map(r=>r.enabled),[false,false,false,true,true])});
        }
        for(const [index,pose]of spec.poses.entries()) {
          if(stopping)break;active=spec.id+'/'+pose.id;save();
          let row;
          try{row=await withDeadline(offPose(g,spec,pose,index,out),240000,'OFF pose');}
          catch(e){row={id:pose.id,pose:pose.id,profile:spec.profile,flag:spec.flag,role:spec.role,settled:false,error:String(e.stack||e)};}
          result.off.push(row);records.set(keyRole(spec.role,spec,pose.id),row);
          if(spec.role==='final') {
            const a=records.get(keyRole('base',spec,pose.id)),b=records.get(keyRole('base-repeat',spec,pose.id));
            const decoded=r=>r?.image?{...r,pixels:decodePng(path.join(out,r.image.file))}:r;
            const A=decoded(a),B=decoded(b),C=decoded(row),verdict=excessOverNoise(A,B,C);
            // Retain raw decoded deltas even if source/state validation rejected
            // the pair before noise subtraction. These do not grant an allowance.
            const delta=(x,y)=>{
              if(!x?.pixels||!y?.pixels||x.pixels.width!==y.pixels.width||x.pixels.height!==y.pixels.height)return null;
              let sum=0,max=0,changedChannels=0;
              for(let i=0;i<x.pixels.data.length;i++){const d=Math.abs(x.pixels.data[i]-y.pixels.data[i]);sum+=d;max=Math.max(max,d);changedChannels+=+(d>0);}
              return {sum,max,changedChannels};
            };
            verdict.rawDecoded=delta(A,C);verdict.baseRepeatDecoded=delta(A,B);
            result.identity.push({id:key(spec,pose.id),...verdict});
            const keep=/^C[23]\/(main|variant)\/walk$/.test(pose.id)||pose.id==='std/game_8';
            if(verdict.rawDecoded&&verdict.baseRepeatDecoded)for(const r of [a,b,row])if(r?.image&&!keep){fs.unlinkSync(path.join(out,r.image.file));r.image.retained=false;}
          }
          save();
        }
      }catch(e){const session=e.session??{id:spec.id,error:String(e),closed:true};result.sessions.push(session);result.gates.push({id:'session/'+spec.id,pass:false,reason:session.error});save();}
      finally{if(g){result.gates.push(await endSession(g));save();}}
    }
    result.gates.push({id:'OFF-coverage',pass:result.off.length===360&&result.off.every(r=>r.settled===true&&!r.blank)});
    result.gates.push({id:'OFF-identity',pass:result.identity.length===120&&result.identity.every(r=>r.pass===true)});
    for(const spec of plan.on) {
      if(stopping)break;phase='ON';active=spec.id;save();let g,allMeasured=true;
      try {
        g=await boot(browser,serverFinal,spec,{save});result.sessions.push(g.record);save();
        for(const [index,cell]of spec.poses.entries()) {
          if(stopping)break;active=spec.profile+'/'+cell.id;save();let row;
          try {
            await applyGoldenCell(g.page,cell);
            const measurement=await collectWindow(g.page,{frames:8,deadlineMs:180000}),pins=await readPins(g.page),problems=pinIssues(pins,cell);
            const street=await g.page.evaluate(streetStateInPage,{cell,sample:measurement.w});
            const planHash=hash(canonical(street.plan));if(index===0)compressed(path.join(out,'on',spec.profile,'plan.json.gz'),street.plan);delete street.plan;
            const off=records.get(keyRole('final',{profile:spec.profile,flag:null},cell.id)),baselinePrograms=off?.programAudit?.rawProgramCount??null;
            street.programBaseline={rawProgramCount:baselinePrograms,uniqueSourceCount:off?.programSources?.length??null};
            const verdict=countVerdict(spec.profile,measurement,street,baselinePrograms,problems),visibility=street.visibility.map(visibilityPolicy);
            const image=await onScreenshot(g,spec,cell,index,out);
            row={id:cell.id,profile:spec.profile,pass:verdict.pass&&visibility.every(r=>r.pass)&&image.settled,pins,planHash,measurement,street,verdict,visibility,image,
              programBaseline:{value:baselinePrograms,source:off?'same-profile absent OFF source-pose':'unavailable in prescribed OFF matrix; not inferred from another profile'}};
          }catch(e){row={id:cell.id,profile:spec.profile,pass:false,error:String(e.stack||e)};allMeasured=false;}
          result.on.push(row);save();
        }
        const warm=allMeasured&&result.on.filter(r=>r.profile===spec.profile).length===48?await warmDrive(g,spec):{id:'warm/'+spec.profile,pass:false,reason:'all paths not measured/warmed'};
        result.gates.push(warm);json(path.join(out,'on',spec.profile,'warm-drive.json'),warm);
      }catch(e){const session=e.session??{id:spec.id,error:String(e),closed:true};result.sessions.push(session);
        for(const cell of spec.poses)result.on.push({id:cell.id,profile:spec.profile,pass:false,unmeasured:true,reason:'enabled world/factory readiness failed',error:session.error});
        result.gates.push({id:'session/'+spec.id,pass:false,reason:session.error},{id:'warm/'+spec.profile,pass:false,reason:'no ready world; no warm/drive certificate'});save();
      }finally{if(g){result.gates.push(await endSession(g));save();}}
    }
    result.gates.push({id:'ON-coverage',pass:result.on.length===240&&result.on.every(r=>r.pass===true)});
    phase='glyphs';active='final atlas';save();
    if(!stopping)result.glyphs=await withDeadline(glyphEvidence(browser,serverFinal,out),900000,'glyph factory');
    result.gates.push({id:'glyphs',pass:result.glyphs.pass===true});
  }catch(e){result.fatal=String(e.stack||e);result.gates.push({id:'fatal',pass:false,reason:result.fatal});}
  finally {
    phase='cleanup';active='';save();
    if(browser)await browser.close().catch(e=>{result.cleanupError=String(e);});
    if(browserServer)await browserServer.close().catch(e=>{result.cleanupError=String(e);});
    for(const [name,server]of [['base',serverBase],['final',serverFinal]])if(server){result[name+'Server']={fallback:server.fallback,missing:server.missing};await server.close();}
    result.closed=true;clearInterval(heartbeat);clearTimeout(watchdog);
  }
  result.gates.push({id:'single-browser',pass:result.browserProcesses===1&&result.closed&&!result.cleanupError});
  const after=sourcePins(root,Object.keys(before));result.gates.push({id:'immutable-runtime-source',pass:same(before,after)});
  const expected=requiredGateIds(plan);
  result.verdict=foldVerdicts(result.gates,expected);result.pass=result.verdict.pass;result.status=result.pass?'GO':'PARTIAL';
  for(const profile of PROFILES) {
    const rows=result.on.filter(r=>r.profile===profile),offline=result.worldBudget?.data?.cells?.filter(r=>r.profile===profile)??[];
    result.profiles.push({profile,expected:48,measured:rows.filter(r=>r.measurement).length,pass:rows.length===48&&rows.every(r=>r.pass),
      calls:rows.map(r=>({id:r.id,session2:r.street?.frame.calls??null,street:r.street?.frame.street?.calls??null,submitted:r.street?.frame.street?.submittedTriangles??null,shadow:r.street?.frame.street?.shadowSubmittedTriangles??null})),
      offlineRows:offline.length,limits:result.worldBudget?.data?.limits?.[profile]??null,
      passCounts:offline.reduce((out,r)=>{for(const [id,n]of Object.entries(r.passCounts??{}))out[id]=(out[id]??0)+(finite(n)?n:0);return out;},{})});
  }
  result.wallS=(Date.now()-started)/1000;phase='done';save();
  const files=[];
  const visit=dir=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())visit(file);else if(entry.isFile()&&!['handoff.json','evidence-manifest.json','progress.json'].includes(entry.name))files.push({file:path.relative(out,file),bytes:fs.statSync(file).size,sha256:hashFile(file)});}};
  visit(out);result.hashes.evidence={manifestSha256:hash(canonical(files)),files};json(path.join(out,'evidence-manifest.json'),result.hashes.evidence);
  const bytes=files.reduce((n,r)=>n+r.bytes,0);if(bytes>80*1048576){result.gates.push({id:'evidence-cap',pass:false,reason:bytes+' bytes >80MiB'});result.pass=false;result.status='PARTIAL';}
  const handoff=buildHandoff({gates:[...result.gates,...result.verdict.failures.filter(r=>!result.gates.some(g=>g.id===r.id)).map(r=>({...r,pass:false}))],hashes:result.hashes,
    worldBudget:result.worldBudget??{complete:false,ok:false},profiles:result.profiles,passCounts:Object.fromEntries(result.profiles.map(r=>[r.profile,r.passCounts])),
    coverage:result.on.map(r=>({profile:r.profile,id:r.id,legacy:r.street?.legacyCoverage??null,visibility:r.visibility??null})),
    rejections:result.on.map(r=>({profile:r.profile,id:r.id,rejections:r.street?.rejections??null,reason:r.reason??r.error??null})),
    glyphs:result.glyphs,identity:{pass:result.identity.length===120&&result.identity.every(r=>r.pass),expected:120,measured:result.identity.length,comparisons:result.identity}});
  json(path.join(out,'handoff.json'),handoff);return {...result,handoff};
}

async function main(argv) {
  const options={};for(let i=0;i<argv.length;i++){
    const key=argv[i];if(!['--base','--out'].includes(key)||!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Usage: xb5b_accept.mjs --base <pristine tree> --out <dir>');
    options[key.slice(2)]=argv[++i];
  }
  const result=await runStreetAcceptance(options);
  console.log('XB5B_ACCEPTANCE '+JSON.stringify({status:result.status,pass:result.pass,browserProcesses:result.browserProcesses,off:result.off.length,on:result.on.length,wallS:result.wallS}));
  if(!result.pass)process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
