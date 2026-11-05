import { budgetFor, PROFILES } from './budget.js';

export const IOS_T2M_ALLOWED = false;
export const T2M_SCORE_MIN = 1; // PROVISIONAL: XH0 calibrates on the owner's iPhone
const CORE = Object.freeze({
  T3:  { aa:'MSAA', msaaSamples:4, dprCap:2,   lutTaps:3, sharpen:true,  dynres:true },
  T2:  { aa:'MSAA', msaaSamples:4, dprCap:1.5, lutTaps:3, sharpen:true,  dynres:true },
  T2M: { aa:'FXAA', msaaSamples:0, dprCap:2,   lutTaps:1, sharpen:false, dynres:true },
  T1:  { aa:'FXAA', msaaSamples:0, dprCap:1.5, lutTaps:1, sharpen:false, dynres:true },
  T0:  { aa:'none', msaaSamples:0, dprCap:1,   lutTaps:1, sharpen:false, dynres:false },
});
export function renderProfile(id, options = {}) { return { id, ...budgetFor(id, options), ...CORE[id] }; }

/** Ordered policy only: never changes TIER, geometry or the input objects. */
export function pickProfile({ tier=1, isMobile=false, isIOS=false, software=false, quality='auto', qaProfile,
  bootLite=false, bench, cached, iosT2MAllowed=IOS_T2M_ALLOWED } = {}) {
  const result = (id, source, reason, extra) => ({ id, source, reason, ...extra });
  if (PROFILES.includes(qaProfile)) return result(qaProfile,'qaProfile','permitted diagnostic override');
  if (software) return result('T0','software','software renderer');
  if (bootLite) return result('T1','boot-lite','previous boot recovery requires lite');
  if (!isMobile) return result(({0:'T0',1:'T1',2:'T2',3:'T3'})[tier] ?? 'T1','desktop-tier','existing geometry tier');
  if (quality === 'high' || quality === 'medium') return result('T2M','user-quality','explicit phone quality');
  if (quality === 'low') return result('T1','user-quality','explicit low quality');
  if (cached?.demoted) return result('T1','phone-demoted','previous session demotion');
  const measured = bench && !bench.aborted ? bench : null;
  const saved = cached && !cached.aborted ? cached : null;
  const candidate = measured ?? saved;
  if (candidate && Number.isFinite(candidate.score) && candidate.score >= T2M_SCORE_MIN) {
    if (isIOS && !iosT2MAllowed) return result('T1','phone-default','T2M awaits the memory soak',{blockedBy:'ios-soak'});
    return result('T2M',measured ? 'phone-bench' : 'phone-cached','phone microbench threshold');
  }
  return result('T1',bench ? 'phone-bench' : 'phone-default',bench?.aborted ? `bench aborted: ${bench.aborted}` : 'conservative phone default');
}
