import fs from 'node:fs';
import assert from 'node:assert/strict';

export const entries={
 'tests/v2/g12_registration.test.mjs':[
 'G12 inert imports, disabled direct API/registry zero host work, no production sibling dependency',
 'G12 registry explicit list forwards frozen ctx/true and six orders coexist with real jobs4/shop4',
 'G12 partial failure/stop is idempotent and releases singleton for subsequent boot',
 'G12 real default FEATURES discovers every actual shipped adapter; authorized 200, unauthorized auth response; off snapshot exact'],
 'tests/v2/g12_server.test.mjs':[
 'G12 migration 227 public: pre-227 upgrade after 231, twice, isolation, FK, nonnegative and RLS',
 'G12 migration 227 game: pre-227 upgrade after 231, twice, isolation, FK, nonnegative and RLS',
 'G12 fresh DB authority, latency, gifts, durable concurrent receipts, post-commit bus and online/solo parity',
 'G12 direct API is self-gating, authenticated, rate limited, strict and lazy',
 'G12 rolled-back state and receipts never publish a gain; commit publishes only after tx resolves'],
 'tests/v2/g12_schedule.test.mjs':[
 'G12 two independent schedulers agree at 500 seeded instants, all 80, rain and dry, over three days',
 'G12 every boundary and midnight is continuous at bounded speed; subminute commute is continuous',
 'G12 anchors, shelters and every dry/wet route pass terrain, footprint, carriageway and spacing predicates',
 'G12 generation is byte identical twice and exactly matches both checked-in outputs'],
 'tests/v2/nx74_npc_test_isolation.test.mjs':[
 'NX74 actual registration boot: failed initialization releases singleton before clean second fixture',
 'NX74 actual host awaits all cleanup after an async stop fault and concurrent stop calls',
 'NX74 real server/schedule content boundaries isolate mutable arrays while retaining frozen records',
 'NX74 database initialization failure, cleanup fault and cancellation close owners before next fixture'],
};
export function checkRun(dir,names,{tap=true}={}){
 const result=JSON.parse(fs.readFileSync(dir+'/result.json','utf8'));
 assert.equal(result.exit,0);assert.equal(result.signal,null);assert.equal(result.reason,null);
 assert.deepEqual(result.remaining,[]);assert.equal(result.scratch_removed,true);assert.deepEqual(result.scratch_entries_before_remove,[]);
 const log=fs.readFileSync(dir+'/tap.log','utf8');
 if(tap){
  assert.doesNotMatch(log,/^\s*not ok\b/m,'no masked nested failures');
  assert.doesNotMatch(log,/^\s*(?:not )?ok\b.*#\s*(?:SKIP|TODO)\b/im);
  const cases=[...log.matchAll(/^ok \d+ - (.+)$/gm)].map(m=>m[1]);assert.deepEqual(cases,names,'complete original case names/order');
  assert.match(log,new RegExp('^1\\.\\.'+names.length+'$','m'));
  for(const label of ['fail','cancelled','skipped','todo'])assert.match(log,new RegExp('^# '+label+' 0$','m'));
  for(const label of ['tests','pass'])assert.match(log,new RegExp('^# '+label+' '+names.length+'$','m'));
 }
 return {...result,cases:names??[]};
}
export function checkBatch(summary,{mode,runs}){
 assert.equal(summary.mode,mode);assert.equal(summary.runs,runs);
 assert.equal(summary.attempts.length,runs*Object.keys(entries).length,'incomplete batch');
 const seen=new Set();
 for(const attempt of summary.attempts){
  assert.equal(attempt.ok,true);const key=attempt.run+':'+attempt.entry;assert.ok(!seen.has(key));seen.add(key);
  checkRun(attempt.dir+'/target',entries[attempt.entry]);
  if(mode==='contended'){
   checkRun(attempt.dir+'/competitor',undefined,{tap:false});
   assert.equal(attempt.competitors,1);assert.ok(attempt.boundary);assert.ok(attempt.overlap);
   const work=JSON.parse(fs.readFileSync(attempt.dir+'/control/competitor.work.json','utf8'));assert.equal(work.cases,80000);assert.equal(work.seed,12080);
  }else assert.equal(attempt.competitors,0);
 }
 return {attempts:summary.attempts.length,checks:'cases, plan, totals, negatives, exit, signal, process/temp cleanup, readiness and overlap'};
}
