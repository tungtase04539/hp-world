import test from 'node:test';
import assert from 'node:assert/strict';
import {expectedCaptures,coverage,pixelDelta,assessParity,programDiff} from '../tools/qa/gfx/xb8a_gates.mjs';

test('XB8a QA coverage requires each of 449 identities, including partial resumed boots',()=>{
  const std=Array.from({length:24},(_,i)=>({id:'std'+i}));
  const matrix=Array.from({length:10},(_,i)=>({id:i===9?'night_tower':'view'+i}));
  const expected=expectedCaptures(std,matrix);
  assert.equal(expected.length,449);
  const boots=[...new Set(expected.map(s=>s.boot))].map(name=>({name,complete:false,shots:expected.filter(s=>s.boot===name)}));
  assert.equal(coverage(expected,boots).captured,449);
  const b=boots.find(b=>b.name==='off_T3');b.shots=b.shots.filter(s=>s.id!=='night-night_tower');
  assert.deepEqual(coverage(expected,boots).missing,[{boot:'off_T3',id:'night-night_tower'}]);
  b.shots.push(b.shots[0]);
  assert.equal(coverage(expected,boots).duplicateRecords,1);
  assert.equal(coverage(expected,boots).captured,448);
});

test('XB8a pixel gate refuses false baseline, pose drift and excursions beyond annotated noise',()=>{
  const image=n=>({width:1,height:1,data:Uint8Array.from([n,n,n,255])});
  const zero=pixelDelta(image(0),image(0)),noise=pixelDelta(image(0),image(2)),large=pixelDelta(image(0),image(3));
  const options={preBaseline:true,settled:true,poseEqual:true};
  assert.equal(assessParity(zero,zero,options).pass,true);
  assert.equal(assessParity(zero,noise,options).pass,false);
  assert.equal(assessParity(noise,noise,options).pass,true);
  assert.deepEqual(assessParity(noise,noise,options).noiseFloor,noise);
  assert.equal(assessParity(noise,large,options).pass,false);
  assert.equal(assessParity(noise,noise,{...options,poseEqual:false}).pass,false);
  const sameTree=assessParity(zero,zero,{...options,preBaseline:false});
  assert.equal(sameTree.pass,false);assert.equal(sameTree.label,'harness noise');
});

test('XB8a program allowance counts every HLOD renderer variant and retains unrelated extra keys',()=>{
  const p=(cacheKey,subsystem='other',warmId)=>({cacheKey,owners:[{key:cacheKey,subsystem,warmId}]});
  const off=[p('shared')];
  const on=[...off,p('standard,a,horizon-buildings-gfx2-v1-cityx'),p('standard,b,horizon-buildings-gfx2-v1-cityx'),
    p('water-extra','water'),p('sky-extra','sky'),p('city-extra','cityx'),p('warm-extra','other','x0d.1.final')];
  const result=programDiff(on,off,2);
  assert.equal(result.totalExtra,6);assert.equal(result.hlodExtra,2);assert.equal(result.pass,true);
  assert.deepEqual(result.extraKeys.map(k=>k.owner),['HLOD look','HLOD look','water','sky','CITYX','gfx2 warm/core']);
  assert.equal(programDiff(on,off,1).pass,false);
  assert.equal(programDiff(on,[],2).pass,false);
  assert.equal(result.extraKeys[0].inOff,false);assert.equal(result.extraKeys[0].inOn,true);
});
