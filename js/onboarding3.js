// Đợt 3 tutorial controller. Data and rendering arrive in D3-2/D3-7; state changes only through shared reducer.
import { STARTER_ITEMS, TUTORIAL_IDS } from './shared/quest3_catalog.js';
export const TUTORIAL_STEPS = Object.freeze(TUTORIAL_IDS.map(id => Object.freeze({ id })));
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 280;
const STARTER_REWARDS = Object.freeze([...STARTER_ITEMS].map(id => Object.freeze({ type: 'entitlement', id })));
export function tutorialTransition(state, action) {
  const current = obj(state) ? state : { step: 'T0', skipped: [], starterGranted: false, finished: false };
  if (current.finished || !obj(action)) return { state: current, rewards: [] };
  const i = TUTORIAL_IDS.indexOf(current.step);
  if (i < 0) return { state: current, rewards: [] };
  if (action.type !== 'skipAll' && (!['skip', 'complete'].includes(action.type) || action.stepId !== current.step)) return { state: current, rewards: [] };
  if (action.type === 'complete' && (!text(action.eventId) || (current.eventIds ?? []).includes(action.eventId))) return { state: current, rewards: [] };
  const all = action.type === 'skipAll';
  const finished = all || i === 13;
  const skipped = all ? [...new Set([...(current.skipped ?? []), ...TUTORIAL_IDS.slice(i)])] : action.type === 'skip' ? [...new Set([...(current.skipped ?? []), current.step])] : [...(current.skipped ?? [])];
  const next = { ...current, step: finished ? null : TUTORIAL_IDS[i + 1], skipped, finished, starterGranted: current.starterGranted || finished,
    ...(action.type === 'complete' ? { eventIds: [...(current.eventIds ?? []), action.eventId] } : {}) };
  return { state: next, rewards: finished && !current.starterGranted ? STARTER_REWARDS : [] };
}


import { chooseAppearance, optionalFeatureState, ticketEntitlement } from './quest3_adapters.js';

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

export const TUTORIAL_SIGNALS = Object.freeze({
  T0: ['spawn_station', 'leave_train_zone'], T1: ['appearance_confirm_or_fallback'],
  T2: ['reach_start_line', 'run_2s', 'reach_finish_line'], T3: ['camera_yaw_45deg', 'hold_station_sign_1s'],
  T4: ['open_map', 'pin_public_man_ga'], T5: ['talk_man_ga_4m', 'sit_valid_bench'],
  T6: ['valid_emote_or_solo_animation'], T7: ['bicycle_checkpoint_1', 'bicycle_checkpoint_2'],
  T8: ['figure_eight', 'narrow_lane', 'safety_quiz_2_of_3'], T9: ['motorcycle_checkpoint', 'stop_under_2m_s'],
  T10: ['accept_system_shipper_offer', 'verified_delivery'], T11: ['consume_voucher_at_generic_pho_stall'],
  T12: ['safe_preset_or_talk_yen_tra'], T13: ['valid_station_stamp', 'open_passport'],
});

// The caller supplies a fact from the solo game adapter or the verified server pipeline.
// Signals for another step and repeated checkpoint facts cannot advance the reducer.
export function tutorialSignal(state, fact) {
  const required = TUTORIAL_SIGNALS[state?.step];
  if (!required || !fact || fact.verified !== true || !required.includes(fact.signal)) return { state, rewards: [] };
  const seen = state.signalStep === state.step ? state.signals ?? [] : [];
  const eventIds = state.signalStep === state.step ? state.signalEventIds ?? [] : [];
  if (fact.signal !== required[seen.length] || (fact.eventId && eventIds.includes(fact.eventId))) return { state, rewards: [] };
  const signals = [...seen, fact.signal];
  const signalEventIds = fact.eventId ? [...eventIds, fact.eventId] : eventIds;
  if (signals.length < required.length) return { state: { ...state, signalStep: state.step, signals, signalEventIds }, rewards: [] };
  const result = tutorialTransition(state, { type: 'complete', stepId: state.step, eventId: fact.eventId ?? `solo:${state.step}` });
  return { ...result, state: { ...result.state, signalStep: null, signals: [], signalEventIds: [] } };
}

export function tutorialStart({ returning = false, savedPosition = null, starterGranted = false, choice = 'try' } = {}) {
  const state = initialOnboarding({ returning, savedPosition, starterGranted });
  return returning && choice === 'city' ? tutorialTransition(state, { type: 'skipAll' }) : { state, rewards: [] };
}

export function tutorialAdapters(options = {}) {
  const features = optionalFeatureState(options);
  return { features, appearancePending: !features.appearanceReady, ticket: ticketEntitlement(),
    bicyclePractice: { retryCost: 0, motorcycleUnlockedBy: ['T8', 'skip'] },
    passengerPractice: false };
}
