// N1 uses one marked appearance byte; legacy (unmarked) records resolve to male.
import { MODE, SFLAG } from './constants.js';
export const validGender = (v) => v === 'male' || v === 'female';
export const genderOf = (b) => ((b?.[6] || 0) & 0xfc) === 0xa4 ? 'female' : 'male';
export function withN1Gender(bytes, gender) {
  const out = new Uint8Array(8);
  for (let i = 0; i < 8; i++) out[i] = bytes?.[i] || 0;
  out[6] = (out[6] & 3) | (gender === 'female' ? 0xa4 : 0xa0);
  return out;
}
// No new snapshot bytes: movement uses the validated mode and capped speed. On-foot HORN+BUSY means phone.
export function n1Phone(mode, flags) {
  return (mode === MODE.WALK || mode === MODE.RUN || mode === MODE.SIT) && (flags & (SFLAG.HORN | SFLAG.BUSY)) === (SFLAG.HORN | SFLAG.BUSY);
}
export function validatedN1Flags(mode, flags) {
  let out = flags & (SFLAG.HORN | SFLAG.BUSY | SFLAG.CARGO);
  if (mode <= MODE.SIT && !(out & SFLAG.BUSY)) out &= ~SFLAG.HORN;
  return out; // EMOTE is server-authorised through ACTION; AWAY is server-owned.
}
