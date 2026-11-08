// Dormant NPC5 policy. Keep the NPC4 thresholds and its directional hysteresis.
import { chooseLOD } from '../npc4_policy.js';

export const NPC5_LIMITS = Object.freeze({
  resident: Object.freeze([16, 32, 64, 96].map(n => n * 1048576)),
  payload: Object.freeze([2, 2, 4, 4].map(n => n * 1048576)),
  heroes: Object.freeze([0, 1, 2, 4]),
  heroLru: Object.freeze([0, 4, 8, 24].map(n => n * 1048576)),
});
export function npc5Tier(tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw Error('NPC5_TIER');
  return tier;
}

/** previous is the returned object: retaining band matters on T0/1 where both
 * near and mid draw L1. heroAllowed is assigned by the renderer across actors. */
export function chooseNpc5LOD(distance, previous, tier, { dialogue = false, heroAllowed = false } = {}) {
  npc5Tier(tier);
  if (!(distance >= 0)) throw Error('NPC5_DISTANCE');
  const band = chooseLOD(distance, previous?.band ?? previous, tier);
  const hero = tier > 0 && heroAllowed && (distance <= 7 || dialogue);
  const lod = hero ? 'hero' : band === 'near' ? (tier >= 2 ? 'l0' : 'l1') : band === 'mid' ? 'l1' : band === 'far' ? 'proxy' : 'hidden';
  return { band, lod, variant: tier <= 1 ? 'lite' : 'full', hero };
}

export function selectNpc5Heroes(actors, tier) {
  const cap = NPC5_LIMITS.heroes[npc5Tier(tier)];
  return new Set([...actors].filter(a => a.distance <= 7 || a.dialogue)
    .sort((a, b) => Number(!!b.dialogue) - Number(!!a.dialogue) || a.distance - b.distance || a.order - b.order)
    .slice(0, cap).map(a => a.slot));
}
