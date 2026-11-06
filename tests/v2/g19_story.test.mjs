import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BRANCHES,STORY_BRANCHES,unlocked,validateAllocation,v2ChapterMilestone,chapterDone} from '../../js/shared/talent/core.js';
import {nodesA} from '../../js/shared/talent/branches-a.js';
import {nodesB} from '../../js/shared/talent/branches-b.js';
import {branchDefinitions} from '../../js/shared/talent/text.js';
const nodes=[...nodesA,...nodesB];
// Literal expectations from dispatch base, independent of the implementation.
const expected=[['trade','social'],['arts'],['heritage'],['drive','river'],['craft'],['sport']];
test('G19 new chapter milestones unlock exactly the legacy branches and tier gates',()=>{
 for(let n=1;n<=6;n++){
  const old=[`story.${n}.3.claimed`],modern=[v2ChapterMilestone(n)];
  assert.equal(chapterDone(old,n),true);assert.equal(chapterDone(modern,n),true);
  assert.deepEqual(unlocked(old),BRANCHES.filter(b=>expected[n-1].includes(b)));
  assert.deepEqual(unlocked(modern),unlocked(old));
  for(const tier of [2,3,4,5]){
   const allocated=nodes.filter(row=>row.branchId==='trade'&&row.tier<=tier).map(row=>row.id);
   const check=milestones=>{try{return validateAllocation(nodes,allocated,{unlockedBranches:['trade'],milestones,level:20,earnedPoints:20});}catch(e){return e.message;}};
   assert.equal(check(modern),check(old));
  }
 }
 const all=Array.from({length:6},(_,i)=>v2ChapterMilestone(i+1));
 assert.equal(validateAllocation(nodes,nodes.filter(n=>n.branchId==='trade').map(n=>n.id),{unlockedBranches:['trade'],milestones:all,level:20,earnedPoints:20}),10);
 assert.equal(v2ChapterMilestone(0),'v2.chapter.0.done');assert.deepEqual(unlocked([v2ChapterMilestone(0)]),[]);
});
test('G19 old-only and mixed milestone sets preserve dispatch expected results',()=>{
 const old=expected.map((_,i)=>`story.${i+1}.3.claimed`);
 for(let mask=0;mask<64;mask++){
  const chosen=old.filter((_,i)=>mask&(1<<i));
  const literal=BRANCHES.filter(b=>expected.some((bs,i)=>(mask&(1<<i))&&bs.includes(b)));
  assert.deepEqual(unlocked(chosen),literal);
  const mixed=chosen.map((m,i)=>i%2?m:v2ChapterMilestone(Number(m.split('.')[1])));
  assert.deepEqual(unlocked(mixed),literal);
  for(let tier=1;tier<=5;tier++){
   const allocation=nodes.filter(row=>row.branchId==='trade'&&row.tier<=tier).map(row=>row.id);
   const expectedGate=[2,3,4,6].slice(0,tier-1).every(n=>mask&(1<<(n-1)))?[1,3,5,7,10][tier-1]:'story_required';
   const validate=milestones=>{try{return validateAllocation(nodes,allocation,{unlockedBranches:['trade'],milestones,level:20,earnedPoints:20});}catch(e){return e.message;}};
   assert.equal(validate(chosen),expectedGate,'legacy mask '+mask+' tier '+tier);
   assert.equal(validate(mixed),expectedGate,'mixed mask '+mask+' tier '+tier);
  }
 }
 assert.deepEqual(unlocked(['talent.trial.chosen:river']),['river']);
});
test('G19 authored chapter branch names match STORY_BRANCHES through real localized branch definitions',()=>{
 for(let n=1;n<=6;n++){
  const content=JSON.parse(fs.readFileSync(new URL(`../../content/v2/story/ch${n}.json`,import.meta.url),'utf8'));
  const ids=content.unlocks.talentBranch.map(name=>branchDefinitions.find(b=>b.name.vi===name)?.id);
  assert.deepEqual(ids,STORY_BRANCHES[`story.${n}.3.claimed`]);
 }
});
