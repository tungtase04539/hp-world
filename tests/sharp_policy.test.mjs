// GFX-P2: chính sách pixel ratio / MSAA cho điện thoại (js/sharp.js) + lưới an toàn bộ nhớ.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SHARP, SHARP_KEY, SHARP_RUN_KEY, sharpPolicy, createSharp, parseSharpParam, stepDown, readSharpState } from '../js/sharp.js';
import { createBootSession, BOOTING_KEY } from '../js/boot_session.js';

const store = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const q = s => new URLSearchParams(s);
const phone = { tier: 1, isMobile: true, isIOS: true, dpr: 3, cssW: 932, cssH: 430 };
const android = { ...phone, isIOS: false, dpr: 2.625, cssW: 915, cssH: 412 };
const OFF = { on: false, pixelRatio: 1, antialias: false };
const isOff = (p, reason) => { assert.deepEqual({ on: p.on, pixelRatio: p.pixelRatio, antialias: p.antialias }, OFF); if (reason) assert.equal(p.reason, reason); };

test('TIER 2/3 không đổi: luôn tắt, kể cả ?sharp=1, bị giết hay có trạng thái lưu', () => {
  for (const tier of [2, 3]) for (const params of [q(''), q('sharp=1'), q('sharp=1.5&sharpaa=1')]) {
    isOff(sharpPolicy({ ...phone, tier, params }), 'tier');
    const s = createSharp({ ...phone, tier, params, recovery: { killed: true }, storage: store(), session: store({ [SHARP_RUN_KEY]: '1' }) });
    isOff(s, 'tier'); assert.equal(s.killed, false);
  }
  // TIER ≥ 2 không ghi gì vào bộ nhớ máy
  const storage = store(); createSharp({ ...phone, tier: 3, recovery: { killed: true }, storage, session: store() });
  assert.equal(storage.m.size, 0);
});

test('điện thoại TIER 1: trần theo nền tảng, theo devicePixelRatio và theo megapixel; MSAA chỉ màn cỡ điện thoại', () => {
  const ios = sharpPolicy(phone), and = sharpPolicy(android);
  assert.deepEqual([ios.on, ios.pixelRatio, ios.antialias, ios.reason], [true, SHARP.IOS_CAP, true, 'default']);
  assert.deepEqual([and.on, and.pixelRatio, and.antialias], [true, SHARP.ANDROID_CAP, true]);
  assert.equal(sharpPolicy({ ...phone, cssW: 430, cssH: 932 }).pixelRatio, ios.pixelRatio, 'dọc = ngang');
  assert.equal(sharpPolicy({ ...android, dpr: 1.25 }).pixelRatio, 1.25, 'không vượt devicePixelRatio');
  assert.equal(sharpPolicy({ ...android, dpr: 1 }).pixelRatio, 1);
  for (const p of [phone, android, { ...android, cssW: 1040, cssH: 480 }]) {
    const r = sharpPolicy(p); assert.ok(p.cssW * p.cssH * r.pixelRatio ** 2 <= SHARP.MAX_MP * 1e6 * 1.01, 'trần megapixel');
  }
  // máy bảng: không MSAA, pixel ratio bị trần megapixel giữ ở 1 ⇒ đúng đường cũ
  isOff(sharpPolicy({ ...phone, cssW: 1366, cssH: 1024, dpr: 2 }), 'large-screen');
  const small = sharpPolicy({ ...android, cssW: 1024, cssH: 768, dpr: 2 });
  assert.equal(small.antialias, false); assert.ok(small.pixelRatio >= 1 && small.pixelRatio <= 1.13);
});

test('TIER 0 (GPU phần mềm), máy bàn yếu, tiết kiệm pin: tắt', () => {
  isOff(sharpPolicy({ ...phone, tier: 0 }), 'software');
  isOff(sharpPolicy({ ...phone, isMobile: false, isIOS: false, dpr: 1, cssW: 1366, cssH: 768 }), 'desktop');
  isOff(sharpPolicy({ ...phone, battery: true }), 'battery');
});

test('bị giết ⇒ 1,0, không MSAA, nhớ theo máy; lượt sau vẫn tắt dù không còn dấu giết', () => {
  const storage = store(), session = store();
  const first = createSharp({ ...phone, recovery: { killed: true }, storage, session, now: () => 1000 });
  isOff(first, 'kill'); assert.equal(first.killed, true);
  assert.deepEqual(JSON.parse(storage.getItem(SHARP_KEY)), { off: true, why: 'boot-kill', at: 1000 });
  const next = createSharp({ ...phone, recovery: { killed: false }, storage, session: store(), now: () => 9e12 });
  isOff(next, 'kill'); assert.equal(next.killed, false);
  let applied = null; next.bind(v => { applied = v; }); assert.equal(applied, 1);
  for (let t = 0; t < 30000; t += 33) next.frame(t);
  assert.equal(session.m.size, 0); assert.equal(next.current, 1);
});

test('nối với boot_session thật: dấu khởi động còn sót ⇒ recover().killed ⇒ đường nét tắt', () => {
  const session = store({ [BOOTING_KEY]: JSON.stringify({ at: 5000, identity: false }) });
  const recovery = createBootSession({ storage: session, now: () => 6000, ios: true }).recover();
  assert.equal(recovery.killed, true); assert.equal(recovery.saver, true);
  isOff(createSharp({ ...phone, recovery, storage: store(), session }), 'kill');
  const clean = createBootSession({ storage: store(), now: () => 6000, ios: true }).recover();
  assert.equal(createSharp({ ...phone, recovery: clean, storage: store(), session: store() }).on, true);
});

test('dấu "đang chạy nét": chết khi tab đang hiện ⇒ lượt sau tắt hẳn; ẩn tab/rời trang gỡ dấu', () => {
  const storage = store(), session = store();
  const a = createSharp({ ...phone, storage, session }); a.bind(() => {});
  assert.equal(session.getItem(SHARP_RUN_KEY), null, 'chưa vẽ thì chưa đánh dấu');
  a.frame(100); assert.equal(session.getItem(SHARP_RUN_KEY), '1');
  a.visible(false); assert.equal(session.getItem(SHARP_RUN_KEY), null);
  a.frame(200); assert.equal(session.getItem(SHARP_RUN_KEY), '1');
  a.frame(300, false, true); assert.equal(session.getItem(SHARP_RUN_KEY), null, 'khung lúc tab ẩn gỡ dấu');
  assert.equal(createSharp({ ...phone, storage, session }).on, true, 'rời trang sạch: vẫn nét');
  a.frame(400);   // tab chết ở đây: dấu còn nguyên
  const b = createSharp({ ...phone, storage, session, now: () => 77 });
  isOff(b, 'kill'); assert.equal(b.runKilled, true);
  assert.equal(JSON.parse(storage.getItem(SHARP_KEY)).why, 'run-kill');
  assert.equal(session.getItem(SHARP_RUN_KEY), null);
  isOff(createSharp({ ...phone, storage, session: store() }), 'kill');
});

test('?sharp=0|1 và ?sharp=<số>: ép tắt/bật, thắng kill và trạng thái lưu; không đụng bộ nhớ máy', () => {
  assert.deepEqual(parseSharpParam(q('')), { force: null, pixelRatio: null, antialias: null });
  assert.deepEqual(parseSharpParam(q('sharp=0')), { force: false, pixelRatio: null, antialias: null });
  assert.deepEqual(parseSharpParam(q('sharp=1')), { force: true, pixelRatio: null, antialias: null });
  assert.deepEqual(parseSharpParam(q('sharp=1.25&sharpaa=0')), { force: true, pixelRatio: 1.25, antialias: false });
  for (const bad of ['2.5', '0.5', 'x', '']) assert.equal(parseSharpParam(q('sharp=' + bad)).force, null);
  isOff(sharpPolicy({ ...phone, params: q('sharp=0') }), 'url-off');
  const killedStore = store({ [SHARP_KEY]: JSON.stringify({ off: true, why: 'boot-kill', at: 1 }) });
  const on = createSharp({ ...phone, params: q('sharp=1'), recovery: { killed: true }, storage: killedStore, session: store() });
  assert.deepEqual([on.on, on.pixelRatio, on.antialias, on.reason], [true, SHARP.IOS_CAP, true, 'url-on']);
  const desk = sharpPolicy({ tier: 1, isMobile: false, dpr: 1, cssW: 932, cssH: 430, params: q('sharp=1.35') });
  assert.deepEqual([desk.on, desk.pixelRatio, desk.antialias], [true, 1.35, true]);
  assert.equal(sharpPolicy({ ...phone, params: q('sharp=1.5&sharpaa=0') }).antialias, false);
  // ép bật là phép thử: không đánh dấu chạy, không tính context lost
  const session = store(), storage = store();
  const forced = createSharp({ ...phone, params: q('sharp=1'), storage, session }); forced.bind(() => {}); forced.frame(10);
  assert.equal(session.m.size, 0); assert.equal(forced.contextLost(false), false); assert.equal(storage.m.size, 0);
});

test('thích nghi: trung bình khung > 40 ms trong ~5 s ⇒ hạ một nấc; nhanh hơn thì giữ và nhớ; không thì trả lại + khoá', () => {
  assert.deepEqual([stepDown(1.5), stepDown(1.35), stepDown(1.25), stepDown(1)], [1.25, 1.1, 1, 1]);
  const run = (s, t, ms, dt) => { for (const end = t + ms; t < end; t += dt) s.frame(t); return t; };
  // GPU nghẽn: 50 ms → hạ → 33 ms: giữ nấc thấp, ghi nhớ
  { const storage = store(), set = []; const s = createSharp({ ...phone, storage, session: store(), now: () => 5 });
    s.bind(v => set.push(v), 0); assert.deepEqual(set, [SHARP.IOS_CAP]);
    let t = run(s, 0, SHARP.SETTLE_MS, 50); assert.equal(s.current, SHARP.IOS_CAP, 'đang ổn định: chưa đo');
    t = run(s, t, 5200, 50); assert.equal(s.current, stepDown(SHARP.IOS_CAP)); assert.equal(storage.getItem(SHARP_KEY), null, 'chưa chứng minh thì chưa nhớ');
    t = run(s, t, 5200, 33.4); assert.equal(s.current, stepDown(SHARP.IOS_CAP)); assert.equal(s.locked, false);
    assert.deepEqual(JSON.parse(storage.getItem(SHARP_KEY)), { cap: stepDown(SHARP.IOS_CAP), at: 5 });
    run(s, t, 20000, 33.4); assert.equal(s.current, stepDown(SHARP.IOS_CAP), 'đủ nhanh: không hạ tiếp');
    const next = sharpPolicy({ ...phone, saved: readSharpState(storage, 6) });
    assert.deepEqual([next.pixelRatio, next.reason], [stepDown(SHARP.IOS_CAP), 'adaptive-cap']); }
  // CPU nghẽn: hạ mà vẫn 50 ms ⇒ trả lại, khoá, không ghi nhớ
  { const storage = store(), set = []; const s = createSharp({ ...phone, storage, session: store() }); s.bind(v => set.push(v), 0);
    let t = run(s, 0, SHARP.SETTLE_MS, 50); t = run(s, t, 5200, 50); t = run(s, t, 5200, 50);
    assert.equal(s.current, SHARP.IOS_CAP); assert.equal(s.locked, true); assert.equal(storage.getItem(SHARP_KEY), null);
    run(s, t, 30000, 50); assert.equal(s.current, SHARP.IOS_CAP); assert.deepEqual(set, [SHARP.IOS_CAP, stepDown(SHARP.IOS_CAP), SHARP.IOS_CAP]); }
  // GPU rất yếu: mỗi nấc đều nhanh hơn nhưng vẫn chậm ⇒ xuống tới 1,0; lượt sau về hẳn đường cũ
  { const storage = store(); const s = createSharp({ ...android, storage, session: store(), now: () => 9 }); s.bind(() => {}, 0);
    let t = run(s, 0, SHARP.SETTLE_MS, 80); t = run(s, t, 5200, 80); t = run(s, t, 5200, 60); t = run(s, t, 5200, 45); t = run(s, t, 5200, 45);
    assert.equal(s.current, 1); assert.deepEqual(JSON.parse(storage.getItem(SHARP_KEY)), { cap: 1, at: 9 });
    isOff(sharpPolicy({ ...android, saved: readSharpState(storage, 10) }), 'adaptive-off');
    assert.equal(sharpPolicy({ ...android, saved: readSharpState(storage, 9 + SHARP.TTL_MS + 1) }).pixelRatio, SHARP.ANDROID_CAP, 'hết hạn nhớ: thử lại'); }
  // không đo khi đang tải model, khi tab ẩn, khi khung cách nhau quá xa; tự động hoá (adaptive:false) không bao giờ hạ
  { const s = createSharp({ ...phone, storage: store(), session: store() }); s.bind(() => {}, 0);
    for (let t = SHARP.SETTLE_MS; t < 40000; t += 50) s.frame(t, true); assert.equal(s.current, SHARP.IOS_CAP);
    for (let t = 40000; t < 80000; t += 300) s.frame(t); assert.equal(s.current, SHARP.IOS_CAP);
    const fixed = createSharp({ ...phone, storage: store(), session: store(), adaptive: false }); fixed.bind(() => {}, 0);
    for (let t = 0; t < 60000; t += 80) fixed.frame(t); assert.equal(fixed.current, SHARP.IOS_CAP); }
});

test('tiết kiệm pin lúc chạy ⇒ 1,0 rồi trả lại; mất context khi tab hiện ⇒ tắt hẳn từ lượt sau', () => {
  const storage = store(), set = []; const s = createSharp({ ...phone, storage, session: store(), now: () => 3 }); s.bind(v => set.push(v), 0);
  s.setBattery(true); s.setBattery(true); s.setBattery(false);
  assert.deepEqual(set, [SHARP.IOS_CAP, 1, SHARP.IOS_CAP]);
  assert.equal(s.contextLost(true), false); assert.equal(storage.getItem(SHARP_KEY), null, 'mất context lúc tab ẩn là chuyện thường');
  assert.equal(s.contextLost(false), true);
  isOff(createSharp({ ...phone, storage, session: store() }), 'kill');
});

test('trạng thái lưu hỏng/rác ⇒ bỏ qua; kho lưu ném lỗi ⇒ vẫn chạy', () => {
  for (const raw of ['', 'x', '[]', '{"cap":"1"}', '{"cap":9,"at":1}', '{"cap":1.25}', '{"cap":1.25,"at":99999}']) assert.deepEqual(readSharpState(store({ [SHARP_KEY]: raw }), 1000), {});
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const s = createSharp({ ...phone, recovery: { killed: false }, storage: broken, session: broken }); s.bind(() => {}); s.frame(1); s.visible(false);
  assert.equal(s.on, true);
  isOff(createSharp({ ...phone, recovery: { killed: true }, storage: broken, session: broken }), 'kill');
});

test('main.js nối đúng: cờ antialias + pixel ratio lấy từ js/sharp.js, TIER 3 giữ công thức cũ, số dòng không đổi', () => {
  const src = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(src, /canvas, antialias: _sharp\.antialias,/);
  assert.match(src, /renderer\.setPixelRatio\(_gfx\.core \? _gfx\.canvasPixelRatio\(\) : TIER >= 3 \? Math\.min\(window\.devicePixelRatio \|\| 1, 1\.5\) : _sharp\.pixelRatio\);/);
  assert.match(src, /createSharp\(\{ tier: _gfx\.core \? 3 : TIER, /);
  assert.match(src, /recovery: TIER <= 1 \? bootSession\(\)\.recover\(\) : null/);
  assert.match(src, /_sharp\.bind\(setPR, performance\.now\(\)\);/);
  assert.match(src, /resizePost\(\); _sharp\.resize\(window\.innerWidth, window\.innerHeight\);/);
  assert.match(src, /_sharp\.frame\(ts \?\? performance\.now\(\), assetsBusy\(\), document\.hidden\)/);
  assert.equal(src.trimEnd().split('\n').length, 1798);
  const sharp = fs.readFileSync(new URL('../js/sharp.js', import.meta.url), 'utf8');
  assert.doesNotMatch(sharp, /^import /m, 'module thuần');
  assert.doesNotMatch(sharp, /iPhone|iPad/, 'bản dựng dist cấm hai từ này');
});

test('đổi cỡ khung nhìn: drawing buffer luôn ≤ MAX_MP (máy gập mở ra), thu lại thì nét trở lại; khung nhìn 0×0 lúc nạp ⇒ tắt', () => {
  const set = []; const s = createSharp({ ...android, storage: store(), session: store() }); s.bind(v => set.push(v), 0);
  assert.equal(s.current, SHARP.ANDROID_CAP);
  s.resize(412, 915); assert.equal(s.current, SHARP.ANDROID_CAP, 'xoay máy: cùng diện tích');
  s.resize(1100, 900);   // mở máy gập: 0,99 MP css
  assert.ok(s.current >= 1 && s.current <= 1.01); assert.ok(1100 * 900 * s.current ** 2 <= SHARP.MAX_MP * 1e6 * 1.03);
  s.resize(1600, 1200); assert.equal(s.current, 1, 'không bao giờ dưới 1,0');
  s.resize(915, 412); assert.equal(s.current, SHARP.ANDROID_CAP);
  s.resize(0, 0); assert.equal(s.current, SHARP.ANDROID_CAP, 'cỡ rác: bỏ qua');
  assert.deepEqual(set, [1.5, 1.01, 1, 1.5]);
  isOff(sharpPolicy({ ...phone, cssW: 0, cssH: 0 }), 'no-viewport');
  isOff(sharpPolicy({ ...phone, cssW: 120, cssH: 90 }), 'no-viewport');
  // ?sharp=<số> là phép thử: giữ đúng con số kể cả khi đổi cỡ
  const exact = createSharp({ ...android, params: q('sharp=1.5'), storage: store(), session: store() }); exact.bind(() => {}, 0);
  exact.resize(1600, 1200); assert.equal(exact.current, 1.5);
  // đường nét tắt: resize không làm gì
  const off = createSharp({ ...phone, params: q('sharp=0'), storage: store(), session: store() }); let n = 0; off.bind(() => { n++; }, 0);
  off.resize(1600, 1200); off.setBattery(true); assert.equal(n, 1); assert.equal(off.current, 1);
});

test('iOS chờ chủ dự án thử máy thật: iosOptIn ⇒ mặc định tắt, ?sharp=1 vẫn bật, Android không đổi', () => {
  isOff(sharpPolicy({ ...phone, iosOptIn: true }), 'ios-opt-in');
  const forced = sharpPolicy({ ...phone, iosOptIn: true, params: q('sharp=1') });
  assert.equal(forced.on, true); assert.equal(forced.pixelRatio, SHARP.IOS_CAP); assert.equal(forced.antialias, true);
  const a = sharpPolicy({ ...android, iosOptIn: true });
  assert.equal(a.on, true); assert.equal(a.reason, 'default');
  const c = createSharp({ ...phone, iosOptIn: true, storage: store(), session: store() });
  assert.equal(c.describe().on, false); assert.equal(c.describe().reason, 'ios-opt-in');
  assert.match(fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), /createSharp\(\{[^\n]*isIOS: IS_IOS, iosOptIn: true,/);
});
