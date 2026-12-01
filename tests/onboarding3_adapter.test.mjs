import test from 'node:test';
import assert from 'node:assert/strict';
import { initialOnboarding, onboardingAction, selectTutorialAppearance, tutorialAccess, tutorialSignal } from '../js/onboarding3.js';
import { optionalFeatureState, ticketEntitlement, photoHeading } from '../js/quest3_adapters.js';
import { PerspectiveCamera, Vector3 } from '../lib/three.module.js';
import { questMarker, questRoute } from '../js/quest_mapbridge.js';

test('returning player keeps position; unavailable N1 leaves appearance pending', () => {
  const s = initialOnboarding({ returning: true, savedPosition: { x: 2, z: 3 } });
  assert.equal(s.spawnAtStation, false);
  const t1 = onboardingAction(s, { type: 'complete', stepId: 'T0', eventId: 'e0' }).state;
  const result = selectTutorialAppearance(t1, null, 'missing', 'anything');
  assert.equal(result.appearance, 'missing');
  assert.equal(result.state.appearancePending, true);
  assert.equal(tutorialAccess(s, 'jobs'), false);
  assert.equal(tutorialAccess(onboardingAction(s, { type: 'skipAll' }).state, 'jobs'), true);
});
test('optional integrations stay closed until their APIs are present', () => {
  assert.deepEqual(optionalFeatureState(), { appearanceReady: false, bikeSeatReady: false, carSeatReady: false, ticketReady: false, mapReady: false });
  assert.equal(ticketEntitlement().pending, true);
});

test('photo intention follows the actual orbit camera forward direction in every quadrant', () => {
  const camera = new PerspectiveCamera(), direction = new Vector3();
  for (const yaw of [.4, 1.8, 3.6, 5.4]) {
    camera.position.set(Math.sin(yaw) * 10, 3, Math.cos(yaw) * 10);
    camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.getWorldDirection(direction);
    const actual = Math.atan2(direction.x, direction.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(photoHeading(yaw) - actual), Math.cos(photoHeading(yaw) - actual))) < 1e-6);
  }
});
test('map bridge exposes only finite public points and checked routes', () => {
  const map2 = { publicMarker: id => id === 'station' ? { x: 1, z: 2, private: 'ignore' } : null,
    publicRoute: (from, to) => [from, to] };
  assert.deepEqual(questMarker(map2, 'station'), { x: 1, z: 2 });
  assert.equal(questMarker(map2, 'bad id'), null);
  assert.deepEqual(questRoute(map2, { x: 0, z: 0 }, 'station'), [{ x: 0, z: 0 }, { x: 1, z: 2 }]);
  assert.equal(questRoute(null, { x: 0, z: 0 }, 'station'), null);
});

test('T7 rejects an early second checkpoint and replay, then advances in order', () => {
  let state = { ...initialOnboarding(), step: 'T7' };
  const signal = (name, eventId) => tutorialSignal(state, { signal: name, eventId, verified: true });
  const early = signal('bicycle_checkpoint_2', 'early');
  assert.equal(early.state, state);
  state = signal('bicycle_checkpoint_1', 'first').state;
  assert.deepEqual(state.signals, ['bicycle_checkpoint_1']);
  assert.equal(signal('bicycle_checkpoint_1', 'replay').state, state);
  state = signal('bicycle_checkpoint_2', 'second').state;
  assert.equal(state.step, 'T8');
  assert.deepEqual(state.signals, []);
  assert.equal(tutorialSignal(state, { signal: 'bicycle_checkpoint_2', verified: true }).state, state);
});
