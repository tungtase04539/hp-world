// Recompute only from recorded evidence. Missing evidence cannot open R1's gate.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {BUDGET,SHARES,PROFILES} from '../../js/gfx/budget.js';
import {cityxBudget} from '../../js/cityx_policy.js';
import {worstNeedCells} from './ring_regions.mjs';
import {atomicWrite} from './ring_lib/stream.mjs';

export const TIERMAP=Object.freeze({T3:3,T2:2,T2M:1,T1:1,T0:0});
export const BUDGET_MARKER='\n// XB8c1: offline measured ring admission; no runtime consumer before R1.\n';
const root=fileURLToPath(new URL('../../',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function p95(values){if(!Array.isArray(values)||!values.length||!values.every(valid))throw Error('missing/invalid measurement samples');const a=values.slice().sort((a,b)=>a-b);return a[Math.ceil(.95*a.length)-1];}
export function synchronizedP95(frames){
  if(!Array.isArray(frames)||!frames.length)throw Error('missing synchronized environment frames');
  const sums=frames.map(f=>{const s={calls:0,tris:0};for(const sys of ['water','sky','hlod'])for(const m of ['calls','tris']){if(!valid(f?.[sys]?.[m]))throw Error('invalid environment '+sys+'.'+m);s[m]+=f[sys][m];}return s;});
  return {calls:p95(sums.map(s=>s.calls)),tris:p95(sums.map(s=>s.tris))};
}
function tree(dir){return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>e.isDirectory()?tree(path.join(dir,e.name)):e.isFile()?[path.join(dir,e.name)]:[]);}
export function sourceFingerprints(repo=root){
  const files=[...tree(path.join(repo,'js/gfx/kits')),...tree(path.join(repo,'content/gfx/kits')),...tree(path.join(repo,'tools/gfx/xb1_lib')),
    ...tree(path.join(repo,'tools/gfx/ring_lib')),...tree(path.join(repo,'js/gfx/sky')),...tree(path.join(repo,'js/gfx/water')),
    ...['tools/gfx/ring_regions.mjs','tools/gfx/ring_scale.mjs','tools/gfx/ring_budget.mjs','tools/qa/gfx/xb8c1_probe.mjs','tools/gfx/cityx_build.mjs','tools/gfx/cityx_schema.mjs','tools/gfx/bake_kit_cards.mjs','tools/qa/gfx/xb2b_probe.mjs','tools/qa/gfx/xb2b_probe.html','tools/qa/gfx/xb2b_encode.mjs','tools/data/ring_common.mjs','tools/data/ring_buildings.mjs','js/gfx/xb4_install.js','js/gfx/subsys.js','js/gfx/stats.js','js/gfx/flags.js','js/gfx/profile.js','js/cityx_policy.js','js/terrain.js','js/mapdata.js','js/horizon_city.js','js/assets.js','content/gfx/materials.json','content/gfx/type_rules.json','content/gfx/cell_mix.json','content/gfx/residency.json','tools/data/ring/MANIFEST.json'].map(f=>path.join(repo,f))];
  const rows={};for(const f of [...new Set(files)].sort())if(fs.existsSync(f))rows[path.relative(repo,f).replaceAll('\\','/')]=sha(fs.readFileSync(f));
  const text=fs.readFileSync(path.join(repo,'js/gfx/budget.js'),'utf8'),prefix=text.split(BUDGET_MARKER)[0];
  // The generation cache excludes browser/report orchestration. Probe fixes
  // must not invalidate unchanged, expensive geometry, while any builder,
  // assignment, source, partition or LOD change must invalidate it.
  const geometryRows=Object.entries(rows).filter(([f])=>!['tools/qa/gfx/xb8c1_probe.mjs','tools/gfx/ring_budget.mjs','tools/qa/gfx/xb2b_probe.mjs','tools/qa/gfx/xb2b_probe.html','tools/qa/gfx/xb2b_encode.mjs'].includes(f));
  const environmentFiles=['js/daynight.js','js/weather.js','js/device.js','js/gfx/index.js','js/gfx/xb4_install.js','js/horizon_city.js','js/horizon_policy.js','js/gfx/subsys.js','js/gfx/stats.js','js/gfx/lod/horizon_look.js','js/gfx/lod/horizon_data.js','tools/qa/gfx/golden_scenes.json','content/horizon/manifest.json'];
  const upstreamFiles=[...tree(path.join(repo,'js/gfx/materials')),...tree(path.join(repo,'content/gfx/shopfront')),...[
    'tools/gen_cityx.mjs','tools/cityx_detail.mjs','tools/bgeom.mjs','tools/data/cityx_osm.mjs','tools/data/ring_water.mjs',
    'js/gfx/tex_formats.js','js/gfx/street/street_data.js','js/buildings_real.js','js/buildings_data.js','js/landmark_polys.js','js/herokit.js',
    'content/cityx/manifest.json','content/gfx/material_residency.json','content/gfx/textures.json','content/gfx/surfaces.json'
  ].map(f=>path.join(repo,f))].filter(f=>fs.existsSync(f));
  return {sources:sha(JSON.stringify(rows)),geometry:sha(JSON.stringify(geometryRows)),upstream:sha(JSON.stringify([...new Set(upstreamFiles)].sort().map(f=>[path.relative(repo,f).replaceAll('\\','/'),sha(fs.readFileSync(f))]))),environment:sha(JSON.stringify(environmentFiles.map(f=>[f,sha(fs.readFileSync(path.join(repo,f)))]))),budget:sha(prefix+JSON.stringify(BUDGET)),shares:sha(JSON.stringify(SHARES)),radii:sha(JSON.stringify(PROFILES.map(p=>[p,BUDGET[p].kitLodRadiusM]))),lod:sha(JSON.stringify(Object.entries(rows).filter(([f])=>/kits|xb1_lib|cityx_build/.test(f)))),ring:sha(fs.readFileSync(path.join(repo,'tools/data/ring/MANIFEST.json')))};
}
export function deriveRows(ledger){
  return Object.fromEntries(PROFILES.map(profile=>{
    const errors=[],p=ledger?.profiles?.[profile],b=BUDGET[profile],share=SHARES[profile==='T0'?'T1':profile];
    let env={calls:0,tris:0},envBytes=0,cell={calls:0,tris:0,geometryBytes:0},planned=0,stream=0,legacy=0;
    try{env=synchronizedP95(p?.environment?.frames);}catch(e){errors.push(e.message);}
    if(p?.environment?.complete!==true)errors.push('incomplete environment probe');
    if(p?.environment?.allocationComplete!==true)errors.push('environment allocation is a lower bound or unverified');
    if(valid(p?.environment?.allocatedBytes))envBytes=p.environment.allocatedBytes;else errors.push('missing environment allocated bytes');
    for(const key of Object.keys(cell)){if(valid(p?.cell?.[key])&&p.cell[key]>0)cell[key]=p.cell[key];else errors.push('missing/invalid ring cell '+key);}
    if(valid(p?.cards?.plannedBytes))planned=p.cards.plannedBytes;else errors.push('missing planned shared card bytes');
    try{if(p?.stream?.ringMs?.length!==10||p?.stream?.legacyMs?.length!==10||p?.stream?.complete!==true)throw Error('ten paired ring/legacy cells required');stream=p95(p.stream.ringMs);legacy=p95(p.stream.legacyMs);if(legacy<=0)throw Error('invalid legacy stream time');}catch(e){errors.push(e.message);}
    const coverage=ledger?.coverage;
    if(!coverage?.complete||!coverage?.inputComplete||!coverage?.geometryComplete||!coverage?.cardsComplete||!Number.isInteger(coverage.expectedCells)||coverage.completedCells!==coverage.expectedCells)errors.push('incomplete whole-ring evidence');
    if(!Number.isInteger(coverage?.expectedEligibleRecords)||coverage.expectedEligibleRecords<=0||coverage.records!==coverage.expectedEligibleRecords)errors.push('whole-ring building census mismatch');
    if(coverage?.probeSourcesCurrent!==true)errors.push('probe source fingerprints are missing or stale');
    const calls=share.callsTotal.water_sky_hlod_cityx*b.callsTotal-env.calls;
    const tris=share.trisTotal.water_sky_hlod_cityx*b.trisTotal-env.tris;
    const residentMiB=.10*b.gpuMemMiB-envBytes/1048576;
    const slots=cell.calls>0&&cell.tris>0?Math.floor(Math.min(calls/cell.calls,tris/cell.tris)):0;
    const residentCells=errors.length||residentMiB<=0?0:Math.max(0,Math.min(cityxBudget(TIERMAP[profile]).cells,slots));
    const needCells=worstNeedCells(b.kitLodRadiusM[1]).count;
    const memoryBytes=planned+residentCells*cell.geometryBytes,memoryPass=residentMiB>0&&memoryBytes<=residentMiB*1048576,streamPass=legacy>0&&stream<=1.15*legacy;
    return [profile,{residentCells,calls,tris,residentMiB,streamInMsPerCell:stream,needCells,fits:errors.length===0&&residentCells>=needCells&&memoryPass&&streamPass,
      source:{schema:'hp.gfx.ring-budget/1',profile,shareProfile:profile==='T0'?'T1':profile,tier:TIERMAP[profile],provisional:'CPU SwiftShader; XH3 and Gate C required',units:{calls:'draw calls remaining',tris:'triangles remaining',residentMiB:'MiB remaining',streamInMsPerCell:'CPU ms per paired decode/build/publish'},environmentP95:env,perCell:cell,sharedCardBytes:planned,fallbackCardBytes:valid(p?.cards?.fallbackBytes)?p.cards.fallbackBytes:0,memoryBytes,memoryPass,pairedLegacyP95Ms:legacy,streamPass,deficitCells:Math.max(0,needCells-residentCells),errors}}];
  }));
}
export function validateLedger(ledger,{checkSources=true,repo=root}={}){
  const errors=[];
  if(ledger?.schema!=='hp.gfx.xb8c1-ledger/1')errors.push('ledger schema');
  if(checkSources){const actual=sourceFingerprints(repo);for(const [key,value]of Object.entries(actual))if(ledger?.fingerprints?.[key]!==value)errors.push('stale fingerprint: '+key);}
  const rows=deriveRows(ledger);for(const [p,row]of Object.entries(rows))for(const e of row.source.errors)errors.push(p+': '+e);
  return {ok:errors.length===0,errors,rows,allFit:Object.values(rows).every(r=>r.fits)};
}
export function appendixText(rows){return BUDGET_MARKER+'export const RING_BUDGET = freeze('+JSON.stringify(rows,null,2)+');\nexport function ringBudgetFor(profile) {\n  if (!PROFILES.includes(profile)) throw new RangeError(`Unknown profile: ${profile}`);\n  return RING_BUDGET[profile];\n}\n';}
export function checkBudget({ledgerFile=path.join(root,'docs/gfx/xb8c1_ledger.json'),repo=root}={}){
  const bytes=fs.readFileSync(ledgerFile);if(bytes.length>65536)throw Error('ledger exceeds 64 KiB');
  const ledger=JSON.parse(bytes),result=validateLedger(ledger,{repo});
  const text=fs.readFileSync(path.join(repo,'js/gfx/budget.js'),'utf8'),offset=text.indexOf(BUDGET_MARKER);
  if(offset<0||text.slice(offset)!==appendixText(result.rows))result.errors.push('literal RING_BUDGET does not reproduce ledger');
  result.ok=result.errors.length===0;return result;
}
export function summarizeEvidence({out,repo=root}={}){
  const read=file=>JSON.parse(fs.readFileSync(path.join(out,file))),progress=read('progress.json'),costs=JSON.parse(gunzipSync(fs.readFileSync(path.join(out,'cost-ledger.json.gz')))),partition=read('partition.json');
  const probeFile=path.join(out,'probe/probe.json'),probe=fs.existsSync(probeFile)?JSON.parse(fs.readFileSync(probeFile)):null;
  const reconciliation=read('r0-reconciliation.json'),base=execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:repo,encoding:'utf8'}).trim();
  const fingerprints=sourceFingerprints(repo),expectedRecords=partition.counts.eligible+partition.counts.rbBand,measuredRecords=costs.reduce((n,c)=>n+c.records,0);
  const geometryComplete=progress.complete&&costs.length===partition.keys.length&&measuredRecords===expectedRecords&&progress.fingerprints?.geometry===fingerprints.geometry;
  const probeSourcesCurrent=Object.entries(fingerprints).every(([key,value])=>probe?.fingerprints?.[key]===value);
  const cardsComplete=geometryComplete&&progress.cardPlan?.coverage?.buildings===costs.reduce((n,c)=>n+c.records,0);
  const ledger={schema:'hp.gfx.xb8c1-ledger/1',job:'XB8c1FF',base,baseMessage:execFileSync('git',['show','-s','--format=%B',base],{cwd:repo,encoding:'utf8'}).trim(),createdAt:new Date().toISOString(),fingerprints,
    coverage:{complete:!!geometryComplete&&!!cardsComplete&&!!probe?.pass&&probeSourcesCurrent,inputComplete:!!reconciliation.pass,geometryComplete:!!geometryComplete,cardsComplete:!!cardsComplete,probeSourcesCurrent,expectedCells:partition.keys.length,completedCells:costs.length,records:measuredRecords,expectedEligibleRecords:expectedRecords,sample:!geometryComplete,extrapolatedGO:false},
    inputs:{...progress.inputs,counts:partition.counts,reconciliation:{pass:reconciliation.pass,differences:reconciliation.differences}},profiles:{},cards:{...progress.cardPlan,profiles:undefined,selectedKeys:progress.cardPlan?.selectedKeys??[],published:false,bake:probe?.bake?{pass:probe.bake.pass,cards:probe.bake.cards,wallMs:probe.bake.wallMs,renderMs:probe.bake.bakeMs?.reduce((n,v)=>n+v,0),encodeVerifyMs:probe.bake.encodeMs?.reduce((n,v)=>n+v,0),pngDeterminism:probe.bake.pngDeterminism,ktxDeterminism:probe.bake.ktxDeterminism,error:probe.bake.error}:null},
    resources:{workerCount:3,workerHeapMiB:768,peakCgroupBytes:progress.peakCgroupBytes,peakTmpfsBytes:progress.peakTmpfsBytes,spillPeakBytes:partition.spillPeakBytes,elapsedMs:progress.elapsedMs,resourceFailure:progress.resourceFailure??null},
    probe:{pass:probe?.pass??false,browserSessions:probe?.browserSessions??0,fingerprints:probe?.fingerprints??null,assetSubstitutions:{count:probe?.assetSubstitutions?.length??0,sha256:probe?sha(JSON.stringify(probe.assetSubstitutions??[])):null,file:'scale/probe/probe.json'},art:probe?.art?{pass:probe.art.pass,images:probe.art.images?.map(i=>({file:i.file,sha256:i.sha256})),key:probe.art.key,error:probe.art.error}:null},
    evidence:{root:path.dirname(out),costLedger:{file:'scale/cost-ledger.json.gz',sha256:sha(fs.readFileSync(path.join(out,'cost-ledger.json.gz')))},checkpoints:'scale/checkpoints',probe:'scale/probe/probe.json',fullLedgersExternal:true},
    limits:['CPU SwiftShader only; real GPU/phone XH3, Gate C and full texture ingestion remain HOST_REQUIRED.','Environment allocation excludes unexposed private render-target depth attachments; full GPU allocation must be checked on HOST.','Paired stream includes local server transport, b1 wire decode, typed buffers/BufferGeometry/Mesh construction and Scene.add; excludes GPU upload/material compile.'],mix:{}};
  const sectors=new Map(JSON.parse(fs.readFileSync(path.join(repo,'tools/data/ring/sectors.json'))).sectors.map(s=>[s.key,s]));
  for(const ring of ['A','B']){const cells=costs.filter(c=>sectors.get(c.key)?.ring===ring),mix=cells.flatMap(c=>c.mix??[]),dense=mix.filter(c=>c.n>=60);
    ledger.mix[ring]={measuredCells:cells.length,denseCells:dense.length,overCap:dense.filter(c=>c.overCap).length,waived:dense.filter(c=>c.waived).length,
      notWaivedColumns:['cell','buildings','topFamily','topShare','smallShare'],
      notWaived:dense.filter(c=>c.overCap&&!c.waived).map(c=>[c.cell,c.n,c.top.family,Math.round(c.top.share*1e6)/1e6,Math.round(c.smallShare*1e6)/1e6])};}
  for(const profile of PROFILES){const p=probe?.profiles?.[profile],stream=probe?.stream?.[profile];
    ledger.profiles[profile]={...progress.profileMeasurements?.[profile],environment:{frames:p?.frames??[],allocatedBytes:p?.allocations?.length?Math.max(...p.allocations.map(a=>a.allocatedBytes??a.geometryBytes+a.textureBytes)):null,allocationComplete:p?.allocations?.length>0&&p.allocations.every(a=>a.complete===true),complete:p?.pass===true,method:'p95 of synchronized water+sky+HLOD SUM from 6 views x 4 frames; unique subsystem allocations',profile:p?.systems?.profile??null,tier:p?.systems?.tier??null,gpu:p?.systems?.gpu??null},stream:{ringMs:stream?.ringMs??[],legacyMs:stream?.legacyMs??[],complete:stream?.complete===true,method:stream?.method??null}};
  }
  const estimates=JSON.parse(fs.readFileSync(path.join(repo,'tools/data/ring/budget_estimate.json')));
  ledger.measuredVsR0={method:geometryComplete?'sum of measured costs for all owned annular cells; R0 estimates include the outer fringes':'incomplete measured cells only; no extrapolated admission',rings:{}};
  for(const ring of ['A','B']){const measured=costs.filter(c=>sectors.get(c.key)?.ring===ring),reference=estimates.totals[ring],download=measured.reduce((n,c)=>n+c.mainGzipBytes+c.fullSidecarGzipBytes,0);
    ledger.measuredVsR0.rings[ring]={cells:measured.length,r0Cells:reference.cells,measuredFullGzipBytes:download,r0DownloadBytes:reference.downloadBytes,profiles:Object.fromEntries(PROFILES.map(p=>{const t=reference.tiers.find(t=>t.tier===TIERMAP[p]),tris=measured.reduce((n,c)=>n+c.profiles[p].tris,0),bytes=measured.reduce((n,c)=>n+c.profiles[p].allocatedBytes,0);return [p,{tris,geometryAndFaceBytes:bytes,r0Tris:t.triangles,r0Bytes:t.bytes,completeRatio:geometryComplete?{tris:tris/t.triangles,bytes:bytes/t.bytes}:null}];}))};}
  // Keep every diagnostic key; compact tuples avoid truncating the B-ring
  // family-cap list merely to meet the 64 KiB transport contract. Full shares
  // and counts remain unrounded in the compressed external cost ledger.
  if(Buffer.byteLength(JSON.stringify(ledger)+'\n')>65536)throw Error('summary ledger exceeds 64 KiB');return ledger;
}
export function writeBudget({out,ledgerFile=path.join(root,'docs/gfx/xb8c1_ledger.json'),repo=root}={}){
  const ledger=summarizeEvidence({out,repo});atomicWrite(ledgerFile,JSON.stringify(ledger)+'\n');const file=path.join(repo,'js/gfx/budget.js'),text=fs.readFileSync(file,'utf8'),prefix=text.split(BUDGET_MARKER)[0];
  fs.writeFileSync(file,prefix+appendixText(deriveRows(ledger)));return {ledger,check:checkBudget({ledgerFile,repo})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  if(process.argv.includes('--write')){
    const index=process.argv.indexOf('--evidence');if(index<0)throw Error('--write requires --evidence <scale-directory>');
    const result=writeBudget({out:path.resolve(process.argv[index+1])});console.log(JSON.stringify(result.check,null,2));process.exitCode=result.check.ok?(result.check.allFit?0:2):1;
  }else{
  if(!process.argv.includes('--check'))throw Error('Use --check [--ledger <file>] or --write --evidence <scale-directory>');
  const i=process.argv.indexOf('--ledger');
  try{const result=checkBudget(i<0?{}:{ledgerFile:path.resolve(process.argv[i+1])});console.log(JSON.stringify(result,null,2));process.exitCode=result.ok?(result.allFit?0:2):1;}catch(e){console.error(e.stack);process.exitCode=1;}
  }
}
