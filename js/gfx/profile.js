import { budgetFor, PROFILES } from './budget.js';
export const IOS_T2M_ALLOWED = false;
export const T2M_SCORE_MIN = 1; // PROVISIONAL: XH0 calibrates on the owner's iPhone
const result = (id, source, reason, extra) => ({ id, source, reason, ...extra });
export function pickProfile({ tier = 1, isMobile = false, isIOS = false, software = false, quality = 'auto', qaProfile,
  bootLite = false, bench, cached, iosT2MAllowed = IOS_T2M_ALLOWED } = {}) {
  if (PROFILES.includes(qaProfile)) return result(qaProfile, 'qaProfile', 'QA override');
  if (software) return result('T0', 'software', 'Software renderer');
  if (bootLite) return result('T1', 'boot-lite', 'Recovery after interrupted boot');
  if (!isMobile) return result(({ 3: 'T3', 2: 'T2', 1: 'T1', 0: 'T0' })[tier] || 'T1', 'desktop-tier', 'Geometry tier retained');
  if (quality === 'high' || quality === 'medium') return result('T2M', 'user-quality', 'Explicit phone quality');
  if (quality === 'low') return result('T1', 'user-quality', 'Explicit low quality');
  if (cached?.demoted) return result('T1', 'phone-demoted', 'Prior session reached the pixel floor');
  const score = bench?.score ?? cached?.score;
  const source = bench ? 'phone-bench' : Number.isFinite(cached?.score) ? 'phone-cached' : 'phone-default';
  if (isIOS && !iosT2MAllowed) return result('T1', source, 'Waiting for memory soak', { blockedBy: 'ios-soak' });
  if (score >= T2M_SCORE_MIN && !bench?.aborted) return result('T2M', source, 'Loading benchmark passed the provisional threshold');
  return result('T1', source, 'Conservative phone default');
}
const render = Object.freeze({
  T3: { aa: 'MSAA', msaaSamples: 4, dprCap: 2, lutTaps: 3, sharpen: true, bloom: true },
  T2: { aa: 'MSAA', msaaSamples: 4, dprCap: 1.5, lutTaps: 3, sharpen: true, bloom: true },
  T2M: { aa: 'FXAA', msaaSamples: 0, dprCap: 2, lutTaps: 1, sharpen: false, bloom: false },
  T1: { aa: 'FXAA', msaaSamples: 0, dprCap: 1.5, lutTaps: 1, sharpen: false, bloom: false },
  T0: { aa: 'none', msaaSamples: 0, dprCap: 1, lutTaps: 1, sharpen: false, bloom: false },
});
export function profileConfig(id, options) { return Object.freeze({ id, ...budgetFor(id, options), ...render[id] }); }
export function safeStorage() { try { return globalThis.localStorage; } catch { return undefined; } }
