import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as boards from '../../js/shared/v2/rep/boards.js';
import {BOARDS, jobBoardScore, shopBoardCount, voteAllowed} from '../../js/shared/v2/rep.js';
import {seededRandom} from './harness.mjs';
const {REP_PROPOSALS,jobSkillRows,homeVoteRows,shopRows,collectorRows,voteCheck}=boards;
const week='2026-11-02', twenty=q=>Array.from({length:20},()=>({valid:true,quality:q}));
const check=over=>voteCheck({votes:[],voter:'v',target:'t',weekKey:week,trust:1,
 voterDevices:['d1'],targetDevices:['d2'],deviceVotes:[],visited:true,...over});
test('G17a jobSkillRows equals G0 over 200 seeded histories, invalid and flagged rows included',()=>{
 const rng=seededRandom(1701);
 for(let i=0;i<200;i++){
  const shifts=Array.from({length:Math.floor(rng()*180)},()=>({valid:rng()>.15,quality:.8+rng()*.45,
   abnormal:rng()<.1,flags:rng()<.15?['reaction']:[]}));
  const expected=jobBoardScore(shifts),actual=jobSkillRows([{accountId:'a',shifts}]);
  if(expected.sampleCount<REP_PROPOSALS.minShifts)assert.deepEqual(actual,[]);
  else assert.deepEqual(actual,[{accountId:'a',...expected,rank:1}]);
 }
 assert.deepEqual(jobSkillRows([{accountId:'a',shifts:twenty(1).slice(1)}]),[]);
});
test('G17a ties use competition ranks and deterministic id order across all boards',()=>{
 const histories=[['d',1,20],['b',1.1,20],['c',1.1,20],['a',1.2,20]].map(([accountId,q,n])=>({accountId,shifts:twenty(q).slice(0,n)}));
 assert.deepEqual(jobSkillRows(histories).map(r=>[r.accountId,r.rank]),[['a',1],['b',2],['c',2],['d',4]]);
 const more=[...twenty(1),{valid:true,quality:1}];
 assert.equal(jobSkillRows([{accountId:'b',shifts:twenty(1)},{accountId:'a',shifts:more}])[0].shiftCount,21);
 const votes=['b','b','a','a','c'].map((target,i)=>({voter:'v'+i,target,weekKey:week}));
 assert.deepEqual(homeVoteRows([...votes,{target:'c',weekKey:week,counted:false}],week).map(r=>[r.accountId,r.rank,r.votes]),[['a',1,2],['b',1,2],['c',3,1]]);
 assert.deepEqual(collectorRows([{accountId:'c',confirmedPct:80,rareItems:1},{accountId:'b',confirmedPct:80,rareItems:2},{accountId:'a',confirmedPct:80,rareItems:2}]).map(r=>[r.accountId,r.rank]),[['a',1],['b',1],['c',3]]);
 const visits=[{id:'v1',weekKey:week,kind:'npc',quality:1}];
 assert.deepEqual(shopRows([{shopId:'b',ownerId:'b',visits},{shopId:'a',ownerId:'a',visits}],week).map(r=>[r.shopId,r.rank]),[['a',1],['b',1]]);
 assert.deepEqual(shopRows([{shopId:'a',ownerId:'a',visits}],week)[0],{shopId:'a',ownerId:'a',...shopBoardCount(visits,{weekKey:week}),rank:1});
});
test('G17a voteCheck matrix covers every refusal and the fourth weekly vote',()=>{
 assert.deepEqual(check(),{ok:true});
 const matrix=[['self_vote',{target:'v'}],['trust_required',{trust:0}],['not_visited',{visited:false}],
  ['device_unknown',{voterDevices:[]}],['same_device',{targetDevices:['d1']}],
  ['same_device',{deviceVotes:[{voter:'other',target:'t',weekKey:week,voterDevices:['d1'],counted:true}]}],
  ['already_voted',{votes:[{voter:'v',target:'t',weekKey:week}]}],
  ['limit_reached',{votes:Array.from({length:BOARDS.find(b=>b.id==='nice_home').voterLimit},(_,i)=>({voter:'v',target:'t'+i,weekKey:week}))}]];
 for(const [code,input]of matrix)assert.deepEqual(check(input),{ok:false,code});
 assert.deepEqual(check({deviceVotes:[{voter:'other',target:'t',weekKey:week,voterDevices:['d1'],counted:false}]}),{ok:true});
 assert.deepEqual(check({votes:[{voter:'v',target:'old',weekKey:'2026-10-26'}]}),{ok:true});
 assert.deepEqual(check({votes:[{voter:'v',target:'t',weekKey:week,counted:false}]}),{ok:false,code:'already_voted'});
});
test('G17a voteCheck weekly, trust and self decisions are delegated to voteAllowed',()=>{
 for(const trust of [0,1,2,NaN])for(const self of [false,true])for(let count=0;count<6;count++){
  const votes=Array.from({length:count},(_,i)=>({voter:'v',target:'p'+i,weekKey:week})),target=self?'v':'t';
  assert.equal(check({votes,trust,target}).ok,voteAllowed(votes,'v',target,week,{trust,sameDevice:false}));
 }
});
test('G17a no duplicate rule, mutable exports, NaN or prohibited model keys',()=>{
 const sources=[...fs.readdirSync(new URL('../../js/shared/v2/rep/',import.meta.url)).filter(s=>s.endsWith('.js')).map(s=>fs.readFileSync(new URL('../../js/shared/v2/rep/'+s,import.meta.url),'utf8')),
 fs.readFileSync(new URL('../../server/src/game/rep_boards.js',import.meta.url),'utf8')];
 for(const source of sources){assert.doesNotMatch(source,/\b(?:0\.8|1\.25)\b/);assert.doesNotMatch(source,/(?:votes|counted|voterVotes)\.filter\([^;\n]*\)\.length\s*[<>]=?\s*(?:3|limit|voterLimit)/);}
 assert.match(sources[0],/voteAllowed\(/);assert.match(sources[0],/jobBoardScore\(/);assert.match(sources[0],/shopBoardCount\(/);
 const scan=value=>{if(typeof value==='function')assert.ok(Object.isFrozen(value));else if(value&&typeof value==='object'){
  assert.ok(Object.isFrozen(value));for(const [key,child]of Object.entries(value)){assert.doesNotMatch(key,/money|wallet|price|balance|vnd/i);scan(child);}
 }else if(typeof value==='number')assert.ok(Number.isFinite(value));};
 Object.values(boards).forEach(scan);[jobSkillRows([]),homeVoteRows([],week),collectorRows([]),shopRows([],week),check()].forEach(scan);
 for(const fn of [jobSkillRows,collectorRows])assert.equal(fn(null).ok,false);
 assert.equal(collectorRows([{accountId:'a',confirmedPct:NaN,rareItems:0}]).ok,false);
 assert.equal(homeVoteRows(null,week).ok,false);
});
