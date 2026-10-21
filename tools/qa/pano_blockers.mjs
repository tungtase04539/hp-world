// tools/qa/pano_blockers.mjs — VẬT CHẮN GẦN TRƯỚC CAMERA PANO (Đợt 6, BLOCKER PROBE).
// Mở game MỘT lần (giữ trang ngay trước world.freezeStatic như tools/qa/clearance.mjs — xem tools/qa/pano_blockers_page.js),
// với mỗi điểm pano × mỗi hướng (views_all.json: X,Z = pano_index, h = la bàn) bắn tia từ mắt 2,2 m quét ±20° quanh hướng
// nhìn (bước 2°, ngẩng −3/0/4/10°), lấy vật chạm gần nhất trong 25 m: loại (fab#<footprint RB01> + cờ SYNTH/OSM/GOOGLE/MS/
// PANO/BIG/LOT/EDIT, cellKept, prop, tree = thân, lm:<địa danh> = đa giác OSM đùn, obj = mesh khác), khoảng cách, tỉ lệ tia bị
// chắn trong 8 m / 25 m. Rồi GHÉP với dữ liệu đọc ảnh thật (audit/pano_read_v1/<view>.json — giữa khung ảnh có nhà/tường
// "near" không?) và gợi ý từ phán quyết DeepSeek nền (pano_full/ds/<view>.json): cờ = game có vật chắn < 8 m nhưng ảnh thật thông.
// Bắn tia là việc CPU (không vẽ khung nào) nhưng vẫn mở Chrome GPU theo quy ước §8 → xin khoá GPU (HPW_GPU=dgpu|igpu);
// --part i/n chia vị trí cho 2 tiến trình (mỗi GPU một khoá), --merge gộp các phần.
// usage: python -m http.server <port>   (ở gốc worktree)
//   HPW_GPU=dgpu node tools/qa/pano_blockers.mjs --port 8431 [--views <views_all.json>] [--out audit/pano_read_v1/blockers.json]
//        [--part 1/2 --raw <phần.json>] [--merge a.json,b.json] [--read audit/pano_read_v1] [--ds <pano_full/ds>] [--near 8]
import { PW_URL } from './pw.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const A = process.argv.slice(2);
const arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '../..');
const WORK = 'C:/Users/Admin/hp-world-work';
const PORT = arg('port', '8431'), HOST = arg('host', '127.0.0.1');
const VIEWS = arg('views', `${WORK}/pano_full/views_all.json`);
const OUT = arg('out', path.join(ROOT, 'audit/pano_read_v1/blockers.json'));
const READ = arg('read', path.join(ROOT, 'audit/pano_read_v1'));
const DSDIR = arg('ds', `${WORK}/pano_full/ds`);
const NEAR = +arg('near', '8');
const CFG = { r: 25, eye: 2.2, half: 20, step: 2, elev: [-3, 0, 4, 10], near: NEAR, lmH: 30, lmSkip: ['square'] };

// ---------- 1. bắn tia trong game (hoặc gộp kết quả các phần) ----------
let raw;
if (arg('merge', '')) {
  const parts = arg('merge').split(',').map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  // nhận cả blockers.json đã ghép (ghép lại với dữ liệu ảnh mới mà KHÔNG bắn tia lại): chỉ giữ trường thô
  const RAWK = ['cams', 'views', 'tris', 'meshes', 'trees', 'lmTris', 'objs', 'rays', 'collectS', 'rayS'];
  const rawStats = (s) => Object.fromEntries(RAWK.filter((k) => s && k in s).map((k) => [k, s[k]]));
  const strip = (v) => { const { blocked, photo, ds, ...r } = v; return r; };
  raw = { views: parts.flatMap((p) => p.views.map(strip)), stats: parts.length === 1 ? rawStats(parts[0].stats) : parts.map((p) => rawStats(p.stats)),
    gpu: parts.length === 1 ? parts[0].gpu : parts.map((p) => p.gpu), errors: parts.flatMap((p) => p.errors || (p.stats && p.stats.errors) || []),
    wallS: parts.length === 1 ? (parts[0].wallS ?? (parts[0].stats && parts[0].stats.wallS)) : undefined };
} else {
  const all = JSON.parse(fs.readFileSync(VIEWS, 'utf8')).filter((v) => v.kind === 'pano');
  const byPos = new Map();
  for (const v of all) { const k = v.pos || `${v.X},${v.Z}`; let p = byPos.get(k); if (!p) byPos.set(k, (p = { pos: k, x: v.X, z: v.Z, heads: [] })); p.heads.push(v.h); }
  let pos = [...byPos.values()];
  const part = arg('part', '');
  if (part) { const [i, n] = part.split('/').map(Number); pos = pos.filter((_, k) => k % n === i - 1); }
  const { chromium } = await import(PW_URL);
  const { acquireGpu, gpuChromeArgs, GPU_SLOT } = await import('./gpulock.mjs');
  const release = await acquireGpu('pano_blockers ' + (part || 'all'));
  const br = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs(),
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  const t0 = Date.now();
  try {
    const pg = await br.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    pg.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); console.error('STACK', String(e.stack).slice(0, 800)); });
    pg.on('console', (m) => { const t = m.text(); if (m.type() === 'error') errors.push('console: ' + t.slice(0, 300)); if (/^\[blk\]/.test(t)) console.error(t.slice(0, 400)); });
    await pg.route('**/js/main.js', async (route) => {
      const r = await route.fetch(); let body = await r.text();
      const needle = 'world.freezeStatic(renderer.shadowMap.enabled);';
      if (!body.includes(needle)) throw new Error('pano_blockers: không tìm thấy lời gọi freezeStatic trong main.js');
      body = body.replace(needle, 'if (window.__hpPreFreeze) await window.__hpPreFreeze(scene, world);\n' + needle);
      await route.fulfill({ response: r, body, headers: { ...r.headers(), 'content-type': 'application/javascript', 'cache-control': 'no-store' } });
    });
    const pageJs = fs.readFileSync(path.join(here, 'pano_blockers_page.js'), 'utf8');
    await pg.addInitScript({ content: 'window.__blkCfg = ' + JSON.stringify({ ...CFG, pos }) + ';\n' + pageJs });
    await pg.goto(`http://${HOST}:${PORT}/index.html?quality=full&qa=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const gpu = await pg.evaluate(() => { try { const c = document.createElement('canvas').getContext('webgl2'); const e = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (e) { return null; } }).catch(() => null);
    for (let i = 0; i < 1800 && !raw; i++) {
      await pg.waitForTimeout(1000);
      const r = await pg.evaluate(() => window.__blkResult || null).catch(() => null);
      if (r) raw = { ...r, gpu: { slot: GPU_SLOT(), renderer: gpu }, errors, wallS: +((Date.now() - t0) / 1000).toFixed(1) };
      if (errors.some((e) => /pageerror/.test(e))) { console.error('pano_blockers: lỗi trang', errors.slice(0, 5)); break; }
    }
  } finally { await br.close().catch(() => {}); release(); }
  if (!raw) { console.error('pano_blockers: không có kết quả'); process.exit(1); }
  if (part) { fs.writeFileSync(arg('raw', `pano_blockers_part${part.replace('/', 'of')}.json`), JSON.stringify(raw)); console.log(JSON.stringify(raw.stats)); process.exit(0); }
}

// ---------- 2. ghép với ảnh thật ----------
// Khung ảnh game FOV ngang 98,8° (x 0..1, pano_read_v1) → dải giữa ±20° = 0,5 ± tan20°/tan49,4°/2
const HALF_X = Math.tan(20 * Math.PI / 180) / Math.tan(49.4 * Math.PI / 180) / 2;
const BX0 = 0.5 - HALF_X, BX1 = 0.5 + HALF_X;
const CLOSED_GROUND = new Set(['wall_masonry', 'fence_iron', 'hoarding_tin', 'gate']);
const cover = (items) => {   // phần dải giữa bị phủ bởi các đoạn [x0,x1]
  const seg = items.map((b) => [Math.max(BX0, +b.x0), Math.min(BX1, +b.x1)]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  let s = 0, cur = -1;
  for (const [a, b] of seg) { const lo = Math.max(a, cur); if (b > lo) s += b - lo; cur = Math.max(cur, b); }
  return s / (BX1 - BX0);
};
function photo(id) {
  const f = path.join(READ, id + '.json');
  if (!fs.existsSync(f)) return null;
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (d.usable === false) return { usable: false, reason: d.unusableReason || '' };
  const bNear = (d.buildings || []).filter((b) => b.depth === 'near');
  const gNear = (d.openGround || []).filter((g) => g.depth === 'near' && CLOSED_GROUND.has(g.kind));
  const nearCover = cover([...bNear, ...gNear]);
  const sc = d.scene || {};
  return { usable: true, scene: sc.type, viewContent: sc.viewContent, roadWidth: sc.roadWidth, onPublicRoad: sc.onPublicRoad,
    nearCover: +nearCover.toFixed(2), midCover: +cover((d.buildings || []).filter((b) => b.depth === 'mid')).toFixed(2),
    open: nearCover < 0.3 && sc.roadWidth !== 'none' };
}
// gợi ý từ phán quyết DS nền: lỗi vùng giữa nói GAME bị chắn/sát tường còn REAL thông
const RX_GAME_BLOCK = /GAME[^.;]*\b(blocked|block(s|ing)? (the )?(view|vista|street|road)|obstruct|fills? (the |about )?(whole |entire |half |centre |center )?(of the )?(frame|view|centre|center)|close[- ]up|occlud|camera (sits|stands|is) (right |directly |almost |much closer |far right )?(against|under|inside|in a narrow|a few met|close|next to|to and)|camera (sits|stands) much closer)/i;
const RX_REAL_OPEN = /REAL[^.;]*\b(open|road|street|vista|junction|intersection|square|plaza|lane|avenue|river|park)/i;
function dsHint(id) {
  const f = path.join(DSDIR, id + '.json');
  if (!fs.existsSync(f)) return null;
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  const hits = (d.issues || []).filter((i) => /centre|center|whole/i.test(i.where || '') && RX_GAME_BLOCK.test(i.what || '') && RX_REAL_OPEN.test(i.what || ''));
  return { matchPct: d.matchPct, layout: d.components && d.components.layout, hint: hits.length > 0, what: hits.length ? hits[0].what.slice(0, 260) : undefined };
}

const views = raw.views.sort((a, b) => (a.id < b.id ? -1 : 1));
const flagged = [], dsFlagged = [];
const byKind = {}, byFlag = {};
let nBlock = 0, nPhoto = 0, nPhotoOpen = 0;
for (const v of views) {
  v.blocked = !!(v.near && v.near.d < NEAR && v.f8h >= 0.25);
  const p = photo(v.id); if (p) { v.photo = p; nPhoto++; if (p.open) nPhotoOpen++; }
  const h = dsHint(v.id); if (h) v.ds = h;
  if (v.blocked) {
    nBlock++;
    const k = v.near.kind; byKind[k] = (byKind[k] || 0) + 1;
    const fl = v.near.flags || v.near.fpAtFlags || '(none)'; byFlag[fl] = (byFlag[fl] || 0) + 1;
    const row = { id: v.id, d: v.near.d, kind: v.near.kind, name: v.near.name, b: v.near.b >= 0 ? v.near.b : v.near.fpAt, flags: v.near.flags || v.near.fpAtFlags, f8h: v.f8h, f8: v.f8, x: v.x, z: v.z, matchPct: h && h.matchPct };
    if (p && p.usable && p.open) flagged.push({ ...row, photo: p });
    if (h && h.hint) dsFlagged.push({ ...row, dsWhat: h.what });
  }
}
const res = {
  v: 1,
  note: 'Đợt 6 BLOCKER PROBE (tools/qa/pano_blockers.mjs): tia từ mắt 2,2 m tại pano_index × 8 hướng, quét ±20° (bước 2°, ngẩng −3/0/4/10°), vật gần nhất trong 25 m. blocked = vật gần nhất < ' + NEAR + ' m và ≥ 25 % tia ngang chạm trong ' + NEAR + ' m. flagged = blocked + ảnh thật (pano_read_v1) thông ở dải giữa (nhà/tường "near" phủ < 30 %, có đường). dsFlagged = blocked + phán quyết DS nền nói vùng giữa GAME bị chắn còn REAL thông (gợi ý chữ, chưa kiểm). Cây = chỉ thân (không tán); địa danh = đa giác OSM đùn 30 m (GLB nạp sau freeze).',
  cfg: CFG, gpu: raw.gpu, stats: { ...(raw.stats || {}), views: views.length, blocked: nBlock, blockedByKind: byKind, blockedByFlags: byFlag, photoJoined: nPhoto, photoOpen: nPhotoOpen, flagged: flagged.length, dsFlagged: dsFlagged.length, wallS: raw.wallS, errors: (raw.errors || []).slice(0, 10) },
  flagged, dsFlagged,
  views: views.map((v) => ({ id: v.id, x: v.x, z: v.z, gh: v.gh, near: v.near, f8: v.f8, f25: v.f25, f8h: v.f8h, f25h: v.f25h, med: v.med, top8: v.top8, kinds8: v.kinds8, blocked: v.blocked, photo: v.photo, ds: v.ds ? { matchPct: v.ds.matchPct, layout: v.ds.layout, hint: v.ds.hint } : undefined })),
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(res));
console.log(JSON.stringify({ out: OUT, stats: res.stats, flagged: flagged.map((f) => `${f.id} ${f.kind} ${f.name} ${f.d}m`), dsFlagged: dsFlagged.length }, null, 1));
