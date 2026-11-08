// Recompute only from recorded evidence. Missing evidence cannot open R1's gate.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {BUDGET,SHARES,PROFILES} from '../../js/gfx/budget.js';
import {cityxBudget} from '../../js/cityx_policy.js';
import {worstNeedCells} from './ring_regions.mjs';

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
    ...tree(path.join(repo,'tools/gfx/ring_lib')),...tree(path.join(repo,'js/gfx/sky')),...tree(path.join(repo,'js/gfx/water')),...tree(path.join(repo,'js/gfx/materials')),
    ...['tools/gfx/ring_regions.mjs','tools/gfx/ring_scale.mjs','tools/gfx/ring_budget.mjs','tools/qa/gfx/xb8c1_probe.mjs','tools/gfx/cityx_build.mjs','tools/gfx/cityx_schema.mjs','tools/gfx/bake_kit_cards.mjs','tools/qa/gfx/xb2b_probe.mjs','tools/qa/gfx/xb2b_probe.html','tools/qa/gfx/xb2b_bake.html','tools/qa/gfx/xb2b_encode.mjs','tools/data/ring_common.mjs','tools/data/ring_buildings.mjs','js/gfx/xb4_install.js','js/gfx/subsys.js','js/gfx/stats.js','js/gfx/flags.js','js/gfx/profile.js','js/cityx_policy.js','js/terrain.js','js/mapdata.js','js/horizon_city.js','js/assets.js','content/gfx/materials.json','content/gfx/material_residency.json','content/gfx/type_rules.json','content/gfx/cell_mix.json','tools/data/ring/MANIFEST.json'].map(f=>path.join(repo,f))];
  const rows={};for(const f of [...new Set(files)].sort())if(fs.existsSync(f))rows[path.relative(repo,f).replaceAll('\\','/')]=sha(fs.readFileSync(f));
  const text=fs.readFileSync(path.join(repo,'js/gfx/budget.js'),'utf8'),prefix=text.split(BUDGET_MARKER)[0];
  return {sources:sha(JSON.stringify(rows)),budget:sha(prefix+JSON.stringify(BUDGET)),shares:sha(JSON.stringify(SHARES)),radii:sha(JSON.stringify(PROFILES.map(p=>[p,BUDGET[p].kitLodRadiusM]))),lod:sha(JSON.stringify(Object.entries(rows).filter(([f])=>/kits|xb1_lib|cityx_build/.test(f)))),ring:sha(fs.readFileSync(path.join(repo,'tools/data/ring/MANIFEST.json')))};
}
export function deriveRows(ledger){
  return Object.fromEntries(PROFILES.map(profile=>{
    const errors=[],p=ledger?.profiles?.[profile],b=BUDGET[profile],share=SHARES[profile==='T0'?'T1':profile];
    let env={calls:0,tris:0},envMeasured=false,envBytes=0,cell={calls:0,tris:0,geometryBytes:0},planned=0,stream=0,legacy=0;
    try{env=synchronizedP95(p?.environment?.frames);envMeasured=true;}catch(e){errors.push(e.message);}
    const memoryMeasured=valid(p?.environment?.allocatedBytes);
    if(memoryMeasured)envBytes=p.environment.allocatedBytes;else errors.push('missing environment allocated bytes');
    for(const key of Object.keys(cell)){if(valid(p?.cell?.[key])&&p.cell[key]>0)cell[key]=p.cell[key];else errors.push('missing/invalid ring cell '+key);}
    if(valid(p?.cards?.plannedBytes))planned=p.cards.plannedBytes;else errors.push('missing planned shared card bytes');
    try{if(p?.stream?.ringMs?.length!==10||p?.stream?.legacyMs?.length!==10)throw Error('ten paired ring/legacy cells required');stream=p95(p.stream.ringMs);legacy=p95(p.stream.legacyMs);if(legacy<=0)throw Error('invalid legacy stream time');}catch(e){errors.push(e.message);}
    const coverage=ledger?.coverage;
    if(!coverage?.complete||!coverage?.inputComplete||!coverage?.geometryComplete||!coverage?.cardsComplete||!Number.isInteger(coverage.expectedCells)||coverage.completedCells!==coverage.expectedCells)errors.push('incomplete whole-ring evidence');
    const calls=envMeasured?share.callsTotal.water_sky_hlod_cityx*b.callsTotal-env.calls:0;
    const tris=envMeasured?share.trisTotal.water_sky_hlod_cityx*b.trisTotal-env.tris:0;
    const residentMiB=memoryMeasured ? .10*b.gpuMemMiB-envBytes/1048576 : 0;
    const slots=cell.calls>0&&cell.tris>0?Math.floor(Math.min(calls/cell.calls,tris/cell.tris)):0;
    const residentCells=errors.length||residentMiB<=0?0:Math.max(0,Math.min(cityxBudget(TIERMAP[profile]).cells,slots));
    const needCells=worstNeedCells(b.kitLodRadiusM[1]).count;
    const memoryBytes=planned+residentCells*cell.geometryBytes,memoryPass=residentMiB>0&&memoryBytes<=residentMiB*1048576,streamPass=legacy>0&&stream<=1.15*legacy;
    return [profile,{residentCells,calls,tris,residentMiB,streamInMsPerCell:stream,needCells,fits:errors.length===0&&residentCells>=needCells&&memoryPass&&streamPass,
      source:{schema:'hp.gfx.ring-budget/1',profile,shareProfile:profile==='T0'?'T1':profile,tier:TIERMAP[profile],provisional:'CPU SwiftShader; XH3 and Gate C required',units:{calls:'draw calls remaining',tris:'triangles remaining',residentMiB:'MiB remaining',streamInMsPerCell:'CPU ms per paired decode/build/publish'},environmentMeasured:envMeasured,memoryMeasured,environmentP95:env,perCell:cell,sharedCardBytes:planned,fallbackCardBytes:valid(p?.cards?.fallbackBytes)?p.cards.fallbackBytes:0,memoryBytes,memoryPass,pairedLegacyP95Ms:legacy,streamPass,deficitCells:Math.max(0,needCells-residentCells),errors}}];
  }));
}
export function validateLedger(ledger,{checkSources=true,repo=root}={}){
  const errors=[];
  if(ledger?.schema!=='hp.gfx.xb8c1-ledger/1')errors.push('ledger schema');
  if(checkSources){const actual=sourceFingerprints(repo);for(const [key,value]of Object.entries(actual))if(ledger?.fingerprints?.[key]!==value)errors.push('stale fingerprint: '+key);}
  const rows=deriveRows(ledger);for(const [p,row]of Object.entries(rows))for(const e of row.source.errors)errors.push(p+': '+e);
  return {ok:errors.length===0,errors,rows,allFit:Object.values(rows).every(r=>r.fits)};
}
export function summaryFromRun(run){
  const budgetPrefix=fs.readFileSync(path.join(root,'js/gfx/budget.js'),'utf8').split(BUDGET_MARKER)[0];
  const geometryComplete=run.expectedCells>0&&run.completedCells===run.expectedCells&&run.scope==='whole-ring';
  const coverage={expectedCells:run.expectedCells??1632,completedCells:run.completedCells??0,
    inputComplete:!!run.inputs&&run.reconciliation?.pass===true,geometryComplete,
    cardsComplete:geometryComplete&&!!run.cardPlan,bakeComplete:geometryComplete&&!!run.cardPlan&&run.probe?.bake?.pass===true,
    environmentComplete:PROFILES.every(p=>run.probe?.profiles?.[p]?.pass===true),
    streamComplete:run.probe?.stream?.complete===true};
  coverage.complete=Object.entries(coverage).filter(([k])=>k.endsWith('Complete')).every(([,v])=>v===true);
  return {schema:'hp.gfx.xb8c1-ledger/1',base:run.base,baseMessage:run.baseMessage,
    baseBudget:{bytes:Buffer.byteLength(budgetPrefix),sha256:sha(budgetPrefix)},
    fingerprints:run.fingerprints??sourceFingerprints(),coverage,
    scope:run.scope??'not-run',missingInputs:run.missingInputs??[],failure:run.error??null,
    profiles:Object.fromEntries(PROFILES.map(p=>[p,{...(run.profileMeasurements?.[p]??{}),
      ...(run.probe?.profiles?.[p]?.pass?{environment:run.probe.profiles[p].environment}:{}),
      ...(run.probe?.stream?.profiles?.[p]?.complete?{stream:run.probe.stream.profiles[p]}:{})}])),
    rawEvidence:'ledger.json, scale/checkpoints/*.json.gz, scale/probe/probe.json under /work/evidence/xb8c1ff',
    extrapolation:{used:false,reason:geometryComplete?'Every R0 sector measured':'No projected geometry or missing input may open the ring gate'},
    familyCap:run.familyCap??{scope:'not measured',reason:'raw ring input unavailable'}};
}
export function appendixText(rows){return BUDGET_MARKER+'export const RING_BUDGET = freeze('+JSON.stringify(rows,null,2)+');\nexport function ringBudgetFor(profile) {\n  if (!PROFILES.includes(profile)) throw new RangeError(`Unknown profile: ${profile}`);\n  return RING_BUDGET[profile];\n}\n';}
export function checkBudget({ledgerFile=path.join(root,'docs/gfx/xb8c1_ledger.json'),repo=root}={}){
  const bytes=fs.readFileSync(ledgerFile);if(bytes.length>65536)throw Error('ledger exceeds 64 KiB');
  const ledger=JSON.parse(bytes),result=validateLedger(ledger,{repo});
  const text=fs.readFileSync(path.join(repo,'js/gfx/budget.js'),'utf8'),offset=text.indexOf(BUDGET_MARKER);
  if(offset<0||text.slice(offset)!==appendixText(result.rows))result.errors.push('literal RING_BUDGET does not reproduce ledger');
  result.ok=result.errors.length===0;return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  if(!process.argv.includes('--check'))throw Error('Use --check [--ledger <file>]');
  const i=process.argv.indexOf('--ledger');
  try{const result=checkBudget(i<0?{}:{ledgerFile:path.resolve(process.argv[i+1])});console.log(JSON.stringify(result,null,2));process.exitCode=result.ok?(result.allFit?0:2):1;}catch(e){console.error(e.stack);process.exitCode=1;}
}
