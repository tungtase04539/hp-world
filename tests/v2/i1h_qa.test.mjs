import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateI1hGates,summarizeI1hCaptures,i1hExitCode} from '../../tools/qa/i1h_materials.mjs';
import {BUDGET} from '../../js/gfx/budget.js';

const sample=()=>({profile:{id:'T1'},tier:1,gpu:'SwiftShader',
  renderer:{programs:10,textures:3,geometries:4,calls:5,triangles:6},programs:[{cacheKey:'one'}],
  coverage:[],snapshot:{coverage:[]},roots:[],instances:{},stats:{n:8}});
test('I1h QA refuses missing live identity and missing off/warm evidence',()=>{
  const result=evaluateI1hGates(sample(),null,null);
  assert.notEqual(result.status,'PASS');assert.equal(result.duplicates.coverageIdentity,false);
  assert.equal(result.warmup.pass,null);assert.equal(result.delta,null);
  assert.match(result.note,/not a GPU certificate/);
  assert.equal(result.budget,BUDGET.T1);
  assert.equal(result.budgetEvaluation.rows.find(row=>row.key==='gpuMemMiB').value,null,'unmeasured initial zero memory is not an allocation observation');
});

test('I1h QA cannot exit green after a diagnostic, runtime or owner failure',()=>{
  const result={captureComplete:true,runtimeStatus:'PASS',diagnosticsStatus:'PASS',tiers:[{status:'PASS'}],tourWarmup:{pass:true},helper:{code:0}};
  assert.equal(i1hExitCode(result),0);
  for(const failed of [{runtimeStatus:'FAIL'},{diagnosticsStatus:'FAIL'},{helper:{code:1}},{captureComplete:false},{tourWarmup:{pass:false}},{tourWarmup:null}])
    assert.equal(i1hExitCode({...result,...failed}),1);
  for(const failure of [{readiness:{enabled:false,ok:false}},{requestErrors:[{url:'http://local/boot.js',error:'net::ERR_FAILED'}]}]){
    const summary=summarizeI1hCaptures({modes:[{tier:1,on:false,readiness:{enabled:false,ok:true},after:{},...failure}],images:[]});
    assert.equal(summary.runtimeStatus,'FAIL');assert.equal(summary.status,'PARTIAL');assert.equal(i1hExitCode(summary),1);
  }
});
test('I1h QA fails duplicated roots and excess post-warm programs without inventing timings',()=>{
  const on=sample();on.roots=[{name:'g15-street'},{name:'g15-street'}];
  on.programs=Array.from({length:BUDGET.T1.programsOverBase+1},(_,i)=>({cacheKey:String(i)}));
  on.stats.cpuFrameP95=9000;on.stats.gpuP95=8000;
  const result=evaluateI1hGates(on,sample(),{programs:[]});
  assert.equal(result.status,'FAIL');assert.equal(result.duplicates.streetRoot,false);assert.equal(result.warmup.pass,false);
  assert.equal(result.timings.raw.cpuFrameP95,9000);
  assert.equal(result.budgetEvaluation.rows.find(row=>row.key==='cpuFrameMs').value,null);
  assert.equal(result.budgetEvaluation.rows.find(row=>row.key==='gpuMs').value,null);
});
