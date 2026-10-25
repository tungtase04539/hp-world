// EXP-FACADE: mô tả mặt tiền thủ tục cho ô chi tiết 250 m. Không phụ thuộc Three/WebGL.
// EXP-ENGINE dựng các quad bằng fabricMaterial() và MOD của facade_atlas.js.
import { buildFacadeAtlas } from './facade_atlas.js';

export const EXP_FACADE_VERSION = 1;
export const EXP_FACADE_BUDGET = Object.freeze({ 1: 180, 2: 450, 3: 900 });
const MOD = buildFacadeAtlas(8, { layoutOnly: true }).MOD;

const RECIPES = Object.freeze({
  nha_ong: { upper: ['U_SLIDE0', 'U_BALC0', 'U_BALC1', 'U_CAGE', 'U_LOG', 'U_SHUT0'], ground: ['G_HOME2', 'G_SHUT0', 'G_GATE', 'G_OPEN0'], roof: ['R_CONC', 'R_TILE', 'R_TERR'], label: null },
  chung_cu_thap: { upper: ['U_KTT0', 'U_KTT1', 'U_LOG', 'U_CAGE'], ground: ['G_CIVIC', 'G_HOME0'], roof: ['R_CONC'], label: null },
  chung_cu_cao: { upper: ['U_TOWER', 'U_CURT2', 'U_RIB', 'U_ACP'], ground: ['G_LOBBY', 'G_GLASS'], roof: ['R_CONC'], label: null },
  nha_pho_moi: { upper: ['U_ACP', 'U_SLIDE0', 'U_CURT2', 'U_BALC1'], ground: ['G_STORE0', 'G_SHOW', 'G_GLASS', 'G_SHUT1'], roof: ['R_CONC'], label: null },
  thuong_mai: { upper: ['U_ACP', 'U_CURT2', 'U_RIB'], ground: ['G_SHOW', 'G_GLASS', 'G_LOBBY'], roof: ['R_CONC'], label: 'Trung tâm thương mại' },
  cay_xang: { upper: ['U_CIVIC'], ground: ['G_GLASS', 'G_CIVIC'], roof: ['R_CONC'], label: 'Cây xăng' },
  truong_hoc: { upper: ['U_CIVIC', 'U_RIB', 'U_KTT0'], ground: ['G_CIVIC', 'G_GATE'], roof: ['R_TILE', 'R_CONC'], label: 'Trường học' },
  nha_xuong: { upper: ['U_SHED', 'U_RIB'], ground: ['G_WARE', 'G_GATE'], roof: ['R_TON', 'R_CONC'], label: 'Nhà xưởng' },
});

export const EXP_FACADE_TYPES = Object.freeze(Object.keys(RECIPES));
const ALIASES = Object.freeze({
  house: 'nha_ong', residential: 'nha_ong', terrace: 'nha_ong', apartments: 'chung_cu_thap', apartment: 'chung_cu_thap',
  tower: 'chung_cu_cao', commercial: 'thuong_mai', retail: 'thuong_mai', mall: 'thuong_mai', fuel: 'cay_xang',
  school: 'truong_hoc', industrial: 'nha_xuong', warehouse: 'nha_xuong', factory: 'nha_xuong',
  chung_cu: 'chung_cu_thap', nha_pho: 'nha_ong', trung_tam_thuong_mai: 'thuong_mai', tram_xang: 'cay_xang',
});
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const pick = (a, n) => a[n % a.length];
const WALL_TINT = Object.freeze(['#e8dfce', '#d9d5c9', '#d6decf', '#e1d6c7', '#d5dce0', '#eee2d0', '#e0ded7', '#d9e0dc', '#e5daca', '#d5d1c9', '#d7ded9', '#e2dad1', '#d8d8d2', '#e6dfd5', '#d1d9d4', '#e0d4c9']);
const point = (p) => Array.isArray(p) ? p : [p.x, p.z];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function expFacadeType(b) {
  const raw = String(b.type ?? b.kind ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[\s-]+/g, '_');
  let type = RECIPES[raw] ? raw : ALIASES[raw];
  if (!type) type = 'nha_ong';
  if (type === 'chung_cu_thap' && (Number(b.height) >= 28 || Number(b.floors) >= 9)) type = 'chung_cu_cao';
  if (type === 'nha_ong' && /nguyen_van_linh|nguyễn văn linh/i.test(String(b.zone ?? b.street ?? ''))) type = 'nha_pho_moi';
  return type;
}

function normalized(b, allowSmallEdges=false) {
  const input = b.footprint ?? b.p;
  if (!Array.isArray(input) || input.length < 3) throw new TypeError('EXP facade: footprint cần ít nhất 3 đỉnh');
  const poly = input.map(point);
  if (poly.some(p => p.length !== 2 || !p.every(Number.isFinite))) throw new TypeError('EXP facade: tọa độ không hợp lệ');
  if (dist(poly[0], poly.at(-1)) < 1e-7) poly.pop();
  if (poly.length < 3) throw new TypeError('EXP facade: footprint suy biến');
  if (poly.some((p, i) => dist(p, poly[(i + 1) % poly.length]) < (allowSmallEdges ? 1e-7 : 0.1))) throw new TypeError('EXP facade: cạnh footprint quá ngắn');
  const height = Number(b.height);
  if (!Number.isFinite(height) || height < 2 || height > 300) throw new RangeError('EXP facade: chiều cao ngoài 2..300 m');
  const area2 = poly.reduce((v, p, i) => v + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0);
  if (Math.abs(area2) < 0.01) throw new TypeError('EXP facade: diện tích suy biến');
  if (b.frontEdge != null && (!Number.isInteger(b.frontEdge) || b.frontEdge < 0 || b.frontEdge >= poly.length)) throw new RangeError('EXP facade: frontEdge ngoài footprint');
  const holes = (b.holes ?? []).map(ring => {
    if (!Array.isArray(ring) || ring.length < 3) throw new TypeError('EXP facade: lỗ footprint không hợp lệ');
    const h = ring.map(point);
    if (h.some(p => p.length !== 2 || !p.every(Number.isFinite))) throw new TypeError('EXP facade: tọa độ lỗ không hợp lệ');
    if (dist(h[0], h.at(-1)) < 1e-7) h.pop();
    if (h.length < 3) throw new TypeError('EXP facade: lỗ suy biến');
    return h;
  });
  return { poly, holes, height, area: Math.abs(area2) / 2, cx: poly.reduce((v, p) => v + p[0], 0) / poly.length, cz: poly.reduce((v, p) => v + p[1], 0) / poly.length };
}

function adjacent(a, b) {
  // Gần nhất qua đỉnh/cạnh; đủ cho dãy lô liền nhau, tránh toàn bộ ô xa can thiệp biến thể.
  if (Math.hypot(a.cx - b.cx, a.cz - b.cz) > 80) return false;
  for (const p of a.poly) for (let i = 0; i < b.poly.length; i++) {
    const q = b.poly[i], r = b.poly[(i + 1) % b.poly.length], dx = r[0] - q[0], dz = r[1] - q[1];
    const t = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(p[0] - q[0] - t * dx, p[1] - q[1] - t * dz) < 3) return true;
  }
  return false;
}

export function selectExpFacades(buildings, { tier = 2, stable = false } = {}) {
  if (!EXP_FACADE_BUDGET[tier]) throw new RangeError('EXP facade: TIER phải là 1, 2 hoặc 3');
  const entries = buildings.map((b, index) => ({ b, index, geo: normalized(b, stable), type: expFacadeType(b) }));
  entries.sort((a, b) => String(a.b.id ?? `${a.geo.cx},${a.geo.cz}`).localeCompare(String(b.b.id ?? `${b.geo.cx},${b.geo.cz}`)));
  const chosen = [];
  for (const e of entries) {
    const { b, geo, type } = e, recipe = RECIPES[type];
    const edgeLengths = geo.poly.map((p, i) => dist(p, geo.poly[(i + 1) % geo.poly.length]));
    const seed = hash(`${Math.round(geo.cx * 10)}:${Math.round(geo.cz * 10)}:${Math.round(geo.area)}:${Math.round(geo.height)}:${Math.round(Math.min(...edgeLengths) * 10)}:${type}:${b.zone ?? b.street ?? ''}`);
    let variant = seed % 8;
    const makeStyle = (n) => {
      const upper = recipe.upper[(seed + n) % recipe.upper.length];
      const ground = recipe.ground[((seed >>> 4) + n) % recipe.ground.length];
      const roof = pick(recipe.roof, (seed >>> 9) + n);
      const balcony = type === 'nha_ong' || type === 'nha_pho_moi' ? ['sắt', 'bê tông', 'lô gia', 'không'][n % 4] : 'không';
      return { type, variant: n, upper, ground, roof, label: recipe.label, balcony, wallTint: WALL_TINT[n % WALL_TINT.length] };
    };
    const signature = (s) => `${s.upper}/${s.ground}/${s.roof}/${s.balcony}/${s.wallTint}`;
    const used = new Set((stable ? [] : chosen).filter(c => c.type === type && (adjacent(geo, c.geo) || adjacent(c.geo, geo))).map(c => signature(c.definition.style)));
    for (let n = 0; n < 256 && used.has(signature(makeStyle(variant))); n++) variant++;
    if (used.has(signature(makeStyle(variant)))) throw new RangeError('EXP facade: hết biến thể cho cụm nhà kề');
    const floors = Math.max(1, Math.min(60, Number.isInteger(b.floors) && b.floors > 0 ? b.floors : Math.round(geo.height / 3.3)));
    const style = Object.freeze(makeStyle(variant));
    const { upper, ground, roof } = style;
    const budget = EXP_FACADE_BUDGET[tier], quads = [];
    // Mỗi cạnh là một quad nền; mặt phố chia thành bay/tầng trong shader atlas hiện có.
    // Chỉ sinh thêm chi tiết gần khi còn đủ tam giác; không tăng material/draw call.
    for (const [ring, points] of [geo.poly, ...geo.holes].entries()) for (let i = 0; i < points.length; i++) {
      const a = points[i], c = points[(i + 1) % points.length], length = dist(a, c);
      if (length < 1e-7) continue;
      const front = ring === 0 && (Number.isInteger(b.frontEdge) ? b.frontEdge === i : i === 0);
      quads.push({ ring, edge: i, from: a, to: c, y0: 0, y1: geo.height, bayWidth: Math.max(2, Math.min(5, length / Math.max(1, Math.round(length / 4)))), floors, ground: MOD[front ? ground : 'S_BACK'], upper: MOD[front ? upper : 'S_WIN'], front });
    }
    const roofTriangles = geo.poly.length + geo.holes.reduce((n, h) => n + h.length, 0) + geo.holes.length * 2 - 2;
    const baseTriangles = quads.length * 2 + roofTriangles;
    if (baseTriangles > budget) throw new RangeError('EXP facade: footprint vượt ngân sách tam giác');
    const detailLimit = tier === 1 ? 0 : Math.min(tier === 2 ? 8 : 24, Math.floor((budget - baseTriangles) / 12));
    const frontEdge = Number.isInteger(b.frontEdge) ? b.frontEdge : 0;
    const fa = geo.poly[frontEdge], fb = geo.poly[(frontEdge + 1) % geo.poly.length];
    const frontLength = dist(fa, fb), ux = (fb[0] - fa[0]) / frontLength, uz = (fb[1] - fa[1]) / frontLength;
    const detailKind = type === 'cay_xang' ? 'mái che bơm' : style.balcony;
    const detailCount = detailKind === 'không' || detailKind === 'lô gia' ? 0 : type === 'cay_xang' ? Math.min(detailLimit, 1) : Math.min(detailLimit, Math.max(0, floors - 1));
    const details = Array.from({ length: detailCount }, (_, i) => {
      const width = Math.min(frontLength * 0.85, type === 'cay_xang' ? 10 : 3.2);
      const start = (frontLength - width) / 2, y0 = type === 'cay_xang' ? Math.min(4, geo.height - 0.5) : Math.min(geo.height - 0.5, (i + 1) * geo.height / floors);
      return { kind: detailKind, edge: frontEdge, floor: type === 'cay_xang' ? 0 : i + 1,
        from: [fa[0] + ux * start, fa[1] + uz * start], to: [fa[0] + ux * (start + width), fa[1] + uz * (start + width)],
        y0, y1: y0 + (type === 'cay_xang' ? 0.3 : 0.12), depth: type === 'cay_xang' ? 5 : 0.6, triangles: 12 };
    });
    const triangles = baseTriangles + details.reduce((n, d) => n + d.triangles, 0);
    chosen.push({ ...e, variant, definition: { version: EXP_FACADE_VERSION, id: b.id ?? e.index, style, material: 'fabricMaterial', atlas: 'facade_atlas', footprint: geo.poly, holes: geo.holes, height: geo.height, floors, quads, roof: { module: MOD[roof], triangles: roofTriangles }, details, triangles, budget } });
  }
  return chosen.sort((a, b) => a.index - b.index).map(e => e.definition);
}
