import test from 'node:test';import assert from 'node:assert/strict';
import {hostFixture,specFixture,legacyHostLoad} from './ops2_test_support.mjs';import {hostLoad} from './ops2_lane.mjs';
const baseline=process.env.OPS2_BASELINE==='1';
test('regression: a Mac completion belongs to macq, Windows hostq cannot reap it',t=>{
  const r=hostFixture(t,{baseline,enabled:true,running:[{ID:'REMOTE',CODEX:'mac',rc:0}],jobs:[{ID:'LOCAL'}]});assert.ok(r.files.includes('00-REMOTE.running'),'Mac completion was incorrectly reaped by Windows');
});
test('regression: Mac work cannot consume the Windows overflow host limit',()=>{
  const jobs={'A.running':'CODEX=mac\n','B.job':"REQUIRES='blender,gpu'\n"},files=Object.keys(jobs),rd=f=>jobs[f];assert.equal(baseline?legacyHostLoad(files,rd):hostLoad(files,rd,true),0);
});
test('regression: spec of 12289 bytes cannot be published after SPECCHK',async t=>{
  const r=await specFixture(t,{baseline,bytes:12289});assert.equal(r.queue.length,0,'oversize spec was enqueued');
});
