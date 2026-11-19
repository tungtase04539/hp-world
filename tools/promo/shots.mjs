// tools/promo/shots.mjs — LƯỢC ĐỒ + KẾ HOẠCH cho danh sách cảnh trailer (PROMO1). Thuần Node, không trình duyệt:
// kiểm shots.json (id, thời lượng, toạ độ trong vùng chơi theo KNOWLEDGE §3 / js/build_radius.js), dựng URL vào game,
// kế hoạch khung hình (bản nháp 3 s), kích thước viewport/canvas, khoá cấu hình để chạy tiếp (resume).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { validateCameraSpec, specPoints, makeRail, EASE } from './camera.mjs';

export const BUILD_RADIUS = 1600;                 // js/build_radius.js BUILD_RADIUS_FULL
export const PLAY_RADIUS = BUILD_RADIUS - 12;     // js/main.js:203
export const WORLD = Object.freeze({ minX: -6900, maxX: 48000, minZ: -6800, maxZ: 24800 });   // js/mapdata.js WORLD
export const SHOT_COUNT = Object.freeze([24, 32]);
export const SHOT_SECONDS = Object.freeze([3, 7]);
export const DRAFT_SECONDS = 3;
// phải KHỚP danh sách ACTIONS của tools/promo/runtime.mjs (tests/promo1_runtime.test.mjs so 2 danh sách)
export const ACTIONS = Object.freeze(['wait', 'teleport', 'time', 'outfit', 'input', 'key', 'click', 'traffic', 'mountMoto', 'placeCard', 'placeCardClose',
  'phone', 'phoneClose', 'interact', 'chessSit', 'chessPlay', 'landmarkProbe', 'kite', 'nqReady', 'nqEnter', 'nqLeave', 'nqAct', 'nqWalkTo', 'nqYardAct', 'nqDrum', 'crowd', 'crowdEmote']);
export const DEPS = Object.freeze(['solo', 'server', 'bots', 'crowd-local', 'nq-flags', 'nq-interior', 'activity', 'ui', 'vehicle', 'night']);
// tham số URL được phép đặt riêng cho từng cảnh (đều là cờ QA sẵn có của game)
export const FLAGS = Object.freeze(['nq2011', 'nq2011date', 'nq2011ceremony', 'nq2011sync', 'schools2011', 'cityx', 'lang', 'npc4', 'labels', 'gearstall', 'dynres']);
// điều kiện về BẢN DỰNG (không phải móc QA): cảnh chỉ đúng khi bản dựng có nội dung này
export const NEEDS = Object.freeze(['tribute-dressing']);   // trang trí tri ân 20/11 "Chàm phượng" (phông sân khấu + băng rôn/phướn cổng)
const SUBJECTS = ['stand', 'walk', 'run', 'moto'];
const isXZ = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const inWorld = (x, z) => x > WORLD.minX && x < WORLD.maxX && z > WORLD.minZ && z < WORLD.maxZ;
const rOf = (x, z) => Math.hypot(x, z);
export const subjectSpeed = (sub) => sub.speed ?? (sub.kind === 'moto' ? 9 : sub.kind === 'run' ? 7 : 3);

export function validateShot(shot, { full = true, film = false } = {}) {
  const SEC = film ? [1, 12] : SHOT_SECONDS;
  const e = [], bad = (m) => e.push(`${(shot && shot.id) || '?'}: ${m}`);
  if (!shot || typeof shot !== 'object') return ['cảnh không phải object'];
  if (!(film ? /^[fp]\d\d[a-c]?_[a-z0-9_]{2,40}$/ : /^s\d\d_[a-z0-9_]{2,40}$/).test(shot.id || '')) bad('id phải dạng sNN_ten_khong_dau');
  for (const k of ['title', 'titleEn', 'place', 'feel', 'move']) if (typeof shot[k] !== 'string' || !shot[k].trim()) bad(`thiếu ${k}`);
  if (!(Number.isFinite(shot.duration) && shot.duration >= SEC[0] && shot.duration <= SEC[1])) bad(`duration phải trong ${SEC[0]}–${SEC[1]} s`);
  const times = Array.isArray(shot.time) ? shot.time : [shot.time];
  if (!(times.length >= 1 && times.length <= 2 && times.every((h) => Number.isFinite(h) && h >= 0 && h < 24))) bad('time: giờ 0–24 hoặc [từ, đến]');
  // timeRel: giờ so với lúc chạng vạng của game (night = 0,5), âm = trước; có thì runtime dùng nó thay cho time (time vẫn ghi giờ danh nghĩa)
  if (shot.timeRel !== undefined) { const r = Array.isArray(shot.timeRel) ? shot.timeRel : [shot.timeRel]; if (!(r.length >= 1 && r.length <= 2 && r.every((h) => Number.isFinite(h) && h >= -12 && h <= 8))) bad('timeRel: giờ so với chạng vạng (−12…8) hoặc [từ, đến]'); }
  if (shot.timeEase !== undefined && !EASE[shot.timeEase]) bad('timeEase không hợp lệ');
  if (shot.expect !== undefined) { const n = shot.expect && shot.expect.night; if (!Array.isArray(n) || n.length !== 2 || n.some((p) => !Array.isArray(p) || p.length !== 2 || !(p[0] >= 0 && p[1] <= 1 && p[0] <= p[1]))) bad('expect.night: [[min, max] đầu cảnh, [min, max] cuối cảnh] trong 0–1'); }
  if (shot.light !== undefined && (!shot.light || typeof shot.light !== 'object')) bad('light: object mô tả đèn bật/tắt');
  if (shot.weather !== 'clear') bad('weather phải là "clear" (chủ dự án tắt thời tiết 18/11)');
  if (![1, 2, 3].includes(shot.tier)) bad('tier phải là 1, 2 hoặc 3');
  if (!['canvas', 'page'].includes(shot.capture)) bad('capture phải là "canvas" hoặc "page"');
  if (shot.capture === 'canvas' && shot.hud === true) bad('hud:true cần capture:"page" (canvas không chứa HUD DOM)');
  for (const m of validateCameraSpec(shot.camera)) bad(m);
  const cam = shot.camera || {};
  for (const p of specPoints(cam)) {
    if (!inWorld(p.x, p.z)) bad(`điểm ${p.role} (${p.x}, ${p.z}) ngoài WORLD`);
    else if (p.role === 'camera' && rOf(p.x, p.z) > BUILD_RADIUS) bad(`điểm máy (${p.x}, ${p.z}) ngoài bán kính dựng ${BUILD_RADIUS} m`);
    else if (p.role === 'look' && rOf(p.x, p.z) > PLAY_RADIUS) bad(`điểm nhìn (${p.x}, ${p.z}) ngoài vùng chơi ${PLAY_RADIUS} m`);
  }
  const sub = shot.subject;
  if (sub !== undefined) {
    if (!sub || !SUBJECTS.includes(sub.kind)) bad('subject.kind phải là stand|walk|run|moto');
    else if (sub.kind === 'stand') { if (!isXZ(sub.at)) bad('subject.at: cần [x, z]'); }
    else if (!Array.isArray(sub.rail) || sub.rail.length < 2 || !sub.rail.every(isXZ)) bad('subject.rail: cần ≥ 2 điểm [x, z]');
    else {
      const speed = subjectSpeed(sub), max = sub.kind === 'moto' ? 11.11 : sub.kind === 'run' ? 7 : 3;
      if (!(speed > 0 && speed <= max)) bad(`subject.speed phải trong (0, ${max}] m/s`);
      const rail = makeRail(sub.rail, { speed, start: sub.start ?? 0 });
      if (rail.length + 1e-6 < (sub.start ?? 0) + speed * shot.duration) bad(`ray dài ${rail.length.toFixed(1)} m < quãng cần ${((sub.start ?? 0) + speed * shot.duration).toFixed(1)} m`);
    }
    for (const p of [...((sub && sub.rail) || []), ...(sub && sub.at ? [sub.at] : [])]) if (isXZ(p) && rOf(p[0], p[1]) > PLAY_RADIUS - 2) bad(`chủ thể (${p}) ngoài vùng chơi`);
  }
  if (!sub) {
    if (!isXZ(shot.anchor)) bad('cảnh không có subject cần anchor [x, z] (điểm neo người chơi ẩn: tâm cull/NPC/giao thông)');
    else if (rOf(shot.anchor[0], shot.anchor[1]) > PLAY_RADIUS - 2) bad('anchor ngoài vùng chơi');
    if (cam.move === 'follow' || cam.move === 'game' || cam.look === 'subject' || (cam.look && cam.look.subject)) bad('camera follow/game/look subject cần subject');
  }
  const acts = (list, name, timed) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) { bad(`${name} phải là mảng`); return; }
    for (const a of list) {
      if (!a || !ACTIONS.includes(a.do)) { bad(`${name}: hành động không biết "${a && a.do}"`); continue; }
      if (timed && !(Number.isFinite(a.t) && a.t >= 0 && a.t <= shot.duration)) bad(`${name}.${a.do}: t (giây) phải trong 0–duration`);
      if (a.at !== undefined && !isXZ(a.at)) bad(`${name}.${a.do}: at cần [x, z]`);
      if (isXZ(a.at) && rOf(a.at[0], a.at[1]) > PLAY_RADIUS - 2) bad(`${name}.${a.do}: at ngoài vùng chơi`);
    }
  };
  acts(shot.setup, 'setup', false); acts(shot.events, 'events', true);
  if (shot.crowd !== undefined) {
    const c = shot.crowd;
    if (!c || !['grid', 'scatter'].includes(c.formation)) bad('crowd.formation phải là grid|scatter');
    else if (c.formation === 'scatter' && !(c.count >= 1 && c.count <= 90)) bad('crowd.count 1–90 (trần vẽ 96 avatar ở TIER ≥ 2)');
    else if (c.formation === 'grid' && !(c.rows * c.cols >= 1 && c.rows * c.cols <= 90)) bad('crowd rows×cols 1–90');
    if (c && c.names !== undefined && c.names !== true && c.names !== false) bad('crowd.names chỉ true/false (tên chung "Bạn NN", không bao giờ tên người thật)');
    if (c && c.roster !== undefined && (typeof c.roster !== 'string' || !/^[a-z0-9_]+$/.test(c.roster))) bad('crowd.roster: tên danh sách trong film.rosters');
    if (c && c.walkers !== undefined && (!Array.isArray(c.walkers) || c.walkers.length > 12 || c.walkers.some((k) => !isXZ(k.from) || !isXZ(k.to) || !(k.speed > 0 && k.speed <= 3)))) bad('crowd.walkers: ≤ 12 mục {from:[x,z], to:[x,z], speed ≤ 3}');
  }
  if (shot.flags !== undefined) for (const k of Object.keys(shot.flags)) if (!FLAGS.includes(k)) bad(`flags.${k} không nằm trong danh sách cho phép`);
  if (!Array.isArray(shot.deps) || !shot.deps.length || shot.deps.some((d) => !DEPS.includes(d))) bad(`deps: mảng con của ${DEPS.join('|')}`);
  else if (shot.deps.some((d) => d !== 'solo') && (typeof shot.fallback !== 'string' || !shot.fallback.trim())) bad('có phụ thuộc ngoài "solo" thì phải ghi fallback');
  const v = shot.vertical;
  if (!v || !['reframe', 'native'].includes(v.mode)) bad('vertical.mode phải là reframe|native');
  else if (v.mode === 'reframe' && !(Number.isFinite(v.x) && v.x >= 0 && v.x <= 1)) bad('vertical.x (tâm khung cắt 0–1) cần cho reframe');
  if (shot.needs !== undefined && (!Array.isArray(shot.needs) || !shot.needs.length || shot.needs.some((n) => !NEEDS.includes(n)))) bad(`needs: mảng con của ${NEEDS.join('|')}`);
  if (shot.crowd && shot.crowd.lift !== undefined && !(shot.crowd.lift >= 0 && shot.crowd.lift <= 3)) bad('crowd.lift 0–3 m');
  if (shot.warm !== undefined && !(shot.warm >= 0 && shot.warm <= 10)) bad('warm 0–10 s');
  if (shot.clearance !== undefined && (!shot.clearance || !Array.isArray(shot.clearance.skip) || (shot.clearance.staticSkip !== undefined && !Array.isArray(shot.clearance.staticSkip)) || typeof shot.clearance.why !== 'string' || !shot.clearance.why.trim())) bad('clearance: {skip:[…], staticSkip?:[…], why:"…"}');
  if (full && typeof shot.notes !== 'string') bad('thiếu notes');
  return e;
}

export function validateShotList(doc) {
  const errors = [];
  if (!doc || !Array.isArray(doc.shots)) return { ok: false, errors: ['shots.json: thiếu mảng shots'], shots: [] };
  if (doc.shots.length < SHOT_COUNT[0] || doc.shots.length > SHOT_COUNT[1]) errors.push(`cần ${SHOT_COUNT[0]}–${SHOT_COUNT[1]} cảnh, đang có ${doc.shots.length}`);
  const seen = new Set();
  for (const s of doc.shots) {
    errors.push(...validateShot(s));
    if (s && seen.has(s.id)) errors.push(`${s.id}: trùng id`);
    if (s) seen.add(s.id);
  }
  return { ok: errors.length === 0, errors, shots: doc.shots };
}
export function loadShots(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }

// ---------- kích thước ----------
export function parseSize(text) {
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(String(text || ''));
  if (!m) throw new RangeError(`--size không hợp lệ: ${text} (vd 1920x1080, 3840x2160, 1080x1920)`);
  const width = +m[1], height = +m[2];
  if (width % 2 || height % 2) throw new RangeError('rộng/cao phải chẵn (yuv420p)');
  if (width > 4096 || height > 4096 || width < 320 || height < 320) throw new RangeError('mỗi chiều trong 320–4096 px');
  return { width, height };
}
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
// Kế hoạch viewport: canvas = cỡ xuất × supersample. capture 'canvas': viewport = cỡ xuất, DPR 1, pixelRatio = supersample.
// capture 'page' (có HUD): cỡ > 2560 dùng viewport nửa cỡ + DPR 2 để HUD đúng tỉ lệ; ảnh chụp trang = cỡ xuất, không supersample.
export function outputPlan({ size, fps = 60, draft = false, supersample = 1, capture = 'canvas', dpr = 1 }) {
  let { width, height } = typeof size === 'string' ? parseSize(size) : size;
  if (draft) { width = even(width / 2); height = even(height / 2); fps = 30; supersample = 1; }
  if (![1, 2].includes(dpr) || (dpr === 2 && (width % 4 || height % 4))) throw new RangeError('dpr: 1 hoặc 2 (cỡ phải chia hết cho 4 khi dpr 2)');
  if (!(fps >= 24 && fps <= 60)) throw new RangeError('fps phải trong 24–60');
  if (![1, 1.5, 2].includes(supersample)) throw new RangeError('supersample: 1, 1.5 hoặc 2');
  if (capture === 'page') {
    const dsf = Math.max(width, height) > 2560 ? 2 : 1;
    return { width, height, fps, capture, dsf, pixelRatio: dsf, viewport: { width: width / dsf, height: height / dsf }, canvas: [width, height], supersample: 1 };
  }
  const canvas = [even(width * supersample), even(height * supersample)];
  if (Math.max(...canvas) > 8192) throw new RangeError('canvas vượt 8192 px');
  // dpr 2: viewport CSS = nửa cỡ, DPR 2 — canvas vẫn đúng cỡ xuất (điểm ảnh gốc, không phóng); để chữ/thẻ tên tính theo px CSS giữ cỡ thiết kế
  return { width, height, fps, capture, dsf: dpr, pixelRatio: dpr * supersample, viewport: { width: width / dpr, height: height / dpr }, canvas, supersample };
}

// ---------- PHIM (danh sách cảnh có khung hình chính xác) ----------
// doc.film = { fps, frames, aspects: { '3x4': '2160x2880', … }, dpr, rosters }. Mỗi cảnh: frames [đầu, cuối) trên trục phim; layout 'full'
// hoặc { group, panel } (các ô của một khung chia chạy song song, cùng khoảng khung); sizes { '<tỉ lệ>': 'RxC' } nếu khác cỡ phim.
export function validateFilm(doc) {
  const errors = [], f = doc && doc.film;
  if (!f || !Array.isArray(doc.shots)) return { ok: false, errors: ['thiếu film hoặc shots'], shots: [] };
  if (!(f.fps >= 24 && f.fps <= 60) || !Number.isInteger(f.frames) || f.frames < 1) errors.push('film.fps / film.frames không hợp lệ');
  for (const [k, v] of Object.entries(f.aspects || {})) { try { parseSize(v); } catch (e) { errors.push(`film.aspects.${k}: ${e.message}`); } }
  if (!f.aspects || !Object.keys(f.aspects).length) errors.push('film.aspects: cần ít nhất một tỉ lệ');
  const seen = new Set(), cover = new Array(f.frames).fill(0), groups = new Map();
  for (const s of doc.shots) {
    errors.push(...validateShot(s, { film: true }));
    if (seen.has(s.id)) errors.push(`${s.id}: trùng id`); seen.add(s.id);
    const fr = s.frames;
    if (!Array.isArray(fr) || fr.length !== 2 || !Number.isInteger(fr[0]) || !Number.isInteger(fr[1]) || fr[0] < 0 || fr[1] > f.frames || fr[1] <= fr[0]) { errors.push(`${s.id}: frames [đầu, cuối) không hợp lệ`); continue; }
    if (Math.abs((fr[1] - fr[0]) / f.fps - s.duration) > 1e-9) errors.push(`${s.id}: duration ${s.duration} ≠ (${fr[1]} − ${fr[0]}) / ${f.fps}`);
    for (const [k, v] of Object.entries(s.sizes || {})) { if (!f.aspects[k]) errors.push(`${s.id}: sizes.${k} không có trong film.aspects`); try { parseSize(v); } catch (e) { errors.push(`${s.id}: sizes.${k}: ${e.message}`); } }
    if (s.crowd && s.crowd.roster && !(f.rosters && Array.isArray(f.rosters[s.crowd.roster]))) errors.push(`${s.id}: không có film.rosters.${s.crowd.roster}`);
    if (s.layout === 'full') { for (let i = fr[0]; i < fr[1]; i++) cover[i]++; }
    else if (s.layout && typeof s.layout.group === 'string' && Number.isInteger(s.layout.panel)) { const g = groups.get(s.layout.group) || []; g.push(s); groups.set(s.layout.group, g); }
    else errors.push(`${s.id}: layout phải là "full" hoặc {group, panel}`);
  }
  for (const [name, g] of groups) {
    const fr = g[0].frames, panels = g.map((s) => s.layout.panel).sort();
    if (g.some((s) => s.frames[0] !== fr[0] || s.frames[1] !== fr[1])) errors.push(`nhóm ${name}: các ô phải cùng khoảng khung`);
    if (panels.some((p, i) => p !== i)) errors.push(`nhóm ${name}: panel phải là 0…${g.length - 1}`);
    for (let i = fr[0]; i < fr[1] && i < cover.length; i++) cover[i]++;
  }
  const gaps = cover.filter((c) => c === 0).length, overlaps = cover.filter((c) => c > 1).length;
  if (gaps || overlaps) errors.push(`trục phim: ${gaps} khung trống, ${overlaps} khung chồng (phải phủ kín đúng ${f.frames} khung)`);
  return { ok: errors.length === 0, errors, shots: doc.shots, groups };
}
// Cỡ quay của một cảnh phim theo tỉ lệ + cỡ master thay thế (vd lùi 2160x2880 → 1620x2160): mọi cỡ co theo cùng hệ số, làm tròn chẵn.
export function filmShotSize(doc, shot, aspect, master = null) {
  const base = parseSize(doc.film.aspects[aspect]), own = parseSize((shot.sizes && shot.sizes[aspect]) || doc.film.aspects[aspect]);
  const k = master ? parseSize(master).width / base.width : 1;
  if (k > 1 + 1e-9) throw new RangeError('không phóng to quá cỡ master của phim');
  return { width: even(own.width * k), height: even(own.height * k) };
}

// ---------- kế hoạch khung ----------
// Bản đầy đủ: quay mọi khung. Bản nháp: 3 cửa sổ 1 s (đầu / giữa / cuối) ở TỐC ĐỘ THẬT — mô phỏng vẫn chạy đủ mọi khung.
export function framePlan(duration, fps, { draft = false, maxFrames = 720 } = {}) {
  const total = Math.round(duration * fps);
  if (total > maxFrames) throw new RangeError(`${total} khung > trần ${maxFrames}`);
  let windows = [[0, total]];
  if (draft && duration > DRAFT_SECONDS) {
    const w = fps, mid = Math.round(total / 2 - w / 2);
    windows = [[0, w], [mid, mid + w], [total - w, total]];
  }
  const record = (i) => windows.some(([a, b]) => i >= a && i < b);
  return { total, windows, recorded: windows.reduce((n, [a, b]) => n + b - a, 0), record };
}

// ---------- URL + localStorage ----------
export function shotUrl(origin, shot, { build = 'dist', server = null, extra = '' } = {}) {
  const q = new URLSearchParams();
  if (shot.tier >= 3) q.set('quality', 'full'); else if (shot.tier <= 1) q.set('quality', 'lite');
  q.set('qa', '1'); q.set('qaTier', String(shot.tier)); q.set('aq', '0'); q.set('dynres', 'off');
  const h = Array.isArray(shot.time) ? shot.time[0] : shot.time;
  q.set('time', h >= 1 ? String(h) : (h / 24).toFixed(5)); q.set('weather', 'clear');   // js/daynight.js: < 1 = phần của ngày
  q.set('server', shot.deps.includes('server') && server ? server : 'off');
  if (build === 'dist') q.set('assetsrc', 'pages');
  for (const [k, v] of Object.entries(shot.flags || {})) q.set(k, String(v));
  return `${origin}/index.html?${q.toString()}${extra || ''}`;
}
export function shotStorage(shot, nowMs = 0) {
  const out = { 'hp3d.coach.enabled': 'off', 'hp3d.appearance.v1': JSON.stringify({ gender: shot.subject && shot.subject.gender === 'female' ? 'female' : 'male' }) };
  for (const [k, v] of Object.entries(shot.storage || {})) out[k] = (typeof v === 'string' ? v : JSON.stringify(v)).replaceAll('"__NOW__"', String(nowMs));
  return out;
}
export function configHash(obj) { return createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0, 16); }

// Tóm tắt 1 dòng/cảnh cho báo cáo và README.
export function summarize(shots) {
  return shots.map((s) => ({ id: s.id, title: s.title, place: s.place, time: Array.isArray(s.time) ? `${s.time[0]}→${s.time[1]}` : String(s.time), seconds: s.duration, move: s.move, deps: [...s.deps, ...(s.needs || [])].join('+') }));
}
