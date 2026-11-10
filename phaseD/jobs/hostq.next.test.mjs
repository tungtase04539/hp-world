import test from 'node:test';import assert from 'node:assert/strict';
import {hostFixture,baselineIssue} from '../ops2_test_support.mjs';
test('Mac flag absent: old and next hostq produce identical decisions on mixed fake queues',{skip:process.platform !== 'darwin'||baselineIssue('phaseD/jobs/hostq.next.sh')},t=>{
  const args={running:[{ID:'MAC_DONE',CODEX:'mac',rc:0},{ID:'X',CODEX:'x20'}],jobs:[{ID:'MAC',CODEX:'mac'},{ID:'BLENDER',REQUIRES:'blender'},{ID:'WINDOWS',GPU:1}],cxOff:true};
  const old=hostFixture(t,{...args,baseline:true}),next=hostFixture(t,args);assert.deepEqual(next.files,old.files);assert.equal(next.log,old.log);
});
test('enabled hostq skips Mac reap/count/dispatch/empty and never falls back to x20',{skip:process.platform !== 'darwin'},t=>{
  const r=hostFixture(t,{enabled:true,cxOff:true,running:[{ID:'REMOTE',CODEX:'mac',GPU:1,rc:0}],jobs:[{ID:'BLEND',REQUIRES:'blender,gpu'},{ID:'LOCAL',GPU:1}]});
  assert.ok(r.files.includes('00-REMOTE.running'));assert.ok(r.files.includes('01-BLEND.job'));assert.ok(r.files.includes('02-LOCAL.running'));assert.match(r.log,/DISPATCH LOCAL CODEX=x20 GPU=1/);assert.doesNotMatch(r.log,/HOSTQ_DONE REMOTE|DISPATCH BLEND/);
});
test('Mac metadata is reset between jobs and a bare GPU=1 is local',{skip:process.platform !== 'darwin'},t=>{
  const r=hostFixture(t,{enabled:true,jobs:[{ID:'CAP',REQUIRES:'SAFARI webkit'},{ID:'WIN',GPU:1}]});assert.match(r.log,/DISPATCH WIN/);assert.doesNotMatch(r.log,/DISPATCH CAP/);
});
test('enabled hostq exits with only remote work, preserving it',{skip:process.platform !== 'darwin'},t=>{
  const r=hostFixture(t,{enabled:true,jobs:[{ID:'REMOTE',CODEX:'mac'}]});assert.match(r.log,/HOSTQ_EMPTY/);assert.ok(r.files.includes('00-REMOTE.job'));
});
test('opt-in RAM backfill runs a small job, then reserves RAM once the large job ages',{skip:process.platform !== 'darwin'},t=>{
  const args={backfill:true,avail:5000,jobs:[{ID:'BIG',NEED_MB:9000},{ID:'SMALL',NEED_MB:2000}]};
  assert.match(hostFixture(t,args).log,/DISPATCH SMALL/);const aged=hostFixture(t,{...args,aged:true});assert.match(aged.log,/RAM_BLOCKED BIG/);assert.doesNotMatch(aged.log,/DISPATCH/);
});
test('hostq follows lanes_capacity.json host.slots when MAX_JOBS is not set',{skip:process.platform !== 'darwin'},t=>{
  const r=hostFixture(t,{slots:2,jobs:[{ID:'A'}]});assert.match(r.log,/HOSTQ_UP TIME max=2/);assert.doesNotMatch(r.log,/HOSTQ_WARN/);
});
