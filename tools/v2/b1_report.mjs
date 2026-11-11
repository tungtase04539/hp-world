#!/usr/bin/env node
// Read-only B1 ingestion. Importing installs no handler and performs no IO.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {TextDecoder} from 'node:util';
import {parseV2BotLine, V2_BOT_LOG_SCHEMA} from '../../server/bots/v2_scenarios.mjs';
import {loadSimTables, runSim} from '../economy_sim_v2.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
// Engineering ceilings for this offline reader, NOT economy/owner thresholds.
// Options may LOWER these ceilings; exceeding one aborts, never truncates/evicts.
const CEILINGS = Object.freeze({files:32, runs:32, rowsPerFile:300000, rowsTotal:600000,
  bytesPerFile:128*1024*1024, bytesTotal:256*1024*1024, receipts:200000,
  actorsPerRun:2000, actorsTotal:8000, stateBytes:64*1024*1024});
const PROFILES = ['it','vua','cham','u18'];
const MILESTONES = ['outfit','basic','kha','vip','dai_gia'];
const SUM_KEYS = ['walletRows','walletNet','walletGross','walletCost','passiveRows','passiveCredits'];
const FINANCE_KEYS = ['activeGross','passiveApplied','livingDebits','transfers','refunds','seedGrants','purchases','otherKnownDebits'];
const TABLES = ['economy','ranks','jobs','houses','shops','fleet','needs'].map(n => `content/v2/${n}.json`);
const PROTECTED = [...TABLES,'tools/economy_sim_v2.mjs','docs/v2/economy_sim_v2.json','docs/v2/ECONOMY_SIM.md'];
const SOURCES = [...PROTECTED,'tools/v2/b1_report.mjs','server/bots/v2_scenarios.mjs','docs/v2/I1_BOTS.md',
  'server/src/game/jobs4/pay.js','server/src/game/quest3_store.js','server/src/game/passive.js',
  'server/src/game/shop4.js','server/src/game/fleet.js','server/src/game/services.js','server/src/game/life.js',
  'js/shared/v2/needs/daily_costs.js','js/shared/v2/fleet.js','js/shared/v2/shop_sim.js',
  'js/shared/jobs3.js','js/shared/quest3_catalog.js','js/shared/economy.js','js/shared/home.js',
  'js/shared/v2/econ.js','js/shared/v2/own.js','js/shared/v2/clock.js','js/shared/v2/ids.js'];
const LABOUR = new Set(['job_wage','job4_wage','shop4_counter','svc_wage','talent_role_wage']);
const PASSIVE = new Map([['shop4_passive','shop'],['fleet_accrual','fleet'],['service',null]]);
const TRANSFERS = new Set(['v2_till','till_collect','fleet_collect']);
const PURCHASES = new Set(['house_buy','front_buy','shop_upgrade','fleet_buy','furniture_buy']);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const zeros = keys => Object.fromEntries(keys.map(key => [key,0]));
const sums = () => zeros(SUM_KEYS);
const finance = () => zeros(FINANCE_KEYS);
const identityOf = row => Object.fromEntries(['baseHash','sourceHash','configHash','harnessHash','seed'].map(k => [k,row[k]]));
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const sumInto = (target, source, keys, at) => {
  for(const key of keys) {
    const value = target[key] + source[key];
    if(!Number.isSafeInteger(value))fail('integer_overflow',at);
    target[key] = value;
  }
};
function fail(code, at) {
  const error = new Error('b1_'+code);
  error.b1Code = 'b1_'+code;
  if(at?.path !== undefined)error.inputPath = at.path;
  if(at?.line !== undefined)error.line = at.line;
  throw error;
}
function limitsOf(input = {}) {
  if(!input || typeof input !== 'object' || Array.isArray(input))fail('limit_option');
  for(const [key,value] of Object.entries(input))
    if(!Object.hasOwn(CEILINGS,key) || !Number.isSafeInteger(value) || value<1 || value>CEILINGS[key])fail('limit_option');
  return {...CEILINGS,...input};
}
function spendState(budget, bytes, at) {
  budget.stateBytes += bytes;
  if(budget.stateBytes > budget.limits.stateBytes)fail('limit_stateBytes',at);
}
const within = (value,low,high) => Number.isFinite(value) && value>=low && value<=high;
const ratio = (numerator,denominator) => denominator>0 ? numerator/denominator : null;
// Integer cross-products via BigInt preserve the inclusive one-dong boundaries.
const percentAtMost = (n,d,p) => BigInt(n)*100n <= BigInt(d)*BigInt(p);
const percentBetween = (n,d,low,high) => BigInt(n)*100n >= BigInt(d)*BigInt(low) && percentAtMost(n,d,high);

function pathValue(value) {
  if(typeof value!=='string' || !value || value.length>4096 || /[\x00-\x1f\x7f]/.test(value) ||
    value.split(/[\\/]/).some(part=>part==='..' || /^\.git/i.test(part) || ['.claude','.codex','.vscode','node_modules'].includes(part.toLowerCase())))fail('unsafe_path');
  return path.resolve(value);
}
async function noSymlinks(absolute, {missing = false} = {}) {
  let current = path.parse(absolute).root;
  for(const part of absolute.slice(current.length).split(path.sep).filter(Boolean)) {
    current = path.join(current,part);
    let stat;
    try {stat = await fsp.lstat(current);} catch(e) {
      if(missing && e.code==='ENOENT')return;
      fail('input_read',{path:absolute,line:1});
    }
    if(stat.isSymbolicLink())fail('unsafe_path',{path:absolute,line:1});
  }
}
async function outputLocation(value, inputs) {
  if(value===undefined)fail('out_dir_required');
  const dir = pathValue(value);
  if(dir===path.parse(dir).root || dir===ROOT || dir===process.cwd() ||
    ROOT.startsWith(dir+path.sep))fail('unsafe_path');
  await noSymlinks(dir,{missing:true});
  let stat;
  try {stat=await fsp.lstat(dir);} catch(e) {if(e.code!=='ENOENT')fail('output_io');}
  if(stat && !stat.isDirectory())fail('unsafe_path');
  const targets = ['b1_report.json','b1_report.md'].map(name => path.join(dir,name));
  if(targets.some(target=>inputs.includes(target)))fail('unsafe_path');
  for(const target of targets) {
    try {await fsp.lstat(target);} catch(e) {if(e.code==='ENOENT')continue;fail('output_io');}
    fail('output_exists');
  }
  return {dir,targets};
}
async function readCapture(input, index, budget, receipts) {
  const at = {path:input,line:1};
  await noSymlinks(input);
  let handle;
  try {handle=await fsp.open(input,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);}
  catch {fail('input_read',at);}
  try {
    const stat = await handle.stat();
    if(!stat.isFile())fail('unsafe_path',at);
    if(stat.size>budget.limits.bytesPerFile)fail('limit_bytesPerFile',at);
    if(budget.bytes+stat.size>budget.limits.bytesTotal)fail('limit_bytesTotal',at);
    const capture = {path:input,index,bytes:0,lines:0,actors:new Map(),totals:sums(),finance:finance(),
      gaps:new Map(),moneySources:new Map(),passiveSources:new Map(),reconciliations:0,actions:0,tickRows:0,
      duplicateReceipts:0,receiptRows:0,minimum:null,stop:null,start:null,runId:null,identity:null,metadata:null};
    const fileHash=createHash('sha256'), decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
    const lineBuffer=Buffer.alloc(V2_BOT_LOG_SCHEMA.maxLineBytes);
    let lineBytes=0;
    const consume = () => {
      at.line=capture.lines+1;
      if(capture.lines>=budget.limits.rowsPerFile)fail('limit_rowsPerFile',at);
      if(budget.rows>=budget.limits.rowsTotal)fail('limit_rowsTotal',at);
      const encoded=lineBuffer.subarray(0,lineBytes);
      let text,row;
      try {text=decoder.decode(encoded);} catch {fail('utf8',at);}
      try {row=parseV2BotLine(text);} catch {fail('schema',at);}
      // Ordering is checked on the ORIGINAL file before cross-file deduplication.
      ingestRow(capture,row,hash(encoded),encoded.length+1,at,budget,receipts);
      capture.lines++; budget.rows++; lineBytes=0;
    };
    const stream=handle.createReadStream({highWaterMark:16384,autoClose:false});
    try {
      for await(const chunk of stream) {
        capture.bytes+=chunk.length;budget.bytes+=chunk.length;
        if(capture.bytes>budget.limits.bytesPerFile)fail('limit_bytesPerFile',at);
        if(budget.bytes>budget.limits.bytesTotal)fail('limit_bytesTotal',at);
        fileHash.update(chunk);
        let cursor=0;
        while(cursor<chunk.length) {
          const newline=chunk.indexOf(10,cursor), end=newline<0?chunk.length:newline, length=end-cursor;
          at.line=capture.lines+1;
          // Check BYTES before decoding, concatenating strings or calling the parser.
          if(lineBytes+length>V2_BOT_LOG_SCHEMA.maxLineBytes)fail('line_bytes',at);
          chunk.copy(lineBuffer,lineBytes,cursor,end);lineBytes+=length;
          if(newline>=0)consume();
          cursor=end+(newline>=0?1:0);
        }
      }
    } finally {stream.destroy();}
    if(lineBytes)fail('truncated',{path:input,line:capture.lines+1});
    if(!capture.lines)fail('empty_capture',at);
    if(!capture.stop)fail('missing_stop',{path:input,line:capture.lines+1});
    finishCapture(capture,at);
    capture.sha256=fileHash.digest('hex');
    return capture;
  } catch(error) {
    if(error.b1Code)throw error;
    fail('input_read',at);
  } finally {await handle.close();}
}

function actorFor(capture,row,at,budget) {
  let actor=capture.actors.get(row.actor);
  if(!actor) {
    if(capture.actors.size>=budget.limits.actorsPerRun)fail('limit_actorsPerRun',at);
    if(++budget.actors>budget.limits.actorsTotal)fail('limit_actorsTotal',at);
    spendState(budget,1024+row.actor.length*2,at);
    actor={runId:row.runId,actor:row.actor,cohort:row.cohort,declaredU18:null,totals:sums(),finance:finance(),
      walletFirst:null,walletLast:null,minimum:null,reconciliation:null,passiveRows:0,classifiedPassiveRows:0,actions:0,
      gapCounts:{walletCredits:0,walletDebits:0,passive:0}};
    capture.actors.set(row.actor,actor);
  }
  if(actor.cohort!==row.cohort)fail('actor_identity',at);
  // A wallet's u18 is the persisted wage policy, not the actor's age declaration.
  if(['action','reconciliation'].includes(row.kind) && row.u18!==null) {
    if(actor.declaredU18!==null && actor.declaredU18!==row.u18)fail('actor_identity',at);
    actor.declaredU18=row.u18;
  }
  if(actor.reconciliation)fail('reconciliation_order',at);
  return actor;
}
function rememberReceipt(capture,row,fingerprint,at,budget,receipts) {
  const key=row.runId+'|'+row.receipt, prior=receipts.get(key);
  if(prior) {
    if(prior.file===capture.index)fail('duplicate_receipt',at);
    if(prior.fingerprint!==fingerprint)fail('conflicting_duplicate',at);
    prior.file=capture.index;capture.duplicateReceipts++;
  } else {
    if(receipts.size>=budget.limits.receipts)fail('limit_receipts',at);
    spendState(budget,384+2*key.length,at);
    receipts.set(key,{fingerprint,file:capture.index});
  }
  capture.receiptRows++;
}
function addSource(map,source,amount,at,budget) {
  if(!map.has(source)) {spendState(budget,256+source.length*2,at);map.set(source,{rows:0,amount:0});}
  const entry=map.get(source);
  if(!Number.isSafeInteger(entry.amount+amount))fail('integer_overflow',at);
  entry.rows++;entry.amount+=amount;
}
function classification(row) {
  if(row.kind==='passive') {
    if(row.source==='v2_till' && row.passiveCredit===0)return {category:'transferAudit',amount:0};
    if(PASSIVE.has(row.source) && (PASSIVE.get(row.source)===null || PASSIVE.get(row.source)===row.bucket) &&
      ['shop','fleet'].includes(row.bucket) && row.capApplied &&
      row.capApplied.applied===row.passiveCredit && Number.isSafeInteger(row.capApplied.requested) &&
      row.capApplied.requested>=row.passiveCredit && row.capApplied.reduced===(row.passiveCredit<row.capApplied.requested))
      return {category:'passiveApplied',amount:row.passiveCredit};
    return null;
  }
  if(row.net>0) {
    if(LABOUR.has(row.source))return {category:'activeGross',amount:row.net};
    if(TRANSFERS.has(row.source))return {category:'transfers',amount:row.net};
    if(row.source==='front_refund')return {category:'refunds',amount:row.net};
    if(row.source==='start_money')return {category:'seedGrants',amount:row.net};
  } else {
    if(row.source==='life_drink' || row.source==='svc_buy' && ['eat','ride','repair'].includes(row.service))
      return {category:'livingDebits',amount:-row.net};
    if(PURCHASES.has(row.source))return {category:'purchases',amount:-row.net};
    // Fees for operating a shop/fleet are business costs, separate from living.
    if(row.source==='shop4_open_day')return {category:'otherKnownDebits',amount:-row.net};
    // v2_daily_cost combines home/place/helper/driver. The capture omits the
    // component kind: do not pretend this is an identified living-only debit.
  }
  return null;
}

function ingestRow(capture,row,fingerprint,encodedBytes,at,budget,receipts) {
  if(row.sequence!==capture.lines)fail('sequence',at);
  if(capture.stop)fail('terminal_stop',at);
  if(capture.lines===0) {
    if(row.kind!=='run' || row.actor!==null || !Number.isSafeInteger(row.detail?.actors) || row.detail.actors<=0)
      fail('actor_coverage',at);
    if(row.detail.actors>budget.limits.actorsPerRun)fail('limit_actorsPerRun',at);
    if(row.seed<0 || row.seed>0xffffffff || row.detail.scenarioSeed!==undefined && row.detail.scenarioSeed!==row.seed)fail('identity',at);
    if(row.detail.hashes!==undefined) {
      const hashes=row.detail.hashes,keys=['serverSrc','shared','clientRules','content','legacyBots','dependencyLock','bootstrap'];
      if(!hashes || !same(Object.keys(hashes).sort(),[...keys].sort()) || !keys.every(k=>/^[a-f0-9]{64}$/.test(hashes[k])) ||
        hash(JSON.stringify(hashes))!==row.sourceHash)fail('source_projection',at);
    }
    capture.runId=row.runId;capture.identity=identityOf(row);capture.metadata=row.detail;
    capture.start={monotonicMs:row.monotonicMs,timeVn:row.timeVn};
  } else {
    if(row.kind==='run')fail('sequence',at);
    if(row.runId!==capture.runId || !same(identityOf(row),capture.identity))fail('identity',at);
    if(row.monotonicMs<capture.lastMono || Date.parse(row.timeVn)<capture.lastWall)fail('time_order',at);
  }
  capture.lastMono=row.monotonicMs;capture.lastWall=Date.parse(row.timeVn);
  if(!['wallet','passive'].includes(row.kind) && row.receipt!==null)fail('receipt_kind',at);
  if(['wallet','passive','action','reconciliation'].includes(row.kind) && row.actor===null)fail('actor_coverage',at);
  const actor=row.actor===null?null:actorFor(capture,row,at,budget);
  if(['wallet','passive'].includes(row.kind)) {
    rememberReceipt(capture,row,fingerprint,at,budget,receipts);
    if(row.kind==='wallet') {
      if(actor.walletLast!==null && row.balanceBefore!==actor.walletLast)fail('balance_chain',at);
      actor.walletFirst??=row.balanceBefore;actor.walletLast=row.balanceAfter;
      actor.minimum=Math.min(actor.minimum??Infinity,row.balanceBefore,row.balanceAfter);
      const delta={walletRows:1,walletNet:row.net,walletGross:row.gross,walletCost:Math.max(0,-row.net),passiveRows:0,passiveCredits:0};
      sumInto(actor.totals,delta,SUM_KEYS,at);sumInto(capture.totals,delta,SUM_KEYS,at);
      addSource(capture.moneySources,row.source,row.net,at,budget);
    } else {
      const delta={...sums(),passiveRows:1,passiveCredits:row.passiveCredit};
      sumInto(actor.totals,delta,SUM_KEYS,at);sumInto(capture.totals,delta,SUM_KEYS,at);actor.passiveRows++;
      addSource(capture.passiveSources,row.source,row.passiveCredit,at,budget);
    }
    const classified=classification(row);
    if(!classified) {
      addSource(capture.gaps,row.kind+'.'+row.source,row.kind==='wallet'?row.net:row.passiveCredit,at,budget);
      actor.gapCounts[row.kind==='passive'?'passive':row.net>0?'walletCredits':'walletDebits']++;
    }
    else if(classified.category!=='transferAudit') {
      const delta={...finance(),[classified.category]:classified.amount};
      sumInto(actor.finance,delta,FINANCE_KEYS,at);sumInto(capture.finance,delta,FINANCE_KEYS,at);
      if(classified.category==='passiveApplied')actor.classifiedPassiveRows++;
    }
  } else if(row.kind==='action') {capture.actions++;actor.actions++;}
  else if(row.kind==='reconciliation') {
    const detail=row.detail;
    if(!detail || detail.ok!==true || !SUM_KEYS.every(k=>Number.isSafeInteger(detail[k]) && detail[k]===actor.totals[k]) ||
      !Number.isSafeInteger(detail.openingBalance) || !Number.isSafeInteger(detail.walletBalance) ||
      !Number.isSafeInteger(detail.openingBalance+actor.totals.walletNet) || detail.openingBalance+actor.totals.walletNet!==detail.walletBalance ||
      actor.walletFirst!==null && (actor.walletFirst!==detail.openingBalance || actor.walletLast!==detail.walletBalance))fail('reconciliation',at);
    actor.minimum=Math.min(actor.minimum??Infinity,detail.openingBalance,detail.walletBalance);
    actor.reconciliation={status:'PASS',openingBalance:detail.openingBalance,walletBalance:detail.walletBalance,...actor.totals};
    capture.reconciliations++;
  } else if(row.kind==='tick') {
    const tick=row.detail?.tick;
    if(!tick || !Number.isSafeInteger(tick.count) || tick.count<0 || !Array.isArray(tick.samples) || tick.count!==tick.samples.length ||
      !tick.samples.every(n=>Number.isFinite(n) && n>=0))fail('tick_samples',at);
    capture.tickRows++;
  } else if(row.kind==='stop') {
    if(row.actor!==null)fail('stop_health',at);
    if(capture.actors.size!==capture.metadata.actors)fail('actor_coverage',at);
    if(capture.reconciliations!==capture.actors.size || [...capture.actors.values()].some(a=>!a.reconciliation))fail('reconciliation',at);
    const detail=row.detail;
    if(detail?.aborted!==false)fail('aborted',at);
    if(detail.reconciliationOk!==true || !['serverErrors','botErrors','decodeErrors','connectFailures'].every(k=>detail[k]===0) ||
      detail.actorsConnected!==capture.metadata.actors)fail('stop_health',at);
    if(!SUM_KEYS.every(k=>Number.isSafeInteger(detail[k]) && detail[k]===capture.totals[k]) ||
      detail.lines!==row.sequence || detail.bytes!==capture.consumedBytes)fail('stop_totals',at);
    capture.stop={monotonicMs:row.monotonicMs,timeVn:row.timeVn,detail};
  }
  // Bytes before stop, matching the writer's pre-stop counters, including LF.
  capture.consumedBytes=(capture.consumedBytes??0)+encodedBytes;
}
function finishCapture(capture,at) {
  if(capture.actors.size!==capture.metadata.actors)fail('actor_coverage',at);
  if(capture.reconciliations!==capture.actors.size || [...capture.actors.values()].some(actor=>!actor.reconciliation))fail('reconciliation',at);
  if(capture.metadata.tickReport===true && capture.tickRows===0)fail('tick_samples',at);
}

async function sourceHashes(paths) {
  const result={};
  for(const name of paths) {
    try {result[name]=hash(await fsp.readFile(path.join(ROOT,name)));} catch {fail('source_read');}
  }
  return result;
}

function simulationReport(tables,seed,sourceHashes) {
  // Never spawn the simulator CLI: its main guard overwrites generated docs.
  const raw=runSim(tables,{seed}), milestones=[];
  const hourTargets=[2.8,1.6,6.7,13.8,38.7], dayRanges=[[2,2],[1,1],[3,4],[6,8],[14,21]];
  const targetDays={it:[6,4,14,28,78],cham:[1,1,2,4,10],u18:[3,2,7,14,38]};
  for(const profile of PROFILES)for(const [i,item] of MILESTONES.entries()) {
    const measured=raw.results[profile].milestones[item]??null;
    const target=profile==='vua'?{hours:hourTargets[i],toleranceFraction:0.1,days:dayRanges[i],...(item==='outfit'?{outfitHours:[2,3]}:{})}:
      {day:targetDays[profile][i],toleranceDays:Math.max(1,targetDays[profile][i]*0.1)};
    const pass=profile==='vua'?within(measured?.hours,target.hours*.9,target.hours*1.1) && within(measured?.day,...target.days) &&
      (item!=='outfit' || within(measured?.hours,2,3)):
      within(measured?.day,target.day-target.toleranceDays,target.day+target.toleranceDays);
    milestones.push({profile,item,measured,target,status:measured?(pass?'PASS':'FAIL'):'UNMEASURED',source:'tools/economy_sim_v2.mjs::runSim gates a/a2; GDD 6.2',simulationOnly:true});
  }
  const ladders=Object.fromEntries(PROFILES.map(profile=>[profile,Object.fromEntries(['front','queued'].map(kind=>{
    const value=raw.results[profile][kind],allowance=kind==='front'?20000000:65000000,applies=profile==='cham';
    return [kind,{...value,day120Allowance:applies?allowance:null,allowanceAppliesWhileItemsRemain:applies,
      day120Status:!applies || !value.day120?'UNMEASURED':value.day120.itemsLeft && value.day120.wallet>allowance?'FAIL':'PASS',
      finishRightCensored:value.finishDay===null,simulationOnly:true}];
  }))]));
  return {status:raw.pass?'PASS':'FAIL',seed,startMoney:tables.economy.startMoney,
    assumptions:raw.assumptions,milestones,ladders,queue:{...raw.queue,rightCensored:raw.queue.unserved,
      waitStatisticsPopulation:'served_only',threshold:null,simulationOnly:true},
    approximations:['Independent time-to-afford milestones; no milestone purchases, no passive, no owner rank.',
      'Ladder passive assumes full utilisation and daily collection; operating costs are already netted.',
      'Queue cohort, absence, acceptance and response delays are simulator assumptions; no owner wait threshold.',
      'Front and queued totals target 165M and 120M with existing 2 percent tolerance; queued allowance is 20M + 45M.',
      'Short capture wall duration is never converted into simulated calendar days.'],
    sourceHashes,raw};
}

function observedReport(captures,inputs,deduplicatedFiles,deduplicatedReceipts) {
  const actors=captures.flatMap(c=>[...c.actors.values()]);
  const totals=finance(),ledgerTotals=sums();
  for(const capture of captures) {sumInto(totals,capture.finance,FINANCE_KEYS);sumInto(ledgerTotals,capture.totals,SUM_KEYS);}
  const classificationGaps=captures.flatMap(c=>[...c.gaps].map(([source,value])=>({runId:c.runId,source,...value})));
  const rows=[],add=(id,required,target,measured,status,note)=>rows.push({id,required,target,measured,status,...(note?{note}:{})});
  add('capture_integrity',true,'Complete original capture, ordered identity, every actor reconciled and healthy terminal stop',
    {runs:captures.length,actors:actors.length,reconciliations:actors.length},'PASS');
  const metadataCoverage=captures.map(c=>({runId:c.runId,v2:c.metadata.v2??null,captureEnabled:c.metadata.captureEnabled??null,
    warmupExcluded:c.metadata.warmupExcluded??null,scenarioSeed:c.metadata.scenarioSeed??null,sourceProjectionPresent:!!c.metadata.hashes}));
  add('run_metadata',true,'V2 capture enabled, warmup excluded, matching scenario seed and captured component source hashes',
    metadataCoverage,metadataCoverage.every(m=>m.v2===1 && m.captureEnabled===true && m.warmupExcluded===true && m.sourceProjectionPresent &&
      captures.find(c=>c.runId===m.runId).identity.seed===m.scenarioSeed)?'PASS':'UNMEASURED');
  add('source_classification',true,'All committed monetary sources classified',classificationGaps,classificationGaps.length?'UNMEASURED':'PASS');
  const profileCoverage=Object.fromEntries(PROFILES.map(profile=>[profile,actors.filter(a=>a.cohort===profile && a.declaredU18===(profile==='u18')).length]));
  const unsupported=actors.filter(a=>!PROFILES.includes(a.cohort) || a.declaredU18!==(a.cohort==='u18')).map(a=>({runId:a.runId,actor:a.actor,cohort:a.cohort}));
  const profilesPerRun=captures.map(c=>({runId:c.runId,profiles:Object.fromEntries(PROFILES.map(profile=>
    [profile,[...c.actors.values()].filter(a=>a.cohort===profile && a.declaredU18===(profile==='u18')).length]))}));
  add('profile_coverage',true,'Explicit it/vua/cham/u18 cohorts and age declarations; no identity joins',
    {profiles:profileCoverage,profilesPerRun,unsupported},profilesPerRun.every(r=>Object.values(r.profiles).every(n=>n>0))&&!unsupported.length?'PASS':'UNMEASURED');
  const cham=actors.filter(a=>a.cohort==='cham'),chamActive=cham.reduce((n,a)=>n+a.finance.activeGross,0),chamPassive=cham.reduce((n,a)=>n+a.finance.passiveApplied,0);
  const passiveComplete=a=>a.gapCounts.walletCredits===0 && a.gapCounts.passive===0;
  const passiveCoverage=cham.length>0 && cham.every(a=>a.finance.activeGross>0 && a.classifiedPassiveRows>0 && passiveComplete(a));
  const passiveBreach=cham.some(a=>a.finance.activeGross>0 && passiveComplete(a) && !percentAtMost(a.finance.passiveApplied,a.finance.activeGross,30));
  add('passive_cham',true,'Committed passive APPLIED / active labour gross <= 30 percent, inclusive, each Cham actor/run',
    {passiveApplied:chamPassive,activeGross:chamActive,ratio:ratio(chamPassive,chamActive)},
    passiveBreach?'FAIL':passiveCoverage?'PASS':'UNMEASURED');
  for(const profile of PROFILES) {
    const members=actors.filter(a=>a.cohort===profile),active=members.reduce((n,a)=>n+a.finance.activeGross,0),living=members.reduce((n,a)=>n+a.finance.livingDebits,0);
    const complete=a=>a.gapCounts.walletCredits===0 && a.gapCounts.walletDebits===0;
    const breach=members.some(a=>a.finance.activeGross>0 && complete(a) && !percentBetween(a.finance.livingDebits,a.finance.activeGross,15,25));
    const coverage=members.length>0 && members.every(a=>a.finance.activeGross>0 && complete(a));
    add('living_'+profile,true,'Committed living debits / active labour gross 15 to 25 percent inclusive, each actor/run',
      {livingDebits:living,activeGross:active,ratio:ratio(living,active)},breach?'FAIL':coverage?'PASS':'UNMEASURED');
  }
  const minimum=Math.min(...actors.map(a=>a.minimum));
  add('nonnegative_wallets',true,'Every opening, chained and closing wallet >= 0',minimum,minimum>=0?'PASS':'FAIL');
  const coverageNotes={observed_milestones:'No independent time-to-afford experiment under matching startMoney, quality, XP and no-purchase/no-passive assumptions.',
    observed_ownership:'Purchase receipts alone do not prove every house/cart/stall/front/fleet ownership transition.',
    observed_u18_policy:'Age label and wage receipts do not establish paired XP, 60-minute cutoff and post-limit refusal.',
    observed_absorption:'No complete day-120 front/queued ownership state; no soak-duration extrapolation.',
    observed_queue:'No observed queue cohort and waits; simulator served-only waits cannot fill this gap.'};
  for(const [id,note]of Object.entries(coverageNotes))add(id,false,'Independent observed evidence',null,'UNMEASURED',note);
  const synthetic=captures.some(c=>c.metadata.mode==='synthetic' || c.metadata.solver==='nx113_synthetic');
  const status=rows.some(r=>r.required&&r.status==='FAIL')?'FAIL':rows.some(r=>r.required&&r.status==='UNMEASURED')?'UNMEASURED':'PASS';
  return {status,synthetic,syntheticWarning:synthetic?'Synthetic regression receipts are not live measurement.':null,
    rows,totals,ledgerTotals,classificationGaps,deduplicatedFiles,deduplicatedReceipts,
    actors:actors.map(a=>({...a,passiveRatio:ratio(a.finance.passiveApplied,a.finance.activeGross),livingRatio:ratio(a.finance.livingDebits,a.finance.activeGross)})),
    runs:captures.map(c=>({runId:c.runId,identity:c.identity,metadata:c.metadata,inputSha256:c.sha256,
      start:c.start,stop:c.stop,captureDurationMs:c.stop.monotonicMs-c.start.monotonicMs,actors:c.actors.size,
      ledgerTotals:c.totals,finance:c.finance,actions:c.actions,tickRows:c.tickRows,
      walletBySource:Object.fromEntries(c.moneySources),passiveBySource:Object.fromEntries(c.passiveSources)})),
    scope:'committed_finance_four_profiles',inputCount:inputs.length};
}

function render(report) {
  const lines=['# B1 read-only report','',
    `Tool validation: ${report.toolValidation.status}. Declared input scope: ${report.inputScope.status}. Empirical balance: ${report.empirical.status}; GO: false.`,
    'Tool delivery is not B1 balance approval or permission to tune. Synthetic captures are not live measurements.',
    '', '## Observed committed receipts','', '| Cell | Required | Target | Measured | Status |','|---|---|---|---|---|'];
  for(const row of report.observed.rows)lines.push(`| ${row.id} | ${row.required} | ${row.target} | ${JSON.stringify(row.measured)} | ${row.status} |`);
  lines.push('','## Simulation only','',`Seed ${report.seed}; startMoney ${report.simulation.startMoney}. No observed coverage is supplied by simulation.`,
    '','| Profile | Independent item | Target | Time to afford | Status |','|---|---|---|---|---|');
  for(const row of report.simulation.milestones)lines.push(`| ${row.profile} | ${row.item} | ${JSON.stringify(row.target)} | ${JSON.stringify(row.measured)} | ${row.status} |`);
  lines.push('','| Simulator gate | Target | Status |','|---|---|---|');
  for(const gate of report.simulation.raw.gates)lines.push(`| ${gate.id} | ${gate.target} | ${gate.status} |`);
  lines.push('','| Profile | Ladder | Total cost | Finish day | Day 120 wallet/items left | Day 120 allowance while items remain | Status |','|---|---|---|---|---|---|---|');
  for(const [profile,ladders]of Object.entries(report.simulation.ladders))for(const [kind,l]of Object.entries(ladders))
    lines.push(`| ${profile} | ${kind} | ${l.totalCost} | ${l.finishDay??'>400 (right censored)'} | ${JSON.stringify(l.day120)} | ${l.day120Allowance} | ${l.day120Status} |`);
  const q=report.simulation.queue;
  lines.push('',`Queue: ${q.players} players / ${q.fronts} fronts / ${q.days} days; ${q.rightCensored} right censored. Wait statistics cover served players only. No owner wait threshold.`,
    '','| Queue zone | Served | Mean days | Median | p90 |','|---|---|---|---|---|');
  for(const [zone,stats]of Object.entries({overall:q.overall,...q.zones}))lines.push(`| ${zone} | ${stats.served} | ${stats.mean} | ${stats.median} | ${stats.p90} |`);
  lines.push('','## Assumptions and gaps','');
  for(const note of report.simulation.approximations)lines.push('- '+note);
  lines.push('','```json',JSON.stringify(report.simulation.assumptions,null,2),'```','');
  for(const row of report.observed.rows.filter(r=>r.note))lines.push('- '+row.id+': '+row.note);
  lines.push('','## Provenance and engineering limits','',
    'Input paths are omitted from generated artifacts so relocation preserves identical bytes. Error diagnostics identify path and line without input text.',
    'State bytes are a conservative charge per retained entry, not a heap/performance measurement. Limits never discard data.',
    '','```json',JSON.stringify({inputs:report.inputs,identities:report.observed.runs.map(r=>({runId:r.runId,identity:r.identity,metadata:r.metadata})),
      sourceHashes:report.sourceHashes,limits:report.engineeringLimits,usage:report.usage,protectedFiles:report.protectedFiles},null,2),'```','');
  return lines.join('\n');
}

async function writeExclusive(location,report) {
  const created=[];
  try {
    await noSymlinks(location.dir,{missing:true});
    await fsp.mkdir(location.dir,{recursive:true});
    await noSymlinks(location.dir);
    // Reserve BOTH names with wx before writing either. Roll back only our files.
    for(const name of location.targets) {
      const handle=await fsp.open(name,fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_WRONLY|fs.constants.O_NOFOLLOW,0o600);
      created.push({name,handle});
    }
    await created[0].handle.writeFile(JSON.stringify(report,null,2)+'\n');
    await created[1].handle.writeFile(render(report));
  } catch(error) {
    for(const entry of created) {await entry.handle.close().catch(()=>{});await fsp.unlink(entry.name).catch(()=>{});}
    if(error.b1Code)throw error;
    fail(error.code==='EEXIST'?'output_exists':'output_io');
  }
  for(const entry of created)await entry.handle.close();
}

/**
 * Build a deterministic report in an explicit directory, returning its JSON value.
 * options: {inputs: string[], outDir: string, seed?: uint32, limits?: lower ceilings}.
 * Structural/IO/limit errors throw sanitized b1_* errors. Measured target failures
 * and missing required financial coverage return reports with cliExitCode 1/2.
 */
export async function buildB1Report(options = {}) {
  if(!options || typeof options!=='object' || Array.isArray(options))fail('options');
  if(options.outDir===undefined)fail('out_dir_required');
  if(!Array.isArray(options.inputs) || !options.inputs.length)fail('input_required');
  const limits=limitsOf(options.limits),seed=options.seed??20261105;
  if(!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff)fail('seed');
  if(options.inputs.length>limits.files)fail('limit_files');
  const inputs=options.inputs.map(pathValue),location=await outputLocation(options.outDir,inputs);
  const before=await sourceHashes(SOURCES),budget={limits,bytes:0,rows:0,stateBytes:0,actors:0},receipts=new Map(),runs=new Map(),captures=[],inputMetadata=[];
  let deduplicatedFiles=0,deduplicatedReceipts=0;
  for(const [index,input]of inputs.entries()) {
    const capture=await readCapture(input,index,budget,receipts),prior=runs.get(capture.runId);
    if(prior) {
      if(!same(prior.identity,capture.identity))fail('identity',{path:input,line:1});
      if(prior.sha256!==capture.sha256)fail('capture_conflict',{path:input,line:1});
      deduplicatedFiles++;deduplicatedReceipts+=capture.receiptRows;
    } else {
      if(runs.size>=limits.runs)fail('limit_runs',{path:input,line:1});
      spendState(budget,2048+Buffer.byteLength(JSON.stringify(capture.metadata)),{path:input,line:1});
      runs.set(capture.runId,capture);captures.push(capture);
    }
    inputMetadata.push({sha256:capture.sha256,bytes:capture.bytes,lines:capture.lines,runId:capture.runId,duplicate:!!prior});
  }
  const tables=loadSimTables(),simulation=simulationReport(tables,seed,before),after=await sourceHashes(SOURCES);
  if(!same(before,after))fail('source_changed');
  const observed=observedReport(captures,inputs,deduplicatedFiles,deduplicatedReceipts);
  const status=observed.status==='FAIL'||simulation.status==='FAIL'?'FAIL':observed.status;
  const cliExitCode=status==='PASS'?0:status==='FAIL'?1:2;
  const empiricalStatus=observed.rows.some(r=>r.status==='FAIL')?'FAIL':'UNMEASURED';
  const report={version:1,seed,toolValidation:{status:'PASS',meaning:'Validated original capture integrity and completed read-only processing',balanceApproval:false},
    inputScope:{name:'committed_finance_four_profiles',status,required:observed.rows.filter(r=>r.required).map(r=>r.id),
      simulationGatesRequired:true,optionalGapsDoNotEstablishEmpiricalPass:true},
    empirical:{status:empiricalStatus,go:false,balanceApproval:false,tuningAuthorized:false,
      reason:empiricalStatus==='FAIL'?'Measured observed target breach.':'Independent observed milestone, ownership, U18 policy, day-120 and queue coverage is missing.'},
    cliExitCode,inputs:inputMetadata,sourceHashes:before,engineeringLimits:{kind:'engineering_only',lineBytes:V2_BOT_LOG_SCHEMA.maxLineBytes,...limits},
    usage:{files:inputs.length,runs:captures.length,rows:budget.rows,bytes:budget.bytes,retainedStateChargeBytes:budget.stateBytes,uniqueReceipts:receipts.size},
    protectedFiles:{before:Object.fromEntries(PROTECTED.map(p=>[p,before[p]])),after:Object.fromEntries(PROTECTED.map(p=>[p,after[p]])),unchanged:true},
    classification:{labour:[...LABOUR],passiveApplied:Object.fromEntries(PASSIVE),transfers:[...TRANSFERS],refunds:['front_refund'],seedGrants:['start_money'],
      living:['life_drink','svc_buy only eat/ride/repair'],unallocated:['v2_daily_cost mixes home/place/helper/driver; capture v1 omits component kind'],unknown:'UNMEASURED; no source-name guessing',
      evidence:'Exact committed source and applied credit, never action/retry/refusal counts.'},simulation,observed};
  await writeExclusive(location,report);
  return report;
}

function parseArgs(args) {
  const options={inputs:[]},seen=new Set();
  for(let i=0;i<args.length;i++) {
    const arg=args[i];
    if(!['--input','--out-dir','--seed'].includes(arg) || arg!=='--input'&&seen.has(arg))fail('argument');
    const value=args[++i];if(value===undefined || value.startsWith('--'))fail('argument_value');seen.add(arg);
    if(arg==='--input')options.inputs.push(value);
    else if(arg==='--out-dir')options.outDir=value;
    else {if(!/^\d+$/.test(value))fail('seed');options.seed=Number(value);}
  }
  return options;
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const report=await buildB1Report(parseArgs(process.argv.slice(2)));
    process.stdout.write(JSON.stringify({ok:report.cliExitCode===0,toolValidation:report.toolValidation.status,
      inputScope:report.inputScope.status,empirical:report.empirical.status,empiricalGo:false})+'\n');
    process.exitCode=report.cliExitCode;
  } catch(error) {
    process.stderr.write(JSON.stringify({ok:false,error:error.b1Code??'b1_internal',
      ...(error.inputPath!==undefined?{path:error.inputPath}:{}),...(error.line!==undefined?{line:error.line}:{})})+'\n');
    process.exitCode=2;
  }
}
