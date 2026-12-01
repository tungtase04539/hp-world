import { chooseLOD } from '../npc4_policy.js';

export const NPC5_LIMITS = Object.freeze({
  resident: Object.freeze([16, 32, 64, 96].map(n => n * 1048576)),
  payload: Object.freeze([2, 2, 4, 4].map(n => n * 1048576)),
  heroBytes: Object.freeze([0, 4, 8, 24].map(n => n * 1048576)),
  heroes: Object.freeze([0, 1, 2, 4]),
});
export function npc5Tier(tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw Error('NPC5_TIER');
  return tier;
}

/** heroRank is assigned over the entire visible roster by the caller. */
export function chooseNpc5LOD(distance, previous, tier, { dialogue = false, heroRank = Infinity } = {}) {
  npc5Tier(tier);
  if (!(distance >= 0)) throw Error('NPC5_DISTANCE');
  const policy = chooseLOD(distance, previous?.policy ?? previous, tier);
  const hero = tier > 0 && (dialogue || distance <= 7) && heroRank < NPC5_LIMITS.heroes[tier];
  const lod = hero ? 'hero' : policy === 'hidden' ? 'hidden' : policy === 'far' ? 'proxy'
    : tier <= 1 || policy === 'mid' ? 'l1' : 'l0';
  return Object.freeze({ policy, lod, hero, variant: tier <= 1 ? 'lite' : 'full',
    pages: Object.freeze(lod === 'l0' ? ['A', 'B'] : lod === 'l1' ? ['C'] : lod === 'proxy' ? ['impostor'] : []) });
}
