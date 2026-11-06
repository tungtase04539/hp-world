import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeShipShift, applyShipShiftAction, publicShipState } from '../../js/shared/v2/jobs/port/ship_shift.js';
import { loadTables } from './harness.mjs';

test('G3f PORT_WIRE exact route examples replay against real reducer and expose only caller task', () => {
  const f = JSON.parse(fs.readFileSync(new URL('./fixtures/g3f_wire.json', import.meta.url)));
  let state = makeShipShift(f.seed, { ...f.ctx, tables: loadTables() });
  assert.deepEqual(publicShipState(state, 'p1'), f.create.response.state);
  for (const step of f.transitions) {
    const result = applyShipShiftAction(state, step.command, step.authority);
    assert.ok(result.state, JSON.stringify(result)); state = result.state;
    const pub = publicShipState(state, step.authority.accountId);
    if (step.response) assert.deepEqual({ state: pub, ...(step.command.op === 'state' ? {} : { replay: result.replay }) }, step.response);
    for (const key of ['receipts', 'logsByRole', 'roleTasks', 'seed', 'deviceId', 'basis']) assert.equal(Object.hasOwn(pub, key), false, key);
    if (pub.task) assert.equal(pub.task.role, state.members.find(m => m.accountId === step.authority.accountId).role);
    for (const member of pub.members) assert.deepEqual(Object.keys(member).sort(), ['accountId', 'npc', 'role', 'submitted', 'withdrawn']);
  }
  assert.equal(state.status, 'cancelled'); assert.equal(f.examples.at(-2).response.replay, true);
  const routes = new Set(f.examples.map(e => e.route));
  for (const route of ['GET /v1/jobs4/port/state', ...['create', 'join', 'leave', 'start', 'action', 'submit', 'cancel'].map(op => 'POST /v1/jobs4/port/' + op)]) assert.ok(routes.has(route), route);
});
