// D1 catalog v1: permanent IDs; prices are server policy, never accepted from clients.
import { FURNITURE } from './home.js';
export const ECONOMY_VERSION = 1;
export const SPIN_PRICE = 60000;
export const PITY = 50;
export const DEMO_TITLE = 'demo_pioneer';
export const THEMES = [
  { id: 'phuong', vi: 'Sắc phượng', en: 'Flamboyant', keys: ['phuong_do', 'hai_dang'] },
  { id: 'bien', vi: 'Biển đêm', en: 'Sea at night', keys: ['long_van', 'anh_trang_bien'] },
  { id: 'pho', vi: 'Nhịp phố', en: 'Port life', keys: ['pho_cang', 'cong_so'] },
  { id: 'hoi', vi: 'Ngày hội', en: 'Festivals', keys: ['tet', 'trung_thu'] },
];
const names = [['Phượng Đỏ','Flamboyant Bloom'],['Hải Đăng','Lighthouse'],['Long Vân','Dragon Clouds'],['Ánh Trăng Biển','Sea Moonlight'],['Phố Cảng','Port Streets'],['Công Sở','Office'],['Tết','New Year'],['Trung Thu','Mid Autumn']];
// Stable wire IDs: never derive from display ordering or reuse after retiring an item.
const LOOK_IDS = { phuong_do:32, hai_dang:33, long_van:34, anh_trang_bien:35, pho_cang:36, cong_so:37, tet:38, trung_thu:39 };
export const CLOTHES = THEMES.flatMap((t, ti) => t.keys.map((key, i) => ({
  id: `n2_${key}`, key, kind: 'outfit', look: LOOK_IDS[key], theme: t.id,
  vi: names[ti * 2 + i][0], en: names[ti * 2 + i][1], price: i ? 1200000 : 600000,
  rarity: i ? 'rare' : 'common', weight: i ? 2 : 98, duplicate: i ? 18000 : 6000,
})));
// Upgrade charges are incremental; total vehicle milestones: 400k / 1.3m / 2.8m / 8.9m.
export const TIERS = [
  { id: 'normal', vi: 'Thường', en: 'Normal', price: 0, color: '#547b87', metalness: .1, emissive: '#000000' },
  { id: 'nice', vi: 'Khá', en: 'Fine', price: 900000, color: '#203752', metalness: .45, emissive: '#07191a' },
  { id: 'vip', vi: 'VIP', en: 'VIP', price: 1500000, color: '#e8dfc9', metalness: .8, emissive: '#261408' },
  { id: 'rich', vi: 'Đại gia', en: 'Prestige', price: 6100000, color: '#182c46', metalness: .95, emissive: '#1b1127' },
];
export const VEHICLES = [{ id: 'port_bike', kind: 'vehicle', type: 'motorbike', vi: 'Xe phố', en: 'Port bike', price: 400000, rent: 25000 }, { id: 'port_car', kind: 'vehicle', type: 'car', vi: 'Xe dạo cảng', en: 'Port car', price: 400000, rent: 25000 }];
export const CATALOG = [...CLOTHES, ...VEHICLES, ...FURNITURE];
export const itemById = id => CATALOG.find(i => i.id === id);
export const vnDay = t => new Date(t + 7 * 3600000).toISOString().slice(0, 10);
// Conditional rare guarantee on the 50th consecutive non-rare result, per theme.
export function drawPrize(theme, misses, roll) {
  const pool = CLOTHES.filter(i => i.theme === theme);
  if (!pool.length || !Number.isInteger(misses) || misses < 0 || misses >= PITY || !Number.isInteger(roll) || roll < 0 || roll >= 10000) throw new Error('bad_draw');
  return misses >= PITY - 1 || roll < 200 ? pool[1] : pool[0];
}

// G9: b3 bits 6–7 hold the server-approved vehicle tier; bits 0–5 retain legacy paint.
export function withVehicleTier(bytes, tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier >= TIERS.length) throw new RangeError('bad_vehicle_tier');
  const out = new Uint8Array(8);
  for (let i = 0; i < out.length; i++) out[i] = bytes?.[i] || 0;
  out[3] = (out[3] & 63) | (tier << 6);
  return out;
}
export const vehicleTierOf = bytes => ((bytes?.[3] || 0) >>> 6) & 3;
