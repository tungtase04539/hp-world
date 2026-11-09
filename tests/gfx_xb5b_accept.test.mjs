import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {brotliDecompressSync} from 'node:zlib';
import {
  runStreetAcceptance, foldVerdicts, excessOverNoise, visibilityPolicy,
  diagVerdict, buildHandoff, validateHandoff, acceptancePlan,
} from '../tools/qa/gfx/xb5b_accept.mjs';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb5b/recorded.json', import.meta.url)));
const programBytes=Buffer.from(fixture.identity.programSourcesPacked,'base64');
assert.equal(programBytes.length%32,0);
fixture.identity.programSources=Array.from({length:programBytes.length/32},(_,i)=>programBytes.toString('hex',i*32,i*32+32));
delete fixture.identity.programSourcesPacked;
const rgba=brotliDecompressSync(fs.readFileSync(new URL('./fixtures/gfx_xb5b/identity.rgba.br',import.meta.url)));
assert.equal(createHash('sha256').update(rgba).digest('hex'),fixture.identity.pixels.sha256);
fixture.identity.pixels.data=Array.from(rgba);
const copy = value => structuredClone(value);

test('XB5b verdict folding keeps missing and absolute inherited failures', () => {
  assert.equal(foldVerdicts([{id:'a',pass:true}], ['a']).pass, true);
  for (const rows of [[], [{id:'a'}], [{id:'a',pass:null}], [{id:'a',pass:false,inherited:true}],
    [{id:'a',pass:true},{id:'a',pass:true}]]) {
    assert.equal(foldVerdicts(rows, ['a']).pass, false);
  }
  assert.equal(foldVerdicts(fixture.inheritedFailures).pass, false);
});

test('XB5b identity uses decoded same-pose noise without cancelling positive excess', () => {
  const base=copy(fixture.identity), repeat=copy(base), final=copy(base);
  assert.equal(excessOverNoise(base,repeat,final).pass,true);
  repeat.pixels.data[0]+=2; final.pixels.data[0]+=1;
  const noisy=excessOverNoise(base,repeat,final);
  assert.equal(noisy.pass,true);
  assert.equal(noisy.pixelIdentical,false);
  assert.ok(noisy.noise.changedChannels>0);
  final.pixels.data[1]+=1;
  const excess=excessOverNoise(base,repeat,final);
  assert.equal(excess.pass,false);
  assert.ok(excess.excess.sum>0);
});

test('XB5b missing evidence and camera/projection/profile/pose mismatches fail before subtraction', () => {
  const base=fixture.identity;
  for(const key of ['camera','programSources','sceneSha256','colliderSha256','drawSha256','pixels','allocations','condition','identityComplete','stateSchema']) {
    const final=copy(base); delete final[key];
    assert.equal(excessOverNoise(base,base,final).pass,false,key);
  }
  for(const change of [r=>r.camera.projection[0]+=1,r=>r.camera.eye[0]+=1,
    r=>r.pose='C3/main/walk',r=>r.profile='T3',r=>r.viewport.width+=1,
    r=>r.hidePolicy='different',r=>r.programSources=[],r=>r.allocations.streetGpuBytes=1,
    r=>r.allocations.streetApi=true,r=>r.allocations.observedStreetAllocations=[{kind:'createBuffer'}],
    r=>r.viewport={},r=>r.condition={},
    r=>r.sceneSha256='0'.repeat(64),r=>r.settled=false]) {
    const repeat=copy(base); change(repeat);
    const result=excessOverNoise(base,repeat,base);
    assert.equal(result.pass,false);
    assert.equal(result.excess,null,'invalid pair must not provide a noise allowance');
  }
});

test('XB5b required eligible categories cannot disappear or be excused by crops', () => {
  const eligible=copy(fixture.visibility.eligible);
  assert.equal(visibilityPolicy(eligible).pass,true);
  assert.equal(visibilityPolicy({...eligible,rendered:0,cropInspected:true}).pass,false);
  assert.equal(visibilityPolicy({...eligible,planned:null}).pass,false);
  for(const key of ['profile','category','required','planned','eligible','rendered','policyDisabled']) {
    const missing=copy(eligible);delete missing[key];
    assert.equal(visibilityPolicy(missing).pass,false,'missing visibility '+key);
  }
  assert.equal(visibilityPolicy({...eligible,planned:0,eligible:0,rendered:0}).pass,false);
  assert.equal(visibilityPolicy({...eligible,policyDisabled:eligible.planned,eligible:0,rendered:0,policy:null}).pass,false);
});

test('XB5b closed, zero-cap and T1 decal policies retain authored reasons and counts', () => {
  for(const row of fixture.visibility.disabled) {
    const result=visibilityPolicy(row);
    assert.equal(result.pass,true,JSON.stringify(result));
    assert.equal(result.reason,row.policy.reason);
    assert.equal(result.policyDisabled,row.policyDisabled);
    assert.equal(visibilityPolicy({...row,policy:{...row.policy,reason:''}}).pass,false);
  }
  const zero=fixture.visibility.disabled.find(row=>row.policy.kind==='zero-cap');
  const empty={...zero,planned:0,eligible:0,rendered:0,policyDisabled:0};
  assert.equal(visibilityPolicy(empty).pass,true,'authored zero cap remains a policy even when no rows are emitted');
  assert.equal(visibilityPolicy({...empty,policy:null}).pass,false);
});

test('XB5b failed borrowed diag cannot be swallowed by a successful wrapper', () => {
  assert.equal(diagVerdict({...fixture.diag,exitCode:0}).pass,true);
  assert.equal(diagVerdict({...fixture.diag,exitCode:1,wrapperExitCode:0,pass:true}).pass,false);
  assert.equal(diagVerdict({...fixture.diag,exitCode:null,signal:'SIGTERM',pass:true}).pass,false);
  assert.equal(diagVerdict({...fixture.diag,borrowedBrowser:false}).pass,false);
  assert.equal(diagVerdict({...fixture.diag,exitCode:0,sourceUnchanged:false}).pass,false);
  assert.equal(diagVerdict(null).pass,false);
});

test('XB5b immutable plan has exactly nine OFF and five ON boots, without caller mutation', () => {
  const options={base:'/base',out:'/out'}, before=copy(options), plan=acceptancePlan(options);
  assert.deepEqual(options,before);
  assert.deepEqual(acceptancePlan(options),plan);
  assert.equal(plan.off.length,9);
  assert.equal(plan.on.length,5);
  assert.equal(plan.off.every(s=>s.poses.length===40),true);
  assert.equal(plan.on.every(s=>s.poses.length===48),true);
  assert.deepEqual(plan.on.map(s=>s.profile),['T3','T2','T2M','T1','T0']);
  assert.equal(plan.on.every(s=>s.flag==='street'),true);
  assert.equal(plan.off.some(s=>s.flag==='1'),false);
  const phone=plan.on.find(s=>s.profile==='T2M').poses.find(p=>p.id==='C1/main/walk');
  assert.equal(phone.source.cameras.walk.fov,90);
  assert.equal(phone.source.cameras.walk.yaw,2.9823);
});

test('XB5b callable entry rejects an invalid pristine base before any launcher', async () => {
  assert.equal(typeof runStreetAcceptance,'function');
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'xb5b-test-'));
  try { await assert.rejects(runStreetAcceptance({base:path.join(out,'missing-base'),out}),/base|pristine/i); }
  finally { fs.rmSync(out,{recursive:true,force:true}); }
});

test('XB5b handoff schema folds failures and parses the published handoff fields', () => {
  const input=copy(fixture.handoff),before=copy(input),handoff=buildHandoff(input);
  assert.deepEqual(input,before,'handoff builder must not mutate its caller');
  assert.equal(handoff.schema,'hp.gfx.street.handoff/1');
  assert.equal(handoff.status,'PARTIAL');
  assert.equal(validateHandoff(handoff).pass,true);
  assert.equal(validateHandoff({...handoff,worldBudget:null}).pass,false);
  assert.equal(validateHandoff({...handoff,deferredToGateB:[]}).pass,false);
  assert.equal(validateHandoff({...handoff,deferredToGateB:{length:8}}).pass,false);
  assert.equal(validateHandoff({...handoff,status:'GO',gates:[{id:'claimed',pass:true}]}).pass,false);
  const source=fs.readFileSync(new URL('../docs/gfx/XB5b_HANDOFF.md',import.meta.url),'utf8');
  const published=JSON.parse(source.match(/```json\s*([\s\S]*?)```/)[1]);
  assert.equal(validateHandoff(published).pass,true);
  assert.deepEqual(published.passIds,[1,2,3,4,5,6,7,8]);
  assert.equal(published.downstream.waitFor.includes('NOIBO_MERGED XB5b'),true);
  assert.equal(published.downstream.waitFor.includes('XB2cH'),true);
  assert.equal(published.deferredToGateB.some(r=>r.status==='PASS'),false);

  // Parse the measured publication, including null/reason rows, rather than
  // accepting a schema string or a declared callable by itself.
  const sha256=value=>assert.match(value,/^[a-f0-9]{64}$/);
  assert.match(published.hashes.base,/^[a-f0-9]{40}$/);
  for(const key of ['baseManifest','plan'])sha256(published.hashes[key]);
  for(const file of ['COMMON.md','XD3_SPEC.md','FACTS.json','CONTRACTS.json','FINAL_ACCEPTANCE.md','SHA256SUMS','check.mjs'])sha256(published.hashes.input[file]);
  for(const artifact of [published.artifact,published.hashes.source,published.hashes.planArtifact,published.hashes.evidence]) {
    sha256(artifact.sha256);assert.ok(artifact.bytes>0);assert.equal(typeof artifact.file,'string');
  }
  sha256(published.hashes.evidence.manifestSha256);
  assert.equal(Object.keys(published.apis).length,9);
  assert.equal(published.apis.runStreetAcceptance,'tools/qa/gfx/xb5b_accept.mjs');
  assert.equal(published.flagDefault,'OFF');
  assert.equal(published.worldBudget.executions,1);
  assert.equal(published.worldBudget.exitCode,1);
  assert.equal(published.worldBudget.complete,false);
  assert.equal(published.worldBudget.ok,false);
  assert.equal(published.worldBudget.summary.visited,19504);
  assert.equal(published.worldBudget.summary.planned,780);
  assert.equal(published.worldBudget.summary.missingCostRows,0);
  assert.equal(published.worldBudget.summary.failures,268);
  sha256(published.worldBudget.decodedJsonSha256);
  assert.match(published.worldBudget.copy,/worldBudget\.data/);
  assert.deepEqual(published.profiles.map(p=>p.profile),['T3','T2','T2M','T1','T0']);
  const calls=[29,24,14,11,6],street=[57,48,27,21,12],tris=[420000,280000,126000,70000,null],total=[900000,600000,270000,150000,null];
  for(const [i,p]of published.profiles.entries()) {
    assert.equal(p.expected,48);
    assert.equal(Number.isSafeInteger(p.measured)&&p.measured>=0&&p.measured<=48,true);
    assert.equal(p.limits.calls,calls[i]);assert.equal(p.limits.callsStreetTotal,street[i]);
    assert.equal(p.limits.triangles,tris[i]);assert.equal(p.limits.trianglesStreetTotal,total[i]);
    assert.equal(p.offline.cells,156);
    assert.equal(p.world.measured,p.measured);
    assert.equal(p.world.limits.trisTotal,[6000000,4000000,1800000,1000000,400000][i]);
    assert.equal(p.world.limits.programsOverBase,[12,12,8,6,4][i]);
    assert.equal(p.world.limits.callsMain,[380,320,180,140,null][i]);
    if(p.measured===0){assert.equal(p.world.rows.length,0);assert.equal(typeof p.world.unavailableReason,'string');}
    assert.equal(Object.keys(p.instanceCaps).length,11);
    for(const value of Object.values(p.instanceCaps))assert.equal(typeof value==='string'&&value.trim().length>0||Number.isSafeInteger(value)&&value>=0,true);
    if(p.profile==='T3')assert.equal(p.instanceCaps.poles,'all');
    if(p.profile==='T0'){assert.equal(p.instanceCaps.umbrellas,20);assert.equal(p.instanceCaps.bikes_mid,300);}
    if(p.profile==='T1'){assert.equal(p.instanceCaps.decals,80);assert.equal(p.instanceCaps.signs,'near 25 m only, rest baked');}
    if(p.profile==='T0')for(const key of ['bikes_near','quan_items','clutter','decals','facade_clutter'])assert.equal(p.instanceCaps[key],0);
    for(const id of published.passIds)assert.equal(Number.isSafeInteger(p.passCounts[id])&&p.passCounts[id]>=0,true);
    if(p.measured===0) {
      assert.equal(Object.values(p.runtime).every(v=>v===null),true);
      assert.equal(typeof p.unavailableReason,'string');assert.ok(p.unavailableReason.length>0);
    }
  }
  assert.equal(published.profiles.at(-1).limits.wholeWorldTriangles,400000);
  assert.equal(published.coverage.length,5);assert.equal(published.rejections.length,5);
  assert.equal(published.identity.expected,120);
  assert.equal(published.identity.validNoiseComparisons<=published.identity.attempted,true);
  assert.equal(published.glyphs.testedTypes,52);
  assert.equal(published.glyphs.types.length+published.glyphs.failedTypes.length,52);
  assert.deepEqual(published.glyphs.failedTypes.map(r=>r.type).sort(),['bia_billiard','spa']);
  assert.equal(published.glyphs.frames.length,9);assert.equal(published.glyphs.glyphs.length,4);
  for(const row of published.glyphs.glyphs) {
    assert.equal(row.characters,'ỂỘỖỮ');assert.equal(row.fontReady,true);assert.equal(row.factoryError,null);
    assert.equal(row.bounds.length,4);sha256(row.image.sha256);
    for(const glyph of row.bounds)assert.equal(glyph.bounds.length===4&&glyph.bounds.every(Number.isFinite),true);
  }
  for(const key of ['pages','textureBytes','cpuBytes','canvasCount','fontFaces'])assert.equal(published.glyphs.afterDispose[key],0);
  assert.equal(published.deferredToGateB.length,8);
  assert.equal(published.deferredToGateB.every(r=>r.status==='DEFERRED'),true);
  assert.deepEqual(published.downstream.requires,['STREET_PASS_IDS','runStreetAcceptance','hp.gfx.street.handoff/1']);
  assert.deepEqual(published.downstream.dependencies,['XB5b','XB2cH']);
  assert.deepEqual(published.downstream.waitFor,['NOIBO_MERGED XB5b','XB2cH']);
  assert.equal(published.executionProvenance.cleanSingleVersionReplay,false);
  sha256(published.executionProvenance.candidateSourceSha256);
  assert.equal(published.executionProvenance.qaSourceObservedFinal.sha256,published.executionProvenance.candidateSourceSha256);

  handoff.apis.runStreetAcceptance='changed by caller';
  assert.equal(buildHandoff(input).apis.runStreetAcceptance,'tools/qa/gfx/xb5b_accept.mjs',
    'a returned handoff must not mutate shared API metadata');
});
