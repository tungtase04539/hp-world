import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuest3World, quest3PublicPoints } from '../src/game/quest3_world.js';

test('D3-10: public read requires fresh accepted-state dwell; no camera proof is fabricated', () => {
  let now = 1000;
  const s = { accountId: 'a', entity: { x: 0, z: 0 }, lastAcceptT: now, corrEpoch: 0, v: {}, state: 'active' };
  const world = createQuest3World({ content: { npcs: { npcs: [{ id: 'man_ga', landmarkId: 'station' }] } },
    points: [{ id: 'station', landmarkId: 'station', x: 0, z: 0, reachable: true, public: true }], now: () => now });
  assert.equal(world.perform(s, { kind: 'read', targetId: 'station' }), null);
  assert.deepEqual(world.eventsForState(s), []);
  now += 1100; s.lastAcceptT = now;
  assert.equal(world.eventsForState(s)[0].kind, 'enter_zone');
  assert.equal(world.perform(s, { kind: 'read', targetId: 'station' }).readBoard, true);
  assert.equal(world.perform(s, { kind: 'photo', targetId: 'station' }), null);
  s.corrEpoch++;
  assert.equal(world.perform(s, { kind: 'read', targetId: 'station' }), null);
  now += 3000;
  assert.equal(world.perform(s, { kind: 'talk', targetId: 'man_ga' }), null);
});

test('D3-10: work requires ordered visits after acceptance and correction invalidates proof', () => {
  let now = 1000;
  const points = ['station', 'postoffice'].map((id, i) => ({ id, landmarkId: id, x: i * 20, z: 0, reachable: true, public: true }));
  const s = { accountId: 'a', entity: { x: 0, z: 0 }, state: 'active', lastAcceptT: now, lastActiveMs: now, corrEpoch: 0, v: {} };
  const world = createQuest3World({ content: {}, points, now: () => now, sessions: () => ({ byAccount: new Map([['a', s]]) }) });
  const plan = world.planJob('a', { jobId: 'shipper' });
  const contract = { accepted_at: new Date(now), job_id: 'shipper', route: plan.route };
  assert.equal(world.verifyJob('a', contract), null);
  world.eventsForState(s); now += 1100; s.lastAcceptT = now; world.eventsForState(s);
  s.entity.x = 20; world.eventsForState(s); now += 1100; s.lastAcceptT = now; world.eventsForState(s);
  assert.equal(world.verifyJob('a', contract).verified, true);
  s.corrEpoch++;
  assert.equal(world.verifyJob('a', contract), null);
  assert.equal(world.planJob('a', { jobId: 'taxi' }), null);
});

test('D3-10: default public anchors retain exactly fourteen reachable IDs', () => {
  const points = quest3PublicPoints();
  assert.equal(points.length, 14); assert.equal(new Set(points.map(p => p.id)).size, 14);
  assert.ok(points.every(p => p.reachable && Number.isFinite(p.x) && Number.isFinite(p.z)));
  assert.deepEqual(points.find(p => p.id === 'museum'), { id: 'museum', landmarkId: 'museum', x: 87.45, z: -470.61, public: true, reachable: true });
});
