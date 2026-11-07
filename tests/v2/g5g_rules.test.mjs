import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTables} from './harness.mjs';
import {fixture,recording,tables} from './helpers/g5g_fixture.mjs';
import {createTransportPlugins} from '../../js/shared/v2/jobs/transport/index.js';
import {truckRules} from '../../js/shared/v2/jobs/transport/xe_tai.js';
import {scoreLog} from '../../js/shared/v2/jobs_api.js';

for (const id of ['xe_om','giao_hang','taxi','xe_tai']) test(`G5gcFU G1 ${id}: real route/scorer, stored task, trusted finish and bot rejection`, () => {
  const f = fixture(), p = f.plugins.find(p=>p.id===id);
  const kinds = {xe_om:'motorbike',taxi:'car',giao_hang:'bike',xe_tai:'ba_gac'};
  const task = p.makeTask(42,'hoc_viec',{...f.ctx,vehicle: {kind:kinds[id],owned:true}}), before = structuredClone(task);
  assert.equal(task.jobId,id,JSON.stringify(task));
  const log = recording(task), position = log.findLast(e=>e.kind==='tel').payload;
  const score = scoreLog(tables.jobs,p,log,task);
  assert.equal(score.valid,true,JSON.stringify(score));
  assert.equal(p.validate(log,task,{position}).ok,true);
  assert.equal(p.validate(log,task,{position:{x:position.x+31,z:position.z}}).code,'pos_mismatch');
  assert.equal(p.validate(log,task,{}).code,'trusted_position_missing');
  const bot = structuredClone(log); bot[0].reactionMs=119;
  assert.equal(scoreLog(tables.jobs,p,bot,task).valid,false);
  assert.deepEqual(task,before); assert.deepEqual(scoreLog(tables.jobs,p,structuredClone(log),structuredClone(task)),score);
});
test('G5gcFU G1 tractor finish uses REAL G5b trailer replay and rejects false articulation', () => {
  const f=fixture(),p=f.plugins.find(p=>p.id==='xe_tai');
  const task=p.makeTask(42,'tho_ca',{...f.ctx,vehicle:{kind:'container_tractor'}}),log=recording(task);
  const position=log.findLast(e=>e.kind==='tel').payload;
  assert.equal(p.validate(log,task,{position}).ok,true);
  const bad=structuredClone(log);bad.findLast(e=>e.kind==='tel').payload.a=.5;
  assert.equal(p.validate(bad,task,{position}).ok,false);
});

test('G5gcFU G1 initial observation is mandatory and is preserved without invented stationary evidence',()=>{
  const f=fixture(),p=f.plugins.find(p=>p.id==='taxi'),ctx={...f.ctx,vehicle:{kind:'car'},initialObservation:{atMs:0,x:0,z:0,v:1,h:.1}};
  assert.deepEqual(p.makeTask(42,'hoc_viec',ctx).initialObservation,ctx.initialObservation);
  delete ctx.initialObservation;assert.equal(p.makeTask(42,'hoc_viec',ctx).code,'initial_observation_required');
});

test('G5gcFU G1 dispatch table generates all four offers with real directed routes',()=>{
  const table=loadTables(undefined,['jobs_transport']).jobs_transport;
  const plugins=createTransportPlugins(table,{jobs:tables.jobs,potholeRadiusM:.6,loadingDurationS:8});
  for(const p of plugins) {
    const start=p.id==='xe_tai' ? truckRules.portAnchors(table,8).gate.access : table.anchors.pickups.find(p=>p.selectable).access;
    const kind={xe_om:'motorbike',taxi:'car',giao_hang:'bike',xe_tai:'ba_gac'}[p.id];
    const task=p.makeTask(42,'hoc_viec',{initialObservation:{atMs:0,x:start.x,z:start.z,v:0,h:0},vehicle:{kind},weather:{rain:false}});
    assert.equal(task.jobId,p.id,JSON.stringify(task));assert.ok(task.route.distanceM>0);assert.ok(task.etaS>=240&&task.etaS<=480);
    assert.ok(task.route.roadIds.every(id=>table.roads.segments.some(r=>r.id===id)));
  }
});
