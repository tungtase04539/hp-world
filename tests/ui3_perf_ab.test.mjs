import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ci95,pairedCI,summarize} from '../tools/qa/ui3_perf_ab.mjs';
test('Student t CI uses independent paired differences, n=5, df=4',()=>{
  const c=ci95([1,2,3,4,5]);assert.equal(c.mean,3);assert.equal(c.n,5);
  assert.ok(Math.abs(c.low-1.0367568)<1e-5);assert.ok(Math.abs(c.high-4.9632432)<1e-5);
});
test('pairs remove common host drift rather than comparing pooled frames',()=>{
  const a=[10,100,20,200,30],b=a.map((v,i)=>v+[1,2,3,4,5][i]);
  assert.deepEqual(pairedCI(a,b),ci95([1,2,3,4,5]));
  assert.deepEqual(ci95([0,0,0,0,0]),{n:5,mean:0,sd:0,se:0,low:0,high:0,width:0});
});
test('reject missing pairs, nonfinite data, and underspecified CI',()=>{
  assert.throws(()=>pairedCI([1,2],[2]));for(const a of [[],[1],[1,NaN],[1,Infinity]])assert.throws(()=>ci95(a));
});
test('acceptance uses complete matched pair identity and real tier/GPU',()=>{
  const runs=[];
  for(let pair=0;pair<5;pair++)for(const variant of ['A','B'])runs.push({lane:'igpu-t2',pair,variant,status:'measured',tier:2,gpu:'real',cells:{hud:{fps:variant==='A'?60:55,p95:variant==='A'?17:20}}});
  const c=summarize(runs)[0];assert.equal(c.pairs,5);assert.equal(c.complete,true);assert.equal(c.regression,true);assert.equal(c.metrics.fps.delta.mean,-5);
  runs[0].status='errors';assert.equal(summarize(runs)[0].pairs,4);assert.equal(summarize(runs)[0].complete,false);
  runs[2].gpu='wrong';assert.equal(summarize(runs)[0].pairs,3);
});
test('CI containing zero does not declare regression',()=>{
  const runs=[];for(let pair=0;pair<5;pair++)for(const variant of ['A','B'])runs.push({lane:'x',pair,variant,status:'measured',tier:1,gpu:'x',cells:{hud:{fps:60+(variant==='B'?[1,-1,0,2,-2][pair]:0),p95:17}}});
  assert.equal(summarize(runs)[0].regression,false);
});
