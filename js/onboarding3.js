// Đợt 3 tutorial controller. Data and rendering arrive in D3-2/D3-7; state changes only through shared reducer.
import { TUTORIAL_STEPS, tutorialTransition } from './shared/quest3.js';
import { chooseAppearance } from './quest3_adapters.js';

export { TUTORIAL_STEPS, tutorialTransition };
export const NEW_PLAYER_STEP = 'T0';

export function initialOnboarding({ returning = false, savedPosition = null, starterGranted = false } = {}) {
  return {
    step: 'T0', skipped: [], starterGranted, finished: false,
    appearancePending: false,
    spawnAtStation: !returning && savedPosition == null,
  };
}

export function onboardingAction(state, action) {
  return tutorialTransition(state, action);
}

export function selectTutorialAppearance(state, n1, currentAppearance, choiceId) {
  if (state?.step !== 'T1' || state.finished) return { state, appearance: currentAppearance };
  const selected = chooseAppearance(n1, currentAppearance, choiceId);
  return { state: { ...state, appearancePending: selected.appearancePending }, appearance: selected.appearance };
}

export function tutorialAccess(state, feature) {
  // Skipping is never a feature lock. Later UI still introduces controls gradually.
  if (state?.finished || (state?.skipped?.length ?? 0) > 0) return true;
  const firstStep = { movement: 0, wardrobe: 1, sprint: 2, camera: 3, map: 4, interact: 5, emote: 6, vehicle: 7, jobs: 9, passport: 12 }[feature];
  return firstStep === undefined || TUTORIAL_STEPS.findIndex(x => x.id === state?.step) >= firstStep;
}
