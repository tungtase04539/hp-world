import {NPCM_PORTRAITS} from './portraits_data.js';

/** Pure lookup; the dialogue caller owns the opt-in flag and image lifecycle. */
export function npcmPortrait(canonicalId, tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3 || !Object.hasOwn(NPCM_PORTRAITS, canonicalId)) return null;
  const size = tier <= 1 ? 128 : 256;
  return {src: new URL('../../' + NPCM_PORTRAITS[canonicalId].files[size].path, import.meta.url).href, size};
}
