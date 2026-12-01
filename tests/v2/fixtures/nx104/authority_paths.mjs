import assert from 'node:assert/strict';
import {memory} from '../../g4f_authority.test.mjs';
import {solution} from '../../g4f_fixtures.test.mjs';
import {makeShipShift, applyShipShiftAction, scoreShipShift} from '../../../../js/shared/v2/jobs/port/ship_shift.js';
import {createRecorder} from '../../../../js/shared/v2/jobs/port/common.js';
import {reactionControl, fastInput, evaluate} from './timing.mjs';
import {createJobHost} from '../../../../js/shared/v2/jobs/host.js';

function foodInput(plugin, task, events) {
  return {task, events, reactionKinds: ['grounds', 'hold', 'place', 'paper'],
    retime: inputs => inputs.map(e => ({...e,
      reactionMs: e.atMs - task.cues.find(c => c.id === e.payload.cueId).visibleAtMs}))};
}

export function authorityPaths(composed) {
  const records = [], {tables} = composed;
  // Exercise the stamp authority's actual transaction/proof/lesson boundary.
  // The reused memory port is guarded against registering its own test suite.
  for (const plugin of composed.food.plugins) {
    const env = memory(), food = env.catalog.foods.find(f => f.jobId === plugin.id);
    assert.deepEqual(env.tables.jobs.validation, tables.jobs.validation);
    for (const stage of ['find', 'taste']) assert.equal(env.authority.confirm('nx104', {
      requestId: stage, foodId: food.id, stage, evidenceId: 'nx104-' + stage,
    }).ok, true);
    const lesson = env.authority.startLesson('nx104', {requestId: 'start', foodId: food.id});
    assert.equal(lesson.ok, true, plugin.id);
    env.advance(lesson.task.durationS * 1000);
    const events = solution(lesson.task);
    if (plugin.id === 'ca_phe') {
      const f = foodInput(plugin, lesson.task, events), equality = reactionControl(plugin, f, tables);
      const bot = fastInput(plugin, f, equality, tables.jobs.validation);
      const raw = plugin.score(bot, f.task);
      assert.equal(raw.valid, true);
      assert.equal(raw.orders[0].completeRecipe, true, 'NX104 lesson setup must remain a complete recipe');
      const denied = env.authority.finishLesson('nx104', {requestId: 'fast', lessonId: lesson.lessonId, events: bot});
      assert.equal(denied.code, 'invalid_lesson_log');
      records.push({boundary: 'food_lesson', jobId: plugin.id, case: 'reaction119', raw: true, accepted: false,
        code: denied.code, guard: 'authority.js:149-150 host.evaluate then explicit scoreLog'});
    }
    const accepted = env.authority.finishLesson('nx104', {requestId: 'finish', lessonId: lesson.lessonId, events});
    assert.equal(accepted.ok, true, plugin.id + ': human lesson');
    records.push({boundary: 'food_lesson', jobId: plugin.id, case: 'human', accepted: true});
  }

  // Counter cache hits must still traverse host.evaluate and scoreLog.
  const counter = composed.food.counter;
  for (const plugin of composed.food.plugins) {
    const foodId = composed.food.catalog.foods.find(f => f.jobId === plugin.id).id;
    const shopType = Object.entries(tables.jobs_food.shopJobs).find(([, jobs]) => jobs.includes(plugin.id))[0];
    const task = counter.makeCounterTask({seed: 'nx104-counter', shopType, jobId: plugin.id, foodIds: [foodId], customers: 4});
    const events = solution(task), input = {task, events, elapsedS: task.durationS, afkMs: 0};
    assert.equal(counter.evaluateShift(input).valid, true, plugin.id + ': human counter');
    records.push({boundary: 'food_counter', jobId: plugin.id, case: 'human', accepted: true});
    if (plugin.id === 'ca_phe') {
      const f = foodInput(plugin, task, events), equality = reactionControl(plugin, f, tables);
      const bot = fastInput(plugin, f, equality, tables.jobs.validation);
      assert.equal(plugin.score(bot, task).valid, true);
      assert.equal(evaluate(createJobHost({tables, plugins: [plugin]}), plugin, f, equality.events).valid, true);
      const denied = counter.evaluateShift({...input, events: bot});
      assert.equal(denied.valid, false);
      assert.ok(denied.flags.includes('reaction'));
      assert.equal(counter.evaluateShift(input).valid, true);
      records.push({boundary: 'food_counter', jobId: plugin.id, case: 'reaction119', raw: true, accepted: false,
        flags: denied.flags, guard: 'counter.js:40-42 host.evaluate then explicit scoreLog, before cached raw detail'});
    }
  }

  const role = 'chang_buoc', accountId = 'nx104-lasher';
  let state = makeShipShift(73, {tables, nowMs: 0, shiftId: 'nx104_ship', standardMinutes: 8, roundCount: 1,
    members: [{accountId, role, rank: 'hoc_viec'}]});
  assert.equal(state.kind, 'ca_tau');
  state = applyShipShiftAction(state, {op: 'start', shiftId: state.shiftId, revision: 0, reqId: 'start'}, {accountId, nowMs: 0}).state;
  const task = state.task.rounds[0], roleTask = task.roleTasks[role];
  assert.deepEqual(task.validation, tables.jobs.validation);
  assert.deepEqual(task.basis.jobsTable.validation, tables.jobs.validation);
  const actions = task.npcScript.filter(a => a.kind === 'corner').map(({kind, role, containerId, atMs, corner}) => ({kind, role, containerId, atMs, corner}));
  actions[0].atMs = roleTask.cues.find(c => c.c === 'corner' && c.id === actions[0].containerId + '_pin_1').atMs + tables.jobs.validation.minReactionMs;
  const recorder = createRecorder({task: roleTask});
  for (const a of actions) assert.equal(recorder.record({atMs: a.atMs, kind: 'tap', payload: {c: 'corner', id: a.containerId + '_pin_' + a.corner}}).ok, true);
  const human = recorder.snapshot().events;
  const timeline = [...actions, ...Array.from({length: 23}, (_, i) => ({atMs: (i + 1) * 20000, poll: true})),
    {atMs: 479999, poll: true}].sort((a, b) => a.atMs - b.atMs);
  let sequence = 0;
  for (const a of timeline) {
    const command = a.poll ? {op: 'state', shiftId: state.shiftId} : {op: 'action', shiftId: state.shiftId,
      revision: state.revision, round: state.round, reqId: 'nx104_' + (++sequence), action: a};
    const result = applyShipShiftAction(state, command, {accountId, nowMs: a.atMs});
    assert.ok(result.state, JSON.stringify(result)); state = result.state;
  }
  const input = {task: {...task, actions: state.actions}, members: state.members};
  assert.equal(scoreShipShift({...input, logsByRole: {[role]: human}}).roles[role].valid, true);
  const bot = structuredClone(human); bot[0].atMs--; bot[0].reactionMs--;
  const denied = scoreShipShift({...input, logsByRole: {[role]: bot}}).roles[role];
  assert.equal(denied.valid, false);
  assert.ok(denied.flags.includes('reaction'));
  assert.deepEqual(denied.flags.filter(f => !['reaction', 'role_replay'].includes(f)), []);
  const forged = structuredClone(task); forged.validation.minReactionMs = 0;
  assert.deepEqual(scoreShipShift({...input, task: forged, logsByRole: {[role]: bot}}).flags, ['task_substitution']);
  records.push({boundary: 'ship_shift', jobId: 'boc_xep', role, case: 'human', accepted: true},
    {boundary: 'ship_shift', jobId: 'boc_xep', role, case: 'reaction119', accepted: false, flags: denied.flags,
      guard: 'ship_shift.js:377 canonical makeRound(basis), :395 scoreLog using copied trusted table validation'});
  return records;
}
