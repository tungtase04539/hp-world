// Mulberry32; replay state belongs to the instance, no ambient randomness.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => { let t = s += 0x6d2b79f5; t = Math.imul(t ^ t >>> 15,t | 1); t ^= t + Math.imul(t ^ t >>> 7,t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function normal(random, sigma = 1) {
  return Math.sqrt(-2*Math.log(Math.max(1e-12,random()))) * Math.cos(2*Math.PI*random()) * sigma;
}
