import { TIER } from '../../device.js';
import { qaAllowed } from '../../qagate.js';
export const PROFILES = Object.freeze(['T3','T2','T2M','T1','T0']);
export function resolveProfile(tier, search = '', qa = false) {
 const id = new URLSearchParams(search).get('qaProfile');
 return qa && PROFILES.includes(id) ? id : ({3:'T3',2:'T2',1:'T1',0:'T0'}[tier] || 'T0');
}
export function streetProfile() { return resolveProfile(TIER, globalThis.location?.search || '', qaAllowed()); }
