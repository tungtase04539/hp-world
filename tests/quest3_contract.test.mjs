import test from 'node:test';
import assert from 'node:assert/strict';
import { validateQuest, eligible, advance, chooseDialogue, tutorialTransition, TUTORIAL_STEPS } from '../js/shared/quest3.js';

const q = {
  id: 'main.c1.s1', version: 1, kind: 'main', status: 'live', phase: 'personal',
  title: { vi: 'Trang sổ', en: 'The page' }, summary: { vi: 'Tìm trang', en: 'Find the page' },
  giver: { npcId: 'man_ga' }, requires: {}, repeat: { mode: 'once' },
  steps: [
    { id: 'a', kind: 'talk', text: { vi: 'Nói chuyện', en: 'Talk' }, target: { npcId: 'man_ga', radiusM: 4 } },
    { id: 'b', kind: 'goto', text: { vi: 'Đi tới', en: 'Go to' }, target: { landmarkId: 'station', radiusM: 8 }, count: 2 },
  ], rewards: { money: 0, xp: { citizen: 1 } },
};
const refs = { npcIds: ['man_ga'], landmarkIds: ['station'] };
test('quest contract rejects unsafe fields, conditions and values', () => {
  assert.equal(validateQuest(q, refs).ok, true);
  for (const bad of [
    { ...q, rewards: { money: NaN } },
    { ...q, rewards: { money: 1, script: 'run()' } },
    { ...q, rewards: { entitlements: ['admin'] } },
    { ...q, rewards: { xp: { admin: 1 } } },
    { ...q, steps: [{ ...q.steps[0], kind: 'teleport' }] },
    { ...q, steps: [{ ...q.steps[0], count: -1 }] },
    { ...q, requires: { not: { not: { not: { not: { not: { questDone: 'x' } } } } } } },
    { ...q, title: { vi: 'Thiếu Anh' } },
  ]) assert.equal(validateQuest(bad, refs).ok, false);
});
test('eligibility and reducer keep version, reject repeat events and preserve input', () => {
  assert.equal(eligible(q, {}, {}), true);
  assert.equal(eligible(q, { doneQuests: [q.id] }, {}), false);
  const p = { questId: q.id, version: 1, status: 'active', stepId: 'a', counters: {}, choices: {}, updatedAt: 0, claimedAt: null };
  const a = advance(q, p, { eventId: 'e1', serverAt: 1, kind: 'talk', target: { npcId: 'man_ga' } });
  assert.equal(p.stepId, 'a'); assert.equal(a.progress.stepId, 'b');
  assert.strictEqual(advance(q, a.progress, { eventId: 'e1', serverAt: 2, kind: 'goto', target: { landmarkId: 'station' } }).progress, a.progress);
  const b = advance(q, a.progress, { eventId: 'e2', serverAt: 3, kind: 'goto', target: { landmarkId: 'station' } });
  assert.equal(b.progress.stepId, 'b');
  const c = advance(q, b.progress, { eventId: 'e3', serverAt: 4, kind: 'goto', target: { landmarkId: 'station' } });
  assert.equal(c.progress.status, 'done');
  assert.strictEqual(advance({ ...q, version: 2 }, b.progress, { eventId: 'e4', serverAt: 5, kind: 'goto' }).progress, b.progress);
});
test('dialogue choices cannot grant money or point to a missing node', () => {
  const d = { nodes: [{ id: 'a', options: [{ id: 'safe', next: 'b', effect: { type: 'openCodex', value: 'chapter1' } }, { id: 'bad', effect: { type: 'money', value: 5 } }] }, { id: 'b', options: [] }] };
  assert.equal(chooseDialogue(d, 'a', 'safe').next, 'b');
  assert.equal(chooseDialogue(d, 'a', 'bad'), null);
});
test('tutorial skip all grants once and all steps are stable', () => {
  assert.deepEqual(TUTORIAL_STEPS.map(s => s.id), Array.from({ length: 14 }, (_, i) => `T${i}`));
  const start = { step: 'T0', skipped: [], starterGranted: false, finished: false };
  const a = tutorialTransition(start, { type: 'skipAll' });
  assert.equal(a.state.skipped.length, 14); assert.equal(a.rewards.length, 4);
  assert.deepEqual(tutorialTransition(a.state, { type: 'skipAll' }).rewards, []);
  const b = tutorialTransition(start, { type: 'complete', stepId: 'T0', eventId: 'event-1' });
  assert.equal(tutorialTransition(b.state, { type: 'complete', stepId: 'T1', eventId: 'event-1' }).state, b.state);
});
