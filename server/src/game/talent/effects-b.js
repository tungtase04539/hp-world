import {applyB} from '../../../../js/shared/talent/branches-b.js';

const fail = code => { throw Object.assign(new Error(code), {code, status: code === 'service_unavailable' ? 503 : 403}); };
const number = n => { if (!Number.isFinite(n) || n < 0) fail('bad_payload'); return n; };
const pct = (base, delta = 0) => number(base) * (1 + delta / 100);
export {applyB};
export {artsPatternsB} from '../../../../js/shared/talent/branches-b.js';

// Always derive from the immutable baseline, never from an already modified value.
export function parametersB(snapshot, context, base = {}) {
 const {modifiers:m, capabilities} = applyB({nodes:snapshot.nodes,context,base});
 const values = {...base};
 const scale = (field,key) => { if (base[field] !== undefined) values[field] = pct(base[field],m[key]); };
 scale('reelWindowMs','river.reel_window_pct');
 scale('checkpointWindowMs','heritage.checkpoint_window_pct');
 scale('rhythmWindowMs','sport.rhythm_window_pct');
 scale('shuttleWindowMs','sport.shuttle_window_pct');
 scale('beatWindowMs','arts.beat_window_pct');
 scale('clueZoom','heritage.clue_zoom_pct');
 if (base.clockMs != null) scale('clockMs','sport.clock_pct');
 if (base.driftForce !== undefined) values.driftForce = number(base.driftForce) * (1-(m['river.drift_reduction_pct'] || 0)/100);
 for (const [field,key] of Object.entries({untangleSeconds:'river.untangle_seconds',spotCount:'river.spot_count',savedRoutes:'heritage.saved_routes',pauseSeconds:'heritage.pause_seconds',replayCount:'sport.replay_count',previewCount:'arts.preview_count',poseCount:'arts.pose_count',transitionSeconds:'arts.transition_seconds'})) {
  if (m[key] !== undefined) values[field] = m[key];
 }
 return {values,modifiers:m,capabilities};
}

export function reelDeadlineB(snapshot, cast) {
 const biteAt = number(cast.biteAt), baselineExpiresAt = number(cast.baselineExpiresAt);
 if (baselineExpiresAt < biteAt) fail('bad_payload');
 return biteAt + parametersB(snapshot,{activity:'fishing'}, {reelWindowMs:baselineExpiresAt-biteAt}).values.reelWindowMs;
}

// Persist this returned state in the caller's transaction. Rank time never pauses.
export function pauseTourB(snapshot, state, serverNow) {
 number(serverNow);
 if (!snapshot.nodes.includes('heritage.t4') || state.pauseUsed || state.state !== 'active') fail('not_eligible');
 return {...state,pauseUsed:true,pauseUntil:serverNow+60000,tourDeadline:number(state.tourDeadline)+60000};
}

export function replayAllowedB(game) {
 return ['completed','cancelled','expired'].includes(game.state) && game.endedAt != null;
}

/** Adapter input is trusted service state, never HTTP payload. Caller owns q,
 * receipt/fingerprint/locks and persists mutation + inventory + receipt together.
 * Adapters must consume casts once and retain the original daily cap.
 */
export function createEffectsB(deps = {}) {
 const call = async (name,q,input) => {
  if (!q || typeof deps[name] !== 'function') fail('service_unavailable');
  return deps[name](q,input);
 };
 return {
  parameters:parametersB,
  reel(q,{snapshot,cast,...input}) {
   return call('reel',q,{...input,expiresAt:reelDeadlineB(snapshot,cast)});
  },
  pauseTour(q,{snapshot,state,serverNow,...input}) {
   return call('pauseTour',q,{...input,state:pauseTourB(snapshot,state,serverNow)});
  },
  replay(q,{game,...input}) {
   if (!replayAllowedB(game)) fail('not_eligible');
   return call('replay',q,input);
  },
  timing(q,input) { return call('timing',q,input); }
 };
}
