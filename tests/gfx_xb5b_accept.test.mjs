import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {runStreetAcceptance, foldVerdicts, excessOverNoise, visibilityPolicy, diagVerdict, validateHandoff, acceptancePlan} from '../tools/qa/gfx/xb5b_accept.mjs';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb5b/recorded.json', import.meta.url)));
const sample = () => ({...structuredClone(fixture.metadata), pixels:Uint8Array.from(fixture.pixels)});

test('actual acceptance export is callable and rejects an absent pristine base before launching', async () => {
  assert.equal(typeof runStreetAcceptance, 'function');
  await assert.rejects(runStreetAcceptance({base:'/missing-xb5b-base'}), /base|pristine/i);
});
test('verdict folding fails closed for empty, missing, duplicate and swallowed diag failures', () => {
  const good={id:'identity',status:'PASS'};
  assert.equal(foldVerdicts([good], ['identity']).status,'GO');
  for (const rows of [[],[good,good],[{...good,status:null}],[{...good,status:'FAIL'}]]) assert.equal(foldVerdicts(rows,['identity']).status,'PARTIAL');
  const diag=diagVerdict({...fixture.diag,status:'PASS'});
  assert.equal(diag.status,'FAIL');
  assert.equal(diag.exitCode,1); assert.equal(diag.outputSha256,fixture.diag.outputSha256);
  assert.equal(foldVerdicts([good,diag],['identity','diag']).status,'PARTIAL');
  assert.equal(foldVerdicts([good,{...fixture.diag,id:'diag',status:'PASS'}],['identity','diag']).status,'PARTIAL');
  for(const input of [{},{exitCode:0},{exitCode:null,assertionsPreserved:true}]) assert.equal(diagVerdict(input).status,'FAIL');
});
test('decoded pixels use noise of this pose/profile only, without mutating recorded input', () => {
  const b=sample(), r=sample(), f=sample(), before=structuredClone(b);
  assert.equal(excessOverNoise(b,r,f).label,'pixel-identical');
  r.pixels[0]+=4; f.pixels[0]+=3;
  const result=excessOverNoise(b,r,f);
  assert.equal(result.status,'PASS'); assert.equal(result.excess,0);
  assert.equal(result.label,'within-measured-noise'); assert.ok(result.noise>0);
  f.pixels[1]+=1;
  assert.equal(excessOverNoise(b,r,f).status,'FAIL');
  assert.deepEqual(b,before);
});
test('missing data, projection/camera mismatch, foreign noise and allocation all fail before subtraction', () => {
  for(const [key,value] of [['poseKey','C3/main/walk'],['profile','T1'],['camera',[9]],['projection',[8]],['hidePolicy','different'],['viewport',{width:1,height:2}],['conditions',{}],['settled',false],['programSources',[]],['allocation',{street:1,gpu:0,atlas:0}],['sceneSha256',null],['colliderSha256','changed'],['drawSha256','changed'],['pixels',null]]) {
    const b=sample(),r=sample(),f=sample();r[key]=value;
    assert.equal(excessOverNoise(b,r,f).status,'FAIL',key);
  }
  assert.equal(excessOverNoise(null,sample(),sample()).status,'FAIL');
  for(const patch of [{camera:[]},{projection:{}},{sceneSha256:'not-a-hash'},{programSources:['not-a-hash']}]) {
    assert.equal(excessOverNoise({...sample(),...patch},{...sample(),...patch},{...sample(),...patch}).status,'FAIL');
  }
});
test('eligible X8 categories require measured rendered content; authored exclusions retain their reasons', () => {
  const live={category:'awnings',profile:'T3',planned:2,eligible:2,rendered:1,closed:0,policyDisabled:0,cap:80,reason:null,source:'recorded'};
  assert.equal(visibilityPolicy(live).status,'PASS');
  assert.equal(visibilityPolicy({...live,rendered:0}).status,'FAIL');
  assert.equal(visibilityPolicy({...live,rendered:null}).status,'FAIL');
  assert.equal(visibilityPolicy({...live,planned:0,eligible:0,rendered:0}).status,'FAIL');
  assert.equal(visibilityPolicy({...live,planned:3,closed:1,reason:null}).status,'FAIL');
  assert.equal(visibilityPolicy({...live,planned:3,policyDisabled:1,reason:null}).status,'FAIL');
  for(const row of fixture.visibility) {
    const result=visibilityPolicy(row);
    assert.equal(result.status,'PASS'); assert.equal(result.reason,row.reason);
    assert.equal(result.source,row.source); assert.equal(result.policyDisabled,row.policyDisabled);
    assert.equal(visibilityPolicy({...row,reason:null}).status,'FAIL');
  }
});
test('matrix is nine OFF boots and five ON boots with immutable 48 source cells and 24 standard views', async () => {
  const p=await acceptancePlan();
  assert.equal(p.off.length,9); assert.equal(p.on.length,5);
  for(const b of p.off)assert.equal(b.poses.length,40);
  for(const b of p.on)assert.equal(b.poses.length,48);
  assert.deepEqual(p.on.map(b=>b.profile),['T3','T2','T2M','T1','T0']);
  assert.ok(p.on.find(b=>b.profile==='T2M').poses.every(p=>p.render==='phone'));
  assert.deepEqual(await acceptancePlan(),p,'repeat planning preserves source and ordering');
  for(const b of p.on.filter(b=>b.render==='phone'))for(const pose of b.poses){
    const camera=p.source.scenes.find(s=>s.id===pose.scene).cameras[pose.cam];
    assert.equal(pose.pose.fov,camera.renders?.phone?.fov??camera.fov,'source phone projection');
  }
});
test('committed handoff JSON has the declared schema, hashes, counts and downstream waiting contract', () => {
  const md=fs.readFileSync(new URL('../docs/gfx/XB5b_HANDOFF.md',import.meta.url),'utf8');
  const h=JSON.parse(md.match(/```json\s*([\s\S]*?)```/)[1]);
  assert.deepEqual(validateHandoff(h),[]);
  assert.equal(h.schema,'hp.gfx.street.handoff/1');
  assert.deepEqual(h.passIds,[1,2,3,4,5,6,7,8]);
  assert.ok(h.deferredToGateB.length>=8);
  assert.match(h.downstream.waitFor,/NOIBO_MERGED XB5b/);
  assert.ok(h.downstream.dependencies.includes('XB2cH'));
  assert.ok(validateHandoff({...h,identity:null}).length);
  assert.ok(validateHandoff({...h,status:'GO',gates:[{id:'diag',status:'FAIL'}]}).length);
  assert.ok(validateHandoff({...h,hashes:{...h.hashes,evidence:'pending capture'}}).length);
});
