// Data-only contract for future wardrobe/store work. Nothing is for sale yet.
export const HELMET_STYLES = Object.freeze(['nua-dau', 'ba-phan-tu', 'fullface', 'xe-dap']);
// Existing models_kit PAL.helm palette; repeated entries retain its weighting.
export const HELMET_COLORS = Object.freeze([0xf0efea, 0xf0efea, 0x18181a, 0x18181a, 0x9a1c1c, 0x1f3e86, 0xe2b81c, 0x8a8f96, 0xd27aa0, 0x2d7a46]);
export const HELMETS = Object.freeze([
  Object.freeze({ id: 'mu-co-ban', vi: 'Mũ cơ bản', en: 'Basic helmet', style: 'nua-dau', colors: HELMET_COLORS, default: true, price: null }),
]);
export const DEFAULT_HELMET = HELMETS.find(h => h.default);
// HELMET1: four subdued defaults; existing wardrobe selections remain valid.
export const RIDER_HELMET_COLORS = Object.freeze([HELMET_COLORS[0], HELMET_COLORS[2], HELMET_COLORS[5], HELMET_COLORS[7]]);
export function equippedHelmet(profile) {
  const value = profile?.equipped?.helmet ?? profile?.appearance?.helmet;
  const id = typeof value === 'string' ? value : value?.id;
  return HELMETS.find(h => h.id === id) ?? DEFAULT_HELMET;
}
export function helmetColor(profile, seed) {
  const helmet = equippedHelmet(profile), value = profile?.equipped?.helmet ?? profile?.appearance?.helmet;
  if (value && typeof value === 'object' && helmet.colors.includes(value.color)) return value.color;
  if (!Number.isFinite(seed)) return helmet.colors[0];
  // Same stable seed hash/channel as the kit shader (kitH(HELM)).
  const h = Math.sin((seed & 255) * 12.9898 + 1 * 78.233 + .5) * 43758.5453;
  return RIDER_HELMET_COLORS[Math.min(RIDER_HELMET_COLORS.length - 1, Math.floor((h - Math.floor(h)) * RIDER_HELMET_COLORS.length))];
}
const TWO_WHEELERS = new Set(['motorbike', 'moto', 'scooter', 'underbone', 'bigscooter', 'electric', 'ebike', 'e-bike', 'bike', 'bicycle']);
export function wearsHelmet({ mounted = false, type, role = 'driver', indoors = false } = {}) {
  return !indoors && mounted === true && (role === 'driver' || role === 'passenger') && TWO_WHEELERS.has(type);
}
export function helmetLOD(tier, far = false) { return far ? 'kit' : tier >= 2 ? 'detailed' : 'simple'; }
