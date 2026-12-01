// Pure hardware comparison. Calibration never takes a candidate measurement.
import {isDeepStrictEqual as same} from 'node:util';
import {buildAAEnvelope,compareAAEnvelope,rgbaMetrics} from './gbg3_envelope.mjs';

const stateKeys=['camera','dayNight','weather','trees','queues','clock','kits'];
const hash64=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const hashes=v=>record(v)&&Object.keys(v).length>0&&Object.values(v).every(hash64);
const auditId=r=>r?.browserAudit?.ownerPid+'|'+r?.browserAudit?.startedAt;
const sourceFiles=['js/main.js','js/world.js','js/citygen.js','js/npc4.js','js/gfx/kits/runtime.js','js/gfx/kits/worker.js','js/gfx/kits/cache.js','js/gfx/materials/kit_emit.js','js/gfx/materials/facade_card.js','js/gfx/kits/render_consts.js','content/gfx/material_residency.json'];
function validProtocol(p) {
 return p?.seed===314159&&same(p.viewport,[384,216])&&p.msaa===0&&p.stableFrames===6&&p.drawSettleFrames===6&&
  hashes(p.qaSources)&&['xb2ch_probe','xb2ch_inspect','golden'].every(n=>hash64(p.qaSources['tools/qa/gfx/'+n+'.mjs']))&&
  p.aa?.version==='GBG3-AA/1'&&hash64(p.aa.harness)&&p.aa.epoch===1791072000000&&p.aa.frames===8&&p.aa.dt===0&&p.aa.step===1/30;
}
function validSettings(s) {
 return Number.isFinite(s?.exposure)&&Number.isFinite(s.toneMapping)&&typeof s.colorSpace==='string'&&typeof s.ao==='boolean'&&
  s.targets?.length===5&&s.targets.every(t=>t&&t.w>0&&t.h>0&&Number.isFinite(t.type)&&t.samples===0&&typeof t.colorSpace==='string')&&
  s.passes?.length>=2&&s.passes.every(p=>typeof p.type==='string'&&['enabled','needsSwap','clear','renderToScreen'].every(k=>typeof p[k]==='boolean'));
}
export function hardwareCaptureIssues(report) {
 const issues=[],a=report?.browserAudit;
 if(report?.pass!==true||report.phase!=='complete')issues.push('capture failed/incomplete');
 if(typeof report?.renderer?.gpu!=='string'||!report.renderer.gpu.trim()||/software|swiftshader|llvmpipe|lavapipe|unknown|\bwarp\b|microsoft basic render/i.test(report.renderer.gpu))issues.push('real GPU required');
 if(a?.status!=='PASS'||a.launchAttempts!==1||a.blockedLaunchAttempts!==0||a.observedBrowserProcesses!==1||a.maxConcurrent!==1||a.allBrowsersClosed!==true||a.processIds?.length!==1||!a.processIds.every(n=>Number.isSafeInteger(n)&&n>0)||!Number.isFinite(Date.parse(a.finishedAt)))issues.push('capture audit failed');
 if(!Number.isSafeInteger(a?.ownerPid)||a.ownerPid<=0||!Number.isFinite(Date.parse(a?.startedAt))||Date.parse(a.finishedAt)<Date.parse(a.startedAt)||a.telemetryError)issues.push('independent audit identity missing/invalid');
 let defaultOff=false;try{defaultOff=report.kits===false&&!new URL(report.url).searchParams.has('gfx2');}catch{}
 if(!defaultOff)issues.push('default OFF required');
 if(!validProtocol(report?.protocol)||report.frames!==8||report.views?.length!==16)issues.push('complete fixed-final protocol required');
 const behavior=report?.behavior,shortHash=v=>typeof v==='string'&&/^[a-f0-9]{1,8}$/.test(v);
 if(!hashes(report?.sourceHashes)||!sourceFiles.every(f=>hash64(report.sourceHashes[f]))||!record(behavior?.data)||!Object.keys(behavior.data).length||!Object.values(behavior.data).every(shortHash)||!shortHash(behavior.samples)||!shortHash(behavior.frontEdges)||![1,3].includes(report?.tier)||report.renderer?.tier!==report.tier||report.settled!==true)issues.push('source/behavior/tier/settled evidence missing');
 for(const field of ['pageErrors','consoleErrors','missing','httpErrors','resourceFailures'])if(!Array.isArray(report?.[field])||report[field].length)issues.push(field+' failed/missing');
 if(!report?.assetFetch||report.assetFetch.failed?.length!==0)issues.push('asset fetch failed/missing');
 for(let offset=0;offset<16;offset++){
  const v=report?.views?.[offset],id='C'+(1+Math.floor(offset/2))+'_'+(offset%2?'night':'day');
  if(v?.id!==id){issues.push('missing/reordered '+id);continue;}
  const target=10000000+1000000*offset,phase=60200+10000*Math.floor(offset/2)+5000*(offset%2);
  const reset={ms:target,timestamp:target,held:true,stepMs:1000/30,visualPhase:phase,budget:0,rng:314159+offset};
  let end=target;for(let i=0;i<8;i++)end+=1000/30;
  if(!same(v.aa?.reset,reset)||v.aa?.rendered!==8||!same(v.aa?.after,{...reset,ms:end,timestamp:end,rng:v.aa?.after?.rng})||!Number.isInteger(v.aa?.after?.rng)||v.aa.after.rng<0||v.aa.after.rng>4294967295||!validSettings(v.aa?.settings))issues.push(id+': final state contract');
  if(!v.state||stateKeys.some(k=>!Object.hasOwn(v.state,k))||!same(v.state.clock,v.aa?.after))issues.push(id+': final state evidence missing/inconsistent');
  const s=v.state;
  if(!vector(s?.camera?.eye,3)||!vector(s.camera.matrix,16)||!vector(s.camera.projection,16)||!(s.camera.fov>0)||!Number.isFinite(s.dayNight?.t)||typeof s.weather?.state!=='string'||!Number.isFinite(s.weather.wetness)||!Number.isFinite(s.weather.renderedWetness)||!Number.isInteger(s.trees?.doy)||!vector(s.trees?.share,2)||!record(s.queues)||s.kits!==null||!hash64(v.sha256))issues.push(id+': state/image evidence missing');
  if(v.prepared?.ready!==true||v.drawSettle?.ready!==true||v.settle?.ready!==true||!(v.pixels?.std>=4)||v.samples?.length!==8||!v.samples.every(s=>s.steps===1&&['calls','triangles','frameMs'].every(k=>Number.isFinite(s[k])&&s[k]>=0)))issues.push(id+': preparation/samples');
 }
 return issues;
}

export function compareHardwareIdentity(bases,candidate,readImage) {
 if(!Array.isArray(bases)||bases.length<3)throw Error('At least three independent BASE runs required');
 const issues=[],reference=bases[0];
 if(typeof reference?.base!=='string'||!reference.base.trim())issues.push('pinned BASE origin required');
 if(new Set([...bases,candidate].map(auditId)).size!==bases.length+1)issues.push('independent BASE and candidate boot identities required');
 for(const [index,r]of [...bases,candidate].entries()){
  const label=index<bases.length?'base '+index:'candidate';
  issues.push(...hardwareCaptureIssues(r).map(s=>label+': '+s));
  for(const k of ['protocol','renderer','tier','frames','behavior'])if(!same(r?.[k],reference?.[k]))issues.push(label+': '+k+' differs');
  if(index<bases.length)for(const k of ['base','sourceHashes'])if(!same(r?.[k],reference?.[k]))issues.push(label+': BASE '+k+' differs');
  for(let offset=0;offset<16;offset++){
   const v=r?.views?.[offset],b=reference?.views?.[offset];
   for(const k of ['reset','after','rendered','settings'])if(!same(v?.aa?.[k],b?.aa?.[k]))issues.push(label+': '+b?.id+'/aa.'+k+' differs');
   for(const k of stateKeys)if(!same(v?.state?.[k],b?.state?.[k]))issues.push(label+': '+b?.id+'/state.'+k+' differs');
  }
 }
 if(issues.some(s=>!s.startsWith('candidate: ')))return {schema:'hp.gbg3.identity/1',comparisonMode:'real-gpu-aa-envelope',pass:false,issues,views:[]};
 const measure=(a,b)=>a.views.map((v,index)=>{
  const w=b.views[index],images=[readImage(a,v.id),readImage(b,v.id)];
  if(images.some(image=>image.width!==384||image.height!==216))throw Error('Capture image dimensions differ from pinned viewport');
  const metrics=rgbaMetrics(...images);
  for(const key of ['calls','triangles','frameMs'])metrics[key]=Math.max(...v.samples.map((s,i)=>Math.abs(s[key]-w.samples[i][key])));
  return {key:'T'+a.tier+'/'+v.id,metrics};
 });
 const calibration=buildAAEnvelope(bases,measure),candidateValid=hardwareCaptureIssues(candidate).length===0;
 const comparisons=candidateValid?bases.map(b=>compareAAEnvelope(calibration,measure(b,candidate))):[];
 const deterministicPass=issues.length===0;
 return {schema:'hp.gbg3.identity/1',comparisonMode:'real-gpu-aa-envelope',method:'all BASE pairs; every candidate/BASE pair <= per-pose/tier/metric envelope; no rounding or added tolerance',
  pass:deterministicPass&&comparisons.length===bases.length&&comparisons.every(r=>r.pass),deterministicPass,diagnosticOnly:!deterministicPass,issues,calibration,comparisons,
  views:calibration.rows.map((r,i)=>{const numericPass=comparisons.length===bases.length&&comparisons.every(c=>c.rows[i].pass);return {key:r.key,envelope:r.envelope,numericPass,pass:deterministicPass&&numericPass};})};
}
