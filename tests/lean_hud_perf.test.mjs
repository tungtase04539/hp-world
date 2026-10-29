import test from 'node:test';
import assert from 'node:assert/strict';
import {median,signTest,pairedSummary,traceSummary} from '../tools/qa/lean_hud_perf.mjs';

test('paired statistics use independent browser pairs and an exact one-sided sign test',()=>{
  assert.equal(median([7,1,4,2,3]),3);
  assert.equal(median([8,1,4,2]),3);
  assert.deepEqual(signTest([-1,-2,-3,-4,-5]),{n:5,regressions:5,ties:0,p:1/32});
  assert.equal(signTest([1,2,3,4,5]).p,1);
  assert.deepEqual(signTest([0,0]),{n:0,regressions:0,ties:2,p:1});
  assert.equal(signTest([-1,-1,1,1,1]).p,.8125);
});
const rows=(fps,p95)=>fps.flatMap((v,i)=>[
  {variant:'baseline',pair:i+1,tier:2,gpu:'RTX',cells:{'pc-walk':{fps:50,p95:25}}},
  {variant:'final',pair:i+1,tier:2,gpu:'RTX',cells:{'pc-walk':{fps:v,p95:p95[i]}}},
]);
test('acceptance fails both material median regressions and significant smaller regressions',()=>{
  assert.equal(pairedSummary(rows([51,49.9,51,49.9,51],[24,26,24,26,24]))[0].pass,true);
  assert.equal(pairedSummary(rows([49.8,49.8,49.8,49.8,49.8],[25,25,25,25,25]))[0].pass,false);
  assert.equal(pairedSummary(rows([51,51,51,51,51],[25.1,25.1,25.1,25.1,25.1]))[0].pass,false);
  assert.equal(pairedSummary(rows([45,45,55,45,55],[25,25,25,25,25]))[0].pass,false);
  assert.equal(pairedSummary(rows([51,51,51,51],[24,24,24,24]))[0].pass,false);
  const mixed=rows([51,51,51,51,51],[24,24,24,24,24]);mixed[1].tier=1;
  assert.throws(()=>pairedSummary(mixed));
});
test('trace counters retain forced-layout stacks and convert microseconds to milliseconds',()=>{
  const summary=traceSummary({traceEvents:[{ph:'X',name:'Layout',dur:1500,args:{beginData:{stackTrace:[{functionName:'read'}]}}},{ph:'X',name:'Layout',dur:500},{ph:'B',name:'Layout'}]});
  assert.deepEqual(summary.events.Layout,{count:2,ms:2});assert.equal(summary.forced.length,1);
});
