// Evidence only: two ledgers beside unchanged RB1 O0. No runtime consumer.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {p95,synchronizedP95,TIERMAP} from './ring_budget.mjs';
import {BUDGET,SHARES,PROFILES} from '../../js/gfx/budget.js';
import {worstNeedCells} from './ring_regions.mjs';
import {cityxBudget} from '../../js/cityx_policy.js';

export const RING_ACCOUNT_SCHEMA='hp.gfx.ring-account/1';
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const MIB=1048576,RING='water_sky_hlod_cityx';
const INPUTS={cpu:'docs/gfx/rb1_cpu.json',gpu:'docs/gfx/rb1_gpu.json',options:'docs/gfx/rb1_options.json',
  frame:'docs/gfx/ring_frame.json',env:'docs/gfx/ring_env_mac.json',cards:'docs/gfx/ring_cards.json'};
const LEGACY=['calls','tris','residentMiB','residentCells','needCells','fits','cardsMiB'];
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const unique=xs=>[...new Set(xs)];
function numeric(value,name,errors,{positive=false,signed=false,integer=false}={}){
  if(!finite(value)||(!signed&&value<0)||(positive&&value<=0)||(integer&&!Number.isInteger(value))){
    errors.push(name+': missing/invalid '+(positive?'positive':'finite')+' number');return null;
  }
  return value;
}
function list(value,name,errors,{empty=false}={}){
  if(!Array.isArray(value)||(!empty&&!value.length)){errors.push(name+': missing/invalid array');return null;}
  return value;
}
const known=xs=>xs.every(v=>v!==null&&finite(v));

/** RB1 OFF: p95 of synchronized group sums per view, then maximum view.
 * Memory uses the independent maximum allocation plus maximum recovered bytes.
 * Without recovery residentMiB is explicitly a lower bound, not an assumed zero.
 */
export function offFrame(gpu,frame,profile){
  const errors=[],prefix='gpu.profiles.'+profile+'.split';
  const split=gpu?.profiles?.[profile]?.split;
  if(split?.complete!==true)errors.push(prefix+'.complete: expected true');
  const views=list(split?.views,prefix+'.views',errors);
  const columns=list(gpu?.groupColumns,'gpu.groupColumns',errors);
  const result={calls:null,tris:null,logicalMiB:null,recoveredTextureBytes:null,recoveredMiB:null,
    residentMiB:null,memoryLowerBound:true,errors};
  if(!views)return result;
  for(const [metric,columnMetric]of [['calls','callsTotal'],['tris','trisTotal']]){
    const before=errors.length;
    const indices=columns?.flatMap((c,i)=>typeof c==='string'&&c.endsWith('.'+columnMetric)?[i]:[])??[];
    for(const group of Object.keys(SHARES.T3[columnMetric])){
      const name=group+'.'+columnMetric;
      if(!columns||columns.filter(c=>c===name).length!==1)errors.push('gpu.groupColumns.'+name+': required exactly once');
    }
    if(columns&&new Set(columns).size!==columns.length)errors.push('gpu.groupColumns: duplicate columns');
    const maxima=[];
    for(const [vi,view]of views.entries()){
      const label=prefix+'.views['+vi+']';
      const frames=list(view?.frames,label+'.frames',errors),sums=[];
      if(!frames)continue;
      if(frames.length!==4)errors.push(label+'.frames: expected four synchronized frames');
      for(const [fi,f]of frames.entries()){
        let sum=0,complete=true;
        for(const i of indices){
          const n=numeric(f?.[i],label+'.frames['+fi+'].'+columns[i],errors);
          if(n===null)complete=false;else sum+=n;
        }
        if(complete&&indices.length)sums.push(sum);
      }
      if(sums.length===frames.length&&sums.length)maxima.push(p95(sums));
    }
    if(errors.length===before&&maxima.length===views.length)result[metric]=Math.max(...maxima);
  }
  const allocations=views.map((v,i)=>numeric(v?.allocation?.allocatedBytes,
    prefix+'.views['+i+'].allocation.allocatedBytes',errors));
  if(known(allocations))result.logicalMiB=Math.max(...allocations)/MIB;
  const unknown=views.map((v,i)=>numeric(v?.allocation?.unknownTextures,
    prefix+'.views['+i+'].allocation.unknownTextures',errors,{integer:true}));
  const auditPrefix='frame.profiles.'+profile+'.control.views';
  const controls=frame?.profiles?.[profile]?.control?.views;
  if(Array.isArray(controls)&&controls.length){
    const before=errors.length,recoveries=[];
    for(const [i,view]of controls.entries()){
      const label=auditPrefix+'['+i+'].textureAudit',audit=view?.textureAudit;
      const unsized=list(audit?.unsized,label+'.unsized',errors,{empty:true});
      const unresolved=list(audit?.unresolved,label+'.unresolved',errors,{empty:true});
      if(unresolved?.length)errors.push(label+'.unresolved: unrecovered textures; memory is a lower bound');
      const bytes=unsized?.map((t,j)=>numeric(t?.bytes,label+'.unsized['+j+'].bytes',errors));
      if(known(unknown)&&unsized&&unsized.length<Math.max(...unknown))errors.push(label+'.unsized: incomplete recovery');
      if(bytes&&known(bytes))recoveries.push(bytes.reduce((a,b)=>a+b,0));
    }
    if(errors.length===before&&known(unknown)&&recoveries.length===controls.length){
      result.recoveredTextureBytes=Math.max(...recoveries);result.memoryLowerBound=false;
    }
  }else if(known(unknown)&&Math.max(...unknown)===0){
    result.recoveredTextureBytes=0;result.memoryLowerBound=false;
  }else errors.push(auditPrefix+': missing texture recovery; memory is a lower bound');
  if(result.recoveredTextureBytes!==null)result.recoveredMiB=result.recoveredTextureBytes/MIB;
  if(result.logicalMiB!==null)result.residentMiB=result.recoveredMiB===null?result.logicalMiB:result.logicalMiB+result.recoveredMiB;
  return result;
}

/** Keep pre-existing HLOD and shared targets visible, outside ring-specific share. */
export function splitEnvironment(gpu,env,profile){
  const errors=[],prefix='env.profiles.'+profile+'.allocation',allocation=env?.profiles?.[profile]?.allocation;
  const by=allocation?.bySubsystem;
  const bytes=Object.fromEntries(['water','sky','hlod','shared'].map(k=>[k,numeric(by?.[k],prefix+'.bySubsystem.'+k,errors)]));
  const totalBytes=numeric(allocation?.allocatedBytes,prefix+'.allocatedBytes',errors);
  const environment=gpu?.environment?.profiles?.[profile]?.environment;
  const gpuBytes=numeric(environment?.allocatedBytes,'gpu.environment.profiles.'+profile+'.environment.allocatedBytes',errors);
  const ringSpecificBytes=known([bytes.water,bytes.sky])?bytes.water+bytes.sky:null;
  const sumMatches=known([...Object.values(bytes),totalBytes,gpuBytes])&&
    Object.values(bytes).reduce((a,b)=>a+b,0)===totalBytes&&totalBytes===gpuBytes;
  if(!sumMatches)errors.push(prefix+': subsystem sum / RB1 environment allocation mismatch');
  const label='gpu.environment.profiles.'+profile+'.environment.frames';
  const frames=list(environment?.frames,label,errors),ringSpecificP95={calls:null,tris:null};
  for(const metric of ['calls','tris']){
    const before=errors.length,sums=[];
    for(const [i,f]of (frames??[]).entries()){
      const water=numeric(f?.water?.[metric],label+'['+i+'].water.'+metric,errors);
      const sky=numeric(f?.sky?.[metric],label+'['+i+'].sky.'+metric,errors);
      if(known([water,sky]))sums.push(water+sky);
    }
    if(frames&&errors.length===before)ringSpecificP95[metric]=p95(sums);
  }
  let combinedP95=null;
  // This old combined cost is diagnostic only; never subtract it from the new share.
  try{combinedP95=synchronizedP95(frames);}catch(error){errors.push(label+': '+error.message);}
  return {ringSpecificBytes,preExistingHlodBytes:bytes.hlod,sharedTargetBytes:bytes.shared,
    totalBytes,sumMatches,ringSpecificP95,combinedP95,errors:unique(errors)};
}

// Compact RFRAME K rows use rowColumns. Pair actual in-ring ON and OFF by view;
// never use a core control, a precomputed delta column, or a different radius.
function measuredIncrement(frame,profile,radiusM,errors){
  if(frame?.complete!==true)return null;
  const prefix='frame.profiles.'+profile+'.rows',columns=frame?.rowColumns,rows=frame?.profiles?.[profile]?.rows;
  const fields=['view','state','radius','cells','calls','tris','MiB'];
  if(!Array.isArray(columns)||fields.some(k=>columns.filter(c=>c===k).length!==1)||!Array.isArray(rows)){
    errors.push(prefix+': missing/invalid K rowColumns or rows');return null;
  }
  const poses=frame?.poses;
  const inRing=id=>typeof id==='string'&&Array.isArray(poses)&&poses.some(p=>
    typeof p?.id==='string'&&(id===p.id+'_walk'||id===p.id+'_high'));
  const records=rows.map(r=>Object.fromEntries(fields.map(k=>[k,r?.[columns.indexOf(k)]])));
  const on=records.filter(r=>inRing(r.view)&&['ON_small','ON_current'].includes(r.state)&&r.radius===radiusM);
  if(!on.length){errors.push(prefix+': matching in-ring K ON rows missing for radius '+radiusM);return null;}
  const before=errors.length,deltas={calls:[],tris:[],residentMiB:[]};
  const seen=new Set();
  for(const r of on){
    const off=records.filter(q=>q.view===r.view&&q.state==='OFF'&&q.radius===null&&q.cells===0);
    if(off.length!==1||seen.has(r.view)){
      errors.push(prefix+'.'+r.view+': matching unique K OFF/ON pair required');continue;
    }
    seen.add(r.view);
    numeric(r.cells,prefix+'.'+r.view+'.cells',errors,{positive:true,integer:true});
    for(const [metric,key]of [['calls','calls'],['tris','tris'],['residentMiB','MiB']]){
      const a=numeric(off[0][key],prefix+'.'+r.view+'.OFF.'+key,errors);
      const b=numeric(r[key],prefix+'.'+r.view+'.ON.'+key,errors);
      if(known([a,b]))deltas[metric].push(b-a);
    }
  }
  if(errors.length!==before)return null;
  return {...Object.fromEntries(Object.entries(deltas).map(([k,v])=>[k,Math.max(...v)])),pairedViews:on.length};
}

function metric(off,increment,budget,lowerBound=false){
  const total=known([off,increment])?off+increment:null;
  const headroom=total===null?null:budget-total;
  return {off,increment,total,budget,headroom,pass:headroom!==null&&headroom>=0&&!lowerBound,
    preExistingOver:off===null?null:off>budget};
}

/** Pure calculation. CLI attaches raw-byte inputSha256 after reading inputs. */
export function buildAccount({cpu,gpu,options,frame,env,cards}={}){
  const errors=[];
  for(const [name,input,schema]of [['cpu',cpu,'rb1-cpu'],['gpu',gpu,'rb1-gpu'],['options',options,'rb1-options'],
    ['frame',frame,'ring-frame'],['env',env,'ring-env-mac'],['cards',cards,'ring-cards']]){
    if(input?.schema!=='hp.gfx.'+schema+'/1')errors.push(name+'.schema: expected hp.gfx.'+schema+'/1');
  }
  if(typeof frame?.complete!=='boolean')errors.push('frame.complete: missing/invalid boolean');
  const rows=[];
  for(const profile of PROFILES){
    const baseErrors=[...errors],b=BUDGET[profile],off=offFrame(gpu,frame,profile);
    const environment=splitEnvironment(gpu,env,profile);
    const candidates=Array.isArray(options?.rows)?options.rows.filter(r=>r?.profile===profile&&r.id==='O0/current/current/whole'):[];
    if(candidates.length!==1)baseErrors.push('options.rows.'+profile+': unique O0/current/current/whole required');
    const old=candidates.length===1?candidates[0]:null,legacy={};
    for(const k of LEGACY){
      if(k==='fits'){
        legacy[k]=typeof old?.[k]==='boolean'?old[k]:null;
        if(legacy[k]===null)baseErrors.push('options.rows.'+profile+'.fits: missing/invalid boolean');
      }else legacy[k]=numeric(old?.[k],'options.rows.'+profile+'.'+k,baseErrors,{signed:['calls','tris','residentMiB'].includes(k)});
    }
    const perCell=Object.fromEntries(['calls','tris','geometryBytes'].map(k=>[k,
      numeric(options?.cellByProfile?.[profile]?.perCell?.[k],'options.cellByProfile.'+profile+'.perCell.'+k,baseErrors,{positive:true})]));
    const plannedBytes=numeric(cpu?.profiles?.[profile]?.wholeCardBytes,'cpu.profiles.'+profile+'.wholeCardBytes',baseErrors);
    if(known([plannedBytes,legacy.cardsMiB])&&plannedBytes/MIB!==legacy.cardsMiB)baseErrors.push('cpu.profiles.'+profile+'.wholeCardBytes: legacy cardsMiB mismatch');
    const runtimeMiB=numeric(cards?.memory?.borrowedMiBWhole,'cards.memory.borrowedMiBWhole',baseErrors);
    const shareProfile=profile==='T0'?'T1':profile,share=SHARES[shareProfile];
    const calls=environment.ringSpecificP95.calls===null?null:share.callsTotal[RING]*b.callsTotal-environment.ringSpecificP95.calls;
    const tris=environment.ringSpecificP95.tris===null?null:share.trisTotal[RING]*b.trisTotal-environment.ringSpecificP95.tris;
    const residentMiB=environment.ringSpecificBytes===null?null:.10*b.gpuMemMiB-environment.ringSpecificBytes/MIB;
    const cap=cityxBudget(TIERMAP[profile]).cells;
    const slots=known([calls,tris,residentMiB,runtimeMiB,...Object.values(perCell)])?
      Math.max(0,Math.min(cap,Math.floor(Math.min(calls/perCell.calls,tris/perCell.tris,(residentMiB-runtimeMiB)*MIB/perCell.geometryBytes)))):null;
    const radii=[b.kitLodRadiusM[1],...(profile==='T3'?[315]:profile==='T2'?[220]:[])];
    for(const radiusM of radii){
      const rowErrors=[...baseErrors,...off.errors,...environment.errors],needCells=worstNeedCells(radiusM).count;
      const measured=measuredIncrement(frame,profile,radiusM,rowErrors);
      const increment=measured??{calls:perCell.calls===null?null:needCells*perCell.calls,
        tris:perCell.tris===null?null:needCells*perCell.tris,
        residentMiB:known([perCell.geometryBytes,runtimeMiB])?needCells*perCell.geometryBytes/MIB+runtimeMiB:null};
      const wholeFrame={calls:metric(off.calls,increment.calls,b.callsTotal),tris:metric(off.tris,increment.tris,b.trisTotal),
        residentMiB:metric(off.residentMiB,increment.residentMiB,b.gpuMemMiB,off.memoryLowerBound),
        incrementSource:measured?'measured-on-minus-off':'offline-estimate',measured:measured!==null,
        memoryLowerBound:off.memoryLowerBound,logicalOffMiB:off.logicalMiB,recoveredTextureBytes:off.recoveredTextureBytes,
        recoveredTextureMiB:off.recoveredMiB,pairedKViews:measured?.pairedViews??null};
      const binding=[];
      for(const [key,name]of [['calls','calls'],['tris','tris'],['residentMiB','memory']]){
        const value=wholeFrame[key];
        if(value.preExistingOver)binding.push(name+'-pre-existing');
        else if(value.headroom!==null&&value.headroom<0)binding.push(name);
      }
      if(off.memoryLowerBound)binding.push('memory-lower-bound');
      if(slots===null||slots<needCells)binding.push('share-slots');
      if(!measured)binding.push('unmeasured-increment');
      if(rowErrors.length)binding.push('input');
      rows.push({profile,radiusM,needCells,legacy:{...legacy},perCell:{...perCell},wholeFrame,
        environment:structuredClone(environment),shareAccounted:{shareProfile,calls,tris,residentMiB,slots,cityxCap:cap,
          slotsCoverNeed:slots!==null&&slots>=needCells},
        cards:{legacyPlannedMiB:legacy.cardsMiB,runtimeMiB,source:'docs/gfx/ring_cards.json memory.borrowedMiBWhole'},
        hlod:'pre-existing',fits:false,claim:'none',binding,errors:unique(rowErrors)});
    }
  }
  return {schema:RING_ACCOUNT_SCHEMA,measurementLabel:'Apple M5 Ultra Metal, not phone, not laptop',ringState:'O0/OFF',
    claim:'none',fits:false,ringFrameComplete:frame?.complete===true,
    method:{off:'Maximum view p95 of synchronized whole-frame group sums; maximum logical allocation plus maximum recovered unsized texture bytes.',
      increment:'Offline: worstNeedCells(radius) times per-cell cost, plus runtime card MiB once. Complete matching K rows: maximum paired ON minus OFF by metric.',
      share:'Existing environment share less synchronized water+sky only; 10% memory less water+sky only. HLOD and shared targets remain in OFF.',
      memory:'Logical allocation excludes driver overhead. Unrecovered textures leave an explicit lower bound; memory pass remains false.',
      admission:'Evidence only; metric pass and share slots are arithmetic, never a measured fit or runtime admission.'},
    rows,errors:unique(rows.flatMap(r=>r.errors))};
}

function sorted(value,label='account'){
  if(typeof value==='number'){
    if(!finite(value))throw Error(label+': nonfinite number');
    return Number.isInteger(value)?value:Number(value.toFixed(6));
  }
  if(Array.isArray(value))return value.map((v,i)=>sorted(v,label+'['+i+']'));
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k],label+'.'+k)]));
  if(value===null||typeof value==='string'||typeof value==='boolean')return value;
  throw Error(label+': invalid value');
}
export function serializeAccount(account){
  const encoded=JSON.stringify(sorted(account))+'\n';
  if(Buffer.byteLength(encoded)>65536)throw Error('ring account exceeds 64 KiB');
  return encoded;
}

export function renderAccountMarkdown(account){
  const a=sorted(account),n=v=>finite(v)?v.toFixed(3):'unknown';
  const oldNew=a.rows.map(r=>`| ${r.profile} / ${r.radiusM} | ${r.legacy.calls} / ${r.legacy.tris} / ${n(r.legacy.residentMiB)} | ${r.needCells} | ${r.wholeFrame.calls.off} / ${r.wholeFrame.tris.off} / ${n(r.wholeFrame.residentMiB.off)}${r.wholeFrame.memoryLowerBound?' (lower bound)':''} | ${r.wholeFrame.calls.increment} / ${r.wholeFrame.tris.increment} / ${n(r.wholeFrame.residentMiB.increment)} | ${r.wholeFrame.calls.headroom} / ${r.wholeFrame.tris.headroom} / ${n(r.wholeFrame.residentMiB.headroom)} | ${r.binding.join(', ')} |`).join('\n');
  const current=PROFILES.map(p=>a.rows.find(r=>r.profile===p));
  const allocations=current.map(r=>{const e=r.environment;return `| ${r.profile} | ${e.ringSpecificBytes} | ${e.preExistingHlodBytes} | ${e.sharedTargetBytes} | ${e.totalBytes} | ${e.sumMatches} |`;}).join('\n');
  const shares=current.map(r=>`| ${r.profile} | ${r.shareAccounted.calls} / ${r.shareAccounted.tris} / ${n(r.shareAccounted.residentMiB)} | ${r.shareAccounted.slots} | ${n(r.cards.legacyPlannedMiB)} | ${n(r.cards.runtimeMiB)} |`).join('\n');
  return `# RACCT — ring accounting beside RB1\n\n${a.measurementLabel}. Ring remains O0/OFF; every row has fits:false and claim:"none". Each offline row is an **offline estimate, not a fit**. Metric pass and share slots express arithmetic only.\n\nLegacy columns copy the O0/current/current/whole row verbatim before serialization (fractions round to six decimals). Each smaller-radius row retains that same legacy baseline. Whole-frame columns use the measured RB1 OFF frame plus an estimated ring increment against the whole-frame budget. HLOD is pre-existing.\n\n| Profile / radius m | Legacy left calls / tris / MiB | Need | OFF calls / tris / MiB | Increment calls / tris / MiB | Whole-frame headroom calls / tris / MiB | Binding |\n|---|---|---:|---|---|---|---|\n${oldNew}\n\nEnvironment allocation in bytes; all four subsystems reconcile with RB1. Water+sky is ring-specific for the share calculation. HLOD and shared render/depth targets are already in OFF and are charged once in the whole-frame ledger.\n\n| Profile | Ring water+sky B | Pre-existing HLOD B | Shared targets B | Total B | Sum matches |\n|---|---:|---:|---:|---:|---|\n${allocations}\n\n| Profile | Accounted share left calls / tris / MiB | Slots (cityx capped) | Legacy planned cards MiB | Runtime cards MiB |\n|---|---|---:|---:|---:|\n${shares}\n\nOFF calls/tris: sum groups in each synchronized frame, p95 per view, then maximum view. OFF memory: maximum logical allocation plus maximum recovered unsized bytes from RFRAME controls. T3/T2 add 11184812 B (10.666668 MiB); other profiles retain unknown recovery and memoryLowerBound:true. Lower-bound memory cannot pass. Logical bytes exclude driver overhead.\n\nThe share ledger subtracts p95 of per-frame water+sky sums, not water+sky+HLOD. Slots use the minimum of calls, tris and geometry bytes after runtime cards, capped by cityxBudget. Runtime card bytes come from docs/gfx/ring_cards.json memory.borrowedMiBWhole; the old planned bake remains visible.\n\nThe increment is worstNeedCells(radius) × per-cell cost plus runtime card MiB once. RFRAME complete=${a.ringFrameComplete}; ${a.ringFrameComplete?'matching in-ring K pairs provide measured ON−OFF deltas where available.':'its in-ring K OFF/ON rows remain unmeasured after the shader exceeded 16 texture units.'} Only complete matching in-ring K pairs can switch to measured ON−OFF deltas; this does not create a fit claim.\n\nStill to measure: in-ring K rows, laptop D3D11 and phone results; stream = RHITCH. No K1, RADMIT or owner decision follows. Raw input SHA-256 values are stored by repo path in ring_account.json.\n`;
}

function repoFile(value){
  const file=path.resolve(ROOT,value),relative=path.relative(ROOT,file);
  if(!relative||relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative))throw Error(value+': output must be a repo file');
  // Refuse symlinks in every existing component, including the output itself.
  let cursor=ROOT;
  for(const component of relative.split(path.sep)){
    cursor=path.join(cursor,component);
    try{if(fs.lstatSync(cursor).isSymbolicLink())throw Error(value+': symlink output path');}
    catch(error){if(error.code!=='ENOENT')throw error;}
  }
  return file;
}
function main(args){
  let check=false;
  const paths={out:'docs/gfx/ring_account.json',md:'docs/gfx/RING_ACCOUNT.md'},seen=new Set();
  for(let i=0;i<args.length;i++){
    const arg=args[i];
    if(seen.has(arg))throw Error('duplicate argument '+arg);seen.add(arg);
    if(arg==='--check'){check=true;continue;}
    const name={'--out':'out','--md':'md'}[arg];
    if(!name||!args[i+1]||args[i+1].startsWith('--'))throw Error('invalid argument '+arg);
    paths[name]=args[++i];
  }
  const out=repoFile(paths.out),md=repoFile(paths.md);
  if(out===md)throw Error(paths.md+': JSON and Markdown paths must differ');
  const protectedFiles=[...Object.values(INPUTS),'tools/gfx/ring_account.mjs','tools/gfx/ring_budget.mjs','js/gfx/budget.js'];
  for(const file of [out,md])if(protectedFiles.some(p=>path.resolve(ROOT,p)===file))throw Error(path.relative(ROOT,file)+': protected input/source file');
  const input={},inputSha256={};
  for(const [key,file]of Object.entries(INPUTS)){
    try{const bytes=fs.readFileSync(path.join(ROOT,file));input[key]=JSON.parse(bytes);inputSha256[file]=createHash('sha256').update(bytes).digest('hex');}
    catch(error){throw Error(file+': '+error.message);}
  }
  const account={...buildAccount(input),inputSha256};
  const outputs=[[out,serializeAccount(account)],[md,renderAccountMarkdown(account)]];
  if(check){
    for(const [file,text]of outputs){
      let actual;try{actual=fs.readFileSync(file,'utf8');}catch(error){throw Error(path.relative(ROOT,file)+': '+error.message);}
      if(actual!==text)throw Error(path.relative(ROOT,file)+': differs from regeneration');
    }
  }else for(const [file,text]of outputs){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);}
  console.log(JSON.stringify({schema:account.schema,check,rows:account.rows.length,claim:'none',fits:false}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{main(process.argv.slice(2));}catch(error){console.error(error.message);process.exitCode=1;}
}
