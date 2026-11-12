import { CLOTHES } from './economy.js';
// js/shared/roleplay.js — level-1 role play: 12 outfits + 12 hand props (DOT1_SPEC §2.4). Pure ESM, imports nothing.
// Shared by the client (draws the clothes/prop), the server (stores characters.rp_outfit / rp_prop and overwrites the
// two spare appearance bytes) and tests.
//
// Every outfit and prop is self-made and carries NO authority: no police / army / guard / doctor / nurse clothing, no
// school uniform, no brand colours or names (rule §0.7). Colours are plain sRGB numbers (0xRRGGBB).
//
// Wire format: ENTER already carries 8 appearance bytes; b4 (reserved until Đợt 1) = outfit id, b7 (version byte,
// unread by old clients) = prop id. 0 means "everyday clothes" / "empty hands".

export const OUTFITS = Object.freeze([
  Object.freeze({ id: 0, key: 'everyday', vi: 'Đồ thường ngày', en: 'Everyday clothes', role_vi: null, role_en: null,
    shirt: null, pants: null, hat: 'none', extra: null }),
  Object.freeze({ id: 1, key: 'courier', vi: 'Áo giao hàng', en: 'Courier jacket', role_vi: 'Người giao hàng', role_en: 'Courier',
    shirt: 0x24364f, pants: 0x2a2a2e, hat: 'helmet', extra: 'vest' }),
  Object.freeze({ id: 2, key: 'xeom', vi: 'Áo xe ôm', en: 'Motorbike-taxi jacket', role_vi: 'Xe ôm', role_en: 'Motorbike taxi',
    shirt: 0x6b5536, pants: 0x3a3a40, hat: 'helmet', extra: null }),
  Object.freeze({ id: 3, key: 'vendor', vi: 'Áo bà ba bán hàng rong', en: 'Street-vendor blouse', role_vi: 'Bán hàng rong', role_en: 'Street vendor',
    shirt: 0x8a5a3a, pants: 0x2a2a2e, hat: 'nonla', extra: null }),
  Object.freeze({ id: 4, key: 'tracksuit', vi: 'Đồ tập thể dục', en: 'Tracksuit', role_vi: 'Người tập thể dục', role_en: 'Morning exerciser',
    shirt: 0x3a5f8a, pants: 0x2a2a2e, hat: 'none', extra: null }),
  Object.freeze({ id: 5, key: 'docker', vi: 'Áo công nhân cảng', en: 'Port worker gear', role_vi: 'Công nhân cảng', role_en: 'Port worker',
    shirt: 0x3d4a5a, pants: 0x2f3a48, hat: 'hardhat', extra: 'vest' }),
  Object.freeze({ id: 6, key: 'fisher', vi: 'Áo mưa ngư dân', en: "Fisher's raincoat", role_vi: 'Ngư dân', role_en: 'Fisher',
    shirt: 0xd8b23a, pants: 0x3a4a3a, hat: 'bucket', extra: 'raincoat' }),
  Object.freeze({ id: 7, key: 'cook', vi: 'Áo đầu bếp', en: "Cook's jacket", role_vi: 'Đầu bếp', role_en: 'Cook',
    shirt: 0xf6f6f2, pants: 0x2a2a2e, hat: 'chef', extra: 'apron' }),
  Object.freeze({ id: 8, key: 'guide', vi: 'Áo hướng dẫn viên', en: 'Tour guide shirt', role_vi: 'Hướng dẫn viên', role_en: 'Tour guide',
    shirt: 0x2f6f73, pants: 0xd2c4a8, hat: 'cap', extra: null }),
  Object.freeze({ id: 9, key: 'boatman', vi: 'Áo phao lái đò', en: "Boatman's life vest", role_vi: 'Người lái đò', role_en: 'Boatman',
    shirt: 0x4a5560, pants: 0x2a2a2e, hat: 'nonla', extra: 'lifevest' }),
  Object.freeze({ id: 10, key: 'florist', vi: 'Áo bà ba bán hoa', en: 'Flower-seller blouse', role_vi: 'Bán hoa', role_en: 'Flower seller',
    shirt: 0xb05a7a, pants: 0x2a2a2e, hat: 'nonla', extra: null }),
  Object.freeze({ id: 11, key: 'mechanic', vi: 'Đồ thợ sửa xe', en: 'Mechanic coverall', role_vi: 'Thợ sửa xe', role_en: 'Mechanic',
    shirt: 0x2c4a7a, pants: 0x2c4a7a, hat: 'cap', extra: 'coverall' }),
  Object.freeze({ id: 12, key: 'busker', vi: 'Áo nghệ sĩ đường phố', en: 'Street musician vest', role_vi: 'Nghệ sĩ đường phố', role_en: 'Street musician',
    shirt: 0x5a2a3a, pants: 0x1e1e22, hat: 'cap', extra: 'vest' }),
]);

export const PROPS = Object.freeze([
  Object.freeze({ id: 0, key: 'none', vi: 'Không cầm gì', en: 'Nothing', hand: 'right' }),
  Object.freeze({ id: 1, key: 'iced_tea', vi: 'Cốc trà đá', en: 'Glass of iced tea', hand: 'right' }),
  Object.freeze({ id: 2, key: 'banh_mi', vi: 'Ổ bánh mì', en: 'Bread roll', hand: 'right' }),
  Object.freeze({ id: 3, key: 'carry_pole', vi: 'Đòn gánh', en: 'Carrying pole', hand: 'shoulder' }),
  Object.freeze({ id: 4, key: 'parcel', vi: 'Thùng hàng', en: 'Parcel box', hand: 'both' }),
  Object.freeze({ id: 5, key: 'phone', vi: 'Điện thoại', en: 'Phone', hand: 'right' }),
  Object.freeze({ id: 6, key: 'guide_flag', vi: 'Cờ hướng dẫn', en: 'Guide flag', hand: 'right' }),
  Object.freeze({ id: 7, key: 'wrench', vi: 'Cờ lê', en: 'Wrench', hand: 'right' }),
  Object.freeze({ id: 8, key: 'guitar', vi: 'Đàn ghi-ta', en: 'Guitar', hand: 'both' }),
  Object.freeze({ id: 9, key: 'hand_fan', vi: 'Quạt nan', en: 'Hand fan', hand: 'right' }),
  Object.freeze({ id: 10, key: 'fishing_rod', vi: 'Cần câu', en: 'Fishing rod', hand: 'right' }),
  Object.freeze({ id: 11, key: 'broom', vi: 'Chổi tre', en: 'Bamboo broom', hand: 'both' }),
  Object.freeze({ id: 12, key: 'umbrella', vi: 'Ô che', en: 'Umbrella', hand: 'right' }),
]);

export const RP_MIN_GAP_MS = 2000;

// Words that may never appear in a role-play label (authority costumes / school uniform — §0.7). Compared on the
// NFC, lower-case label; the client and server use this list, never a bare copy.
export const BANNED_OUTFIT_WORDS = Object.freeze(['công an', 'cảnh sát', 'bộ đội', 'quân đội', 'bảo vệ', 'bác sĩ', 'y tá',
  'police', 'army', 'soldier', 'guard', 'doctor', 'nurse', 'học sinh', 'đồng phục', 'student', 'pupil', 'school']);

// Brand identity colours are never used on clothes (ride-hailing / delivery / marketplace brands). RGB distance < 48
// from any of these is forbidden.
export const BRAND_COLORS = Object.freeze([0x00b14f, 0x00aa13, 0xffd200, 0xee4d2d, 0x2ac1bc, 0xf6b500]);

export const PAID_OUTFITS = CLOTHES.map(c => Object.freeze({ ...c, id: c.look, n2: c.key, shirt: 0x547b87, pants: 0x253741, hat: 'none', extra: null }));
const OUTFIT_BY_ID = new Map([...OUTFITS, ...PAID_OUTFITS].map((o) => [o.id, o]));
const PROP_BY_ID = new Map(PROPS.map((p) => [p.id, p]));

// The outfit / prop with this id, or null. id 0 IS a valid entry ("everyday clothes" / "empty hands"); only an
// integer NUMBER is accepted ('3', 1.5, null → null).
export function outfitById(id) {
  if (typeof id !== 'number' || !Number.isInteger(id)) return null;
  return OUTFIT_BY_ID.get(id) ?? null;
}

export function propById(id) {
  if (typeof id !== 'number' || !Number.isInteger(id)) return null;
  return PROP_BY_ID.get(id) ?? null;
}

// A NEW 8-byte appearance array: every input byte is copied, b4 = outfit (0 when the id is not valid) and b7 = prop
// (0 when not valid). The input is never mutated and may be shorter than 8 bytes (missing bytes become 0).
export function withRoleplay(bytes8, outfit, prop) {
  const src = bytes8 ?? [];
  const out = new Uint8Array(8);
  const n = Math.min(8, Number.isFinite(src.length) ? src.length : 0);
  for (let i = 0; i < n; i++) out[i] = (Number(src[i]) || 0) & 0xff;
  out[4] = outfitById(outfit) ? outfit : 0;
  out[7] = propById(prop) ? prop : 0;
  return out;
}

// The role-play ids stored in an appearance array; invalid bytes read as 0.
export function roleplayOf(bytes8) {
  const outfit = bytes8?.[4];
  const prop = bytes8?.[7];
  return { outfit: outfitById(outfit) ? outfit : 0, prop: propById(prop) ? prop : 0 };
}
