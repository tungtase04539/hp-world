// Deterministic offline policy evaluation. Exports do no I/O and mutate no input.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {BUDGET,SHARES,PROFILES} from '../../js/gfx/budget.js';
import {cityxBudget} from '../../js/cityx_policy.js';
import {horizonBudget} from '../../js/horizon_policy.js';
import {deriveRows,p95,synchronizedP95,TIERMAP} from './ring_budget.mjs';
import {worstNeedCells} from './ring_regions.mjs';
import {optionGrid,validateRingChoice} from './rb1_lib.mjs';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const MIB=1048576,RING='water_sky_hlod_cityx';
const GROUPS=['kits','street','veg','landmarks','traffic_npc_actors',RING,'post_ui'];
const METRICS=['callsTotal','trisTotal'];
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const template=()=>({on:false,ringLod1RadiusM:null,hlod:null,cards:'whole',streamSlices:1,shares:null,ringMemMiB:null});
const clean=option=>({schema:option.schema,option:option.option,decidedBy:option.decidedBy,profiles:option.profiles});
const groupValue=(gpu,frame,g,m)=>Array.isArray(frame)?frame[gpu.groupColumns?.indexOf(g+'.'+m)]:frame?.groups?.[g]?.[m];

// The compact CPU file pins the retained whole-ring ledger. Recompute the
// exact p95 fields used by ring_scale instead of trusting an old probe's cell
// costs merely because its printed values happen to agree.
export function verifyCpuCosts(cpu,bytes){
  const digest=createHash('sha256').update(bytes).digest('hex');
  if(digest!==cpu.evidence?.scaleCostLedgerSha256)throw Error('RB1a cost-ledger SHA mismatch');
  const costs=JSON.parse(gunzipSync(bytes));
  if(!Array.isArray(costs)||costs.length!==cpu.scale.expectedCells||new Set(costs.map(c=>c.key)).size!==costs.length||
    costs.reduce((n,c)=>n+c.records,0)!==cpu.scale.records)throw Error('RB1a cost-ledger coverage mismatch');
  const profiles=Object.fromEntries(PROFILES.map(p=>[p,{cell:{calls:p95(costs.map(c=>c.profiles?.[p]?.calls)),
    tris:p95(costs.map(c=>c.profiles?.[p]?.tris)),geometryBytes:p95(costs.map(c=>c.profiles?.[p]?.allocatedBytes))},
    fallbackBytes:Math.max(...costs.map(c=>c.profiles?.[p]?.fallbackBytes??0))}]));
  return {sha256:digest,cells:costs.length,records:cpu.scale.records,profiles};
}

export function proposeShares(gpu){
  const byShare={};
  for(const profile of PROFILES.filter(p=>p!=='T0')){
    const errors=[],need={},shares={},views=gpu?.profiles?.[profile]?.split?.views;
    for(const metric of METRICS){
      need[metric]={};shares[metric]={};
      for(const g of GROUPS.filter(g=>g!==RING)){
        try{
          if(!views?.length)throw Error('missing scenes');
          const maximum=Math.max(...views.map(v=>p95(v.frames.map(f=>groupValue(gpu,f,g,metric)))));
          need[metric][g]=maximum/BUDGET[profile][metric];
          // Remove only floating-point lattice noise, never a measured margin.
          const proposed=Math.max(.02,Math.ceil(1.15*need[metric][g]/.005-1e-12)*.005);
          shares[metric][g]=Number(proposed.toFixed(12));
        }catch(error){errors.push(profile+'/'+metric+'/'+g+': '+error.message);}
      }
      const complete=GROUPS.filter(g=>g!==RING).every(g=>valid(shares[metric][g]));
      shares[metric][RING]=complete?Number((1-Object.values(shares[metric]).reduce((a,b)=>a+b,0)).toFixed(12)):null;
      if(complete&&shares[metric][RING]<=.10)errors.push(metric+': no gain (ring share <= 0.10)');
    }
    byShare[profile]={need,shares,errors};
  }
  return Object.fromEntries(PROFILES.map(profile=>{
    const shareProfile=profile==='T0'?'T1':profile,base=byShare[shareProfile],errors=[...base.errors];
    const views=gpu?.profiles?.[profile]?.split?.views;
    const allocations=views?.map(v=>v.allocation?.excludingEnvironmentBytes);
    let maxNonEnvironmentBytes=null,ringMemMiB=null;
    const unsized=views?.filter(v=>(v.allocation?.unknownTextures??0)>0).map(v=>v.id)??[];
    if(unsized.length)errors.push(profile+': memory lower bound; unsized reachable textures in '+unsized.join(', '));
    if(!allocations?.length||!allocations.every(valid))errors.push(profile+': missing scene allocation excluding water/sky/HLOD');
    else{
      maxNonEnvironmentBytes=Math.max(...allocations);ringMemMiB=BUDGET[profile].gpuMemMiB-1.15*maxNonEnvironmentBytes/MIB;
      if(ringMemMiB<=.10*BUDGET[profile].gpuMemMiB)errors.push('memory: no gain (reservation <= current 10% rule)');
    }
    const noGain=errors.length>0;
    return [profile,{profile,shareProfile,need:structuredClone(base.need),shares:noGain?null:structuredClone(base.shares),
      proposedShares:structuredClone(base.shares),maxNonEnvironmentBytes,ringMemMiB:Number.isFinite(ringMemMiB)?ringMemMiB:null,
      memoryComplete:!!allocations?.length&&allocations.every(valid)&&unsized.length===0,noGain,errors}];
  }));
}

export function mergeLedger(cpu,gpu,recorded){
  if(cpu?.schema!=='hp.gfx.rb1-cpu/1'||gpu?.schema!=='hp.gfx.rb1-gpu/1')throw Error('RB1 CPU/GPU schemas required');
  const ledger=structuredClone(recorded),errors=[];
  if(!ledger?.profiles||!ledger.coverage)throw Error('recorded whole-ring ledger required');
  const scale=cpu.scale;
  if(!scale?.workersJoined||scale.reconciliation!==true||scale.completedCells!==scale.expectedCells||scale.expectedCells!==1632||scale.records!==331498)
    errors.push('CPU whole-ring coverage or reconciliation incomplete');
  if(cpu.input?.input!==gpu.inputCsvSha256)errors.push('CPU/GPU licensed CSV SHA mismatch');
  for(const key of ['geometry','budget','shares','radii','lod','ring'])
    if(!cpu.scale?.fingerprints?.[key]||cpu.scale.fingerprints[key]!==gpu.fingerprints?.[key])errors.push('CPU/GPU fingerprint mismatch: '+key);
  for(const p of PROFILES){
    const measured=gpu.environment?.profiles?.[p];
    if(!measured?.environment||!measured?.stream){
      errors.push('missing Mac environment profile '+p);
      ledger.profiles[p].environment={frames:[],allocatedBytes:null,allocationComplete:false,complete:false};
      ledger.profiles[p].stream={ringMs:[],legacyMs:[],complete:false};
    }else{
      ledger.profiles[p].environment=structuredClone(measured.environment);
      ledger.profiles[p].stream=structuredClone(measured.stream);
    }
    if(!valid(cpu.profiles?.[p]?.wholeCardBytes))errors.push(p+': missing CPU whole-card bytes');
    else if(cpu.profiles[p].wholeCardBytes!==ledger.profiles[p].cards.plannedBytes)errors.push(p+': CPU/ledger card allocation mismatch');
    const hardware=gpu.profiles?.[p];
    if(hardware?.tier!==TIERMAP[p]||!/Apple/i.test(hardware?.gpu??'')||!/ANGLE.*Metal/i.test(hardware?.gpu??'')||/SwiftShader|D3D11|software/i.test(hardware?.gpu??''))
      errors.push(p+': missing native Metal profile identity');
    const views=hardware?.split?.views,expected=['C1_walk','C2_walk','C3_walk','C4_walk','C5_walk','C6_walk','C7_walk','C8_walk','C8','compass_0','compass_1','compass_2','compass_3','aerial'];
    if(hardware?.split?.complete!==true||views?.length!==14||expected.some(id=>views.filter(v=>v.id===id).length!==1)||
      views.some(v=>v.frames?.length!==4||!v.frames.every(f=>GROUPS.every(g=>METRICS.every(m=>valid(groupValue(gpu,f,g,m)))))||
        !valid(v.allocation?.excludingEnvironmentBytes)||!valid(v.allocation?.allocatedBytes)))errors.push(p+': incomplete 14-pose synchronized split evidence');
    if(hardware?.stream?.complete!==true||[1,2,4,8].some(k=>!valid(hardware?.stream?.k?.[k]?.ringP95Ms)||!valid(hardware?.stream?.k?.[k]?.legacyP95Ms)))
      errors.push(p+': incomplete four-k slice evidence');
  }
  ledger.coverage={...ledger.coverage,expectedCells:scale?.expectedCells,completedCells:scale?.completedCells,
    expectedEligibleRecords:scale?.records,records:scale?.records,inputComplete:scale?.reconciliation===true,
    geometryComplete:scale?.workersJoined===true,cardsComplete:errors.length===0,probeSourcesCurrent:gpu.complete===true&&errors.length===0,
    complete:gpu.environment?.complete===true&&errors.length===0};
  return {ledger,errors};
}

function windowRow(cpu,profile,radius){
  const raw=cpu?.profiles?.[profile]?.windows?.find(r=>r[0]===radius);
  return raw?Object.fromEntries(cpu.windowColumns.map((name,i)=>[name,raw[i]])):null;
}
function cpuHlod(cpu,profile,pose,variant){
  const raw=cpu?.hlod?.rows?.find(r=>r[0]===profile&&r[1]===pose&&r[2]===variant);
  return raw?Object.fromEntries(cpu.hlod.columns.map((name,i)=>[name,raw[i]])):null;
}
function overrideHlod(cpu,profile,config,environment,errors){
  const variant='O2-'+config.maxRadiusM+'-'+(config.simplifyRings.some(r=>r>0)?'outer':'current');
  const poses=['C8','compass_0','compass_1','compass_2','compass_3','aerial'],frames=[];
  let maxDelta=-Infinity,maxErrorM=0;
  for(const [i,pose]of poses.entries()){
    const before=cpuHlod(cpu,profile,pose,'current'),after=cpuHlod(cpu,profile,pose,variant);
    if(!before||!after){errors.push('CPU HLOD evidence missing: '+profile+'/'+pose+'/'+variant);continue;}
    maxDelta=Math.max(maxDelta,after.residentGeometryBufferBytes-before.residentGeometryBufferBytes);
    maxErrorM=Math.max(maxErrorM,after.maxErrorM);
    for(let j=0;j<4;j++){
      const measured=environment.frames[i*4+j];
      if(!measured){errors.push('Mac environment frame missing: '+profile+'/'+pose+'/'+j);continue;}
      const f=structuredClone(measured);
      // CPU rows cover building groups. Preserve the measured terrain/other
      // HLOD remainder instead of accidentally deleting it from the budget.
      for(const [metric,key]of [['calls','frustumCalls'],['tris','frustumTris']]){
        const residual=measured.hlod[metric]-before[key];
        if(residual<0)errors.push('CPU/GPU HLOD baseline mismatch: '+profile+'/'+pose+'/'+metric);
        f.hlod[metric]=Math.max(0,residual)+after[key];
      }
      frames.push(f);
    }
  }
  return {p95:frames.length===24?synchronizedP95(frames):null,
    allocatedBytes:Number.isFinite(maxDelta)?Math.max(0,environment.allocatedBytes+maxDelta):environment.allocatedBytes,
    maxErrorM,variant,requestedRadiusM:config.maxRadiusM,
    coverage:'requested radius with the unchanged runtime tile cap; complete annular coverage unproven'};
}

export function evaluateOption({ledger,cpu,gpu,option,profile,streamSlices=1,proposal}={}){
  if(!PROFILES.includes(profile))throw Error('unknown profile '+profile);
  const check=validateRingChoice(clean(option));if(!check.ok)throw Error('invalid ring choice: '+check.errors.join('; '));
  if(![1,2,4,8].includes(streamSlices))throw Error('invalid stream slice count');
  const base=deriveRows(ledger)[profile],source=structuredClone(base.source),errors=[...source.errors],b=BUDGET[profile];
  const config=structuredClone(option.profiles[profile]);config.streamSlices=streamSlices;
  const current=b.kitLodRadiusM[1],radiusM=config.ringLod1RadiusM??current;
  const window=windowRow(cpu,profile,radiusM);
  if(config.cards==='window'||radiusM!==current){
    if(!window)errors.push('CPU window evidence missing: '+profile+'/'+radiusM);
    else if(window.needCells!==worstNeedCells(radiusM).count)errors.push('CPU window needCells mismatch: '+profile+'/'+radiusM);
  }
  let sharedCardBytes=source.sharedCardBytes;
  if(config.cards==='window'){
    if(valid(window?.maxWindowCardBytes))sharedCardBytes=window.maxWindowCardBytes;else errors.push('missing window card bytes');
  }
  let env=source.environmentP95,envBytes=ledger.profiles[profile].environment.allocatedBytes,hlod=null;
  if(config.hlod){hlod=overrideHlod(cpu,profile,config.hlod,ledger.profiles[profile].environment,errors);env=hlod.p95??env;envBytes=hlod.allocatedBytes;}
  let share=SHARES[profile==='T0'?'T1':profile],reservation=.10*b.gpuMemMiB;
  if(option.option.includes('O3')){
    const p=proposal??proposeShares(gpu)[profile];
    if(p.noGain||!p.shares||!valid(p.ringMemMiB))errors.push(...p.errors.map(e=>'O3 '+e));
    else{config.shares=structuredClone(p.shares);config.ringMemMiB=p.ringMemMiB;}
  }
  if(config.shares)share=config.shares;if(config.ringMemMiB!==null)reservation=config.ringMemMiB;
  const calls=share.callsTotal[RING]*b.callsTotal-env.calls,tris=share.trisTotal[RING]*b.trisTotal-env.tris;
  const residentMiB=reservation-envBytes/MIB,cell=source.perCell,needCells=worstNeedCells(radiusM).count;
  const slots=cell.calls>0&&cell.tris>0?Math.floor(Math.min(calls/cell.calls,tris/cell.tris)):0;
  const residentCells=errors.length||residentMiB<=0?0:Math.max(0,Math.min(cityxBudget(TIERMAP[profile]).cells,slots));
  const memoryBytes=sharedCardBytes+residentCells*cell.geometryBytes,memoryPass=residentMiB>0&&memoryBytes<=residentMiB*MIB;
  const baselineStream=base.streamInMsPerCell,legacy=source.pairedLegacyP95Ms,stream=gpu?.profiles?.[profile]?.stream;
  const streamByK=Object.fromEntries([1,2,4,8].map(k=>{
    const measured=stream?.k?.[k]?.ringP95Ms,value=k===1?baselineStream:measured;
    const calibration=stream?.baselineWithin15Percent===true;
    return [k,{p95Ms:valid(value)?value:null,measuredP95Ms:valid(measured)?measured:null,
      maxSliceP95Ms:stream?.k?.[k]?.ringMaxSliceP95Ms??null,legacyP95Ms:legacy,limitMs:1.15*legacy,
      pass:valid(value)&&legacy>0&&value<=1.15*legacy&&(k===1||calibration),calibrated:calibration,usesEnvBaseline:k===1}];
  }));
  const streamRow=streamByK[streamSlices],streamInMsPerCell=streamRow.p95Ms??0,streamPass=streamRow.pass;
  if(streamSlices!==1&&(!stream?.complete||!valid(streamRow.p95Ms)))errors.push('missing complete slice evidence: k='+streamSlices);
  const fits=config.on&&errors.length===0&&residentCells>=needCells&&memoryPass&&streamPass;
  const binding=[];
  if(calls<needCells*cell.calls)binding.push('calls');if(tris<needCells*cell.tris)binding.push('tris');
  if(!memoryPass)binding.push('memory');if(needCells>cityxBudget(TIERMAP[profile]).cells)binding.push('cityxCap');
  if(!streamPass)binding.push('stream');if(errors.length)binding.push('evidence');if(!config.on)binding.push('off');
  const simplifiedRings=config.hlod?.simplifyRings.length??0;
  const ownerNeeded=!config.on||radiusM<current||(['T2','T3'].includes(profile)&&simplifiedRings>0);
  const visibleImpact={ringLod1RadiusM:radiusM,currentRadiusM:current,reductionM:current-radiusM,
    hlod:config.hlod?{...config.hlod,maxErrorM:hlod?.maxErrorM??null,requestedCoveredRadiusM:config.hlod.maxRadiusM,
      coverageComplete:false,coverage:hlod?.coverage}:null,
    none:radiusM===current&&!config.hlod&&config.on};
  Object.assign(source,{environmentP95:env,sharedCardBytes,memoryBytes,memoryPass,pairedLegacyP95Ms:legacy,streamPass,deficitCells:Math.max(0,needCells-residentCells),errors,
    provisional:'Apple M5 Ultra Metal, not phone, not laptop; XH3 and Gate C required'});
  return {id:option.id,option:option.option,profile,config,radiusM,simplifiedRings,streamSlices,needCells,residentCells,calls,tris,residentMiB,
    cardsMiB:sharedCardBytes/MIB,cardMode:config.cards,memoryPass,streamInMsPerCell,streamByK,fits,binding,visibleImpact,ownerNeeded,errors,
    streamFlags:stream?.flags??[],hlod,source};
}

const preference=(a,b)=>Number(a.ownerNeeded)-Number(b.ownerNeeded)||b.radiusM-a.radiusM||
  a.simplifiedRings-b.simplifiedRings||a.streamSlices-b.streamSlices||compare(a.id,b.id);

export function recommendOptions(rows){
  const selected={},profiles={},ownerNeeded={};let hasO1=false,hasO2=false,hasO3=false;
  for(const p of PROFILES){
    const best=rows.filter(r=>r.profile===p&&r.fits===true).slice().sort(preference)[0];
    selected[p]=best?.id??null;profiles[p]=best?structuredClone(best.config):template();
    ownerNeeded[p]=best?.ownerNeeded??true;
    if(best){hasO1||=best.option.includes('O1');hasO2||=best.option.includes('O2');hasO3||=best.option.includes('O3');}
  }
  const option=[hasO1?'O1':null,hasO2?'O2':null,hasO3?'O3':null].filter(Boolean).join('+')||'O0';
  const recommendation={schema:'hp.gfx.ring-choice/1',option,decidedBy:'claude',profiles};
  const verdict=validateRingChoice(recommendation);if(!verdict.ok)throw Error('invalid recommended choice: '+verdict.errors.join('; '));
  return {recommendation,selected,ownerNeeded};
}

export function buildTable({cpu,gpu,ledger:recorded}){
  const merged=mergeLedger(cpu,gpu,recorded),proposals=proposeShares(gpu),grid=optionGrid(),rows=[];
  for(const option of grid)for(const profile of PROFILES){
    const initial=evaluateOption({ledger:merged.ledger,cpu,gpu,option,profile,proposal:proposals[profile]});
    const slice=[1,2,4,8].find(k=>initial.streamByK[k].pass)??1;
    rows.push(slice===1?initial:evaluateOption({ledger:merged.ledger,cpu,gpu,option,profile,streamSlices:slice,proposal:proposals[profile]}));
  }
  const {recommendation,selected,ownerNeeded}=recommendOptions(rows);
  return {schema:'hp.gfx.rb1-options/1',measurementLabel:'Apple M5 Ultra Metal, not phone, not laptop',
    input:{cpuSchema:cpu.schema,gpuSchema:gpu.schema,cpuBase:cpu.base,gpuBase:gpu.base,csvSha256:gpu.inputCsvSha256},
    method:{shares:'Per share profile and metric: max of scene/view p95 of synchronized group sums; six non-ring shares max(0.02, ceil(1.15*need/0.005)*0.005); ring=1-sum. T0 reuses T1 shares with T0 budget totals.',
      memory:'gpuMemMiB - 1.15*max sized scene allocation excluding water/sky/HLOD; no gain at or below the current 10% reservation. Unsized textures mark a memory lower bound and close O3 admission. Then subtract environment bytes, exactly as deriveRows.',
      hlod:'CPU frustum building-group counts replace matched current building-group counts; preserve the measured GPU terrain/other HLOD remainder. Allocation uses the worst resident-geometry delta across the six matched views. No complete annular-coverage claim.',
      stream:'k=1 uses the unchanged ENV paired p95 (O0/deriveRows equivalence). k>1 uses decode + maximum build/publish slice; failed k=1 calibration blocks sliced admission. Compare every k to 1.15*ENV legacy p95.',
      recommendation:'Fitting entries first; ownerNeeded=false, largest radius, fewest simplified rings, fewest slices, stable option id. No fit means on:false. This is a proposal for Claude, not owner approval.',
      memoryPass:'Same residentCells*perCell geometry + whole/window cards arithmetic as deriveRows; no compressed-size proxy.'},
    evidenceComplete:gpu.complete===true&&merged.errors.length===0,
    errors:merged.errors,optionCount:grid.length,rowCount:rows.length,profiles:PROFILES,proposals,rows,recommendation,selected,recommendationOwnerNeeded:ownerNeeded};
}

export function summaryRows(result){
  const categories=[['O0',r=>r.option==='O0'],['best O1',r=>r.option==='O1'],['best O2',r=>r.option==='O2'],
    ['O3',r=>r.option==='O3'],['best combination',r=>r.option.includes('+')]];
  return PROFILES.flatMap(profile=>categories.map(([category,predicate])=>{
    const candidates=result.rows.filter(r=>r.profile===profile&&predicate(r));
    candidates.sort((a,b)=>Number(b.fits)-Number(a.fits)||a.binding.length-b.binding.length||preference(a,b));
    return {category,...candidates[0]};
  }));
}

// Keep each row's full choice configuration and required decision metrics,
// while storing identical per-profile stream tables and cell costs once.
export function serializeOptions(result){
  const streamByProfile={},cellByProfile={};
  const rows=result.rows.map(({source,streamByK,...row})=>{
    streamByProfile[row.profile]??=streamByK;
    cellByProfile[row.profile]??={perCell:source.perCell,fallbackCardBytes:source.fallbackCardBytes};
    return {...row,streamProfile:row.profile,sharedCardBytes:source.sharedCardBytes,memoryBytes:source.memoryBytes,
      environmentP95:source.environmentP95,streamPass:source.streamPass,deficitCells:source.deficitCells};
  });
  return JSON.stringify({...result,
    rowEncoding:'Each row retains its complete profile config. streamProfile resolves the four k measurements in streamByProfile; per-cell costs are in cellByProfile. errors are explicit per row.',
    streamByProfile,cellByProfile,rows})+'\n';
}
const n=value=>Number.isFinite(value)?Number(value.toFixed(3)):'missing';
export function renderMarkdown(result){
  const lines=['# RB1 ring options','','Apple M5 Ultra Metal, not phone, not laptop. Evidence only; phones, XH3 and Gate C remain open.',
    ...(result.evidenceComplete?[]:['','Hardware evidence is incomplete. Rows with missing evidence are closed diagnostics; no measured fit is asserted.']),
    '',`Every optionGrid entry is evaluated: ${result.optionCount} entries × 5 profiles = ${result.rowCount} rows in rb1_options.json.`,
    '','| Profile | Category / option id | Calls left | Tris left | MiB left | Need / resident | Cards MiB | k / p95 ms / legacy limit | Fits | Binding | Visible impact | Owner needed |',
    '|---|---|---:|---:|---:|---|---:|---|---|---|---|---|'];
  for(const r of summaryRows(result)){
    const streams=r.streamByK??result.streamByProfile[r.streamProfile];
    const impact=[];if(r.visibleImpact.reductionM)impact.push(`radius ${r.radiusM} m vs ${r.visibleImpact.currentRadiusM} m`);
    if(r.hlod)impact.push(`HLOD error ≤${n(r.hlod.maxErrorM)} m; requested ${r.hlod.requestedRadiusM} m, tile capped`);
    if(!impact.length)impact.push(r.config.on?'none':'profile OFF');
    lines.push(`| ${r.profile} | ${r.category}: ${r.id} | ${n(r.calls)} | ${n(r.tris)} | ${n(r.residentMiB)} | ${r.needCells} / ${r.residentCells} | ${n(r.cardsMiB)} (${r.cardMode}) | ${r.streamSlices} / ${n(r.streamInMsPerCell)} / ${n(streams[r.streamSlices].limitMs)} | ${r.fits} | ${r.binding.join(', ')||'none'} | ${impact.join('; ')} | ${r.ownerNeeded} |`);
  }
  lines.push('','O0 equivalence uses whole cards and k=1; the summary may show window cards or a calibrated slice when those reduce a binding constraint.',
    'Each category summary prefers fitting rows, fewer binding constraints, then the recommendation ordering. A nonfitting summary row is diagnostic.',
    'A no-gain O3 retains current shares/reservation in its remaining-budget columns and carries blocking errors; its raw candidate shares appear below.',
    'Window card maxima cover the RB1a geometry-worst and top 20 building-count windows. HLOD covered radius is a request under the existing tile cap; complete annular coverage is unproven.',
    '','## Proposed shares','', '| Profile (share source) | Calls ring share | Triangles ring share | Ring memory reservation MiB | No gain / errors |','|---|---:|---:|---:|---|');
  for(const p of PROFILES){const v=result.proposals[p];lines.push(`| ${p} (${v.shareProfile}) | ${n(v.proposedShares.callsTotal[RING])} | ${n(v.proposedShares.trisTotal[RING])} | ${n(v.ringMemMiB)} | ${v.noGain}: ${v.errors.join('; ')||'none'} |`);}
  lines.push('','Raw proposed shares below retain no-gain values for review; they are never emitted as an invalid choice.',
    'For each metric, six non-ring groups use max(0.02, ceil(1.15 × maximum scene/view p95 ÷ profile budget ÷ 0.005) × 0.005). The ring receives the remainder. T0 uses T1 shares.',
    '','| Profile | Metric | Kits | Street | Veg | Landmarks | Traffic / NPC / actors | Water / sky / HLOD / cityx | Post / UI |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|');
  for(const p of PROFILES)for(const metric of METRICS)lines.push(`| ${p} | ${metric} | ${GROUPS.map(g=>n(result.proposals[p].proposedShares[metric][g])).join(' | ')} |`);
  lines.push('','Measured needs and full precision are recorded in rb1_options.json.',
    '',`RB1_RECOMMEND ${JSON.stringify(result.recommendation)}`,'',`Selected option ids: ${JSON.stringify(result.selected)}`,
    `Owner review needed by profile (including OFF): ${JSON.stringify(result.recommendationOwnerNeeded)}`,
    '','This is a validateRingChoice-valid recommendation for review. It does not record a RING_BUDGET_CHOICE decision, owner approval, runtime enablement, phone fit, XH3 or Gate C.','');
  return lines.join('\n');
}

async function main(args){
  if(args.length===1&&args[0]==='--help'){console.log('node tools/gfx/rb1_table.mjs --cpu <json> --gpu <json> --out <json> --md <markdown>');return;}
  const options={};for(let i=0;i<args.length;i+=2){const name={'--cpu':'cpu','--gpu':'gpu','--out':'out','--md':'md'}[args[i]];
    if(!name||!args[i+1]||args[i+1].startsWith('--')||Object.hasOwn(options,name))throw Error('invalid argument '+args[i]);options[name]=args[i+1];}
  for(const key of ['cpu','gpu','out','md'])if(!options[key])throw Error('--'+key+' required');
  const cpuBytes=fs.readFileSync(options.cpu),gpuBytes=fs.readFileSync(options.gpu),ledgerBytes=fs.readFileSync(path.join(ROOT,'docs/gfx/xb8c1_ledger.json'));
  const cpu=JSON.parse(cpuBytes),ledger=JSON.parse(ledgerBytes);
  const declared=/^RB1A_SCALE_DIR (\S+) (\S+)/m.exec(fs.readFileSync(path.join(ROOT,'docs/RB1a_REPORT.md'),'utf8'));
  if(!declared||path.resolve(declared[1])!==path.resolve(cpu.scale.directory)||declared[2]!==cpu.scale.partitionFingerprintSha256)
    throw Error('CPU scale directory must match the RB1a report anchor');
  const costEvidence=verifyCpuCosts(cpu,fs.readFileSync(path.join(cpu.scale.directory,'cost-ledger.json.gz')));
  for(const p of PROFILES){ledger.profiles[p].cell=costEvidence.profiles[p].cell;ledger.profiles[p].cards.fallbackBytes=costEvidence.profiles[p].fallbackBytes;}
  const result=buildTable({cpu,gpu:JSON.parse(gpuBytes),ledger});
  const sha=b=>createHash('sha256').update(b).digest('hex');
  result.input.sha256={cpu:sha(cpuBytes),gpu:sha(gpuBytes),recordedLedger:sha(ledgerBytes)};
  result.input.costLedger=costEvidence;
  fs.mkdirSync(path.dirname(options.out),{recursive:true});fs.mkdirSync(path.dirname(options.md),{recursive:true});
  fs.writeFileSync(options.out,serializeOptions(result));fs.writeFileSync(options.md,renderMarkdown(result));
  console.log(JSON.stringify({schema:result.schema,options:result.optionCount,rows:result.rowCount,fitting:result.rows.filter(r=>r.fits).length,errors:result.errors}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main(process.argv.slice(2)).catch(e=>{console.error(e.stack);process.exitCode=1;});
