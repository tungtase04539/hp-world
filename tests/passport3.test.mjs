import test from 'node:test';
import assert from 'node:assert/strict';
import { PASSPORT_IDS, addStamp, stampsFromLegacy, collectionFromLegacy, passportSummary, validatePassportCatalog, stampFromEvidence, createPassport } from '../js/passport3.js';

const playLandmarks = PASSPORT_IDS.map((id, i) => ({ id, x: i * 100, z: 0 }));
const context = { playLandmarks, position: { x: 0, z: 2 }, now: 2000, enteredAt: 1000 };
test('14 immutable unique stamps; completion has a decorative title only', () => {
  assert.equal(PASSPORT_IDS.length, 14);
  const old = ['station'];
  assert.deepEqual(addStamp(old, 'station'), old);
  assert.notEqual(addStamp(old, 'station'), old);
  assert.deepEqual(addStamp(old, 'doson'), old);
  const full = passportSummary([...PASSPORT_IDS, 'station', 'doson']);
  assert.equal(full.count, 14); assert.equal(full.complete, true);
  assert.equal(full.title.vi, 'Người quen phố Cảng');
  assert.equal('money' in full, false);
});
test('legacy collection is detached and cannot import stamps or rewards', () => {
  const old = { flowers: 10, food: true, discovered: new Set(['station', 'doson']), allDone: true };
  const c = collectionFromLegacy(old);
  assert.deepEqual(stampsFromLegacy(old), []);
  assert.deepEqual(c.discovered, ['station', 'doson']);
  c.discovered.push('opera'); assert.equal(old.discovered.size, 2);
  assert.deepEqual(Object.keys(c).sort(), ['allDone', 'discovered', 'flowers', 'food']);
});
test('catalog fails closed without all 14 reachable playable landmarks', () => {
  assert.equal(validatePassportCatalog(playLandmarks).ok, true);
  assert.equal(validatePassportCatalog(playLandmarks.slice(1)).ok, false);
  assert.equal(validatePassportCatalog(playLandmarks.map(l => ({ ...l, reachable: false }))).ok, false);
});
test('board evidence needs location and dwell; old discovery alone never counts', () => {
  const board = { landmarkId: 'station', kind: 'board_read' };
  assert.deepEqual(stampFromEvidence([], board, context), ['station']);
  for (const change of [{ position: { x: 5, z: 0 } }, { enteredAt: 1500 }, { now: NaN }, { corrected: true }, { teleported: true }, { online: true }, { playLandmarks: [] }]) {
    assert.deepEqual(stampFromEvidence([], board, { ...context, ...change }), []);
  }
  assert.deepEqual(stampFromEvidence([], { ...board, kind: 'discover' }, context), []);
});
test('photo metadata checks angle wrap, distance and finite yaw', () => {
  const photo = { landmarkId: 'station', kind: 'photo_pose', yaw: Math.PI };
  assert.deepEqual(stampFromEvidence([], photo, context), ['station']);
  assert.deepEqual(stampFromEvidence([], { ...photo, yaw: -Math.PI }, context), ['station']);
  for (const yaw of [0, NaN, Infinity, undefined]) assert.deepEqual(stampFromEvidence([], { ...photo, yaw }, context), []);
  assert.deepEqual(stampFromEvidence([], photo, { ...context, position: { x: 0, z: 31 } }), []);
});
test('online intent is never optimistic; only increasing server revisions apply', () => {
  const intents = [];
  const p = createPassport({ online: true, playLandmarks, sendIntent: i => intents.push(i) });
  p.record({ landmarkId: 'station', kind: 'board_read' }, context);
  assert.equal(intents.length, 1); assert.equal(p.snapshot().count, 0);
  assert.deepEqual(intents[0], { kind: 'read', targetId: 'station' });
  for (const revision of [NaN, -1, Infinity, 1.1]) assert.equal(p.applyServerState({ revision, stamps: PASSPORT_IDS }), false);
  assert.equal(p.applyServerState({ revision: 1, stamps: [{ landmark_id: 'station' }] }), true);
  assert.equal(p.applyServerState({ revision: 1, stamps: PASSPORT_IDS }), false);
  assert.equal(p.snapshot().count, 1);
  const solo = createPassport({ playLandmarks });
  assert.equal(solo.applyServerState({ revision: 1, stamps: PASSPORT_IDS }), false);
});
