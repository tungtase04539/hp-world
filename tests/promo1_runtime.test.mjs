// PROMO1 — tools/promo/runtime.mjs chạy với game GIẢ (window.__hp tối thiểu) + đồng hồ ảo thật: máy quay được đặt trong móc 'frame'
// trước lượt vẽ, ray chủ thể, điểm neo, sự kiện theo khung, đọc canvas, mất ngữ cảnh, tua giờ theo mốc chạng vạng, thẻ tên đám đông.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPromoRuntime } from '../tools/promo/runtime.mjs';
import { installPromoClock } from '../tools/promo/clock.mjs';
import { ACTIONS, loadShots } from '../tools/promo/shots.mjs';
import { fakeWindow } from './promo1_fake_window.mjs';

const vec = (x = 0, y = 0, z = 0) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; }, copy(o) { this.x = o.x; this.y = o.y; this.z = o.z; return this; } });
function fakeGame({ duskHour = 17.5 } = {}) {
  const win = fakeWindow();
  win.KeyboardEvent = class { constructor(type, init) { this.type = type; Object.assign(this, init); } };
  win.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } };
  const events = [], styles = [];
  Object.assign(win.document, { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: () => { const el = { textContent: '' }; styles.push(el); return el; }, head: { append() {} }, dispatchEvent: (e) => { events.push(e); }, fonts: { status: 'loaded' } });
  win.dispatchEvent = (e) => { events.push(e); };
  const clock = installPromoClock({ seed: 9 }, win);
  const hooks = new Map(), log = { teleports: [], looks: [], renders: 0, times: [], drum: [], lostAt: -1 };
  const camera = { position: vec(), up: vec(0, 1, 0), fov: 60, far: 3200, lookAt(x, y, z) { log.looks.push([x, y, z]); }, rotateZ() {}, updateProjectionMatrix() { log.proj = (log.proj || 0) + 1; }, updateMatrixWorld() {} };
  const canvas = { width: 1920, height: 1080, listeners: {}, addEventListener(t, fn) { this.listeners[t] = fn; }, toDataURL: () => 'data:image/png;base64,UE5HLWZha2U=' };
  class Timer { getDelta() { return 0.123; } }
  const pState = { pos: vec(0, 2, 0), yaw: 0, mounted: null };
  let dayT = 0.5, lost = false;
  const dayNight = { night: 0, update() { const h = dayT * 24, x = Math.min(1, Math.max(0, (h - (duskHour - 0.4)) / 0.8)); this.night = h < 5 ? 1 : x * x * (3 - 2 * x); } };
  const hp = {
    tier: 3, gpu: 'Apple M2 Ultra (giả)', PLAY_RADIUS: 1588, camera, THREE: { Timer }, dayNight, pState, input: { forward: 0, right: 0, run: false },
    renderer: { domElement: canvas, info: { render: { frame: 0 }, memory: { textures: 10, geometries: 20 }, programs: [1, 2] }, getContext: () => ({ isContextLost: () => lost, getContextAttributes: () => ({ antialias: false }), getParameter: () => 16384, MAX_TEXTURE_SIZE: 1, MAX_RENDERBUFFER_SIZE: 2, MAX_VIEWPORT_DIMS: 3 }), getPixelRatio: () => hp._pr, shadowMap: { enabled: true }, capabilities: { getMaxAnisotropy: () => 16 } },
    post: { composer: {}, scenePass: { sceneRT: { samples: 4 } } }, _pr: 1,
    hooks: { on(name, fn) { hooks.set(name, fn); return () => hooks.delete(name); }, interactions: () => [] },
    teleport(x, z, camYaw) { pState.pos.set(x, 2, z); pState.mounted = null; log.teleports.push([x, z, camYaw]); },
    setTime(v) { dayT = v; log.times.push(v * 24); dayNight.update(); }, pinQuality() { log.pinned = true; }, setPR(v) { hp._pr = v; }, camOcclusion() {},
    weather: { force(s) { log.weather = s; } }, gh: () => 2, footprints: { topAt: (x) => (x > 500 ? 12 : -1) },
    player: { group: { visible: true }, blob: { visible: true }, ready: Promise.resolve(), setCostumeOverride(k) { log.costume = k; } },
    vehicles: [{ type: 'motorbike', pos: vec(), mesh: { position: vec() }, heading: 0, vel: 0, speed: 11.11 }],
    mount(v) { pState.mounted = v; }, traffic: { setWalkDensity(v) { log.walk = v; }, setEnabled(v) { log.traffic = v; } },
    scene: { traverse(fn) { fn({ isSprite: true, dispose() {}, visible: true, tag: 'label' }); } },
    world: { updaters: [], placeSigns: { open: (id) => { log.card = id; return true; }, card: { close() {} } } },
    nq: { ready: Promise.resolve(), qa: { drum: { open() { log.drum.push('open'); }, choose(k) { log.drum.push(k); }, strike(k) { log.drum.push(k); } }, yardAct: () => true } },
  };
  win.__hp = hp;
  // "vòng lặp game": dt từ Timer (đã vá), mô phỏng, móc frame, vẽ, móc rendered
  const sprite = { isSprite: true, dispose() {}, visible: true }; hp.scene.traverse = (fn) => fn(sprite);
  const timer = new Timer(), dts = [];
  const animate = () => {
    win.requestAnimationFrame(animate);
    const dt = timer.getDelta(); dts.push(dt);
    if (pState.mounted) { const v = pState.mounted; v.pos.x += Math.sin(v.heading) * v.vel * dt; v.pos.z += Math.cos(v.heading) * v.vel * dt; }
    for (const fn of hp.world.updaters) fn(dt);
    hooks.get('frame')?.(dt, 0, { signs: [{ sprite: { visible: true } }] });
    if (log.renders === log.lostAt) { lost = true; return; }
    hp.renderer.info.render.frame++; log.renders++; log.camAtRender = [camera.position.x, camera.position.y, camera.position.z, camera.fov];
    log.playerVisibleAtRender = hp.player.group.visible; log.spriteAtRender = sprite.visible;
    hooks.get('rendered')?.();
  };
  win.requestAnimationFrame(animate);
  return { win, hp, clock, log, dts, events, styles, canvas };
}
const SHOT = { id: 's01_x', duration: 2, time: 9, weather: 'clear', tier: 3, capture: 'canvas', anchor: [10, 20], traffic: { walk: 1.6 },
  camera: { move: 'push', from: [0, 3, 0], to: [60, 3, 0], look: [100, 1, 0], lens: { mm: [28, 50] }, ease: 'linear' }, events: [{ t: 0.5, do: 'placeCard', id: 'opera' }], deps: ['solo'] };

test('danh sách hành động của runtime khớp lược đồ shots.mjs; mọi hành động trong shots.json + phim đều có', () => {
  const g = fakeGame(), rt = createPromoRuntime(g.win);
  assert.deepEqual([...rt.actions].sort(), [...ACTIONS].sort());
  for (const f of ['shots.json', 'film_tri_an_30s.json']) for (const s of loadShots(new URL('../tools/promo/' + f, import.meta.url)).shots) for (const a of [...(s.setup || []), ...(s.events || [])]) assert.ok(rt.actions.includes(a.do), `${s.id}: ${a.do}`);
  g.clock.dispose();
});

test('một cảnh trọn vẹn: chuẩn bị → hold (mô phỏng đứng) → warm → record; máy đặt TRƯỚC lượt vẽ, đúng từng khung; canvas trả PNG', async () => {
  const g = fakeGame(), rt = createPromoRuntime(g.win);
  const begun = await rt.begin(SHOT, { pixelRatio: 1, seed: 5, fps: 60, expectCanvas: [1920, 1080], duration: 2, maxQuality: true });
  assert.equal(begun.ok, true); assert.equal(begun.failed, 0); assert.equal(begun.canvasOk, true);
  assert.deepEqual([g.log.pinned, g.log.weather, g.log.walk], [true, 'clear', 1.6]);
  assert.equal(g.hp._aerialCam, g.hp.camera, 'updateCamera của game bị bỏ qua nhờ _aerialCam = camera');
  assert.ok(g.events.some((e) => e.type === 'hp-graphics-change' && e.detail.view === 'far'), 'bật mức chất lượng tối đa');
  assert.deepEqual(begun.info.quality.shadowMap, null); assert.equal(begun.info.quality.msaa, 4); assert.equal(begun.info.quality.maxAnisotropy, 16);
  assert.match(g.styles[0].textContent, /#hud/, 'HUD ẩn mặc định');
  assert.equal(rt.precheck().ok, true);
  assert.equal(rt.engage(60).timerPatched, true);
  const h = rt.frame('hold', 0, null, 1);
  assert.equal(h.rendered, true); assert.equal(g.dts.at(-1), 0, 'hold: dt mô phỏng = 0 (Timer đã vá theo đồng hồ ảo)');
  assert.ok(Math.abs(g.log.camAtRender[0] - 30) < 1e-6, 'hold đi trước dọc đường máy (t = 1 s ⇒ giữa đường)');
  rt.rebase({ perfMs: 3600000 }, 5);
  const w = rt.frame('warm', 0, null); assert.ok(Math.abs(g.dts.at(-1) - 1 / 60) < 1e-12); assert.equal(w.png, undefined); assert.equal(g.log.camAtRender[0], 0);
  let fired = -1;
  for (let i = 0; i < 120; i++) {
    const r = rt.frame('record', i, 'canvas');
    assert.equal(r.rendered, true); assert.equal(r.png, 'UE5HLWZha2U='); assert.equal(r.lost, false);
    assert.ok(Math.abs(g.log.camAtRender[0] - 60 * (i / 60) / 2) < 1e-6, `khung ${i}: máy ở ${g.log.camAtRender[0]}`);
    assert.deepEqual([r.cw, r.ch, r.pr], [1920, 1080, 1]);
    if (fired < 0 && g.log.card === 'opera') fired = i;
  }
  assert.equal(fired, 30, 'sự kiện t = 0,5 s bắn đúng khung 30');
  assert.ok(g.log.camAtRender[3] < 40 && g.log.proj > 100, 'tiêu cự đổi dần ⇒ FOV cập nhật');
  assert.equal(g.log.playerVisibleAtRender, false); assert.equal(g.log.spriteAtRender, false, 'nhãn nổi bị ẩn trước lượt vẽ');
  assert.ok(g.log.teleports.every(([x, z]) => x === 10 && z === 20), 'người chơi ẩn neo tại anchor');
  const end = rt.end(); assert.equal(g.hp._aerialCam, null); assert.equal(g.hp.camera.fov, 60); assert.ok(Array.isArray(end.log));
  g.clock.dispose();
});

test('xe máy trên ray + máy bám sau: xe được đặt đúng ray mỗi khung, máy theo sau, ga theo tốc độ ray', async () => {
  const g = fakeGame(), rt = createPromoRuntime(g.win);
  const shot = { ...SHOT, anchor: undefined, events: [], subject: { kind: 'moto', rail: [[0, 0], [0, 200]], speed: 9, start: 10, outfit: 'nq_hs' }, camera: { move: 'follow', behind: 6, height: 2, lookAhead: 10 } };
  const b = await rt.begin(shot, { pixelRatio: 1, seed: 1, fps: 60, duration: 2 });
  assert.equal(b.failed, 0, JSON.stringify(b.setup)); assert.ok(g.hp.pState.mounted); assert.equal(g.log.costume, 'nq_hs');
  rt.engage(60); rt.rebase({}, 1);
  for (let i = 0; i < 60; i++) rt.frame('record', i, null);
  const v = g.hp.pState.mounted;
  assert.ok(Math.abs(v.pos.z - (10 + 9 * 60 / 60)) < 1e-6, `xe ở z=${v.pos.z}`); assert.equal(v.vel, 9); assert.ok(Math.abs(g.hp.input.forward - 9 / 11.11) < 1e-9);
  assert.ok(g.log.camAtRender[2] < v.pos.z - 5 && g.log.camAtRender[2] > v.pos.z - 10, 'máy sau xe ~6 m (+ trễ làm mượt)');
  assert.equal(g.log.playerVisibleAtRender, true);
  rt.end(); g.clock.dispose();
});

test('mất ngữ cảnh WebGL / khung không được vẽ được báo về để capture.mjs bỏ cảnh', async () => {
  const g = fakeGame(), rt = createPromoRuntime(g.win);
  await rt.begin(SHOT, { pixelRatio: 1, seed: 1, fps: 60, duration: 2 }); rt.engage(60);
  g.log.lostAt = g.log.renders + 2;
  assert.equal(rt.frame('record', 0, 'canvas').lost, false); rt.frame('record', 1, 'canvas');
  const r = rt.frame('record', 2, 'canvas');
  assert.equal(r.lost, true); assert.equal(r.png, undefined);
  g.canvas.listeners.webglcontextlost?.(); assert.equal(rt.frame('record', 3, 'canvas').lost, true);
  g.clock.dispose();
});

test('giờ theo mốc chạng vạng của CHÍNH game (night = 0,5): tìm bằng chia đôi, tua giờ có đường cong, trả hệ số đêm từng khung', async () => {
  const g = fakeGame({ duskHour: 18.25 }), rt = createPromoRuntime(g.win);
  const shot = { ...SHOT, events: [], time: [17.46, 18.1], timeRel: [-0.14, 0.5], timeEase: 'inOut' };
  const b = await rt.begin(shot, { pixelRatio: 1, seed: 1, fps: 60, duration: 2 });
  assert.equal(b.light.duskResolved, true); assert.ok(Math.abs(b.light.dusk - 18.25) < 1e-3, `chạng vạng ${b.light.dusk}`);
  assert.ok(Math.abs(b.light.hourStart - 18.11) < 1e-3 && Math.abs(b.light.hourEnd - 18.75) < 1e-3, 'giờ thật = mốc của game + timeRel (không phải giờ danh nghĩa)');
  rt.engage(60);
  const nights = []; for (let i = 0; i < 120; i++) nights.push(rt.frame('record', i, null).night);
  assert.ok(nights[0] > 0.2 && nights[0] < 0.5 && nights[119] > 0.95, `${nights[0]} → ${nights[119]}`);
  for (let i = 1; i < nights.length; i++) assert.ok(nights[i] >= nights[i - 1] - 1e-12 && nights[i] - nights[i - 1] < 0.03, 'đêm xuống liên tục, không nhảy bậc');
  const mid = (nights[60] - nights[59]), edge = (nights[5] - nights[4]); assert.ok(mid > edge, 'đường cong inOut: đổi nhanh nhất ở giữa cảnh');
  g.clock.dispose();
});

test('đám đông cục bộ: avatar của chính mô-đun người chơi khác, thẻ tên + niên khoá theo danh sách, khách không thẻ, đứng trên bục, người đi lại', async () => {
  const g = fakeGame(), calls = { enter: [], names: null, ids: null, looks: null, emotes: [], updates: 0, frames: 0 };
  const ra = { enter: (id, abs, app) => calls.enter.push({ id, abs, app }), names: (r) => { calls.names = r; }, nqIds: (r) => { calls.ids = r; }, nqLooks: (r) => { calls.looks = r; }, emote: (id, e) => calls.emotes.push([id, e]), update: () => { calls.updates++; }, frame: () => { calls.frames++; }, stats: () => ({ count: calls.enter.length }), dispose() { calls.disposed = true; } };
  const importer = async (p) => (p.endsWith('remote_avatars.js') ? { createRemoteAvatars: () => ra } : p.endsWith('constants.js') ? { MODE: { WALK: 0 } } : p.endsWith('n1.js') ? { withN1Gender: (b, gdr) => { b[6] = gdr === 'female' ? 0xa4 : 0; return b; } } : Promise.reject(new Error('no ' + p)));
  const rt = createPromoRuntime(g.win, { importer });
  const roster = [{ kind: 's', given: 'Minh', khoa: '2024–2027', gender: 'm' }, { kind: 'a', name: 'Lê Thu Hà', khoa: '1995–1998', gender: 'f' }, { kind: 'g', gender: 'm' }];
  const shot = { ...SHOT, events: [{ t: 0.1, do: 'crowdEmote', emote: 3, share: 1 }], crowd: { formation: 'grid', origin: [0, 0], dir: [1, 0], rows: 1, cols: 6, dx: 1, dy: 1, yawDeg: 90, lift: 0.8, looks: ['hs', 'casual'], names: false, rosterRows: roster, walkers: [{ from: [0, 5], to: [10, 5], speed: 1.2 }] } };
  const b = await rt.begin(shot, { pixelRatio: 1, seed: 3, fps: 60, duration: 2 });
  const c = b.setup.find((r) => r.do === 'crowd'); assert.equal(c.ok, true, JSON.stringify(c)); assert.deepEqual([c.result.count, c.result.tagged, c.result.walkers], [7, 4, 1]);
  assert.equal(calls.enter[0].abs.y, 2.8, 'lift 0,8 m trên mặt sân'); assert.equal(calls.enter[1].app[6], 0xa4, 'giới tính theo danh sách');
  assert.deepEqual(calls.ids[0], { netId: 5000, kind: 's', khoa: '2024–2027', given: 'Minh' }); assert.deepEqual(calls.ids[1], { netId: 5001, kind: 'a', khoa: '1995–1998', name: 'Lê Thu Hà' });
  assert.equal(calls.ids.some((r) => r.netId === 5002), false, 'khách không có thẻ niên khoá'); assert.deepEqual(calls.names.map((n) => n.name).slice(0, 2), ['Minh', 'Lê Thu Hà']);
  assert.ok(calls.looks.every((l) => l.look === 'hs'), '"casual" = không khoác đồng phục');
  rt.engage(60); for (let i = 0; i < 12; i++) rt.frame('record', i, null);
  assert.ok(calls.frames >= 12 && calls.updates >= 12 && calls.emotes.length >= 6);
  rt.end(); assert.equal(calls.disposed, true); assert.equal(g.hp.world.updaters.length, 0);
  g.clock.dispose();
});

test('bước chuẩn bị hỏng không làm sập cảnh: ghi lại lỗi để capture.mjs đánh dấu "degraded"', async () => {
  const g = fakeGame(), rt = createPromoRuntime(g.win, { importer: () => Promise.reject(new Error('không có mô-đun')) });
  delete g.hp.nq;
  const b = await rt.begin({ ...SHOT, events: [], setup: [{ do: 'phone', app: 'maps' }, { do: 'nqDrum', choose: 'vao_lop' }, { do: 'time', hour: 12 }] }, { pixelRatio: 1, seed: 1, fps: 60, duration: 2 });
  assert.equal(b.ok, true); assert.equal(b.failed, 2); assert.deepEqual(b.setup.map((r) => r.ok), [false, false, true]); assert.match(b.setup[1].error, /drum/);
  g.clock.dispose();
});
