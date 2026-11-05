import test from 'node:test';
import assert from 'node:assert/strict';
import { pickProfile, profileConfig, IOS_T2M_ALLOWED, T2M_SCORE_MIN } from '../js/gfx/profile.js';
import { budgetFor } from '../js/gfx/budget.js';
import { readBenchCache, writeBenchCache, MBENCH_KEY, runMicrobench } from '../js/gfx/microbench.js';
const phone={tier:3,isMobile:true,isIOS:false,software:false,quality:'auto'};
test('X0d profile precedence and every desktop tier',()=>{
  assert.equal(pickProfile({...phone,qaProfile:'T3',software:true,bootLite:true}).source,'qaProfile');
  assert.equal(pickProfile({...phone,software:true,bootLite:true}).id,'T0');
  assert.equal(pickProfile({...phone,bootLite:true,quality:'high'}).source,'boot-lite');
  for(const [tier,id] of [[3,'T3'],[2,'T2'],[1,'T1'],[0,'T0']]) assert.equal(pickProfile({tier,isMobile:false}).id,id);
});
test('X0d phones start T1; only explicit quality, cached score or bench promote',()=>{
  assert.equal(IOS_T2M_ALLOWED,false);
  for(const tier of [0,1,2,3]) assert.equal(pickProfile({...phone,tier}).id,'T1');
  for(const quality of ['high','medium']) assert.equal(pickProfile({...phone,isIOS:true,quality}).id,'T2M');
  assert.equal(pickProfile({...phone,quality:'low',bench:{score:T2M_SCORE_MIN*2}}).id,'T1');
  assert.equal(pickProfile({...phone,cached:{demoted:true},bench:{score:T2M_SCORE_MIN*2}}).source,'phone-demoted');
  assert.equal(pickProfile({...phone,bench:{score:T2M_SCORE_MIN}}).source,'phone-bench');
  assert.equal(pickProfile({...phone,cached:{score:T2M_SCORE_MIN}}).source,'phone-cached');
  assert.equal(pickProfile({...phone,bench:{score:0}}).id,'T1');
  const ios=pickProfile({...phone,isIOS:true,bench:{score:T2M_SCORE_MIN*2}});
  assert.equal(ios.id,'T1'); assert.equal(ios.blockedBy,'ios-soak');
  assert.equal(pickProfile({...phone,isIOS:true,iosT2MAllowed:true,bench:{score:T2M_SCORE_MIN}}).id,'T2M');
});
test('X0d render profile reads owner budgets',()=>{
  for(const id of ['T3','T2','T2M','T1','T0']) { const p=profileConfig(id),b=budgetFor(id); assert.equal(p.maxRenderMP,b.maxRenderMP); assert.deepEqual(p.dynresRange,b.dynresRange); }
  assert.equal(profileConfig('T3').msaaSamples,4); assert.equal(profileConfig('T2M').aa,'FXAA'); assert.equal(profileConfig('T1').bloom,false);
});
test('X0d microbench cache tolerates missing/throwing storage and invalidates GPU/version',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const record={v:1,gpu:'test',screen:'390x844@3',score:1.5,at:4};
  writeBenchCache(storage,record); assert.deepEqual(readBenchCache(storage,{gpu:'test',screen:record.screen}),record);
  assert.deepEqual(readBenchCache(storage,{gpu:'test',screen:'844x390@3'}),record);
  assert.equal(readBenchCache(storage,{gpu:'changed',screen:record.screen}),null);
  storage.setItem(MBENCH_KEY,JSON.stringify({...record,v:0})); assert.equal(readBenchCache(storage,{gpu:'test'}),null);
  const broken={getItem(){throw Error('private');},setItem(){throw Error('full');}};
  assert.equal(readBenchCache(broken,{gpu:'test'}),null); assert.doesNotThrow(()=>writeBenchCache(broken,record));
});
test('X0d bench has a deadline and disposes its workload on abort',async()=>{
  let t=0,disposed=0,reps=0;
  const result=await runMicrobench({now:()=>t,workload:()=>({repeat(){t+=120;reps++;},dispose(){disposed++;}})});
  assert.equal(result.aborted,'time'); assert.ok(reps<=3); assert.equal(disposed,1);
});
