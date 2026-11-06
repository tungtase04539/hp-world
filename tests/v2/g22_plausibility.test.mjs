import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTables, replayLog } from './harness.mjs';
import { dummyPlugin } from './fixtures/dummy_plugin.mjs';
import { generateLogs, snapshotLogs } from './fixtures/g22_logs.mjs';
import { createJobHost } from '../../js/shared/v2/jobs/host.js';
import { eventsHash, logLimits } from '../../js/shared/v2/jobs/score_util.js';
import { PLAUSIBILITY_POLICY as P, PRECISION_KEYS, assessShiftLog, assessShiftHistory, assessReplays } from '../../server/src/game/jobs4/plausibility.js';
const tables=loadTables(), logs=generateLogs(tables);
const assess=row=>assessShiftLog({tables,...row});
const cv=xs=>{const m=xs.reduce((a,b)=>a+b,0)/xs.length;return Math.sqrt(xs.reduce((a,b)=>a+(b-m)**2,0)/xs.length)/m;};
test('G22 300 synthetic human logs pass G0 and all plausibility checks without replay collisions',()=>{
  for(const row of logs.human){assert.equal(replayLog(tables,dummyPlugin,row.task,row.events).valid,true);assert.deepEqual(assess(row),[]);assert.ok(row.events.length<=logLimits(tables.jobs).maxEvents);assert.ok(row.events.at(-1).atMs/1000>=dummyPlugin.minDurationS(row.task));}
  assert.deepEqual(assessReplays(logs.human.map((r,i)=>({accountId:`h${i}`,taskId:`t${i}`,eventsHash:eventsHash(r.events)}))),[]);
});
test('G22 B1-B5 add detection beyond G0, including per-account replay evidence',()=>{
  for(const [family,code] of Object.entries({B1:'interval_periodic',B2:'reaction_floor',B3:'reaction_flat',B5:'clock_skew'})) for(const row of logs[family]) {assert.ok(assess(row).some(s=>s.code===code),family);if(family!=='B5')assert.equal(replayLog(tables,dummyPlugin,row.task,row.events).valid,true,family);}
  for(const row of logs.B4){assert.equal(replayLog(tables,dummyPlugin,row.task,row.events).valid,true);assert.equal(assessReplays(row.rows).filter(s=>s.code==='replayed_log').length,3);assert.deepEqual(assess(row),[]);}
});
test('G22 precision streak, table-owned floor and precision keys',()=>{
  const high=tables.economy.quality.max;
  const shifts=Array.from({length:P.precisionRun},(_,i)=>({taskId:`t${i}`,valid:true,quality:high}));
  assert.equal(assessShiftHistory({tables,shifts})[0].code,'precision_streak');
  shifts.at(-2).quality=.97;assert.deepEqual(assessShiftHistory({tables,shifts}),[]);
  const human=Array.from({length:30},(_,i)=>({taskId:`h${i}`,valid:true,quality:i%5===0?high:tables.economy.quality.min+i%9*.045}));assert.deepEqual(assessShiftHistory({tables,shifts:human}),[]);
  const changed=structuredClone(tables);changed.jobs.validation.minReactionMs=150;
  const row=structuredClone(logs.human[0]);row.events.forEach(e=>e.reactionMs=180+e.atMs%7);
  assert.ok(!assess(row).some(s=>s.code==='reaction_floor'));
  assert.ok(assessShiftLog({tables:changed,...row}).some(s=>s.code==='reaction_floor'));
  for(const key of PRECISION_KEYS){const zero=structuredClone(logs.human[0]);zero.events.forEach(e=>e.payload={[key]:0});assert.ok(assess(zero).some(s=>s.code==='zero_error'),key);zero.events[0].payload[key]=.01;assert.ok(!assess(zero).some(s=>s.code==='zero_error'));}
});
test('G22 calibration margins keep every human at least 25 percent away',()=>{
  const stat=(code,row)=>code==='reaction_floor'?row.events.filter(e=>e.reactionMs>=tables.jobs.validation.minReactionMs&&e.reactionMs<tables.jobs.validation.minReactionMs+P.floorBandMs).length/row.events.length:code==='reaction_flat'?cv(row.events.map(e=>e.reactionMs)):code==='interval_periodic'?cv(row.events.slice(1).map((e,i)=>e.atMs-row.events[i].atMs)):row.events.at(-1).atMs/1000-row.elapsedS;
  const lines=['Synthetic calibration; not real-player false-positive evidence.'];
  for(const [code,threshold,family,low]of [['reaction_floor',P.floorShare,'B2',false],['reaction_flat',P.reactionCvMin,'B3',true],['interval_periodic',P.intervalCvMin,'B1',true],['clock_skew',P.skewToleranceS,'B5',false]]){
    const hs=logs.human.map(r=>stat(code,r)),bs=logs[family].map(r=>stat(code,r));const h=low?Math.min(...hs):Math.max(...hs),b=low?Math.max(...bs):Math.min(...bs);
    lines.push(`${code}: threshold=${threshold}; closest human=${h}; closest bot=${b}; human margin=${Math.abs(h-threshold)/threshold}`);assert.ok(Math.abs(h-threshold)>=threshold*.25,lines.at(-1));
  }
  const histories=Array.from({length:30},(_,i)=>({valid:true,quality:i%5===0?tables.economy.quality.max:tables.economy.quality.min+i%9*.045}));
  let run=0,longest=0;for(const s of histories){run=s.quality===tables.economy.quality.max?run+1:0;longest=Math.max(longest,run);}
  const metricCount=Math.max(...logs.human.flatMap(r=>PRECISION_KEYS.map(k=>r.events.filter(e=>Number.isFinite(e[k]??e.payload?.[k])).length)));
  for(const [code,threshold,human,bot]of [['zero_error',P.minN,metricCount,logs.human[0].events.length],['precision_streak',P.precisionRun,longest,P.precisionRun],['replayed_log',P.replayTasks,1,3]]){
    assert.ok(threshold-human>=threshold*.25,code);lines.push(`${code}: threshold=${threshold}; closest human=${human}; closest bot=${bot}; human margin=${(threshold-human)/threshold}`);
  }
  lines.push('zero_error margin measures sample eligibility: humans have no precision metrics. This does not calibrate errors in real recordings.');
  if(process.env.G22_EVIDENCE_DIR)fs.writeFileSync(`${process.env.G22_EVIDENCE_DIR}/margins.txt`,lines.join('\n')+'\n');
});
test('G22 fixture snapshot is byte-reproducible',()=>assert.equal(snapshotLogs(tables),fs.readFileSync(new URL('./fixtures/g22_snapshot.json',import.meta.url),'utf8')));
test('G22 pure guards, determinism and frozen exports',()=>{
  for(const x of [null,NaN,'bad',{},Array(10000).fill({atMs:1,reactionMs:2}),[{atMs:1e308,reactionMs:1e308}]])for(const fn of [()=>assessShiftLog({tables,events:x,elapsedS:1e308}),()=>assessShiftHistory({tables,shifts:x}),()=>assessReplays(x)]){const out=fn();assert.ok(Array.isArray(out));assert.ok(!JSON.stringify(out).includes('null'),'no nonfinite values');}
  for(const row of logs.human.slice(0,5))assert.deepEqual(assess(row),assess(row));
  for(const value of [P,PRECISION_KEYS,assessShiftLog,assessShiftHistory,assessReplays])assert.ok(Object.isFrozen(value));
  const source=fs.readFileSync(new URL('../../server/src/game/jobs4/plausibility.js',import.meta.url),'utf8');assert.doesNotMatch(source,/Date\.now|Math\.random|node:|from\s+['"][^'"]*(?:db|api)\//);
});

test('G22 current G2 host admits B1-B4 and already rejects B5 as future_event',()=>{
 const host=createJobHost({tables,plugins:[dummyPlugin]});
 for(const family of ['B1','B2','B3','B4'])for(const row of logs[family])assert.equal(host.evaluate({jobId:dummyPlugin.id,...row}).valid,true,family);
 for(const row of logs.B5){const result=host.evaluate({jobId:dummyPlugin.id,...row});assert.equal(result.valid,false);assert.ok(result.flags.includes('future_event'));}
});
