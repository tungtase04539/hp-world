// tools/promo/runtime.mjs — PHẦN CHẠY TRONG TRANG của tools/promo/capture.mjs (PROMO1). Nạp bằng
// import('/__promo/runtime.mjs') (đường do máy chủ tĩnh của capture.mjs phục vụ; KHÔNG có trong bản phát hành).
// Chỉ dùng các móc QA sẵn có của game dưới ?qa=1 trên 127.0.0.1 (js/qagate.js) — không sửa mã sản phẩm:
//   __hp.camera + __hp._aerialCam (js/main.js 1317, 1430: đặt _aerialCam = camera ⇒ updateCamera bị bỏ qua, game vẫn chạy)
//   __hp.hooks.on('frame' | 'rendered') (1420, 1438) · __hp.teleport (1539) · __hp.setTime (1560) · __hp.pinQuality (1507)
//   __hp.setPR · __hp.weather.force · __hp.gh (1612) · __hp.footprints.topAt (js/footprints.js 58) · window.__hpTreeRecs
//   __hp.pState / player / vehicles / mount / input (1498–1500, 1665) · __hp.traffic.setWalkDensity · __hp.world.placeSigns.open
//   __hp.board3d · __hp.nq.qa · __hp.THREE.Timer (vá getDelta theo đồng hồ ảo) · js/net/remote_avatars.js (đám đông cục bộ)
import { createCamera, makeRail, sampleCamera, checkClearance, makeFormation, mulberry32, clamp, lerp, ease } from './camera.mjs';

const HIDE_CSS = '#coach-overlay,#resident-coach,.coach-tip,[data-coach-card],.resident-hint,.v2-origin-layer,.v2-coach,.pc-coach,#demoToolbar,.demo-toolbar,#gpuWarn,.gpu-toast{display:none!important}';
const HUD_OFF_CSS = '#hud,#titleScreen,#dialogue,#prompt,#toast,#banner,#touchControls,#phoneLauncher,#routeChip,#routeEdge,#map2Guidance,.toast,.notice{display:none!important}';
const NQ_LOOKS = ['hs', 'hs_bow', 'hsw', 'cn', 'le'];

export function createPromoRuntime(win, deps = {}) {
  const doc = win.document;
  const H = () => win.__hp;
  const C = () => win.__promoClock;
  const S = { shot: null, opts: null, cam: null, rail: null, game: null, active: false, t: 0, simDt: 0, hookFrames: 0, hookRenders: 0,
    lost: false, log: [], offs: [], events: [], fired: 0, labels: [], labelScan: -1, anchor: null, crowd: null, timerPatched: false,
    restore: null, lastPose: null, style: null, frameIndex: 0, stadium: null, chessHero: null, chessElder: null };
  const note = (m) => { S.log.push(String(m).slice(0, 300)); if (S.log.length > 200) S.log.shift(); };
  const sleep = (ms) => new Promise((r) => (C()?.nativeSetTimeout || win.setTimeout)(r, ms));
  const withTimeout = (p, ms, what) => Promise.race([Promise.resolve(p), sleep(ms).then(() => { throw new Error(`${what}: quá ${ms} ms`); })]);
  const mods = new Map();
  const importer = deps.importer || ((path) => import(path));
  const mod = (path) => { if (!mods.has(path)) mods.set(path, importer(path)); return mods.get(path); };

  // ---------- giờ trong ngày ----------
  // night của game = 1 − smoothstep(−5°, 4°, độ cao mặt trời) (js/daynight.js:443): liên tục, không có ngưỡng bật/tắt ⇒ tua giờ mượt.
  // timeRel = giờ tính TỪ LÚC CHẠNG VẠNG (night = 0,5) — không phụ thuộc game đặt hoàng hôn lúc mấy giờ. Tìm mốc đó bằng chia đôi.
  const nightNow = () => { try { const n = H().dayNight.night; return Number.isFinite(n) ? n : null; } catch (e) { return null; } };
  function nightAt(hour) { const hp = H(); hp.setTime((((hour % 24) + 24) % 24) / 24); hp.dayNight.update(0, hp.pState.pos, hp.camera); return hp.dayNight.night; }
  function resolveDusk() {
    if (S.dusk != null) return S.dusk;
    try {
      let lo = 14, hi = 22;
      if (!(nightAt(lo) < 0.5 && nightAt(hi) > 0.5)) throw new Error('night không đơn điệu trong 14–22 giờ');
      for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (nightAt(mid) < 0.5) lo = mid; else hi = mid; }
      S.dusk = (lo + hi) / 2; S.duskResolved = true;
    } catch (e) { S.dusk = 17.6; S.duskResolved = false; note('resolveDusk: ' + e.message + ' — dùng 17,6 giờ'); }
    return S.dusk;
  }
  function hourAt(u) {
    const shot = S.shot, rel = shot.timeRel, v = rel !== undefined ? rel : shot.time, e = ease(shot.timeEase || 'linear', u);
    const h = Array.isArray(v) ? lerp(v[0], v[1], e) : v;
    return rel !== undefined ? resolveDusk() + h : h;
  }

  // ---------- mặt đất / vật cản / cây của CHÍNH game ----------
  function surface() {
    const hp = H(), fp = hp.footprints;
    let trees = [];
    try { trees = typeof win.__hpTreeRecs === 'function' ? win.__hpTreeRecs().map((r) => [r[0], r[1]]) : []; } catch (e) { note('treeRecs: ' + e.message); }
    return { ground: (x, z) => hp.gh(x, z), top: (x, z) => (fp && fp.topAt ? fp.topAt(x, z) : -1), trees, hasFootprints: !!(fp && fp.topAt), treeCount: trees.length };
  }

  // ---------- chủ thể ----------
  function subjectState() {
    const hp = H(), p = hp.pState;
    if (!p) return null;
    const v = p.mounted;
    return v ? { pos: [v.pos.x, v.pos.y, v.pos.z], yaw: v.heading } : { pos: [p.pos.x, p.pos.y, p.pos.z], yaw: p.yaw };
  }
  function applyRail(t) {
    const hp = H(), sub = S.shot.subject, r = S.rail.at(t), inp = hp.input;
    if (sub.kind === 'moto') {
      const v = hp.pState.mounted;
      if (!v) return;
      v.pos.x = r.x; v.pos.z = r.z; v.heading = r.heading; v.vel = S.rail.speed;
      if (inp) { inp.forward = clamp(S.rail.speed / (v.speed || 11.11), 0, 1); inp.right = clamp(-r.turnRate / 0.6, -1, 1); inp.run = false; }
    } else {
      const run = sub.kind === 'run';
      hp.teleport(r.x, r.z, r.heading + Math.PI, 0.3, 14);            // cam.yaw của game: tiến = (−sin, −cos) ⇒ yaw + π
      hp.pState.yaw = r.heading;
      if (inp) { inp.run = run; inp.forward = r.done ? 0 : clamp(S.rail.speed / (run ? 7 : 3), 0, 1); inp.right = 0; }
    }
  }
  function holdAnchor() {
    const hp = H(), a = S.anchor, p = hp.pState;
    if (!a || !p) return;
    if (Math.hypot(p.pos.x - a[0], p.pos.z - a[1]) > 0.3 || p.mounted) hp.teleport(a[0], a[1], 0, 0.3, 14);
    if (hp.input) { hp.input.forward = 0; hp.input.right = 0; hp.input.run = false; }
  }

  // ---------- camera (gọi trong móc 'frame': SAU mô phỏng, TRƯỚC khi vẽ) ----------
  function applyCamera(t, dt) {
    const hp = H(), c = hp.camera;
    if (!S.cam || S.shot.camera.move === 'game') return;
    const pose = S.cam.at(t, S.shot.subject ? subjectState() : null, dt);
    if (!pose) return;
    c.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    if (c.view?.enabled) c.clearViewOffset();
    c.up.set(0, 1, 0);
    c.lookAt(pose.look[0], pose.look[1], pose.look[2]);
    if (pose.roll) c.rotateZ(pose.roll);
    if (Math.abs(c.fov - pose.fov) > 1e-6) { c.fov = pose.fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld(true);
    S.lastPose = pose;
  }
  function scanLabels() {
    S.labels = [];
    try { H().scene.traverse((o) => { if (o.isSprite && typeof o.dispose === 'function' || o.name === 'mp_nametags') S.labels.push(o); }); } catch (e) { note('labels: ' + e.message); }
  }
  function onFrame(dt, time, game) {
    S.game = game; S.hookFrames++;
    if (!S.active) return;
    const hp = H(), shot = S.shot;
    applyCamera(S.t, S.simDt);
    if (S.chessHero) { S.chessHero.tickN1(S.simDt, 0); if (S.chessElder) S.chessElder.visible = false; }
    if (shot.render?.bloomScale != null && hp.bloomPass) {
      const value = shot.render.bloomScale;
      const scale = Array.isArray(value) ? lerp(value[0], value[1], ease('inOut', S.t / shot.duration)) : value;
      hp.bloomPass.strength *= clamp(scale, 0, 1);
    }
    if (shot.render?.fogDensity != null && hp.scene.fog) {
      const value = shot.render.fogDensity;
      hp.scene.fog.density = clamp(Array.isArray(value) ? lerp(value[0], value[1], ease('inOut', S.t / shot.duration)) : value, 0, .003);
    }
    if (shot.render?.exposureScale != null) {
      const value = shot.render.exposureScale;
      hp.renderer.toneMappingExposure *= clamp(Array.isArray(value) ? lerp(value[0], value[1], ease('inOut', S.t / shot.duration)) : value, .5, 3);
    }
    const showPlayer = !!shot.subject && shot.subject.visible !== false;
    if (hp.player) {
      if (!showPlayer && hp.player.group) hp.player.group.visible = false;
      if (!showPlayer && hp.player.blob) hp.player.blob.visible = false;
      if (showPlayer && shot.render?.gripWeight != null) hp.player.group?.traverse((o) => {
        if (o.morphTargetInfluences && o.userData.rideGripMorph !== undefined) o.morphTargetInfluences[o.userData.rideGripMorph] = shot.render.gripWeight;
      });
    }
    if (shot.labels !== true) {
      if (S.labelScan < 0 || S.frameIndex - S.labelScan >= 45) { scanLabels(); S.labelScan = S.frameIndex; }
      for (const s of S.labels) s.visible = false;
      if (game && Array.isArray(game.signs)) for (const s of game.signs) if (s.sprite) s.sprite.visible = false;
    }
  }

  // ---------- đám đông avatar cục bộ (không mạng): mô-đun người chơi khác của chính game ----------
  async function spawnCrowd(spec) {
    const hp = H();
    const [{ createRemoteAvatars }, consts, n1] = await Promise.all([mod('/js/net/remote_avatars.js'), mod('/js/shared/constants.js'), mod('/js/shared/n1.js').catch(() => ({}))]);
    disposeCrowd();
    const ra = createRemoteAvatars({ scene: hp.scene, world: hp.world, camera: hp.camera, tier: hp.tier });
    const seed = (S.opts.seed ^ 0xC0FFEE) >>> 0, rnd = mulberry32(seed), spots = makeFormation(spec, seed);
    const serverNow = () => win.performance.timeOrigin + win.performance.now();
    const hook = (dt) => { try { ra.frame(dt, serverNow(), hp.camera.position); } catch (e) { note('crowd.frame: ' + e.message); } };
    hp.world.updaters.push(hook);
    const ids = [], looks = [], names = [], idRows = [], roster = Array.isArray(spec.rosterRows) ? spec.rosterRows : null, walkers = [];
    spots.forEach((p, i) => {
      const id = 5000 + i, female = roster ? roster[i % roster.length].gender === 'f' : rnd() < (spec.female ?? 0.5);
      let app = new Uint8Array([Math.floor(rnd() * 256), rnd() < 0.2 ? 6 : 16, Math.floor(rnd() * 22), 1, 0, 108 + Math.floor(rnd() * 40), Math.floor(rnd() * 4), 0]);
      try { if (n1.withN1Gender) app = n1.withN1Gender(app, female ? 'female' : 'male') || app; } catch (e) { /* giữ ngoại hình cũ */ }
      const y = spec.lift != null ? hp.gh(p.x, p.z) + spec.lift : hp.world.surfaceY ? hp.world.surfaceY(p.x, p.z, 4) : hp.gh(p.x, p.z);   // lift: đứng trên bục (m trên mặt sân)
      ra.enter(id, { x: p.x, z: p.z, y, yaw: p.yaw, spd: 0, state: consts.MODE.WALK }, app, serverNow() - 200);
      ids.push(id);
      if (spec.looks && spec.looks.length) { const look = spec.looks[Math.floor(rnd() * spec.looks.length)]; if (NQ_LOOKS.includes(look)) looks.push({ netId: id, look: look === 'hs_bow' && !female ? 'hs' : look }); }
      if (spec.names === true) names.push({ netId: id, name: 'Bạn ' + String(i + 1).padStart(2, '0') });   // tên chung, không phải người thật
      const who = roster ? roster[i % roster.length] : null;          // thẻ tên + niên khoá: tên TỰ ĐẶT đã qua chính sách tên của game
      if (who && who.kind !== 'g') { names.push({ netId: id, name: who.kind === 'a' ? who.name : who.given }); idRows.push(who.kind === 'a' ? { netId: id, kind: 'a', khoa: who.khoa, name: who.name } : { netId: id, kind: 's', khoa: who.khoa, given: who.given }); }
    });
    try { if (looks.length && ra.nqLooks) ra.nqLooks(looks); } catch (e) { note('crowd.nqLooks: ' + e.message); }
    try { if (names.length && ra.names) ra.names(names); } catch (e) { note('crowd.names: ' + e.message); }
    try { if (idRows.length && ra.nqIds) ra.nqIds(idRows); } catch (e) { note('crowd.nqIds: ' + e.message); }
    // người đi lại: avatar thêm, đi qua lại trên một đoạn thẳng (cập nhật vị trí mỗi khung theo dt mô phỏng)
    (spec.walkers || []).forEach((k, i) => {
      const id = 6000 + i, len = Math.hypot(k.to[0] - k.from[0], k.to[1] - k.from[1]) || 1, yaw = Math.atan2(k.to[0] - k.from[0], k.to[1] - k.from[1]);
      try { ra.enter(id, { x: k.from[0], z: k.from[1], y: hp.gh(k.from[0], k.from[1]), yaw, spd: k.speed, state: consts.MODE.WALK }, new Uint8Array([i * 53 & 255, 16, i * 7 % 22, 1, 0, 128, i & 3, 0]), serverNow() - 200); ids.push(id); walkers.push({ id, k, len, yaw, s: (i * 3.7) % len, dir: 1 }); } catch (e) { note('crowd.walker: ' + e.message); }
    });
    if (walkers.length) hp.world.updaters.push(S.walkHook = (dt) => { for (const wk of walkers) { wk.s += wk.dir * wk.k.speed * dt; if (wk.s > wk.len) { wk.s = wk.len; wk.dir = -1; } else if (wk.s < 0) { wk.s = 0; wk.dir = 1; } const u = wk.s / wk.len, x = lerp(wk.k.from[0], wk.k.to[0], u), z = lerp(wk.k.from[1], wk.k.to[1], u); try { ra.update(wk.id, { x, z, y: hp.gh(x, z), yaw: wk.dir > 0 ? wk.yaw : wk.yaw + Math.PI, spd: wk.k.speed, state: consts.MODE.WALK }, serverNow()); } catch (e) { /* bỏ khung này */ } } });
    S.crowd = { ra, hook, ids, rnd, tagged: idRows.length };
    return { count: ids.length, looks: looks.length, tagged: idRows.length, walkers: walkers.length, stats: ra.stats ? ra.stats() : null };
  }
  function crowdEmote({ emote = 3, share = 1 }) {
    if (!S.crowd) return false;
    let n = 0;
    for (const id of S.crowd.ids) if (S.crowd.rnd() < share) { try { S.crowd.ra.emote(id, emote); n++; } catch (e) { note('crowd.emote: ' + e.message); } }
    return n;
  }
  function disposeCrowd() {
    if (!S.crowd) return;
    const up = H().world?.updaters, i = up ? up.indexOf(S.crowd.hook) : -1;
    if (i >= 0) up.splice(i, 1);
    if (S.walkHook && up && up.indexOf(S.walkHook) >= 0) up.splice(up.indexOf(S.walkHook), 1);
    S.walkHook = null;
    try { S.crowd.ra.dispose(); } catch (e) { note('crowd.dispose: ' + e.message); }
    S.crowd = null;
  }

  // ---------- hành động (setup = chờ xong ở chế độ tự chạy; events = bắn tại khung, không chờ) ----------
  const key = (code, k) => { for (const type of ['keydown', 'keyup']) doc.dispatchEvent(new win.KeyboardEvent(type, { code, key: k || code, bubbles: true })); return true; };
  const ACTIONS = {
    async wait(a) { await sleep(Math.min(20, a.seconds || 1) * 1000); return true; },
    teleport(a) { const hp = H(); hp.teleport(a.at[0], a.at[1], (a.camYawDeg || 0) * Math.PI / 180, a.pitch ?? 0.3, a.dist ?? 14); if (a.yawDeg !== undefined) hp.pState.yaw = a.yawDeg * Math.PI / 180; return true; },
    time(a) { H().setTime(a.hour / 24); return true; },
    async outfit(a) { const hp = H(); if (!hp.player?.setCostumeOverride) throw new Error('player.setCostumeOverride không có'); hp.player.setCostumeOverride(a.costume ?? null); await hp.player.ready; return true; },
    input(a) { const i = H().input; if (!i) throw new Error('__hp.input không có'); for (const k of ['forward', 'right', 'run']) if (a[k] !== undefined) i[k] = a[k]; return true; },
    key(a) { return key(a.code, a.key); },
    click(a) { const el = doc.querySelector(a.selector); if (!el) throw new Error('không thấy ' + a.selector); el.click(); return true; },
    traffic(a) { const t = H().traffic; if (a.enabled !== undefined) t.setEnabled?.(!!a.enabled); if (a.walk !== undefined) t.setWalkDensity?.(a.walk); return true; },
    mountMoto(a) {
      const hp = H(), v = hp.vehicles.find((q) => q.type === (a.type || 'motorbike'));
      if (!v) throw new Error('không có xe ' + (a.type || 'motorbike'));
      const h = (a.headingDeg || 0) * Math.PI / 180;
      hp.teleport(a.at[0], a.at[1], h + Math.PI, 0.3, 8);
      v.pos.set(a.at[0], hp.pState.pos.y, a.at[1]); v.mesh.position.copy(v.pos); v.heading = h; v.vel = 0;
      hp.mount(v);
      if (!hp.pState.mounted) throw new Error('mount không thành công');
      return true;
    },
    placeCard(a) { const ps = H().world.placeSigns; if (!ps) throw new Error('world.placeSigns chưa sẵn sàng'); if (!ps.open(a.id)) throw new Error('placeSigns.open trả false: ' + a.id); return true; },
    placeCardClose() { H().world.placeSigns?.card?.close(); return true; },
    async phone(a) { (await mod('/js/phone/registry.js')).openPhone(a.app || undefined); return true; },
    async phoneClose() { (await mod('/js/phone/registry.js')).closePhone(); return true; },
    interact(a) { const hp = H(), it = hp.hooks.interactions(hp.pState.pos, S.game).find((i) => i.kind === a.kind); if (!it) throw new Error('không có tương tác ' + a.kind + ' trong tầm'); it.run(S.game); return true; },
    async chessSit(a) {
      const hp = H(), b = hp.board3d; if (!b) throw new Error('__hp.board3d không có');
      const state = await b.sit(a.table, { game: a.game || 'xiangqi', seat: a.seat });
      if (!state || state.state === 'idle') throw new Error('chess seat unavailable');
      // The interactive close-up hides the local body on layer 1; the film views the table from outside.
      hp.player.group.traverse((o) => { if (o.isMesh) o.layers.enable(0); });
      return state;
    },
    async chessPlay(a) { return H().board3d?.play(a.from, a.to); },
    landmarkProbe(a) { const entry = H().world.lmProc?.planned?.[a.id]; return entry?.info || null; },
    async kite(a) {
      const hp = H(), { KITE_SPOTS } = await mod('/js/shared/kite_spots.js');
      const spot = (KITE_SPOTS || []).find((s) => s.id === a.spot);
      if (!spot) throw new Error('không có bãi diều ' + a.spot);
      if (!hp.kite) { const m = await mod('/js/hobby/kite_world.js'); if (!S.game) throw new Error('chưa có gameCtx (móc frame)'); await m.createKiteWorld(S.game, { linked: true }); }
      if (!hp.kite) throw new Error('__hp.kite không được tạo');
      const r = await hp.kite.start(spot, a.kite || 'life2_kite_giay');
      if (r === false) throw new Error('kite launch refused');
      if (a.wind !== undefined) hp.kite.setWind?.(a.wind);
      return r !== false;
    },
    async nqReady() { const hp = H(); for (let i = 0; i < 200 && !hp.nq; i++) await sleep(100); if (!hp.nq) throw new Error('__hp.nq không có (nq2011 tắt?)'); await hp.nq.ready; return true; },
    async nqEnter(a) { await ACTIONS.nqReady(); return !!(await H().nq.qa.enter(a.cell)); },
    nqLeave() { H().nq?.qa.leave(); return true; },
    async nqAct(a) { return !!(await H().nq.qa.act(a.id)); },
    nqWalkTo(a) { return !!H().nq.qa.walkTo(a.id ?? a.to); },
    nqYardAct() { const ok = H().nq?.qa.yardAct(); if (!ok) throw new Error('yardAct trả false (chưa vào sân / sai pha lễ)'); return true; },
    nqDrum(a) { const d = H().nq?.qa.drum; if (!d) throw new Error('nq.qa.drum không có'); if (a.open !== false) d.open(); if (a.choose) d.choose(a.choose); if (a.strike) d.strike(a.strike); return true; },
    async crowd(a) { return spawnCrowd(a); },
    crowdEmote(a) { return crowdEmote(a); },
  };
  async function runAction(a, { wait = true, timeoutMs = 20000 } = {}) {
    const rec = { do: a.do, ok: false };
    try {
      const fn = ACTIONS[a.do];
      if (!fn) throw new Error('hành động không biết: ' + a.do);
      const r = fn(a);
      if (wait) rec.result = await withTimeout(r, timeoutMs, a.do);
      else if (r && typeof r.then === 'function') r.catch((e) => note(`event ${a.do}: ${e.message}`));
      rec.ok = true;
    } catch (e) { rec.error = String(e && e.message || e).slice(0, 300); note(`${a.do}: ${rec.error}`); }
    return rec;
  }

  function patchTimer() {
    if (S.timerPatched) return true;
    try {
      const T = H().THREE.Timer, orig = T.prototype.getDelta, clock = C();
      T.prototype.getDelta = function () { const d = clock.simDt; return d == null ? orig.call(this) : d; };
      S.timerPatched = true;
    } catch (e) { note('patchTimer: ' + e.message); }
    return S.timerPatched;
  }

  const api = {
    actions: Object.keys(ACTIONS),
    log: () => S.log.slice(),
    info() {
      const hp = H(), el = hp.renderer.domElement, gl = hp.renderer.getContext();
      const q = {};                                                  // bằng chứng chất lượng cho sidecar (đọc, không đổi gì)
      try {
        const attrs = gl.getContextAttributes ? gl.getContextAttributes() : null, rt = hp.post && hp.post.scenePass ? hp.post.scenePass.sceneRT : null, sun = hp.dayNight ? hp.dayNight.sun : null;
        q.msaa = rt && rt.samples ? rt.samples : attrs && attrs.antialias ? 4 : 0; q.antialias = q.msaa > 0; q.post = !!(hp.post && hp.post.composer);
        q.shadowMap = sun && sun.shadow ? [sun.shadow.mapSize.x, sun.shadow.mapSize.y] : null; q.shadows = !!hp.renderer.shadowMap.enabled;
        q.maxAnisotropy = hp.renderer.capabilities.getMaxAnisotropy(); q.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE); q.maxRenderbuffer = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
        const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS); q.maxViewport = vp ? [vp[0], vp[1]] : null; q.far = hp.camera.far;
      } catch (e) { q.error = String(e.message).slice(0, 120); }
      return { quality: q, tier: hp.tier, gpu: hp.gpu, canvas: [el.width, el.height], pixelRatio: hp.renderer.getPixelRatio(), dpr: win.devicePixelRatio, viewport: [win.innerWidth, win.innerHeight],
        contextLost: gl.isContextLost(), clock: C() ? C().state() : null, timerPatched: S.timerPatched, hasHooks: !!hp.hooks, hasInput: !!hp.input };
    },
    // Chuẩn bị 1 cảnh ở chế độ TỰ CHẠY. opts: { pixelRatio, seed, fps, expectCanvas:[w,h], duration }
    async begin(shot, opts) {
      const hp = H();
      if (!hp || !hp.teleport) throw new Error('window.__hp chưa sẵn sàng');
      if (!hp.hooks) throw new Error('__hp.hooks không có (cần ?qa=1 trên 127.0.0.1 — js/qagate.js)');
      S.shot = shot; S.opts = opts; S.active = false; S.t = 0; S.fired = 0; S.frameIndex = 0; S.labelScan = -1; S.lastPose = null; S.log.length = 0;
      if (!S.offs.length) {
        S.offs.push(hp.hooks.on('frame', onFrame), hp.hooks.on('rendered', () => { S.hookRenders++; }));
        hp.renderer.domElement.addEventListener('webglcontextlost', () => { S.lost = true; });
      }
      if (!S.style) { S.style = doc.createElement('style'); doc.head.append(S.style); }
      S.style.textContent = HIDE_CSS + (shot.hud === true ? '' : HUD_OFF_CSS);
      for (const d of doc.querySelectorAll('dialog[open]')) { try { d.close(); } catch (e) { /* đã đóng */ } }
      doc.getElementById('rotateDismiss')?.click();
      doc.querySelector('[data-coach="resident.later"]')?.click();
      doc.querySelector('#coach-overlay .lean-coach-close')?.click();
      try { hp.coach?.clear?.(); } catch (e) { /* không có coach */ }
      hp.pinQuality(true);
      // chất lượng tối đa mà game cho chỉnh lúc chạy: tầm nhìn xa, người đi đường nhiều, tắt tiết kiệm pin, tắt hiệu ứng thời tiết
      if (opts.maxQuality) { try { win.dispatchEvent(new win.CustomEvent('hp-graphics-change', { detail: { view: 'far', npc: 'high', battery: false, weather: false, shadows: true } })); } catch (e) { note('maxQuality: ' + e.message); } }
      hp.weather?.force?.('clear', true);
      hp.camOcclusion?.(shot.camera.move === 'game');
      if (opts.pixelRatio) hp.setPR(opts.pixelRatio);
      hp.setTime((((hourAt(0) % 24) + 24) % 24) / 24);
      if (shot.traffic) ACTIONS.traffic(shot.traffic);
      // chủ thể / điểm neo
      S.rail = null; S.anchor = null;
      const sub = shot.subject, setup = [];
      if (sub) {
        if (sub.rail) S.rail = makeRail(sub.rail, { speed: sub.speed ?? (sub.kind === 'moto' ? 9 : sub.kind === 'run' ? 7 : 3), start: sub.start ?? 0 });
        const r0 = S.rail ? S.rail.at(0) : { x: sub.at[0], z: sub.at[1], heading: (sub.yawDeg || 0) * Math.PI / 180 };
        if (sub.kind === 'moto') setup.push(await runAction({ do: 'mountMoto', at: [r0.x, r0.z], headingDeg: r0.heading * 180 / Math.PI }));
        else { hp.teleport(r0.x, r0.z, r0.heading + Math.PI, 0.3, 14); hp.pState.yaw = r0.heading; }
        if (sub.outfit) setup.push(await runAction({ do: 'outfit', costume: sub.outfit }));
        if (hp.player?.group) hp.player.group.visible = sub.visible !== false;
      } else {
        S.anchor = shot.anchor.slice();
        hp.teleport(S.anchor[0], S.anchor[1], 0, 0.3, 14);
      }
      for (const a of shot.setup || []) setup.push(await runAction(a));
      if (shot.crowd) setup.push(await runAction({ do: 'crowd', ...shot.crowd }));
      if (shot.chessHero) {
        const table = hp.scene.getObjectByName('life_chess-lake');
        const elder = table?.children.find((o) => o.isGroup && Math.abs(o.position.z + 1) < .01);
        if (!table || !elder) throw new Error('Native chess opponent not found');
        const { makeN1Player } = await mod('/js/n1_character.js');
        const hero = makeN1Player({ gender: 'male', costumeOverride: 'nq_cn' });
        await hero.ready;
        if (!hero.n1Ready || hero.n1Fallback) throw new Error('Dressed chess opponent failed to load');
        hero.group.name = 'promo_chess_opponent';
        hero.group.position.set(table.position.x, table.position.y - .44, table.position.z - 1);
        hero.sit(true, { seatTop: .4 }); hp.scene.add(hero.group);
        S.chessHero = hero; S.chessElder = elder; elder.visible = false;
        setup.push({ do: 'chessHero', ok: true, costume: 'nq_cn', nativeRig: true });
      }
      if (shot.stadiumPitch) {
        // Use the shipped penalty-mode furniture: regulation lines, nets and goals.
        S.stadium?.dispose();
        const { createPitchGoals } = await mod('/js/match4v4/pitch_goals.js');
        S.stadium = createPitchGoals({ scene: hp.scene, tier: hp.tier, penalty: true });
        if (!S.stadium) throw new Error('Stadium pitch furniture unavailable');
        setup.push({ do: 'stadiumPitch', ok: true });
      }
      // máy quay
      S.offs[0](); S.offs[0] = hp.hooks.on('frame', onFrame);
      const el = hp.renderer.domElement, aspect = el.width / el.height;
      const surf = surface();
      S.restore = { fov: hp.camera.fov };
      S.cam = createCamera(shot.camera, { duration: opts.duration ?? shot.duration, aspect, seed: opts.seed, ground: surf.ground });
      hp._aerialCam = shot.camera.move === 'game' ? null : hp.camera;
      S.events = (shot.events || []).slice().sort((a, b) => a.t - b.t);
      S.active = true;
      if (S.rail) applyRail(0); else holdAnchor();
      applyCamera(0, 0);
      const failed = setup.filter((r) => !r.ok);
      return { ok: true, setup, failed: failed.length, canvas: [el.width, el.height], aspect, canvasOk: !opts.expectCanvas || (el.width === opts.expectCanvas[0] && el.height === opts.expectCanvas[1]),
        surface: { footprints: surf.hasFootprints, trees: surf.treeCount }, info: api.info(), light: { dusk: S.dusk ?? null, duskResolved: !!S.duskResolved, hourStart: hourAt(0), hourEnd: hourAt(1) } };
    },
    // Kiểm đường máy với mặt đất/nhà/cây của game TRƯỚC khi quay. Trả báo cáo checkClearance.
    precheck(clearance = {}) {
      const shot = S.shot;
      if (shot.camera.move === 'game') return { ok: true, skipped: 'camera game', violations: [], warnings: [], stats: {} };
      const surf = surface(), hp = H(), dur = S.opts.duration ?? shot.duration;
      const y0 = subjectState()?.pos[1] ?? 2;
      const subjectAt = shot.subject ? (t) => { if (!S.rail) return subjectState(); const r = S.rail.at(t); return { pos: [r.x, Math.max(hp.gh(r.x, r.z), y0 - 0.5), r.z], yaw: r.heading }; } : null;
      const samples = sampleCamera(S.cam, { duration: dur, fps: 30, subjectAt });
      const rep = checkClearance(samples, surf, { maxRadius: (hp.PLAY_RADIUS || 1588) + 12, ...clearance });
      if (!surf.hasFootprints) rep.warnings.push({ kind: 'no-footprints', detail: '__hp.footprints không có: KHÔNG kiểm được nhà' });
      return rep;
    },
    engage(fps) { const st = C().engage(fps); patchTimer(); return { ...st, timerPatched: S.timerPatched }; },
    rebase(marks, seed) { const st = C().rebase(marks); if (seed != null) C().reseed(seed); S.cam?.reset(); return st; },
    release() { return C().release(); },
    async probe() {
      const hp = H(), info = hp.renderer.info;
      let busy = null;
      try { busy = (await mod('/js/assets.js')).assetsBusy(); } catch (e) { note('assetsBusy: ' + e.message); }
      let n1 = null; try { n1 = hp.player?.n1Status?.() || null; } catch (e) { /* bỏ qua */ }
      return { busy, lmPending: !!hp.world?.lmProc?.pending, tex: info.memory.textures, geo: info.memory.geometries, prog: info.programs ? info.programs.length : 0,
        n1: n1 ? !!(n1.loaded || n1.fallback) && !n1.loading : null, fonts: doc.fonts ? doc.fonts.status : 'loaded', lost: S.lost };
    },
    // Một khung. kind: 'hold' (mô phỏng đứng) | 'warm' | 'record'. i = chỉ số khung trong pha. capture: 'canvas' ⇒ trả PNG base64.
    frame(kind, i, capture, tOverride) {
      const hp = H(), clock = C(), shot = S.shot, fps = clock.fps;
      const t = kind === 'record' ? i / fps : (tOverride ?? 0);
      S.t = t; S.simDt = kind === 'hold' ? 0 : 1 / fps; S.frameIndex++;
      if (Array.isArray(shot.time) || shot.timeRel !== undefined) hp.setTime((((hourAt(clamp(t / (S.opts.duration ?? shot.duration), 0, 1)) % 24) + 24) % 24) / 24);
      if (S.rail) applyRail(t); else if (S.anchor) holdAnchor();
      if (kind === 'record') while (S.fired < S.events.length && S.events[S.fired].t <= t + 1e-9) runAction(S.events[S.fired++], { wait: false });
      if (shot.camera.move !== 'follow' && !(shot.camera.look === 'subject' || shot.camera.look?.subject)) applyCamera(t, 0);   // tư thế trước mô phỏng: cull/LOD dùng đúng máy
      const before = hp.renderer.info.render.frame, hooks0 = S.hookRenders;
      const st = clock.step({ sim: kind !== 'hold' });
      const lost = S.lost || hp.renderer.getContext().isContextLost();
      const rendered = hp.renderer.info.render.frame !== before || S.hookRenders !== hooks0;
      const el = hp.renderer.domElement;
      const out = { kind, i, t, rendered, lost, night: nightNow(), callbacks: st.callbacks, now: st.now, clockErrors: clock.errors.length, pr: hp.renderer.getPixelRatio(), cw: el.width, ch: el.height };
      if (lost || !rendered) return out;
      if (capture === 'canvas') {
        const url = hp.renderer.domElement.toDataURL('image/png');   // cùng tác vụ với lượt vẽ ⇒ bộ đệm còn nguyên (không cần preserveDrawingBuffer)
        out.png = url.slice(url.indexOf(',') + 1);
      }
      if (S.lastPose && (i % 30 === 0)) out.cam = { pos: S.lastPose.pos.map((v) => +v.toFixed(2)), look: S.lastPose.look.map((v) => +v.toFixed(2)), fov: +S.lastPose.fov.toFixed(2) };
      return out;
    },
    // Chờ trình duyệt đưa khung vừa vẽ lên màn (chỉ cần cho chụp cả trang). Không phụ thuộc rAF khi tab ẩn.
    presented() {
      const clock = C();
      return new Promise((res) => {
        let done = false; const fin = () => { if (!done) { done = true; res(true); } };
        if (clock.nativeRaf) clock.nativeRaf(() => clock.nativeRaf(fin));
        clock.nativeSetTimeout(fin, 250);
      });
    },
    end() {
      const hp = H();
      S.active = false;
      try {
        hp._aerialCam = null;
        if (S.restore) { hp.camera.fov = S.restore.fov; hp.camera.updateProjectionMatrix(); }
        if (hp.input) { hp.input.forward = 0; hp.input.right = 0; hp.input.run = false; }
        if (hp.player?.group) hp.player.group.visible = true;
        disposeCrowd();
        if (S.chessHero) { S.chessHero.group.removeFromParent(); S.chessHero.disposeN1(); S.chessHero = null; }
        if (S.chessElder) { S.chessElder.visible = true; S.chessElder = null; }
        S.stadium?.dispose(); S.stadium = null;
      } catch (e) { note('end: ' + e.message); }
      const kite = hp.kite?.session?.state;
      const chess = hp.board3d?.state?.();
      return { log: S.log.slice(), clockErrors: C() ? C().errors.slice(0, 20) : [],
        activity: { kite: kite ? { x: kite.x, y: kite.y, z: kite.z, mode: kite.mode, length: kite.L } : null, fish: doc.querySelector('#hobbyHud')?.dataset?.phase || null, chess: chess?.state || null, chessMoveNo: chess?.snapshot?.moveNo ?? null, chessLastMove: chess?.snapshot?.last ?? null } };
    },
  };
  return api;
}

export function install(win = globalThis, deps) { win.__promo = createPromoRuntime(win, deps); return true; }
