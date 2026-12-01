// tools/hero_prog.mjs — W7 FIXER (22/10/2026): CHƯƠNG TRÌNH HERO của một quan sát ảnh + luật chọn hero của MỘT nhà, dùng CHUNG
// cho tools/gen_herokit.mjs (sinh js/herokit_data.js) và tools/process_buildings.mjs bước 10c (KHÔNG tách dãy gộp mà ảnh đã cho
// hero — trường/khách sạn/ngân hàng… bị cắt thành lô nhà ống làm mất hero: phản biện tích hợp đợt 7, pano_275 h135 trường học).
// Tách nguyên văn từ gen_herokit (cùng regex, cùng ngưỡng) ⇒ herokit_data.js sinh lại trùng byte.
import { FP_COLS, FP_ENUMS, BANK_RX } from './gen_facade_fp.mjs';
const C = Object.fromEntries(FP_COLS.map((k, i) => [k, i]));
const SI = Object.fromEntries(FP_ENUMS.style.map((v, i) => [v, i]));
const GI = Object.fromEntries(FP_ENUMS.ground.map((v, i) => [v, i]));
const WI = Object.fromEntries(FP_ENUMS.windows.map((v, i) => [v, i]));
const RI = Object.fromEntries(FP_ENUMS.roof.map((v, i) => [v, i]));

// chương trình (chỉ số khớp js/herokit.js HP)
export const PROG = ['none', 'pagoda', 'petrol', 'market', 'school', 'bank', 'hotel', 'store', 'office', 'colonnade'];
export const P = Object.fromEntries(PROG.map((v, i) => [v, i]));
// ghi chú tự do (tiếng Việt CÓ dấu hoặc tiếng Anh). Chú ý: "đen" (màu đen) ≠ "đền"; "nhà nghỉ" = nhà ống, không phải khách sạn.
export const RX = {
  petrol: /trạm xăng|cây xăng|cửa hàng xăng|xăng dầu|petrol|gas station|fuel station/i,
  pagoda: /chùa|đình làng|đền thờ|(^|[\s,(])đền([\s,).]|$)|miếu|pagoda|temple|shrine/i,
  marketHall: /nhà chợ|chợ có mái|mái tôn.*chợ|chợ.*mái tôn|market hall|covered market|market building|corrugated.*market|market.*corrugated/i,
  school: /trường|school|mầm non|kindergarten|nhà trẻ/i,
  // W6-C: ghi chú tiếng Anh đề r3 hay tả BỜ sông 'far bank / opposite bank of the canal' → BANK_RX loại (gen_facade_fp)
  bank: { test: (s) => /ngân hàng/i.test(s) || BANK_RX.test(s) },
  hotel: /khách sạn|hotel|porte|resort/i,
  store: /showroom|điện máy|siêu thị|electronics|superstore|supermarket|thời trang|fashion|điện thoại|phone|salon|cửa hàng giày|shoe|nội thất|furniture/i,
  office: /văn phòng|office|mặt dựng|curtain|thương mại|tòa kính|toà kính|glass tower|cao ốc/i,
  column: /cột|column|colonnade|portico|pillar|trụ đá|trụ lớn/i,
  civic: /trụ sở|hành chính|ủy ban|uỷ ban|government|bưu điện|post office|bệnh viện|hospital|nhà hát|theatre|bảo tàng|museum|cơ quan|toà án|tòa án|ward committee|people'?s committee|administrative|municipal|police|court ?house|tax office|customs/i,
  glassy: /glass|glazed|glazing|curtain|tower/i,
  bankNeighbour: /(adjacent to|next to|beside|near|opposite|behind|across from|left of|right of)\s+(the\s+|a\s+)?(bank|atm)/i,
  fence: /rào|fence|cổng|gate/i,
  wallOnly: /^\s*(tường rào|hàng rào|rào|cổng|fence|wall|boundary|low wall|gate)/i,
  stairs: /bậc thang|bậc tam cấp|sảnh cầu thang|cầu thang|stair|steps/i,
  canopy: /mái che|mái sảnh|mái hiên kính|canopy|porte/i,
  tile: /ngói|tile roof|tiled/i,
  curved: /cong|curved|góc tròn|rounded/i,
  // phản biện W5-A: ghi chú tả NHÀ BÊN CẠNH trạm xăng ('nhà thấp kem sau trạm xăng') ≠ cây xăng
  petrolNeighbour: /(sau|cạnh|bên|gần|đối diện|behind|next to|beside|near|opposite|across from)\s+(the\s+|a\s+)?(trạm xăng|cây xăng|cửa hàng xăng|petrol|gas station|fuel station)/i,
  // sạp/quầy/bạt/ô dù/lưới che TRƯỚC nhà (chợ cóc tràn vỉa hè) ≠ NHÀ chợ: chỉ tính khi ghi chú nói rõ là nhà/hội trường chợ
  marketStall: /sạp|quầy|bạt|ô dù|lưới|stall|umbrella|tarp|(^|\s)net(ting)?(\s|$)|awning|racks?/i,
  marketHallStrong: /nhà chợ|nhà lồng|chợ có mái|chợ mái tôn|mái tôn[^,]*chợ|market hall|covered market|market building|(^|\s)shed/i,
  // ghi chú nói ≥ 3 tầng ('dãy nhà chợ cũ bốn tầng') → không phải hội trường chợ thấp
  tallNote: /(ba|bốn|năm|sáu|bảy|tám|[3-9])\s*tầng|(three|four|five|six|seven|eight|[3-9])[- ]?stor/i,
};

// ---- chương trình của MỘT quan sát (kiểu + ghi chú + trệt/cửa sổ) ----
export function obsProg(o, note) {
  const st = o[C.style], g = o[C.ground], w = o[C.windows], fl = o[C.floors];
  const nt = note || '';
  const wallOnly = RX.wallOnly.test(nt) && !RX.pagoda.test(nt.replace(RX.wallOnly, '')) && fl <= 1;
  if (RX.petrol.test(nt) && !RX.petrolNeighbour.test(nt) && (fl <= 2 || fl < 0)) return P.petrol;
  if (wallOnly) return 0;   // quan sát tả TƯỜNG RÀO/CỔNG chứ không phải nhà
  // W6-C: cổng đình/chùa trên footprint nhiều tầng (pano_049 h45 'communal-house style gate' trên khối 5 T) ≠ thân chùa
  const gateTall = /\bgate\b|cổng/i.test(nt) && fl > 2;
  if ((st === SI.temple || (RX.pagoda.test(nt) && !/tường rào chùa|rào chùa/i.test(nt))) && !gateTall) return P.pagoda;
  // NHÀ CHỢ (hội trường mái tôn thấp — citygen ép ≤ 2 tầng): phản biện W5-A — sạp/bạt trước nhà 8 tầng (pano_006 b4401)
  // hay 'dãy nhà chợ cũ bốn tầng' (353) KHÔNG phải nhà chợ; quan sát ≥ 3 tầng cũng không
  if (((st === SI.market && o[C.roof] === RI.tin) || RX.marketHall.test(nt))
    && (!RX.marketStall.test(nt) || RX.marketHallStrong.test(nt)) && !RX.tallNote.test(nt) && (fl <= 2 || fl < 0)) return P.market;
  if (RX.bank.test(nt) && !RX.bankNeighbour.test(nt)) return P.bank;
  if (RX.hotel.test(nt) && !/nhà nghỉ/i.test(nt) && (fl >= 4 || fl < 0)) return P.hotel;
  if (RX.store.test(nt) && (g === GI.glass_store || w === WI.glass_curtain || st === SI.glass_office)) return P.store;
  if (RX.school.test(nt) && st !== SI.tube && st !== SI.tube_old) return P.school;
  if ((st === SI.neoclassical || st === SI.colonial || st === SI.civic) && RX.column.test(nt) && fl >= 2) return P.colonnade;
  if ((st === SI.civic || st === SI.colonial || st === SI.neoclassical) && RX.civic.test(nt) && fl >= 2) return P.school;   // công sở thuộc địa: cùng bộ rào + cổng + mái ngói
  // văn phòng kính: ghi chú nói văn phòng/mặt dựng/kính HOẶC vách kính, trên kiểu kính/công sở/khác (tòa "ốp tấm + kính" của 235 ghi civic)
  // W6-C: ghi chú tiếng Anh nói 'office' cho mọi công sở ('utility office … roller shutter', 'ward committee office block') —
  // bộ VĂN PHÒNG KÍNH chỉ khi ảnh có kính (kiểu glass_office / vách kính / ghi chú glass|glazed|curtain|tower)
  if ((st === SI.glass_office || st === SI.civic || st === SI.other) && fl >= 3
    && ((RX.office.test(nt) && (st === SI.glass_office || RX.glassy.test(nt))) || w === WI.glass_curtain || (st === SI.glass_office && g === GI.glass_store))) return P.office;
  if (st === SI.hotel_tower && fl >= 6 && w === WI.glass_curtain) return P.office;
  return 0;
}

// ---- luật chọn hero của MỘT nhà (như vòng lặp gộp của gen_herokit) ----
// L = [{oi, w, d}] mọi quan sát chạm nhà (mapFacadeFP hits/per), notes[oi] = ghi chú; v2 = FP.v >= 2; area m²
// → { best (chỉ số PROG, 0 = không), reason ('' | 'weak' | 'minority' | 'far' | 'small'), tot, votes, obs:[{oi,w,p,d}] }
export const MIN_V = 0.05;
// ĐIỂM TIÊU của hero (nơi tia quan sát giữa [x0,x1] chạm mặt nhà, trung bình trọng số) — như gen_herokit
export function heroFocus(mine, FP) {
  let fx = 0, fz = 0, fw = 0;
  for (const q of mine) {
    const o = FP.obs[q.oi], pano = FP.panos[o[C.pano]], xm = (o[C.x0] + o[C.x1]) / 2;
    const brg = ((o[C.heading] + (Math.atan((xm - 0.5) * 2 * Math.tan(((FP.halfFov || 49) * Math.PI) / 180)) * 180) / Math.PI) * Math.PI) / 180;
    fx += (pano[1] + Math.sin(brg) * q.d) * q.w; fz += (pano[2] - Math.cos(brg) * q.d) * q.w; fw += q.w;
  }
  return [fx / fw, fz / fw];
}
export function heroVotes(L, FP, notes) {
  const r = { tot: 0, votes: new Array(PROG.length).fill(0), obs: [] };
  for (const { oi, w, d } of L) {
    r.tot += w;
    const p = obsProg(FP.obs[oi], notes[oi] || '');
    if (p) { r.votes[p] += w; r.obs.push({ oi, w, p, d }); }
  }
  return r;
}
export function heroPick(r, v2, area) {
  let best = 0, bv = 0; for (let p = 1; p < PROG.length; p++) if (r.votes[p] > bv) { bv = r.votes[p]; best = p; }
  if (!best) return { best: 0, reason: '' };
  if (bv < MIN_V) return { best: 0, reason: 'weak' };
  if (bv < (v2 ? 0.2 : 0.25) * r.tot) return { best: 0, reason: 'minority' };
  // quan sát gần nhất của chương trình này phải ≤ 60 m (ảnh "xa" chỉ là hình bóng — không đủ để dựng chi tiết)
  const mine = r.obs.filter((q) => q.p === best);
  if (Math.min(...mine.map((q) => q.d)) > 60) return { best: 0, reason: 'far' };
  if (area < (best === P.petrol ? 12 : best === P.store || best === P.bank ? 25 : best === P.school ? 100 : 40)) return { best: 0, reason: 'small' };
  return { best, reason: '', mine };
}
