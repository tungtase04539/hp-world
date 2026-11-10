import test from 'node:test';import assert from 'node:assert/strict';
import {hostFixture,specFixture,legacyHostLoad,baselineIssue} from './ops2_test_support.mjs';import {hostLoad} from './ops2_lane.mjs';
const baseline=process.env.OPS2_BASELINE==='1';
test('regression: a Mac completion belongs to macq, Windows hostq cannot reap it',{skip:process.platform !== 'darwin'||(baseline&&baselineIssue('phaseD/jobs/hostq.next.sh'))},t=>{
  const r=hostFixture(t,{baseline,enabled:true,running:[{ID:'REMOTE',CODEX:'mac',rc:0}],jobs:[{ID:'LOCAL'}]});assert.ok(r.files.includes('00-REMOTE.running'),'Mac completion was incorrectly reaped by Windows');
});
test('regression: Mac work cannot consume the Windows overflow host limit',{skip:baseline&&baselineIssue('phaseD/box/overflow.next.mjs')},()=>{
  const jobs={'A.running':'CODEX=mac\n','B.job':"REQUIRES='blender,gpu'\n"},files=Object.keys(jobs),rd=f=>jobs[f];assert.equal(baseline?legacyHostLoad(files,rd):hostLoad(files,rd,true),0);
});
// Archived OPS2 rejection-policy check needs its original snapshot. The shipped
// warn-and-queue policy remains covered by specq.next.test.mjs without that input.
test('legacy OPS2 input: spec of 12289 bytes cannot be published after SPECCHK',{skip:!baseline&&'legacy OPS2 snapshot test: chạy khi OPS2_BASELINE=1'||baselineIssue('phaseD/specq.next.mjs')},async t=>{
  const r=await specFixture(t,{baseline:true,bytes:12289});assert.equal(r.queue.length,0,'oversize spec was enqueued');
});
