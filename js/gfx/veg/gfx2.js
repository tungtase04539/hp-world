// temporary until X0d js/gfx/flags.js; same semantics
import { qaAllowed } from '../../qagate.js';
// Some offline map tools import landuse.js without a DOM or a module loader.
// Avoid evaluating the browser device probe in that environment.
const TIER = typeof window === 'undefined' ? 0 : (await import('../../device.js')).TIER;
const names = ['veg','water','surfaces'];
let parsed, override;
export function gfx2On(sys) {
  if (!names.includes(sys)) return false;
  if (override) return override[sys] === true;
  if (!parsed) {
    parsed = new Set();
    try {
      const value = new URLSearchParams(location.search).get('gfx2');
      if (value === '1') names.forEach(n=>parsed.add(n));
      else if (value && value !== '0') for (const n of value.split(',')) if (names.includes(n)) parsed.add(n);
    } catch { /* Node has no location. */ }
  }
  return parsed.has(sys);
}
// Test seam: null restores the cached URL decision; no persistence.
export function gfx2Override(map) { override = map == null ? null : {...map}; }
export const profileForTier = tier => ['T0','T1','T2','T3'][tier] || 'T0';
const profiles = ['T3','T2','T2M','T1','T0'];
export function gfx2Profile() {
  try {
    const qa = new URLSearchParams(location.search).get('qaProfile');
    if (qaAllowed() && profiles.includes(qa)) return {profile:qa,source:'qaProfile'};
  } catch { /* Node */ }
  const p = globalThis.window?.__hp?.gfx?.profile;
  if (profiles.includes(typeof p === 'string' ? p : p?.profile)) return {profile:typeof p==='string'?p:p.profile,source:'gfx.profile'};
  return {profile:profileForTier(TIER),source:'TIER'};
}
