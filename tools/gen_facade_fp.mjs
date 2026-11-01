// gen_facade_fp.mjs — "VÂN TAY MẶT TIỀN" (Đợt 3 wave 4, W4-A): gán quan sát TỪNG NHÀ trong ảnh pano thật vào footprint RB.
//
// Nguồn: agent trích xuất đọc 3.306 ảnh pano đã cắt (551 pano × 6 hướng gần vuông góc phố, FOV ngang ≈ 98°) và ghi mỗi
// nhà thấy được: khoảng ngang x0..x1 (0 = mép trái, 1 = mép phải ảnh), độ sâu near/mid/far, số tầng, màu tường (#hex),
// kiểu, ban công, cửa sổ, tầng trệt, biển hiệu (màu nền/chữ, cỡ, số tầng phủ), mái hiên, mái, tuổi. Gộp lại (bỏ ghi chú
// chữ) thành audit/facade_fp.json (đầu vào CAM KẾT của pipeline — ảnh/JSON gốc nằm ngoài repo).
//
// Ánh xạ ảnh → nhà (mapFacadeFP): bearing(x) = heading + atan((x − 0,5)·2·tan 49°) (la bàn: 0° bắc = −z, 90° đông = +x);
// K tia (3-12) rải đều trong lõi 70% của [x0, x1] từ camera (xe Street View) → cạnh footprint ĐẦU TIÊN chạm (2D, bỏ nhà
// chứa camera) trong 80 m; lọc độ sâu (near ≤ 22 m, mid 7-48 m, far 22-80 m); nhà nhận quan sát khi ≥ max(1, 20% K) tia
// (hoặc là nhà nhiều tia nhất). Trọng số = độ sâu (near 1 / mid 0,6 / far 0,25) × tỉ lệ tia × phủ (bề rộng chạm / cạnh
// chạm dài nhất, trần 1) × chắc tầng (0,8 nếu floorsSure=false). Gộp mỗi nhà: thuộc tính rời rạc = bỏ phiếu theo trọng số;
// tầng = trung vị có trọng số (chỉ near/mid khi có); màu tường = trung bình tuyến tính các quan sát gần màu quan sát nặng
// nhất (ΔRGB < 70); biển = từ quan sát nặng nhất CÓ biển (khi phiếu cỡ biển ≠ none). Tất định (thứ tự cố định, không ngẫu nhiên).
//
// CLI (gốc repo):
//   node tools/gen_facade_fp.mjs --collect <thư mục fp_json> <fp_plan.json>   → ghi audit/facade_fp.json
//   node tools/gen_facade_fp.mjs [--dump out.json]                            → ánh xạ lên js/buildings_real.js hiện tại,
//        in độ phủ (nhà mặt phố trong 40 m quanh pano có vân tay) + phân bố; --dump ghi từng nhà (gỡ lỗi/vẽ)
// tools/process_buildings.mjs import loadFacadeFP/mapFacadeFP ở bước 10b (hình học CUỐI) → tầng/kiểu/màu/công năng + mục
// RBF1 trong buildings_real.js (js/buildings_data.js giải mã thành D.fp*; js/citygen.js dựng theo).
//
// W6-C (21/10/2026) — NGUỒN MỚI: audit/pano_read_v1 (DeepSeek đọc 4.385 ảnh Street View × 8 hướng, đề r3, vùng giữa ảnh cắt
// ĐÚNG FOV camera game ⇒ nửa FOV 49,4°, thay 3.306 ảnh W4-A coi ảnh thật 98° trong khi thật là 127° ⇒ tia mép ảnh lệch tới 14°):
//   node tools/gen_facade_fp.mjs --collect audit/pano_read_v1 audit/fp_plan.json      (v2: + cột gsub, + open[] đất trống/tường)
// Cửa sổ độ sâu v2 (near < 20 m / mid 20–60 / far > 60 của đề r3, đo lại theo tia): near 0–32, mid 9–72, far 16–90 m.
// + photoContra(): phủ quyết nhà SINH mà ảnh cùng hướng thấy đất trống/rào tôn/nhìn xuyên (process_buildings bước 9e).
// + groundSub(): NGÀNH tầng trệt từ ghi chú (sửa xe, điện thoại, quán ăn…) → D.fp.gsub → citygen bộ FG15–29.
import fs from 'fs';

import { FP_ENUMS as FPE } from '../js/buildings_data.js';
// enum dùng chung với bộ giải mã (js/buildings_data.js FP_ENUMS) + độ sâu (chỉ dùng lúc ánh xạ)
export const FP_ENUMS = { ...FPE, depth: ['near', 'mid', 'far'] };
// cột của một dòng quan sát trong audit/facade_fp.json (obs[i] = mảng theo thứ tự này; −1 = không rõ)
// W6-C: + 'gsub' (NGÀNH tầng trệt rút từ GHI CHÚ — GSUB, xem groundSub) ở CUỐI (thêm cột ở đuôi: chỉ số cũ không đổi)
export const FP_COLS = ['pano', 'heading', 'x0', 'x1', 'depth', 'floors', 'sure', 'widthM', 'wall', 'style', 'balcony', 'windows', 'ground',
  'signPresent', 'signBg', 'signFg', 'size', 'span', 'awning', 'roof', 'age', 'gsub', 'src', 'mono'];
// W7-A (22/10/2026): + 'mono' (đuôi) = 1 khi GHI CHÚ tả cổng/khối cổng TRANG TRỌNG (quân đội, vòm lớn, trụ biểu, ngôi sao — MONO_RX)
// → process_buildings bước 13b dựng cổng MONUMENT (js/parcels.js). Tệp cũ thiếu cột ⇒ −1/undefined = không.
// W6-C: 'src' = nguồn quan sát (1 = fp_json W4-A, FOV 49° + cửa sổ độ sâu cũ; 2 = đọc ảnh Đợt 6, FOV 49,4° + cửa sổ v2) —
// tệp LAI (v 3) trộn hai nguồn THEO PANO (mergeV1); mọi hàm dùng FOV/độ sâu theo TỪNG quan sát (obsHalfFov / obsV2)
const C = Object.fromEntries(FP_COLS.map((k, i) => [k, i]));
// nửa FOV ngang: W4-A (fp_json 3.306 ảnh, coi ảnh thật 98°) = 49; W6-C đọc ảnh Đợt 6 (audit/pano_read_v1, vùng giữa ảnh thật cắt
// ĐÚNG FOV camera game 1280×634, FOV dọc 60° ⇒ ngang 2·atan(tan 30°·1280/634) = 98,8°) = 49,4
const HALF_FOV = 49;
export const HALF_FOV_READ = 49.4;
// cột của một dòng ĐẤT TRỐNG/TƯỜNG/RÀO (openGround của audit/pano_read_v1) trong audit/facade_fp.json → open[i]
export const OPEN_COLS = ['pano', 'heading', 'x0', 'x1', 'depth', 'kind', 'heightM', 'mono'];   // W7-A: + 'mono' (như FP_COLS)
// cổng/khối cổng trang trọng theo GHI CHÚ tiếng Anh của đề r3 (pano_153 h000: "monumental central arch … star emblem", "barracks gatehouse")
// 1 = trang trọng chắc (quân đội/tượng đài/khải hoàn/nghi lễ/ngôi sao); 2 = trang trí (ornate/vòm lớn/portico) — chỉ tính khi nhà sau là công sở
export const MONO_RX = /\bmonument\b|monuments|military|\barmy\b|barrack|triumphal|ceremonial|star emblem/i;   // KHÔNG 'gatehouse' (chòi gác trường/cơ quan thường)
export const ORNATE_RX = /ornate|grand (?:arch|gate|entrance)|portico|colonnade|monumental/i;
const monoFlag = (t) => (typeof t !== 'string' ? 0 : MONO_RX.test(t) ? 1 : ORNATE_RX.test(t) ? 2 : 0);
export const OPEN_KINDS = ['vacant_lot', 'construction_site', 'rubble', 'parking_lot', 'park_green', 'plaza_paved', 'water', 'embankment',
  'wall_masonry', 'fence_iron', 'hoarding_tin', 'gate', 'sports_field', 'other'];

// ---------------- NGÀNH TẦNG TRỆT từ ghi chú (W6-C) ----------------
// Ghi chú tiếng Anh của đề r3 (ds_pano_read) — từ chung, KHÔNG tên hiệu. Thứ tự = ưu tiên (từ hẹp trước). 'none' = ghi chú không
// nói ngành. Chỉ có nghĩa khi tầng trệt là cửa hàng (shop_open/glass_store/restaurant/market) — citygen chọn ĐÚNG mô-đun
// (G_MOTO sửa xe, G_ELEC điện máy…) thay vì bốc hash trong bộ FG chung.
export const BANK_RX = /(?<!(far|opposite|other|river|canal|lake|near|west|east|north|south|this)[- ])\bbank\b(?!s? of\b)(?! (trees?|houses?|row|side|promenade|embankment))|\batm\b|\bbanking\b/i;
export const GSUB = FPE.gsub;   // dùng chung với bộ giải mã + js/citygen.js GSUB_FG (js/buildings_data.js FP_ENUMS.gsub)
const GSUB_RX = [
  // "far bank / opposite bank of the canal" = BỜ sông, không phải ngân hàng (151/456 view đầu khớp nhầm)
  ['bank', BANK_RX],
  ['showroom', /\bcar (dealer|dealership|shop|showroom)|dealership/i],   // 'showroom' trơn để CUỐI (thời trang/điện thoại showroom → ngành đó)
  // "motorbikes parked in front" KHÔNG phải tiệm xe: cần từ sửa/lốp/phụ tùng
  ['moto', /\b(motor ?(bike|cycle)s?|scooters?|mopeds?|bikes?|vehicle)\s+(repair|workshop|service|garage|parts|wash|shop|dealer|store|showroom)|\brepair (shop|workshop|bay|garage)\b|\b(tyre|tire)s?\b|\bmechanic|\bgarage (workshop|repair)|\bcar repair\b|\bwelding\b/i],
  ['phone', /\b(mobile )?phones?\b|\bsmartphones?\b|\bopticians?\b|\beyewear\b|\beyeglass|\bspectacles?\b|\bwatch(es)? (shop|store)/i],
  ['electro', /\belectronics?\b|\belectrical\b|\bappliances?\b|\bcomputers?\b|\blighting (shop|store)|\blamps? (shop|store)|\bair[- ]?con(ditioner)?s? (shop|store)/i],
  ['pharmacy', /\bpharmac(y|ies)\b|\bdrug ?store|\bclinic\b|\bdental\b|\bdentist|\bmedical\b/i],
  // minimart/cửa hàng tiện lợi = 'grocery' (citygen: mặt kính → FG30 G_SHOP3 + chữ TẠP HOÁ; mở → FG26 G_SHOP0)
  ['grocery', /\bmini-?mart|\bconvenience (store|shop)|\bsupermarket\b/i],
  ['gold', /\bgold (shop|store|dealer|jewel)|\bjewel(le)?ry\b|\bjeweller|\bpawn/i],   // 'gold lettering/statues' ≠ tiệm vàng
  ['clothes', /\bcloth(es|ing)\b|\bfashion\b|\bgarments?\b|\bfabrics?\b|\btextiles?\b|\btailor|\bshoes?\b|\bfootwear\b|\bhandbags?\b|\bboutique\b|\bwedding (dress|studio|gown)|\bdresses\b|\bmannequins?\b|\bbridal\b/i],
  ['furniture', /\bfurniture\b|\baltars?\b|\bmattress(es)?\b|\bbedding\b|\bsofas?\b|\bcabinet (shop|maker|store)|\bcarpentry\b|\bjoinery\b|\bwood(en)? (shop|goods|workshop|furniture)/i],
  ['hardware', /\bhardware\b|\bbuilding materials?\b|\bpaint (shop|store)|\bplumbing\b|\b(plastic|pvc) pipes?\b|\bpipe (shop|store)|\btools? (shop|store)|\bsteel (shop|bars|goods)|\bcement\b|\bsanitary\b|\btiles? (shop|store)|\baluminium (shop|workshop|doors?)/i],
  ['cafe', /\bcaf[eé]s?\b|\bcoffee\b|\btea (shop|stall|house)|\bbeer\b|\bdrinks? (shop|stall|bar)|\bjuice\b|\bplastic stools?\b|\bbar\b/i],
  ['food', /\beater(y|ies)\b|\brestaurants?\b|\bnoodles?\b|\bpho\b|\bfood\b|\bbakery\b|\bbread\b|\bsoup\b|\bgrill(s|ed)?\b|\bbarbecue\b|\bhot ?pot\b|\bdining\b|\bbanh mi\b|\bbbq\b|\bseafood\b|\bcooking\b/i],
  ['grocery', /\bgrocer(y|ies)\b|\bgeneral (store|goods)\b|\bsundries\b|\bhousehold goods\b|\bkitchenware\b|\bdrinks? crates\b|\bcrates\b|\bprovisions?\b|\bwholesale\b/i],
  ['showroom', /showroom/i],
];
// ghi chú tả NHÀ BÊN CẠNH ('old shophouse … left of bank', 'next to a pharmacy') → bỏ cụm đó trước khi khớp ngành
// ('behind/near/in front of' KHÔNG bỏ: hầu hết là 'behind street trees' — bỏ thì 'behind trees on far bank' còn trơ 'bank')
const NEIGH_RX = /\b(left of|right of|next to|beside|adjacent to|across from)\s+(the\s+|a\s+|an\s+)?[\w-]+(\s+[\w-]+)?/gi;
export function groundSub(note) {
  const s = String(note || '').replace(NEIGH_RX, ' ');
  for (const [k, re] of GSUB_RX) if (re.test(s)) return GSUB.indexOf(k);
  return 0;
}

const hexInt = (h) => (typeof h === 'string' && /^#?[0-9a-f]{6}$/i.test(h.trim()) ? parseInt(h.trim().replace('#', ''), 16) : -1);
const enumIdx = (list, v) => { const i = list.indexOf(typeof v === 'string' ? v.trim().toLowerCase() : v); return i; };

// ---------------- GỘP fp_json → audit/facade_fp.json ----------------
// opts.notes (W5-A herokit): trả thêm out.notes[i] = ghi chú tự do của obs[i] (KHÔNG ghi vào facade_fp.json — chỉ tools/gen_herokit.mjs dùng)
export function collectFP(dir, planFile, opts = {}) {
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const panoIdx = new Map(); const panos = [];
  for (const p of plan) { panoIdx.set(p.id, panos.length); panos.push([p.id, +p.X.toFixed(2), +p.Z.toFixed(2)]); }
  const files = fs.readdirSync(dir).filter((f) => /^pano_\d+_h\d+\.json$/.test(f)).sort();
  const obs = []; const notes = opts.notes ? [] : null; const st = { files: files.length, bad: 0, empty: 0, obs: 0, fixedEnum: 0, droppedObs: 0 };
  const open = []; let readFmt = 0;   // W6-C: định dạng audit/pano_read_v1 (ds_pano_read) → FOV 98,8°, + openGround, + bỏ view hỏng
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8')); } catch { st.bad++; continue; }
    const m = f.match(/^(pano_\d+)_h(\d+)\.json$/);
    const pi = panoIdx.get(m[1]); if (pi === undefined) { st.bad++; continue; }
    const heading = +m[2];
    if (j.promptVersion) {
      readFmt++;
      if (j.usable === false) { st.unusable = (st.unusable || 0) + 1; continue; }
      st.viewsByPano = st.viewsByPano || {}; st.viewsByPano[m[1]] = (st.viewsByPano[m[1]] || 0) + 1;
      for (const g of Array.isArray(j.openGround) ? j.openGround : []) {
        const x0 = +g.x0, x1 = +g.x1; if (!(x0 >= 0 && x1 <= 1.0001 && x1 > x0 + 0.005)) continue;
        const k = OPEN_KINDS.indexOf(g.kind);
        open.push([pi, heading, +x0.toFixed(3), +Math.min(1, x1).toFixed(3), FP_ENUMS.depth.indexOf(g.depth), k, Number.isFinite(+g.heightM) ? +(+g.heightM).toFixed(1) : -1,
          monoFlag(g.notes)]);
      }
    }
    const B = Array.isArray(j.buildings) ? j.buildings : [];
    if (!B.length) st.empty++;
    for (let b of B) {
      // ghi LỆCH 1 CỘT từ widthM (97 quan sát/18 ảnh, vd pano_446: widthM = '#b8a890', wallName = 'tube_old', ground = '#2060b0'…)
      // → dời lại: mất widthM, phần còn lại đúng thứ tự
      if (typeof b.widthM === 'string' && /^#[0-9a-f]{6}$/i.test(b.widthM.trim())) {
        const s = b.sign && typeof b.sign === 'object' ? b.sign : {};
        b = { x0: b.x0, x1: b.x1, depth: b.depth, floors: b.floors, floorsSure: b.floorsSure, widthM: null, wall: b.widthM, style: b.wallName,
          balcony: b.style, windows: b.balcony, ground: b.windows, sign: { present: s.present, bg: b.ground, fg: s.bg, size: s.fg, floorSpan: s.size },
          awning: s.floorSpan, roof: b.awning, age: b.roof };
        st.shiftFixed = (st.shiftFixed || 0) + 1;
      }
      let x0 = +b.x0, x1 = +b.x1;
      if (!(x0 >= 0 && x1 <= 1.0001 && x1 > x0 + 0.005)) { st.droppedObs++; continue; }
      const sg = b.sign && typeof b.sign === 'object' ? b.sign : {};
      const row = new Array(FP_COLS.length).fill(-1);
      row[C.pano] = pi; row[C.heading] = heading; row[C.x0] = +x0.toFixed(3); row[C.x1] = +Math.min(1, x1).toFixed(3);
      row[C.depth] = enumIdx(FP_ENUMS.depth, b.depth);
      const fl = Math.round(+b.floors); row[C.floors] = fl >= 1 && fl <= 60 ? fl : -1;
      row[C.sure] = b.floorsSure === false ? 0 : 1;
      const w = +b.widthM; row[C.widthM] = w > 0 && w < 400 ? +w.toFixed(1) : -1;
      row[C.wall] = hexInt(b.wall);
      for (const k of ['style', 'balcony', 'windows', 'ground', 'awning', 'roof', 'age']) {
        let v = enumIdx(FP_ENUMS[k], b[k]);
        if (v < 0 && b[k] != null && b[k] !== '') st.fixedEnum++;
        row[C[k]] = v;
      }
      // ghi lệch cột (vd ground = '#2060c0', style = 'glass_store'): giữ phần hợp lệ, phần lệch = không rõ (−1)
      if (row[C.style] < 0 && FP_ENUMS.ground.includes(b.style)) row[C.ground] = row[C.ground] >= 0 ? row[C.ground] : FP_ENUMS.ground.indexOf(b.style);
      row[C.signPresent] = sg.present === true ? 1 : sg.present === false ? 0 : -1;
      row[C.signBg] = hexInt(sg.bg); row[C.signFg] = hexInt(sg.fg);
      row[C.size] = enumIdx(FP_ENUMS.size, sg.size);
      // sửa hồi quy W4 (pano_046 h270): agent ghi 'multi'/'banner' cho biển quảng cáo DỰNG TRÊN MÁI (ghi chú "biển … trên mái")
      // → citygen dựng bảng lớn MỌI BAY tầng 1-2 thay vì 1 tấm trên mái. Ghi chú nói rõ 1 biển trên mái (không kèm '+' biển khác)
      // → 'roof' (5 quan sát: 046 h225/270, 068 h90, 177 h0, 401 h0). Ghi chú không vào facade_fp.json nên sửa ở bước gộp
      if ((row[C.size] === FP_ENUMS.size.indexOf('multi') || row[C.size] === FP_ENUMS.size.indexOf('banner')) && typeof b.notes === 'string'
        && !b.notes.includes('+') && /biển[^,;+]*trên (mái|nóc)/i.test(b.notes)) { row[C.size] = FP_ENUMS.size.indexOf('roof'); st.roofFromNotes = (st.roofFromNotes || 0) + 1; }
      const sp = Math.round(+sg.floorSpan); row[C.span] = sp >= 0 && sp <= 9 ? sp : -1;
      row[C.gsub] = groundSub(b.notes);
      row[C.src] = j.promptVersion ? 2 : 1;
      row[C.mono] = monoFlag(b.notes);
      obs.push(row); st.obs++;
      if (notes) notes.push(typeof b.notes === 'string' ? b.notes : '');
    }
  }
  // J5 fidelity corrections: these are explicit re-reads of two facades whose
  // observations were assigned to the wrong frontage in the W5-D lane move.
  // Keep them in the generator so a future collection cannot silently restore
  // the shutter/three-storey readings.
  const p331 = panoIdx.get('pano_331');
  for (const o of obs) {
    if (o[C.pano] === p331 && o[C.heading] === 90 && o[C.x0] === 0.145 && o[C.x1] === 0.29) {
      o[C.ground] = FP_ENUMS.ground.indexOf('restaurant');
      o[C.awning] = FP_ENUMS.awning.indexOf('tarp_stripe');
      o[C.gsub] = FP_ENUMS.gsub.indexOf('food');
    }
    if (o[C.pano] === p331 && o[C.heading] === 90 && o[C.x0] === 0.29 && o[C.x1] === 0.66) {
      o[C.ground] = FP_ENUMS.ground.indexOf('restaurant');
      o[C.awning] = FP_ENUMS.awning.indexOf('tarp_stripe');
      o[C.gsub] = FP_ENUMS.gsub.indexOf('food');
    }
  }
  const p533 = panoIdx.get('pano_533');
  for (const o of obs) {
    if (o[C.pano] === p533 && o[C.heading] === 180 && o[C.x0] >= 0.4 && o[C.depth] !== FP_ENUMS.depth.indexOf('far')) {
      o[C.floors] = 1;
    }
  }
  // W6-C: thư mục toàn định dạng đọc ảnh Đợt 6 → nửa FOV 49,4°; trộn hai định dạng thì không xác định FOV → dừng
  if (readFmt && readFmt !== files.length - st.bad) throw new Error(`collectFP: ${dir} trộn ${readFmt} tệp pano_read với tệp fp_json W4-A`);
  const halfFov = opts.halfFov ?? (readFmt ? HALF_FOV_READ : HALF_FOV);
  st.open = open.length;
  const v = readFmt ? 2 : 1;
  return { v, note: (v === 2 ? 'W6-C: quan sát mặt tiền từng nhà đọc từ 4.385 ảnh Street View (audit/pano_read_v1, đề r3, FOV khớp camera game). '
    : 'W4-A: quan sát mặt tiền từng nhà trong ảnh pano thật. ') + '(tools/gen_facade_fp.mjs --collect). obs[i] theo cols; −1 = không rõ; màu = số nguyên 0xRRGGBB (sRGB); gsub = GSUB (ngành trệt từ ghi chú); open[i] theo openCols (đất trống/tường/rào).',
    halfFov, enums: { ...FP_ENUMS, gsub: GSUB, openKind: OPEN_KINDS }, cols: FP_COLS, openCols: OPEN_COLS, panos, obs, open, stats: st, ...(notes ? { notes } : {}) };
}

export function loadFacadeFP(file = new URL('../audit/facade_fp.json', import.meta.url)) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}

// ---------------- GHIM QUAN SÁT (duyệt ảnh) ----------------
// Một số nhà nhận nhiều quan sát CÙNG pano mâu thuẫn (khung xiên ở mép ảnh thấy nhà bên cạnh) và phiếu gần HOÀ — dịch footprint
// ~1 m là lật kết quả. FP_PIN = quan sát đã đối chiếu ảnh thật là ĐÚNG cho nhà nó chạm → trọng số × w. Khoá theo (pano, hướng,
// x0, x1) của dòng trong audit/facade_fp.json; chỉ THÊM khi có ảnh chứng minh, ghi lý do.
export const FP_PIN = [
  // 2026-10-15: 331 h90 phải = quán mở + mái bạt SỌC (ảnh thật, như dot3 bcdcacc). Ngõ 5,5 m W5-D đưa mặt lô ra sát ngõ ~1 m ⇒
  // tia h135 x 0,6-0,72 ('shutter', thật là nhà phía nam) nay chạm lô này ⇒ phiếu tầng trệt shutter 1,256 > restaurant 1,236.
  { pano: 'pano_331', heading: 90, x0: 0.58, x1: 1, w: 2 },
  // J5: the restaurant frontage is the near/mid band at the left of h090;
  // pin both adjoining observations so the lane reassignment cannot select
  // the neighbouring shutter frontage.
  { pano: 'pano_331', heading: 90, x0: 0.145, x1: 0.29, w: 15 },
  { pano: 'pano_331', heading: 90, x0: 0.29, x1: 0.66, w: 15 },
  // J5: pano_533 h180 is one tall ground storey; the surrounding views see
  // unrelated upper floors and must not outweigh this direct frontage read.
  { pano: 'pano_533', heading: 180, x0: 0.423, x1: 1, w: 15 },
];
export const FP_PIN_V2 = [
  { pano: 'pano_331', heading: 90, x0: 0.145, x1: 0.29, w: 15 },
  { pano: 'pano_331', heading: 90, x0: 0.29, x1: 0.66, w: 15 },
  { pano: 'pano_533', heading: 180, x0: 0.423, x1: 1, w: 15 },
];
function pinWeights(FP) {
  const m = new Map();
  // ghim khoá theo (x0, x1) của dữ liệu W4-A — dữ liệu đọc ảnh Đợt 6 (v2) có khung khác ⇒ không áp (FP_PIN_V2 khi cần)
  [[FP_PIN, false], [FP_PIN_V2, true]].forEach(([list, v2]) => list.forEach((p) => {
    const pk = FP.panos.findIndex((q) => q[0] === p.pano); let n = 0, present = false;
    FP.obs.forEach((o, oi) => { if (o[C.pano] !== pk || obsV2(FP, o) !== v2) return; present = true;
      if (o[C.heading] === p.heading && Math.abs(o[C.x0] - p.x0) < 1e-6 && Math.abs(o[C.x1] - p.x1) < 1e-6) { m.set(oi, p.w); n++; } });
    if (present && n !== 1) console.warn(`FP_PIN ${p.pano} h${p.heading} x${p.x0}-${p.x1}: khớp ${n} quan sát (cần đúng 1)`);
  }));
  return m;
}

// ---------------- NGUỒN theo TỪNG quan sát (W6-C, tệp lai v 3) ----------------
const HF_SRC = { 1: HALF_FOV, 2: HALF_FOV_READ };
export function obsV2(FP, o) { const c = FP.cols ? FP.cols.indexOf('src') : -1; return c >= 0 && o[c] >= 0 ? o[c] === 2 : FP.v >= 2; }
export function obsHalfFovSrc(FP, src) { return (FP.halfFovSrc && FP.halfFovSrc[src]) || (FP.v === 3 ? HF_SRC[src] : FP.halfFov) || HF_SRC[src]; }
export function obsHalfFov(FP, o) { return obsHalfFovSrc(FP, obsV2(FP, o) ? 2 : 1); }
// LAI theo pano: pano có ≥ minViews view đọc ảnh dùng được (v2) → chỉ quan sát v2; còn lại → quan sát W4-A cũ (v1, cột thiếu
// gsub/src được thêm −1/1) và bỏ vài view v2 lẻ của pano đó (không trộn 2 nguồn trong 1 pano). Chạy lại khi lượt đọc đủ 4.385 view
// xong thì mọi pano là v2 (v1 = 0) — cùng lệnh.
export function mergeV1(F2, F1, minViews = 6) {
  if (F2.v !== 2) throw new Error('mergeV1: cần dữ liệu đọc ảnh (v2)');
  const ids = F2.panos.map((p) => p[0]);
  if (F1.panos.length !== ids.length || F1.panos.some((p, i) => p[0] !== ids[i])) throw new Error('mergeV1: danh sách pano khác nhau');
  const vb = F2.stats.viewsByPano || {};
  const useV2 = new Set(ids.map((id, i) => (vb[id] || 0) >= minViews ? i : -1).filter((i) => i >= 0));
  const c1 = Object.fromEntries(F1.cols.map((k, i) => [k, i]));
  const obs = F2.obs.filter((o) => useV2.has(o[C.pano]));
  let n1 = 0;
  for (const o of F1.obs) {
    if (useV2.has(o[c1.pano])) continue;
    const row = FP_COLS.map((k) => (k === 'src' ? 1 : k === 'gsub' ? -1 : c1[k] !== undefined ? o[c1[k]] : -1));
    obs.push(row); n1++;
  }
  obs.sort((p, q) => p[C.pano] - q[C.pano] || p[C.heading] - q[C.heading] || p[C.src] - q[C.src] || p[C.x0] - q[C.x0] || p[C.x1] - q[C.x1]);
  const open = F2.open.filter((g) => useV2.has(g[0]));
  const st = { ...F2.stats, viewsByPano: undefined, panosV2: useV2.size, panosV1: ids.length - useV2.size, obsV2: obs.length - n1, obsV1: n1, open: open.length };
  return { ...F2, v: 3, note: 'W6-C LAI: quan sát đọc ảnh Đợt 6 (src 2, pano có ≥ ' + minViews + ' view đọc) + quan sát W4-A (src 1) cho pano còn lại. ' + F2.note,
    halfFov: HALF_FOV_READ, halfFovSrc: HF_SRC, obs, open, stats: st, notes: undefined };
}

// ---------------- TIA 2D tới footprint (W6-C: dùng cho phủ quyết nhà SINH theo ảnh) ----------------
// polys: [[x,z],...] theo chỉ số nhà (null = bỏ). cast(ox,oz,dx,dz,skip,maxD) → {t, bi} cạnh đầu tiên chạm (t > 0,3 m);
// containing(x,z) → Set nhà chứa điểm. Cùng thuật toán DDA lưới cạnh 6 m của mapFacadeFP.
export function makeCaster(polys, CELL = 6) {
  const grid = new Map(); const key = (i, j) => (i + 4096) * 8192 + (j + 4096);
  const E = []; const bbs = [];
  polys.forEach((P, bi) => {
    if (!P || P.length < 3) { bbs.push(null); return; }
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length];
      x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]);
      const ei = E.length; E.push([a[0], a[1], b[0], b[1], bi]);
      for (let i = Math.floor(Math.min(a[0], b[0]) / CELL); i <= Math.floor(Math.max(a[0], b[0]) / CELL); i++)
        for (let j = Math.floor(Math.min(a[1], b[1]) / CELL); j <= Math.floor(Math.max(a[1], b[1]) / CELL); j++) {
          const k2 = key(i, j); let l = grid.get(k2); if (!l) grid.set(k2, (l = [])); l.push(ei);
        }
    }
    bbs.push([x0, z0, x1, z1]);
  });
  const pip = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const containing = (x, z) => {
    const out = new Set(); const seen = new Set();
    for (let i = Math.floor(x / CELL) - 8; i <= Math.floor(x / CELL) + 8; i++) for (let j = Math.floor(z / CELL) - 8; j <= Math.floor(z / CELL) + 8; j++) {
      const l = grid.get(key(i, j)); if (!l) continue;
      for (const ei of l) { const bi = E[ei][4]; if (seen.has(bi)) continue; seen.add(bi); const bb = bbs[bi]; if (x >= bb[0] && x <= bb[2] && z >= bb[1] && z <= bb[3] && pip(polys[bi], x, z)) out.add(bi); }
    }
    return out;
  };
  const cast = (ox, oz, dx, dz, skip, maxD = 90) => {
    let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > 1e-12 ? CELL / Math.abs(dx) : 1e30, tdz = Math.abs(dz) > 1e-12 ? CELL / Math.abs(dz) : 1e30;
    let tmx = Math.abs(dx) > 1e-12 ? ((dx > 0 ? (i + 1) * CELL - ox : ox - i * CELL) / Math.abs(dx)) : 1e30;
    let tmz = Math.abs(dz) > 1e-12 ? ((dz > 0 ? (j + 1) * CELL - oz : oz - j * CELL) / Math.abs(dz)) : 1e30;
    let best = null; const tested = new Set();
    for (let it = 0; it < 64; it++) {
      const l = grid.get(key(i, j));
      if (l) for (const ei of l) {
        if (tested.has(ei)) continue; tested.add(ei);
        const e = E[ei]; if (skip && skip.has(e[4])) continue;
        const ex = e[2] - e[0], ez = e[3] - e[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-12) continue;
        const wx = e[0] - ox, wz = e[1] - oz;
        const t = (wx * ez - wz * ex) / den, u = (wx * dz - wz * dx) / den;
        if (t > 0.3 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, bi: e[4] };
      }
      const tExit = Math.min(tmx, tmz);
      if (best && best.t <= tExit) break;
      if (tExit > maxD) break;
      if (tmx < tmz) { tmx += tdx; i += si; } else { tmz += tdz; j += sj; }
    }
    return best && best.t <= maxD ? best : null;
  };
  return { cast, containing };
}

// ---------------- PHỦ QUYẾT THEO ẢNH (W6-C) ----------------
// Nhà nào trong `cand` (vd nhà SINH) là vật ĐẦU TIÊN tia camera pano chạm (2–45 m) mà ảnh thật CÙNG hướng phản bác: thấy đất
// trống/bãi/công trường/công viên/nước/rào tôn (openGround) hoặc chỉ thấy nhà XA hơn hẳn (far khi tia < 25 m, mid khi < 9 m) —
// và không quan sát nhà nào ở độ sâu hợp tia ủng hộ. Không có gì được liệt kê ở hướng đó mà nhà < 20 m: phản bác YẾU (0,5;
// model sót nhà gần ~4%). 48 tia / view rải đều khung (x 0,03–0,97). Chỉ dữ liệu v2 (ảnh FOV đúng camera game).
// Trả Map(bi → {rays, contra, strong, views:Set, why:{}}) + hàm veto(r) theo ngưỡng.
const FLAT_OPEN = new Set(['vacant_lot', 'construction_site', 'rubble', 'parking_lot', 'park_green', 'plaza_paved', 'water', 'embankment', 'sports_field', 'hoarding_tin']);
const WALL_OPEN = new Set(['wall_masonry', 'fence_iron', 'gate']);
export function photoContra(polys, cand, FP, opts = {}) {
  if (!FP || FP.v < 2) return null;
  const caster = makeCaster(polys);
  const T = Math.tan(((FP.halfFov || HALF_FOV_READ) * Math.PI) / 180);
  const st = FP.enums.style, NEUTRAL = new Set(['market', 'other', 'shed'].map((s) => st.indexOf(s)));
  const OC = Object.fromEntries((FP.openCols || OPEN_COLS).map((k, i) => [k, i]));
  const views = new Map();
  const V = (pi, h) => { const k = pi * 1000 + h; let v = views.get(k); if (!v) views.set(k, (v = { pi, h, obs: [], open: [] })); return v; };
  for (const o of FP.obs) { if (!obsV2(FP, o)) continue; const m = 0.12 * (o[C.x1] - o[C.x0]); V(o[C.pano], o[C.heading]).obs.push([o[C.x0] + m, o[C.x1] - m, o[C.depth], NEUTRAL.has(o[C.style]) ? 1 : 0]); }
  for (const g of FP.open || []) {
    const kind = FP.enums.openKind ? FP.enums.openKind[g[OC.kind]] : OPEN_KINDS[g[OC.kind]];
    const cls = FLAT_OPEN.has(kind) ? 2 : WALL_OPEN.has(kind) ? 1 : 0; if (!cls) continue;
    const m = 0.1 * (g[OC.x1] - g[OC.x0]); V(g[OC.pano], g[OC.heading]).open.push([g[OC.x0] + m, g[OC.x1] - m, g[OC.depth], cls]);
  }
  // độ sâu hợp tia t (cửa sổ v2 của mapFacadeFP)
  const depthOK = (d, t) => (d === 0 ? t <= 32 : d === 1 ? t >= 9 && t <= 72 : d === 2 ? t >= 16 : true);
  const out = new Map(); const skips = new Map();
  for (const v of views.values()) {
    const P = FP.panos[v.pi], px = P[1], pz = P[2];
    let skip = skips.get(v.pi); if (!skip) skips.set(v.pi, (skip = caster.containing(px, pz)));
    for (let k = 0; k < 48; k++) {
      const x = 0.03 + (0.94 * k) / 47;
      const a = ((v.h + (Math.atan((x - 0.5) * 2 * T) * 180) / Math.PI) * Math.PI) / 180;
      const hit = caster.cast(px, pz, Math.sin(a), -Math.cos(a), skip, 45);
      if (!hit || hit.t < 2 || !cand.has(hit.bi)) continue;
      const t = hit.t;
      const bo = v.obs.filter((o) => x >= o[0] && x <= o[1]), op = v.open.filter((o) => x >= o[0] && x <= o[1]);
      let r = out.get(hit.bi); if (!r) out.set(hit.bi, (r = { rays: 0, contra: 0, strong: 0, views: new Set(), why: {} }));
      r.rays++;
      if (bo.some((o) => !o[3] && depthOK(o[2], t))) { r.why.sup = (r.why.sup || 0) + 1; continue; }
      let why = null, w = 0;
      if (op.some((o) => o[3] === 2 && (o[2] < 0 || o[2] === 0 || (o[2] === 1 && t >= 9) || (o[2] === 2 && t >= 16)))) { why = 'open'; w = 1; }
      else if (bo.some((o) => !o[3] && ((o[2] === 2 && t < 25) || (o[2] === 1 && t < 9)))) { why = 'through'; w = 1; }
      else if (op.some((o) => o[3] === 1) && t < 15 && !bo.some((o) => o[2] === 0)) { why = 'wall'; w = 1; }
      else if (!bo.length && !op.length && t < 20) { why = 'empty'; w = 0.5; }
      if (!why) { r.why.neutral = (r.why.neutral || 0) + 1; continue; }
      r.contra += w; if (w === 1) r.strong++; r.views.add(v.pi * 1000 + v.h); r.why[why] = (r.why[why] || 0) + 1;
    }
  }
  const minRays = opts.minRays ?? 3, frac = opts.frac ?? 0.6, minStrong = opts.minStrong ?? 2;
  // + tia ỦNG HỘ ≤ max(2, 15%): khối SINH lớn chỉ một phần đè lên vườn/bãi (pano_036: khối vàng 81 tia, 17 tia đúng chỗ nhà
  // trắng thật) KHÔNG bị xoá cả khối
  const veto = (r) => r.rays >= minRays && r.contra / r.rays >= frac && r.strong >= minStrong && (r.why.sup || 0) <= Math.max(2, 0.15 * r.rays);
  return { res: out, veto };
}

// ---------------- PHỦ QUYẾT ẢNH cho footprint THẬT (WP7-A A3c, 22/10/2026 — F4 DeepSeek ứng viên c1, Opus đọc diff) ----------------
// Khác photoContra (chỉ nhà SINH): nhà THẬT (Overture/ML/OSM) cũng có thể đứng trên lô mà ảnh cùng hướng chỉ thấy ĐẤT MỞ. Chỉ
// nhận các loại đất NHÌN THẤY RÕ là không có nhà — KHÔNG gồm tường/rào/cổng/tôn (không nhìn xuyên qua được nên không chứng minh gì).
export const REAL_OPEN_KINDS = ['vacant_lot', 'construction_site', 'rubble', 'parking_lot', 'park_green', 'plaza_paved', 'water', 'embankment', 'sports_field'];

// Trả { res: Map(bi → {rays, sup, open, other, panos:Set, views:Set}), veto(r) } — res chỉ có nhà bị ít nhất 1 tia ĐẾM chạm.
// Tia đếm: footprint trong `cand`, 2 ≤ t ≤ maxT. Tia ĐƯỢC ẢNH ỦNG HỘ nếu có quan sát nhà phủ x với độ sâu hợp tia (sup);
// ngược lại nếu có dòng đất mở phủ x và hợp độ sâu → open; còn lại → other. Veto: không tia nào ủng hộ + đất mở ở ≥ minPanos
// pano + ≥ minOpen tia mở + tỉ lệ mở ≥ frac.
export function photoVetoReal(polys, cand, FP, opts = {}) {
  if (!FP || FP.v < 2) return null;
  const maxT = opts.maxT ?? 32, minPanos = opts.minPanos ?? 2, minOpen = opts.minOpen ?? 4, frac = opts.frac ?? 0.6;
  const caster = makeCaster(polys);
  const CC = Object.fromEntries((FP.cols || FP_COLS).map((k, i) => [k, i]));
  const OC = Object.fromEntries((FP.openCols || OPEN_COLS).map((k, i) => [k, i]));
  const T = Math.tan(((FP.halfFov || HALF_FOV_READ) * Math.PI) / 180);
  const views = new Map();
  const V = (pi, h) => { const k = pi * 1000 + h; let v = views.get(k); if (!v) views.set(k, (v = { pi, h, obs: [], open: [] })); return v; };
  for (const o of FP.obs || []) {
    if (!obsV2(FP, o)) continue;
    const x0 = o[CC.x0], x1 = o[CC.x1], m = 0.12 * (x1 - x0);
    V(o[CC.pano], o[CC.heading]).obs.push([x0 + m, x1 - m, o[CC.depth]]);
  }
  for (const g of FP.open || []) {
    // view TỒN TẠI với MỌI dòng open (kể cả tường/rào/cổng) — chỉ dòng đất mở mới vào danh sách đất mở
    const v = V(g[OC.pano], g[OC.heading]);
    const kind = (FP.enums && FP.enums.openKind ? FP.enums.openKind[g[OC.kind]] : undefined) ?? OPEN_KINDS[g[OC.kind]];
    if (!REAL_OPEN_KINDS.includes(kind)) continue;
    const x0 = g[OC.x0], x1 = g[OC.x1], m = 0.1 * (x1 - x0);
    v.open.push([x0 + m, x1 - m, g[OC.depth]]);
  }
  // độ sâu hợp tia t (cửa sổ v2 của mapFacadeFP, như photoContra)
  const depthOK = (d, t) => (d === 0 ? t <= 32 : d === 1 ? t >= 9 && t <= 72 : d === 2 ? t >= 16 : true);
  const out = new Map(); const skips = new Map();
  for (const v of views.values()) {
    const P = FP.panos[v.pi], px = P[1], pz = P[2];
    let skip = skips.get(v.pi); if (!skip) skips.set(v.pi, (skip = caster.containing(px, pz)));
    for (let k = 0; k < 48; k++) {
      const x = 0.03 + (0.94 * k) / 47;
      const a = ((v.h + (Math.atan((x - 0.5) * 2 * T) * 180) / Math.PI) * Math.PI) / 180;
      const hit = caster.cast(px, pz, Math.sin(a), -Math.cos(a), skip, 45);
      if (!hit || hit.t < 2 || hit.t > maxT || !cand.has(hit.bi)) continue;
      const t = hit.t;
      let r = out.get(hit.bi); if (!r) out.set(hit.bi, (r = { rays: 0, sup: 0, open: 0, other: 0, panos: new Set(), views: new Set() }));
      r.rays++;
      if (v.obs.some((o) => x >= o[0] && x <= o[1] && depthOK(o[2], t))) { r.sup++; continue; }
      if (v.open.some((o) => x >= o[0] && x <= o[1] && (o[2] < 0 || o[2] === 0 || (o[2] === 1 && t >= 9) || (o[2] === 2 && t >= 16)))) {
        r.open++; r.panos.add(v.pi); r.views.add(v.pi * 1000 + v.h); continue;
      }
      r.other++;
    }
  }
  const veto = (r) => r.sup === 0 && r.panos.size >= minPanos && r.open >= minOpen && r.open / r.rays >= frac;
  return { res: out, veto };
}

// ---------------- ÁNH XẠ quan sát → footprint ----------------
// polys: mảng đa giác [[x,z],...] (chỉ số = chỉ số nhà). Trả { fp: Map(bi → bản ghi gộp), stats, hits: [...] }.
export function mapFacadeFP(polys, FP, opts = {}) {
  const maxD = opts.maxD ?? 90, CELL = 6;
  // lưới cạnh
  const grid = new Map(); const key = (i, j) => (i + 4096) * 8192 + (j + 4096);
  const E = [];   // [ax, az, bx, bz, bi]
  const bbs = [];
  polys.forEach((P, bi) => {
    if (!P || P.length < 3) { bbs.push(null); return; }
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length];
      x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]);
      const ei = E.length; E.push([a[0], a[1], b[0], b[1], bi]);
      for (let i = Math.floor(Math.min(a[0], b[0]) / CELL); i <= Math.floor(Math.max(a[0], b[0]) / CELL); i++)
        for (let j = Math.floor(Math.min(a[1], b[1]) / CELL); j <= Math.floor(Math.max(a[1], b[1]) / CELL); j++) {
          const k2 = key(i, j); let l = grid.get(k2); if (!l) grid.set(k2, (l = [])); l.push(ei);
        }
    }
    bbs.push([x0, z0, x1, z1]);
  });
  const pip = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  // nhà CHỨA điểm (x,z) — dùng lưới cạnh quanh điểm
  const containing = (x, z) => {
    const out = new Set(); const seen = new Set();
    for (let i = Math.floor(x / CELL) - 8; i <= Math.floor(x / CELL) + 8; i++) for (let j = Math.floor(z / CELL) - 8; j <= Math.floor(z / CELL) + 8; j++) {
      const l = grid.get(key(i, j)); if (!l) continue;
      for (const ei of l) { const bi = E[ei][4]; if (seen.has(bi)) continue; seen.add(bi); const bb = bbs[bi]; if (x >= bb[0] && x <= bb[2] && z >= bb[1] && z <= bb[3] && pip(polys[bi], x, z)) out.add(bi); }
    }
    return out;
  };
  // tia (ox,oz) hướng (dx,dz): DDA qua lưới, giao gần nhất → {t, bi, ei}
  const cast = (ox, oz, dx, dz, skip) => {
    let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > 1e-12 ? CELL / Math.abs(dx) : 1e30, tdz = Math.abs(dz) > 1e-12 ? CELL / Math.abs(dz) : 1e30;
    let tmx = Math.abs(dx) > 1e-12 ? ((dx > 0 ? (i + 1) * CELL - ox : ox - i * CELL) / Math.abs(dx)) : 1e30;
    let tmz = Math.abs(dz) > 1e-12 ? ((dz > 0 ? (j + 1) * CELL - oz : oz - j * CELL) / Math.abs(dz)) : 1e30;
    let best = null; const tested = new Set();
    for (let it = 0; it < 64; it++) {
      const l = grid.get(key(i, j));
      if (l) for (const ei of l) {
        if (tested.has(ei)) continue; tested.add(ei);
        const e = E[ei]; if (skip.has(e[4])) continue;
        const ex = e[2] - e[0], ez = e[3] - e[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-12) continue;
        const wx = e[0] - ox, wz = e[1] - oz;
        const t = (wx * ez - wz * ex) / den, u = (wx * dz - wz * dx) / den;
        if (t > 0.3 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, bi: e[4], ei };
      }
      const tExit = Math.min(tmx, tmz);
      if (best && best.t <= tExit) break;
      if (tExit > maxD) break;
      if (tmx < tmz) { tmx += tdx; i += si; } else { tmz += tdz; j += sj; }
    }
    return best && best.t <= maxD ? best : null;
  };
  const TAN1 = Math.tan((obsHalfFovSrc(FP, 1) * Math.PI) / 180), TAN2 = Math.tan((obsHalfFovSrc(FP, 2) * Math.PI) / 180);
  // near, mid, far, không rõ. W6-C (đề r3: near < 20 m, mid 20–60 m, far > 60 m): khoảng cách tia tâm quan sát → footprint
  // đầu tiên trên 456 view đầu (3.348 quan sát): near p05/p50/p95 = 8/14/32 m, mid 11/28/71, far 17/61/88 ⇒ cửa sổ rộng hơn W4-A
  const DEPTH_V2 = [[0, 32], [9, 72], [16, 90], [3, 70]], DEPTH_V1 = [[0, 26], [5, 52], [15, 90], [3, 60]];
  const DEPTH_W = [1, 0.6, 0.25, 0.4];
  const per = new Map();   // bi → [{o, w, d}]
  const st = { obs: 0, assigned: 0, noHit: 0, depthReject: 0, camInside: 0, perObsBuildings: 0 };
  const hits = opts.keepHits ? [] : null;
  const camSkip = new Map();
  const PIN = pinWeights(FP);
  for (let oi = 0; oi < FP.obs.length; oi++) {
    const o = FP.obs[oi]; st.obs++;
    const pano = FP.panos[o[C.pano]]; const px = pano[1], pz = pano[2];
    const pk = o[C.pano]; let skip = camSkip.get(pk); if (!skip) { skip = containing(px, pz); camSkip.set(pk, skip); if (skip.size) st.camInside++; }
    const x0 = o[C.x0], x1 = o[C.x1], span = x1 - x0;
    const v2o = obsV2(FP, o), TAN = v2o ? TAN2 : TAN1, DEPTH_OK = opts.depthOk || (v2o ? DEPTH_V2 : DEPTH_V1);
    const K = Math.max(3, Math.min(12, Math.round(span * 40)));
    const dIdx = o[C.depth] >= 0 ? o[C.depth] : 3;
    // lượt 1: cửa sổ độ sâu theo lớp near/mid/far; không tia nào lọt → lượt 2 nới (dữ liệu footprint/đăng ký lệch: nhà thật
    // đứng sau hàng cây/ki-ốt không có trong RB, hoặc camera lệch vài mét) với trọng số × 0,5
    let cnt = null, nOK = 0, relax = 1;
    for (const [dlo, dhi, rw] of [[...DEPTH_OK[dIdx], 1], [dIdx === 2 ? 10 : 0, dIdx === 0 ? 40 : 70, 0.5]]) {
      cnt = new Map(); nOK = 0; relax = rw;
      for (let k = 0; k < K; k++) {
        const x = x0 + span * (0.12 + 0.76 * (K === 1 ? 0.5 : k / (K - 1)));
        const brg = o[C.heading] + (Math.atan((x - 0.5) * 2 * TAN) * 180) / Math.PI;
        const a = (brg * Math.PI) / 180, dx = Math.sin(a), dz = -Math.cos(a);
        const h = cast(px, pz, dx, dz, skip);
        if (!h) continue;
        if (h.t < dlo || h.t > dhi) { if (rw === 1) st.depthReject++; continue; }
        nOK++;
        let c = cnt.get(h.bi); if (!c) cnt.set(h.bi, (c = { n: 0, ts: [], ei: new Set(), pts: [] }));
        c.n++; c.ts.push(h.t); c.ei.add(h.ei); c.pts.push([px + dx * h.t, pz + dz * h.t]);
      }
      if (nOK) break;
    }
    if (!nOK) { st.noHit++; continue; }
    if (relax < 1) st.relaxed = (st.relaxed || 0) + 1;
    let maxN = 0; for (const c of cnt.values()) maxN = Math.max(maxN, c.n);
    const need = Math.max(1, Math.ceil(0.2 * K));
    let any = false;
    for (const [bi, c] of [...cnt.entries()].sort((p, q) => p[0] - q[0])) {
      if (c.n < need && c.n < maxN) continue;
      // phủ: bề rộng chạm (2 điểm chạm xa nhất + 1 khoảng tia) / cạnh chạm dài nhất
      let wHit = 0; for (const p of c.pts) for (const q of c.pts) wHit = Math.max(wHit, Math.hypot(p[0] - q[0], p[1] - q[1]));
      const dMed = c.ts.slice().sort((p, q) => p - q)[c.ts.length >> 1];
      wHit += (span * 2 * TAN * dMed) / K;   // ~ khoảng giữa 2 tia ở độ sâu đó (xấp xỉ)
      let eL = 0; for (const ei of c.ei) { const e = E[ei]; eL = Math.max(eL, Math.hypot(e[2] - e[0], e[3] - e[1])); }
      const cover = Math.min(1, wHit / Math.max(1, eL));
      const w = relax * DEPTH_W[dIdx] * (c.n / K) * (0.35 + 0.65 * cover) * (o[C.sure] === 0 ? 0.8 : 1) * (PIN.get(oi) || 1);
      let L = per.get(bi); if (!L) per.set(bi, (L = []));
      L.push(opts.keepPts ? { oi, w, d: dMed, cover, pts: c.pts } : { oi, w, d: dMed, cover });
      st.perObsBuildings++; any = true;
      if (hits) hits.push([oi, bi, +dMed.toFixed(1), +w.toFixed(3)]);
    }
    if (any) st.assigned++;
  }
  // ---- gộp từng nhà ----
  const vote = (L, col, filt = null) => {
    const m = new Map();
    for (const r of L) { const v = FP.obs[r.oi][col]; if (v < 0 || (filt && !filt(r))) continue; m.set(v, (m.get(v) || 0) + r.w); }
    let best = -1, bw = 0; for (const [v, w] of [...m.entries()].sort((p, q) => p[0] - q[0])) if (w > bw) { bw = w; best = v; }
    return best;
  };
  const toLin = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  const toS = (l) => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055));
  const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const SHOP_G = new Set(['shop_open', 'glass_store', 'restaurant', 'market'].map((g) => FP_ENUMS.ground.indexOf(g)));
  const fp = new Map();
  for (const bi of [...per.keys()].sort((a, b) => a - b)) {
    const L = per.get(bi).slice().sort((p, q) => q.w - p.w || p.d - q.d || p.oi - q.oi);
    const tot = L.reduce((a, r) => a + r.w, 0);
    const top = FP.obs[L[0].oi];
    // tầng: trung vị có trọng số, ưu tiên near/mid
    const flL = L.filter((r) => FP.obs[r.oi][C.floors] > 0 && FP.obs[r.oi][C.depth] !== 2);
    const flSrc = flL.length ? flL : L.filter((r) => FP.obs[r.oi][C.floors] > 0);
    let floors = -1, flAgree = 0, flNM = 0, flSure = 0;
    if (flSrc.length) {
      const arr = flSrc.map((r) => [FP.obs[r.oi][C.floors], r.w * (FP.obs[r.oi][C.sure] ? 1.5 : 1)]).sort((p, q) => p[0] - q[0]);
      const sumW = arr.reduce((a, p) => a + p[1], 0), half = sumW / 2; let acc = 0;
      for (const [f, w] of arr) { acc += w; if (acc >= half) { floors = f; break; } }
      // W4-A r2 (phản biện): ĐỘ ĐỒNG THUẬN = phần trọng số trong ±1 tầng quanh trung vị (16 vs 1 → ~0,5: không tin);
      // flNM = số quan sát near/mid có tầng (applyFP chỉ áp tầng khi đồng thuận đủ)
      for (const [f, w] of arr) if (Math.abs(f - floors) <= 1) flAgree += w;
      flAgree = sumW > 0 ? flAgree / sumW : 0;
      flNM = flSrc.filter((r) => FP.obs[r.oi][C.depth] === 0 || FP.obs[r.oi][C.depth] === 1).length;
      // W7-A (A3e): phần trọng số quan sát tầng CHẮC (floorsSure) — cổng cao ốc xa
      { let ws = 0, wa = 0; for (const r of flSrc) { wa += r.w; if (FP.obs[r.oi][C.sure] === 1) ws += r.w; } flSure = wa > 0 ? ws / wa : 0; }
    }
    // màu tường: các quan sát gần màu quan sát nặng nhất có màu
    // W4-A r2 (phản biện): bộ trích xuất đôi khi ghi MÀU BIỂN/BẠT làm màu tường (pano_193 h0: cả nhà đỏ, tường thật nhạt)
    // → bỏ quan sát có màu tường ≈ màu nền biển của CHÍNH nó (ΔRGB < 40); màu rất rực (HSV S > 0,6) trọng số × 0,3 để một
    // quan sát nhạt cùng nhà thắng làm màu tham chiếu (applyFP còn chặn S ≤ 0,45)
    let wall = -1, wallDrop = 0;
    const sat = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx > 0 ? (mx - mn) / mx : 0; };
    const wl = [];
    for (const r of L) {
      const o = FP.obs[r.oi]; if (o[C.wall] < 0) continue;
      const c = rgb(o[C.wall]);
      if (o[C.signBg] >= 0 && o[C.signPresent] !== 0) { const sb = rgb(o[C.signBg]); if (Math.hypot(c[0] - sb[0], c[1] - sb[1], c[2] - sb[2]) < 40) { wallDrop++; continue; } }
      wl.push({ r, c, w: r.w * (sat(c) > 0.6 ? 0.3 : 1) });
    }
    wl.sort((p, q) => q.w - p.w || p.r.oi - q.r.oi);
    if (wl.length) {
      const ref = wl[0].c; const acc = [0, 0, 0]; let ws = 0;
      for (const { c, w } of wl) {
        if (Math.hypot(c[0] - ref[0], c[1] - ref[1], c[2] - ref[2]) > 70) continue;
        for (let k = 0; k < 3; k++) acc[k] += toLin(c[k]) * w; ws += w;
      }
      const s = acc.map((v) => Math.max(0, Math.min(255, toS(v / ws))));
      wall = (s[0] << 16) | (s[1] << 8) | s[2];
    }
    const size = vote(L, C.size);
    let sign = null;
    if (size > 0) {
      // màu biển: ưu tiên quan sát nặng nhất có biển CÙNG cỡ đã bỏ phiếu (phản biện r1), không có thì nặng nhất có biển
      const hasS = (r) => FP.obs[r.oi][C.signPresent] === 1 && FP.obs[r.oi][C.signBg] >= 0;
      const sr = L.find((r) => hasS(r) && FP.obs[r.oi][C.size] === size) || L.find(hasS);
      if (sr) { const so = FP.obs[sr.oi]; sign = { size, bg: so[C.signBg], fg: so[C.signFg] >= 0 ? so[C.signFg] : 0xffffff, span: Math.max(1, so[C.span] > 0 ? so[C.span] : 1) }; }
    }
    const signNone = size === 0 || (vote(L, C.signPresent) === 0);
    // W6-C: ngành trệt (ghi chú) — phiếu trong các quan sát có trệt CỬA HÀNG; nhận ngành khi ≥ 25% trọng số đó (đa số ghi chú
    // không nói ngành ⇒ 0 = để citygen bốc trong bộ chung như cũ)
    let gsub = -1;
    if (C.gsub < top.length) {
      let tot = 0; const m = new Map();
      for (const r of L) { const o = FP.obs[r.oi]; if (!SHOP_G.has(o[C.ground])) continue; tot += r.w; if (o[C.gsub] > 0) m.set(o[C.gsub], (m.get(o[C.gsub]) || 0) + r.w); }
      let bw = 0; gsub = tot > 0 ? 0 : -1;
      for (const [v, w] of [...m.entries()].sort((p, q) => p[0] - q[0])) if (w > bw) { bw = w; if (w >= 0.25 * tot) gsub = v; }
    }
    fp.set(bi, {
      gsub,
      n: L.length, w: +tot.toFixed(3), cover: +Math.max(...L.map((r) => r.cover)).toFixed(2), d: +L[0].d.toFixed(1),
      floors, flAgree: +flAgree.toFixed(3), flNM, flSure: +flSure.toFixed(3), wallDrop, wall, style: vote(L, C.style), balcony: vote(L, C.balcony), windows: vote(L, C.windows), ground: vote(L, C.ground),
      sign: signNone ? { size: 0 } : sign, awning: vote(L, C.awning), roof: vote(L, C.roof), age: vote(L, C.age),
      widthM: top[C.widthM], src: FP.panos[top[C.pano]][0] + '_h' + String(top[C.heading]).padStart(3, '0'),
    });
  }
  st.buildings = fp.size;
  return { fp, stats: st, hits, per: opts.keepPts ? per : null };   // W7-A: per (bi → [{oi, w, d, cover, pts}]) khi keepPts
}

// ---------------- CLI ----------------
const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const A = process.argv.slice(2);
  if (A[0] === '--collect') {
    const hf = A.indexOf('--half-fov');
    let out = collectFP(A[1], A[2], hf > 0 ? { halfFov: +A[hf + 1] } : {});
    const mi = A.indexOf('--merge-v1'), mv = A.indexOf('--min-views');
    if (mi > 0) out = mergeV1(out, JSON.parse(fs.readFileSync(A[mi + 1], 'utf8')), mv > 0 ? +A[mv + 1] : 6);
    const f = new URL('../audit/facade_fp.json', import.meta.url);
    // 1 dòng / quan sát (diff đọc được, ~1 MB)
    const head = JSON.stringify({ ...out, panos: undefined, obs: undefined, open: undefined });
    const txt = head.slice(0, -1) + ',\n"panos":' + JSON.stringify(out.panos) + ',\n"obs":[\n' + out.obs.map((r) => JSON.stringify(r)).join(',\n') + '\n]'
      + ',\n"open":[\n' + out.open.map((r) => JSON.stringify(r)).join(',\n') + '\n]}\n';
    fs.writeFileSync(f, txt);
    console.log('ghi audit/facade_fp.json', (txt.length / 1e6).toFixed(2) + ' MB', JSON.stringify(out.stats));
  } else {
    const { RB_B64 } = await import('../js/buildings_real.js');
    const { decodeRB, EDGE, FLAG } = await import('../js/buildings_data.js');
    const D = decodeRB(RB_B64);
    const FP = loadFacadeFP(); if (!FP) { console.error('thiếu audit/facade_fp.json — chạy --collect trước'); process.exit(1); }
    const polys = []; for (let b = 0; b < D.nB; b++) { const P = []; for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) P.push([D.x[v], D.z[v]]); polys.push(P); }
    const t0 = Date.now();
    const R = mapFacadeFP(polys, FP, { keepHits: A.includes('--dump') });
    console.log('ánh xạ', Date.now() - t0, 'ms', JSON.stringify(R.stats));
    // độ phủ: nhà có cạnh FRONT mà trung điểm cạnh cách camera pano ≤ 40 m
    const pg = new Map(); const PG = 40;
    for (const p of FP.panos) { const k = Math.floor(p[1] / PG) * 65536 + Math.floor(p[2] / PG); let l = pg.get(k); if (!l) pg.set(k, (l = [])); l.push(p); }
    const nearPano = (x, z, r) => { for (let i = Math.floor(x / PG) - 1; i <= Math.floor(x / PG) + 1; i++) for (let j = Math.floor(z / PG) - 1; j <= Math.floor(z / PG) + 1; j++) { const l = pg.get(i * 65536 + j); if (l) for (const p of l) if (Math.hypot(p[1] - x, p[2] - z) <= r) return true; } return false; };
    let nF = 0, nFp = 0, nF20 = 0, nFp20 = 0; const bySrc = {};
    for (let b = 0; b < D.nB; b++) {
      let hit = false, hit20 = false;
      for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) {
        if (D.edge[v] !== EDGE.FRONT) continue;
        const w = v + 1 < D.vStart[b + 1] ? v + 1 : D.vStart[b];
        const mx = (D.x[v] + D.x[w]) / 2, mz = (D.z[v] + D.z[w]) / 2;
        if (nearPano(mx, mz, 40)) hit = true; if (nearPano(mx, mz, 20)) hit20 = true;
      }
      const has = D.fpE ? D.fpE[b] >= 0 : R.fp.has(b);   // file đã có mục RBF1 → độ phủ THẬT (sau ngưỡng trọng số)
      if (hit) { nF++; if (has) nFp++; const k = D.flags[b] & FLAG.SYNTH ? 'synth' : 'real'; bySrc[k] = bySrc[k] || [0, 0]; bySrc[k][0]++; if (has) bySrc[k][1]++; }
      if (hit20) { nF20++; if (has) nFp20++; }
    }
    console.log((D.fpE ? '[RBF1 trong file] ' : '[ánh xạ thô] ') + `độ phủ: nhà mặt phố ≤ 40 m quanh pano ${nFp}/${nF} = ${(100 * nFp / nF).toFixed(1)}% · ≤ 20 m ${nFp20}/${nF20} = ${(100 * nFp20 / nF20).toFixed(1)}%`, JSON.stringify(bySrc));
    const dist = (k, list) => { const m = {}; for (const r of R.fp.values()) { const v = k === 'size' ? (r.sign ? r.sign.size : -1) : r[k]; const n = v < 0 ? '?' : list ? list[v] : v; m[n] = (m[n] || 0) + 1; } return m; };
    for (const k of ['style', 'ground', 'balcony', 'windows', 'awning', 'age']) console.log(k, JSON.stringify(dist(k, FP_ENUMS[k])));
    console.log('size', JSON.stringify(dist('size', FP_ENUMS.size)), 'floors', JSON.stringify(dist('floors')));
    const di = A.indexOf('--dump');
    if (di >= 0) fs.writeFileSync(A[di + 1], JSON.stringify({ fp: [...R.fp.entries()], hits: R.hits }));
  }
}
