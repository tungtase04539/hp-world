import test from 'node:test';
import assert from 'node:assert/strict';
import { initialOnboarding, onboardingAction, selectTutorialAppearance, tutorialAccess } from '../js/onboarding3.js';
import { optionalFeatureState, ticketEntitlement } from '../js/quest3_adapters.js';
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
test('map bridge exposes only finite public points and checked routes', () => {
  const map2 = { publicMarker: id => id === 'station' ? { x: 1, z: 2, private: 'ignore' } : null,
    publicRoute: (from, to) => [from, to] };
  assert.deepEqual(questMarker(map2, 'station'), { x: 1, z: 2 });
  assert.equal(questMarker(map2, 'bad id'), null);
  assert.deepEqual(questRoute(map2, { x: 0, z: 0 }, 'station'), [{ x: 0, z: 0 }, { x: 1, z: 2 }]);
  assert.equal(questRoute(null, { x: 0, z: 0 }, 'station'), null);
});
