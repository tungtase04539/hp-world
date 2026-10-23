// js/shared/badges.js — Đợt 2 (DOT2_SPEC §2.6): badges derived from the OLD client progress blob (hp3d.progress.v1).
// Pure ESM, imports nothing. The blob is untrusted (the player can edit it), so badges are DECORATION only: no money,
// no items, no trust, and the `badge` byte of NAMES keeps its Đợt 1 meaning (§0.1 D2-1). Every count is clamped.

export const BADGES = Object.freeze([
  Object.freeze({ id: 'hoa_5', vi: 'Người nhặt hoa phượng', en: 'Flame-flower picker' }),      // ≥ 5 bông
  Object.freeze({ id: 'hoa_10', vi: 'Mùa phượng đỏ', en: 'Red flame season' }),                 // đủ 10 bông
  Object.freeze({ id: 'an_ngon', vi: 'Đã ăn món Hải Phòng', en: 'Tasted Hai Phong food' }),     // food === true
  Object.freeze({ id: 'dia_danh_5', vi: 'Dạo phố Cảng', en: 'Port-city stroller' }),            // ≥ 5 địa danh
  Object.freeze({ id: 'dia_danh_15', vi: 'Thuộc đường Hải Phòng', en: 'Knows Hai Phong streets' }),   // ≥ 15 địa danh
  Object.freeze({ id: 'tron_ven', vi: 'Khám phá trọn vẹn', en: 'Explored it all' }),            // allDone + hoa 10 + food + 15
]);

export const BADGE_LIMITS = Object.freeze({ flowers: 10, discoveredMax: 200, idRe: /^[a-z0-9_]{2,32}$/ });

const SCAN_MAX = 1000;   // cheap DoS guard on the arrays (the request body is capped at 8 KB anyway)

// p = parsed JSON of hp3d.progress.v1 (untrusted) → badge ids in BADGES order, no duplicates, never throws.
export function badgesFromProgress(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return [];
  let flowers = 0;
  if (Array.isArray(p.flowerIdx)) {
    const seen = new Set();
    const n = Math.min(p.flowerIdx.length, SCAN_MAX);
    for (let i = 0; i < n; i++) {
      const v = p.flowerIdx[i];
      if (Number.isInteger(v) && v >= 0 && v < 64) seen.add(v);
    }
    flowers = seen.size;
  } else if (Number.isFinite(p.flowers)) {
    flowers = Math.max(0, Math.floor(p.flowers));
  }
  if (flowers > BADGE_LIMITS.flowers) flowers = BADGE_LIMITS.flowers;

  let places = 0;
  if (Array.isArray(p.discovered)) {
    const seen = new Set();
    const n = Math.min(p.discovered.length, SCAN_MAX);
    for (let i = 0; i < n; i++) {
      const v = p.discovered[i];
      if (typeof v === 'string' && BADGE_LIMITS.idRe.test(v)) seen.add(v);
    }
    places = Math.min(seen.size, BADGE_LIMITS.discoveredMax);
  }
  const food = p.food === true;
  const out = [];
  if (flowers >= 5) out.push('hoa_5');
  if (flowers >= 10) out.push('hoa_10');
  if (food) out.push('an_ngon');
  if (places >= 5) out.push('dia_danh_5');
  if (places >= 15) out.push('dia_danh_15');
  // tron_ven needs ALL four: allDone === true, 10 flowers, food, ≥ 15 places
  if (p.allDone === true && flowers >= BADGE_LIMITS.flowers && food && places >= 15) out.push('tron_ven');
  return out;
}
