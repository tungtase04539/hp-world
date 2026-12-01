import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import { servicePattern, votePattern } from './fixtures/g22_patterns.mjs';
import { SERVICE_PAIR_CAPS } from '../../js/shared/v2/services.js';
import { ABUSE_POLICY, detectServiceAbuse, detectVoteAbuse, detectGroupAbuse, groupLockstep } from '../../server/src/game/v2/abuse.js';
import { generateLogs } from './fixtures/g22_logs.mjs';import { loadTables } from './harness.mjs';
const services=['svc_pair_saturation','svc_reciprocal','svc_concentration'],votes=['vote_reciprocal','vote_clique','vote_fresh_accounts','vote_burst'];
for(const code of services)test(`G22 ${code} pattern and control`,()=>{const rows=servicePattern(code), signals=detectServiceAbuse(rows);assert.ok(signals.some(s=>s.code===code));for(const s of signals)assert.deepEqual(Object.keys(s).sort(),['accountId','code','limit','n','value']);assert.deepEqual(detectServiceAbuse(servicePattern('svc_pair_saturation').filter(r=>r.vnDay<'2026-11-03')),[]);});
for(const code of votes)test(`G22 ${code} pattern and control`,()=>{const {rows,accounts}=votePattern(code);assert.ok(detectVoteAbuse(rows,accounts).some(s=>s.code===code));const control=code==='vote_fresh_accounts'?rows:code==='vote_burst'?rows.map((r,i)=>({...r,createdAtMs:r.createdAtMs+i*600000})):rows.filter(r=>r.voterId==='a');const oldAccounts=accounts.map(a=>({...a,createdAtMs:a.createdAtMs-30*86400000}));assert.ok(control.length>0);assert.deepEqual(detectVoteAbuse(control,oldAccounts),[]);});
test('G22 caps are injected, ignored rows and malformed inputs stay quiet',()=>{
  const rows=servicePattern('svc_pair_saturation');assert.ok(detectServiceAbuse(rows).length);assert.deepEqual(detectServiceAbuse(rows,{policy:{...ABUSE_POLICY,servicePairCaps:{...SERVICE_PAIR_CAPS,eat:5}}}),[]);
  assert.deepEqual(detectServiceAbuse(rows.map(r=>({...r,counted:false}))),[]);assert.deepEqual(detectVoteAbuse(votePattern('vote_clique').rows.map(r=>({...r,counted:false})),[]),[]);
  for(const x of [null,'bad',NaN,{},[null,{},1]]){assert.deepEqual(detectServiceAbuse(x),[]);assert.deepEqual(detectVoteAbuse(x,[]),[]);assert.deepEqual(detectGroupAbuse(x),[]);}
});
test('G22 group clone and timing correlation identify each member independently',()=>{
  const rows=['a','b','c'].map((accountId,i)=>({groupId:'g',accountId,taskId:`t${i}`,eventsHash:`hash${i}`}));assert.deepEqual(detectGroupAbuse(rows),[]);rows[1].eventsHash=rows[0].eventsHash;
  assert.deepEqual(detectGroupAbuse(rows).map(s=>s.accountId).sort(),['a','b']);
  const a=generateLogs(loadTables()).human[0].events,b=a.map(e=>({...e,atMs:e.atMs+5}));assert.equal(groupLockstep(a,b)[0].code,'group_lockstep');assert.deepEqual(groupLockstep(a,b.map((e,i)=>({...e,atMs:e.atMs+i*200}))),[]);
  assert.deepEqual(groupLockstep(a,a.slice(1)),[]);
});
test('G22 signal privacy, server isolation and immutable pure boundaries',()=>{
  for(const code of [...services,...votes]){const p=votePattern(code), ss=services.includes(code)?detectServiceAbuse(servicePattern(code)):detectVoteAbuse(p.rows,p.accounts);for(const s of ss){assert.deepEqual(Object.keys(s).sort(),['accountId','code','limit','n','value']);assert.ok(!JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k])=>k!=='accountId'))).includes('targetId'));}}
  for(const f of ['server/src/game/jobs4/plausibility.js','server/src/game/v2/abuse.js'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/\b(?:chat|voice|message|party|feedback|report|display_name|nickname|device)\b/i);
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
  for(const f of walk('js').filter(f=>/\.(?:js|mjs)$/.test(f)))assert.doesNotMatch(fs.readFileSync(f,'utf8'),/jobs4\/plausibility|v2\/abuse/);
  for(const x of [ABUSE_POLICY,detectServiceAbuse,detectVoteAbuse,detectGroupAbuse,groupLockstep])assert.ok(Object.isFrozen(x));
});
