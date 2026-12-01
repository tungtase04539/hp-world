// One installed box-helper CPU browser; CDP reuses that process for every view and flag-off navigation.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
// Complete the real opt-in entry flow before inspecting transit; never force-click through a modal.
export async function settleV2Entry(page) {
  const layer = page.locator('.v2-origin-layer');
  if (!(await layer.count()) || !(await layer.isVisible())) return false;
  await layer.locator('.v2-origin-button').click({ timeout: 60000 });
  await layer.waitFor({ state: 'hidden', timeout: 60000 });
  return true;
}

// Dismiss through real controls. Never hide a blocking layer to manufacture a clean frame.
export async function settleOverlays(page) {
  const dismissed = [];
  // Portrait can cover origin; confirming origin can open the story scene.
  for (const [selector, button] of [
    ['#rotateHint', '#rotateDismiss'], ['.v2-origin-layer', '.v2-origin-button'],
    ['#v2-story-scene', 'button'], ['#v2-story-book', 'button'],
  ]) {
    const layer = page.locator(selector);
    if (!(await layer.count()) || !(await layer.isVisible())) continue;
    if (selector === '.v2-origin-layer') await settleV2Entry(page);
    else {
      await layer.locator(button).first().click({ timeout: 60000 });
      await layer.waitFor({ state: 'hidden', timeout: 60000 });
    }
    dismissed.push(selector);
  }
  return dismissed;
}

export function layoutOverlaps(transit, controls) {
  return transit.flatMap(a => controls.filter(b => a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y).map(b => ({ transit: a.id, control: b.id })));
}

export async function visibleOverlays(page) {
  return page.evaluate(() => [...document.querySelectorAll(
    '.v2-origin-layer,.v2-story-scene,.v2-story-book,#rotateHint,dialog[open],[aria-modal="true"],#titleScreen',
  )].filter(e => e.checkVisibility() && getComputedStyle(e).opacity !== '0')
    .map(e => ({ id: e.id, className: e.className, text: e.textContent.slice(0, 180) })));
}

export async function runShooter(argv = process.argv.slice(2)) {
const arg = (key, fallback) => {
  const i = argv.indexOf('--' + key); return i < 0 ? fallback : argv[i + 1];
};
const out = path.resolve(arg('out', '/work/evidence/g15df')), shotDir = path.join(out, 'shots');
fs.mkdirSync(shotDir, { recursive: true });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer(); s.on('error', reject); s.listen(0, '127.0.0.1', () => { const port = s.address().port; s.close(() => resolve(port)); });
});
const summary = { pass: false, sessions: 1, launcher: '/opt/box/game-shot.mjs', phase: 'init',
  ridingGate: 'FAIL: server PILLION has no assigned scheduled driver/seat; no buy or rider movement',
  scope: 'G15c absent: manual CONTRACT ctx from real QA scene/camera/player/map/hooks. Deck and onboard strip are labelled QA fixtures.',
  hardwareProof: false, performanceClaim: false, screenshots: [], errors: [], consoleErrors: [], failedRequests: [], profiles: [] };
const save = () => fs.writeFileSync(path.join(out, 'shots_summary.json'), JSON.stringify(summary, null, 2) + '\n');
const stage = value => { summary.phase = value; save(); console.log('G15d QA: ' + value); };
let helper = null, helperExit = null, browser = null, world = null;
const observed = new WeakSet();
function observe(page) {
  if (observed.has(page)) return; observed.add(page);
  page.on('pageerror', error => { summary.errors.push(String(error.message || error)); save(); });
  page.on('console', message => { if (message.type() === 'error') { summary.consoleErrors.push(message.text().slice(0, 1000)); save(); } });
  page.on('requestfailed', request => {
    if (!/ERR_ABORTED/.test(request.failure()?.errorText || '')) summary.failedRequests.push({ url: request.url(), error: request.failure()?.errorText });
  });
  page.on('response', response => { if (response.status() >= 400) summary.failedRequests.push({ url: response.url(), status: response.status() }); });
}
async function enter(page) {
  await page.waitForFunction(() => window.__hp?.teleport && !document.querySelector('#startBtn')?.classList.contains('loading'),
    null, { timeout: 600000 });
  await page.evaluate(() => {
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
    const solo = document.querySelector('#mpSolo'), start = document.querySelector('#startBtn');
    if (!document.querySelector('#titleScreen')?.classList.contains('hidden')) {
      if (solo && !solo.disabled && getComputedStyle(solo).display !== 'none') solo.click(); else start?.click();
    }
  });
  await page.waitForFunction(() => document.querySelector('#titleScreen')?.classList.contains('hidden'), null, { timeout: 600000 });
  await pause(1000);
  summary.dismissed = [...(summary.dismissed || []), ...await settleOverlays(page)];
}

try {
  if (!fs.existsSync('/opt/box/game-shot.mjs')) throw Error('Installed box game-shot helper required');
  summary.sourceHashes = Object.fromEntries(['js/v2/transit.js', 'js/v2/transit_meshes.js', 'js/v2/transit_ui.js',
    'js/v2/vehicle_kit_transit.js', 'assets/v2/d7/ferry_bow_eye.svg', 'content/v2/transit_geo.json'].map(file =>
    [file, createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')]));
  const reuse = argv.includes('--reuse') ? JSON.parse(fs.readFileSync(path.join(out, 'session.json'))) : null;
  const port = reuse?.port || await freePort(), chromePort = reuse?.chromePort || await freePort();
  if (!reuse) {
  const log = fs.openSync(path.join(out, 'game-shot.log'), 'w');
  helper = spawn(process.execPath, ['/opt/box/game-shot.mjs', '--root', root, '--out', out, '--name', 'helper',
    '--port', String(port), '--path', '/index.html?quality=lite&v2=1&aq=0&labels=0&timefreeze=1&weather=clear',
    '--time', '10', '--shots', '2', '--every-s', '3600', '--settle-s', '5', '--frames', '0',
    '--w', '960', '--h', '540', '--title-shot', 'off', '--ready-timeout-s', '900', '--timeout-s', '7200',
    '--chrome-arg', '--touch-events=enabled', '--chrome-arg', '--remote-debugging-port=' + chromePort], { cwd: root, stdio: ['ignore', log, log] });
  fs.closeSync(log);
  helper.on('exit', (code, signal) => { helperExit = { code, signal }; });
  helper.on('error', error => { helperExit = { code: 1, error: String(error) }; });
  }
  const pw = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';
  const { chromium } = await import(pw.startsWith('file:') ? pw : pathToFileURL(pw).href);
  stage('connect to installed helper');
  for (let i = 0; i < 120; i++) {
    try { browser = await chromium.connectOverCDP('http://127.0.0.1:' + chromePort, { timeout: 1500 }); break; }
    catch { if (helperExit) throw Error('Helper exited before CDP'); await pause(1000); }
  }
  if (!browser) throw Error('Helper CDP unavailable');
  const context = browser.contexts()[0];
  await context.route('**/favicon.ico', route => route.fulfill({ status: 204, body: '' }));
  context.pages().forEach(observe); context.on('page', observe);
  if (!reuse) fs.writeFileSync(path.join(out, 'session.json'), JSON.stringify({ port, chromePort, pid: helper.pid }) + '\n');
  for (let i = 0; i < 120 && !world; i++) { world = context.pages().find(page => page.url().includes('/index.html')); if (!world) await pause(1000); }
  if (!world) throw Error('No helper game page');
  const keepWorld = !!reuse && argv.includes('--keep-world') && await world.evaluate(() => !!window.__hp);
  if (reuse && !keepWorld) {
    const touch = await context.newCDPSession(world);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await touch.detach();
  }
  if (reuse && !keepWorld) await world.goto('http://127.0.0.1:' + port + '/index.html?quality=lite&v2=1&qa=1&aq=0&labels=0&time=10&timefreeze=1&weather=clear', { waitUntil: 'domcontentloaded', timeout: 180000 });
  stage('wait for real game entry');
  if (keepWorld) await world.evaluate(() => window.g15dQA?.dispose());
  else { await enter(world); await pause(5000); }
  summary.chromium = browser.version();
  summary.liveDiag = await world.evaluate(() => {
    const h = window.__hp;
    return { tier: h.tier, gpu: h.gpu, diag: h.diag(), traffic: h.traffic.check(), stats: h.traffic.stats(),
      npc4: h.npc4?.check(), boats: h.vehicles.map(v => ({ type: v.type, x: v.pos.x, z: v.pos.z, land: v.land, height: h.gh(v.pos.x, v.pos.z) })),
      assets: h.assetFetchLog?.() };
  });
  fs.writeFileSync(path.join(out, 'live_diag.json'), JSON.stringify(summary.liveDiag, null, 2) + '\n');
  // QA only: step the same world manually; no CPU frame time/FPS numbers are collected.
  await world.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await pause(1000);
  stage('manual CONTRACT ctx');
  const worldCopyPresent = fs.existsSync(path.join(root, 'content/v2/world_copy.json'));
  summary.worldCopyPresent = worldCopyPresent;
  const install = async () => {
  summary.ports = await world.evaluate(async ({ worldCopyPresent }) => {
    const h = window.__hp, THREE = h.THREE; h.setTime?.(10 / 24);
    const [transit, map, ui, rules, clock, uiModule, meshModule] = await Promise.all([
      import('/js/v2/transit.js'), import('/js/map2/index.js'), import('/js/ui.js'),
      import('/js/shared/v2/world/schedule.js'), import('/js/shared/v2/clock.js'),
      import('/js/v2/transit_ui.js'), import('/js/v2/transit_meshes.js'),
    ]);
    const tables = Object.fromEntries(await Promise.all(['transit', 'transit_geo', 'world_v2', 'objects', 'events', 'economy', 'needs']
      .map(async key => [key, await (await fetch('/content/v2/' + key + '.json')).json()])));
    if (worldCopyPresent) {
      const optionalCopy = await fetch('/content/v2/world_copy.json');
      if (!optionalCopy.ok) throw Error('Injected world copy failed to load');
      tables.world_copy = await optionalCopy.json();
    }
    const stop = tables.transit_geo.stops.find(s => s.code === 'S04');
    const arrival = rules.nextArrivals(tables, stop.id, clock.V2_CLOCK_EPOCH_MS, 1).find(a => a.routeId === '01' && a.busIndex === 0);
    let time = Math.ceil(arrival.arrivalMs) + 4000, prompt = null, modal = false, pose = null, buyCalls = 0, poseCalls = 0, modeCalls = 0;
    const escape = value => value.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
    const unprompt = h.hooks.addInteraction(() => prompt ? [{ kind: 'v2transit', d: 0, label: prompt.text, run: prompt.use }] : []);
    const unpose = h.hooks.addPose(() => pose);
    const ctx = { scene: h.scene, camera: h.camera, tier: h.tier, solo: true, tables, nowMs: () => time,
      player: { pos: () => h.pState.pos, yaw: () => h.pState.yaw,
        setPose(x, z, yaw) { poseCalls++; pose = { x, z, yaw, sit: true }; },
        setRiding() { modeCalls++; throw Error('No authorized scheduled passenger mode'); } },
      prompt: { show(id, text, key, use) { prompt = { id, text, key, use }; ui.setPrompt('<b>' + key + '</b> — ' + escape(text)); },
        hide(id) { if (prompt?.id === id) { prompt = null; ui.setPrompt(''); } } },
      toast: ui.toast, map: { registerLayer: map.registerLayer, setDestination: map.setDestination },
      buy: async () => { buyCalls++; return { ok: false, code: 'world_buy_unbound' }; },
      uiState: () => ({ phoneOpen: modal, mounted: !!h.pState.mounted, sitting: !!h.pState.sit }),
    };
    h.teleport(stop.x, stop.z, 0, .2, 12); h.player.group.position.copy(h.pState.pos);
    const dispose = await transit.startTransit(ctx); await dispose.ready;
    const group = h.scene.getObjectByName('v2transit');
    if (!group) throw Error('G15d group not installed');
    const scope = document.createElement('div'); scope.id = 'g15dScope';
    scope.style.cssText = 'position:fixed;left:12px;top:12px;max-width:calc(100vw - 24px);padding:6px 10px;z-index:60;background:#13263aeb;color:#f2f6fa;font:12px/18px "Be Vietnam Pro",sans-serif;border-radius:8px;pointer-events:none';
    scope.textContent = 'QA độc lập · G15c chưa gộp · lên xe đang khóa'; document.body.append(scope);
    const deckBox = tables.transit_geo.ferry.south.pontoon, surface = await import('/js/terrain.js');
    const deckGeo = new THREE.BoxGeometry(deckBox.hu * 2, .15, deckBox.hn * 2);
    const deckMat = new THREE.MeshBasicMaterial({ color: 0x7b8588, wireframe: true, transparent: true, opacity: .35, depthWrite: false });
    const deck = new THREE.Mesh(deckGeo, deckMat); deck.name = 'g15d-QA-temporary-deck';
    deck.userData.gfxSys = 'actors'; deck.userData.qaFixture = true;
    deck.position.set(deckBox.c[0], surface.waterLevelAt(...deckBox.c) + .65 - .075, deckBox.c[1]);
    deck.visible = false; h.scene.add(deck);
    const request = uiModule.createAlightRequest();
    let previewModel = null;
    const previewAction = event => {
      if (!previewModel || (event && (event.repeat || event.key?.toLowerCase() !== 'e'))) return;
      request.toggle(previewModel.nextStopId);
      previewModel = { ...previewModel, requested: !!request.target() }; previewUI.render(previewModel);
    };
    document.addEventListener('keydown', previewAction);
    // Pointer action uses the same exported UI; no runtime rider/controller is created.
    const previewUI = uiModule.createTransitUI({ tables, doc: document, onAction: () => previewAction() });
    const draw = () => {
      h.camera.updateMatrixWorld(); h.renderer.info.reset(); h.renderer.render(h.scene, h.camera);
      return { calls: h.renderer.info.render.calls, triangles: h.renderer.info.render.triangles };
    };
    const counts = () => {
      group.visible = false; const baseline = draw(); group.visible = true; const candidate = draw();
      return { baseline, candidate, deltaCalls: candidate.calls - baseline.calls, deltaTriangles: candidate.triangles - baseline.triangles,
        transit: dispose.inspect().rendering, fixtureDeckCalls: deck.visible ? 1 : 0 };
    };
    const cameraAt = (state, offset, target = [0, 1.4, 0]) => {
      const matrix = new THREE.Matrix4().makeRotationY(state.yaw); matrix.setPosition(state.x, surface.groundHeight(state.x, state.z), state.z);
      h.camera.position.copy(new THREE.Vector3(...offset).applyMatrix4(matrix));
      h.camera.lookAt(new THREE.Vector3(...target).applyMatrix4(matrix)); h.camera.fov = 48;
      h.camera.aspect = innerWidth / innerHeight; h.camera.updateProjectionMatrix();
    };
    function view(kind) {
      modal = false; ui.setPrompt(''); map.closeMap(); document.querySelector('#phoneClose')?.click(); previewModel = null; previewUI.render(null); request.cancel(); deck.visible = false;
      document.querySelector('#hud-map')?.removeAttribute('hidden');
      if (kind === 'ferry') {
        time = Math.ceil(clock.V2_CLOCK_EPOCH_MS + clock.GAME_DAY_S * 1000 * 5 / 24) + 90000;
        h.teleport(...deckBox.c, 0, .2, 12); h.pState.pos.y = deck.position.y + .075;
        h.player.group.position.copy(h.pState.pos); h.hooks.emit('frame', .016, 0, {});
        deck.visible = true; h.camera.position.set(-278, 5, -992); h.camera.lookAt(-262, innerWidth < 480 ? -3 : .9, -973.5);
        h.camera.fov = 48; h.camera.aspect = innerWidth / innerHeight; h.camera.updateProjectionMatrix();
        scope.textContent = 'QA · khung pontoon tạm bến nam · G15c chưa gộp · chưa lên đò'; scope.style.top = '12px';
      } else {
        time = Math.ceil(arrival.arrivalMs) + 4000; h.teleport(stop.x, stop.z, 0, .2, 12);
        h.player.group.position.copy(h.pState.pos); h.hooks.emit('frame', .016, 0, {});
        const bus = h.v2transit.buses().find(b => b.routeId === '01' && b.busIndex === 0);
        cameraAt(bus, innerWidth < 480 ? [-20, 8, 24] : [-12, 5, 14], innerWidth < 480 ? [0, -4, 0] : [0, 1.4, 0]);
        scope.textContent = 'QA độc lập · S04 · G15c chưa gộp · lên xe đang khóa';
        if (kind === 'onboard') {
          const route = tables.transit.routes.find(r => r.id === bus.routeId);
          const next = tables.transit.positions.find(p => p.id === bus.nextStopId);
          const upcoming = rules.nextArrivals(tables, next.id, time, h.tier)
            .find(a => a.routeId === bus.routeId && a.busIndex === bus.busIndex);
          const waitMs = Math.max(0, upcoming.arrivalMs - time), nextIndex = route.stops.indexOf(next.id);
          const waitText = waitMs < 60000
            ? uiModule.transitText(tables, 'vi', 'stopCard', 'seconds', { seconds: Math.ceil(waitMs / 1000) })
            : uiModule.transitText(tables, 'vi', 'stopCard', 'nextBus', { minutes: Math.ceil(waitMs / 60000) });
          previewModel = { kind: 'onboard', preview: true, routeId: bus.routeId, nextStopId: next.id, nextStopName: next.name.vi, waitText,
            stops: route.stops.map((id, i) => ({ name: tables.transit.positions.find(p => p.id === id).name.vi,
              next: id === next.id, passed: i < nextIndex })), requested: false };
          modal = true; h.hooks.emit('frame', .016, 0, {}); previewUI.render(previewModel);
          document.querySelector('#hud-map')?.setAttribute('hidden', '');
          scope.style.top = '112px';
          scope.textContent = 'QA fixture fake ctx · chỉ xem dải/nút xuống · chưa có chuyến đi';
        } else scope.style.top = '12px';
      }
      h.hooks.emit('frame', .016, 0, {});
      if (previewModel) previewUI.render(previewModel);
      return counts();
    }
    async function profileStats() {
      const results = []; group.visible = false; const baseline = draw();
      for (const [profile, tier] of [['T0', 0], ['T1', 1], ['T2M', 2], ['T2', 2], ['T3', 3]]) {
        const selected = rules.busesFor(tables, tier), mesh = meshModule.createTransitMeshes({
          scene: h.scene, camera: h.camera, tier, profile, buses: selected, tables, doc: document,
        });
        await mesh.ready;
        mesh.update(selected.map(b => rules.busStateAt(tables, b.routeId, b.busIndex, time)),
          [0, 1].map(i => rules.ferryStateAt(tables, i, time)));
        const candidate = draw(), stats = mesh.stats();
        results.push({ profile, tier, baseline, candidate, deltaCalls: candidate.calls - baseline.calls, ...stats,
          gfxWorld3aActorShareCalls: ({ T3: 97.5, T2: 75, T2M: 39, T1: 27, T0: null })[profile],
          shareNote: '15% provisional share is shared with ALL traffic/NPC/actors; CPU calls/bytes are functional counts only' });
        mesh.dispose();
      }
      group.visible = true; draw(); return results;
    }
    let mapTarget = null;
    window.g15dQA = { view, counts, profileStats, inspect: dispose.inspect,
      prompt: () => prompt ? { text: prompt.text, key: prompt.key } : null, request: () => request.target(), calls: () => ({ buyCalls, poseCalls, modeCalls }),
      async mapView(kind) {
        modal = true; previewModel = null; previewUI.render(null); h.hooks.emit('frame', .016, 0, {});
        const points = kind === 'bus' ? tables.transit_geo.routes.flatMap(r => r.drivePath) : tables.transit.ferry.route;
        const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
        mapTarget = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
        h.teleport(...(kind === 'ferry' ? deckBox.c : [mapTarget.x, mapTarget.z]), 0, .2, 12);
        const phone = await import('/js/phone/registry.js'); phone.openPhone('maps');
        scope.textContent = 'QA · lớp ' + kind + ' · 25/60 marker LITE'; scope.style.top = '12px';
      },
      mapCenter: () => ({ desired: mapTarget, actual: { x: h.pState.pos.x, z: h.pState.pos.z } }),
      axles() {
        const bus = h.v2transit.buses().find(b => b.routeId === '01' && b.busIndex === 0);
        const mesh = group.getObjectByName('v2transit-bus-open'), body = mesh.geometry.userData;
        const m = new THREE.Matrix4(); mesh.getMatrixAt(0, m);
        return { bus, halt: stop.halt, centerGround: surface.groundHeight(bus.x, bus.z),
          wheels: body.wheels.map(w => {
            const bounds = new THREE.Box3(), vertices = mesh.geometry.attributes.position;
            for (let i = w.start; i < w.start + w.count; i++) bounds.expandByPoint(new THREE.Vector3().fromBufferAttribute(vertices, i));
            const local = bounds.getCenter(new THREE.Vector3()), radius = (bounds.max.y - bounds.min.y) / 2;
            const point = local.clone().applyMatrix4(m);
            const ground = surface.groundHeight(point.x, point.z);
            return { id: w.id, local: local.toArray(), world: point.toArray(), ground,
              bottom: point.y - radius, clearance: point.y - radius - ground };
          }) };
      },
      dispose() { previewUI.dispose(); dispose(); unprompt(); unpose(); document.removeEventListener('keydown', previewAction);
        scope.remove(); deck.removeFromParent(); deckGeo.dispose(); deckMat.dispose(); },
    };
    return { scene: '__hp.scene', camera: '__hp.camera', player: '__hp.pState + gamehooks.addPose (never called)',
      prompt: 'gamehooks.addInteraction + ui.setPrompt', map: 'existing map2 named exports', buy: 'unbound refusal; no fake success',
      riding: 'unbound; hard refusal', view: 'runtime camera/tracker callbacks unbound; labelled UI preview only' };
  }, { worldCopyPresent });
  };
  await install();
  const cdp = await context.newCDPSession(world);
  let round = fs.readdirSync(shotDir).filter(n => /^round-\d+$/.test(n)).reduce((max, n) => Math.max(max, Number(n.slice(6))), 0);
  async function viewport(width, height) {
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: width < 480, maxTouchPoints: 1 });
    await world.setViewportSize({ width, height });
    if (width < 480) await world.evaluate(async () => (await import('/js/input.js')).showTouchUI());
    else await world.mouse.move(width - 2, height - 2);
    summary.dismissed = [...(summary.dismissed || []), ...await settleOverlays(world)];
  }
  async function joystick(on) {
    await cdp.send('Input.dispatchTouchEvent', { type: on ? 'touchStart' : 'touchEnd',
      touchPoints: on ? [{ x: 78, y: 756, id: 0 }] : [] });
  }
  async function capture(name, kind, width, height) {
    stage(name); await viewport(width, height);
    const data = await world.evaluate(kind => window.g15dQA.view(kind), kind);
    if (width < 480) await joystick(true);
    const overlays = await visibleOverlays(world);
    if (overlays.length) throw Error('Blocking overlays: ' + JSON.stringify(overlays));
    const layout = await world.evaluate(() => {
      const rect = e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className,
        x: r.x, y: r.y, w: r.width, h: r.height, bottom: innerHeight - r.bottom, right: innerWidth - r.right, text: e.textContent }; };
      const visible = selector => [...document.querySelectorAll(selector)].filter(e => e.checkVisibility()).map(rect);
      return { transit: visible('.v2-transit-card,.v2-transit-strip,.v2-transit-alight'),
        controls: visible('#joystick,#touchControls button'), touch: document.body.classList.contains('touch') };
    });
    const overlaps = layoutOverlaps(layout.transit, layout.controls);
    const file = `shots/round-${round}/${name}.png`;
    await world.screenshot({ path: path.join(out, file), timeout: 180000 });
    if (width < 480) await joystick(false);
    const axles = kind === 'bus' ? await world.evaluate(() => window.g15dQA.axles()) : null;
    const prompt = await world.evaluate(() => window.g15dQA.prompt());
    const record = { name, file, viewport: { width, height }, ...data, layout, overlaps, overlays, axles, prompt,
      fixture: kind === 'onboard' ? 'fake ctx UI only; no ride or authority' : kind === 'ferry' ? 'temporary pontoon only' : null };
    summary.screenshots.push(record); save();
    return record;
  }
  async function captureMap(name, kind, width, height) {
    stage(name); await viewport(width, height);
    await world.evaluate(kind => window.g15dQA.mapView(kind), kind);
    await world.locator('#map2Canvas').waitFor({ state: 'visible', timeout: 60000 });
    if (width < 480) await world.getByRole('button', { name: 'Đầy', exact: true }).click();
    await world.locator('#map2Locate').click({ timeout: 60000 });
    // Use existing map controls; each draw reflects one enabled transit layer.
    await world.evaluate(kind => {
      if (innerWidth >= 480 && !document.querySelector('#phone')?.classList.contains('phoneExpanded')) document.querySelector('#map2Expand')?.click();
      const set = (label, enabled) => {
        const button = [...document.querySelectorAll('#map2Layers button')].find(b => b.textContent.startsWith(label));
        if (!button) throw Error('Missing map layer: ' + label);
        if ((button.getAttribute('aria-pressed') === 'true') !== enabled) button.click();
      };
      set('Xe buýt', kind === 'bus'); set('Đò', kind === 'ferry');
      const canvas = document.querySelector('#map2Canvas');
      // Normalize zoom first (90m clamp), then use the same scale for both viewports.
      for (let i = 0; i < 50; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
      const steps = kind === 'bus' ? 21 : innerWidth >= 480 ? 16 : 11;
      for (let i = 0; i < steps; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
      if (!document.querySelector('#map2LayerPanel').hidden) document.querySelector('#map2LayerButton').click();
    }, kind);
    await pause(500);
    // Center source geometry in the area between the real search/filter controls and map sheet.
    // A water teleport is clamped by the game; move the MAP with its existing drag control instead.
    const pan = await world.evaluate(kind => {
      const c = document.querySelector('#map2Canvas').getBoundingClientRect();
      const top = document.querySelector('#map2Filters').getBoundingClientRect().bottom + 12;
      const bottom = document.querySelector('#map2Sheet').getBoundingClientRect().top - 12;
      const { desired, actual } = window.g15dQA.mapCenter();
      const steps = kind === 'bus' ? 21 : innerWidth >= 480 ? 16 : 11;
      const ppm = c.width / Math.min(3200, 90 * 1.2 ** steps);
      for (let y = top + 20; y < bottom - 20; y += 30) for (let x = c.left + 24; x < c.right - 24; x += 60) {
        if (document.elementFromPoint(x, y)?.id !== 'map2Canvas') continue;
        return { x, y, dx: -(desired.x - actual.x) * ppm,
          dy: (top + bottom) / 2 - (c.top + c.height / 2) - (desired.z - actual.z) * ppm };
      }
      throw Error('No unoccluded map canvas drag target');
    }, kind);
    await world.mouse.move(pan.x, pan.y); await world.mouse.down();
    await world.mouse.move(pan.x + pan.dx, pan.y + pan.dy, { steps: 3 }); await world.mouse.up();
    const overlays = await visibleOverlays(world);
    // The map phone itself is intended here; no entry/story/portrait layer is allowed.
    const blocking = overlays.filter(e => e.id !== 'phone');
    if (blocking.length) throw Error('Map covered by: ' + JSON.stringify(blocking));
    const record = await world.evaluate(() => ({ ...window.g15dQA.counts(),
      layers: [...document.querySelectorAll('#map2Layers button')].map(b => ({ text: b.textContent, on: b.getAttribute('aria-pressed') })),
      canvas: { width: document.querySelector('#map2Canvas').width, height: document.querySelector('#map2Canvas').height } }));
    const file = `shots/round-${round}/${name}.png`;
    await world.screenshot({ path: path.join(out, file), timeout: 180000 });
    summary.screenshots.push({ name, kind, file, viewport: { width, height }, ...record, overlays: blocking }); save();
  }
  for (;;) {
    round++; summary.round = round; summary.screenshots = [];
    fs.mkdirSync(path.join(shotDir, 'round-' + round), { recursive: true });
    await capture('01-s04-pc', 'bus', 1280, 720);
    await world.keyboard.press('e');
    summary.closedGate = await world.evaluate(() => ({ prompt: window.g15dQA.prompt(), calls: window.g15dQA.calls() }));
    await capture('02-s04-phone', 'bus', 390, 844);
    await capture('03-onboard-fixture-pc', 'onboard', 1280, 720);
    await world.locator('.v2-transit-alight').click(); summary.requestToggle = await world.evaluate(() => window.g15dQA.request());
    await world.locator('.v2-transit-alight').click(); summary.requestCancel = await world.evaluate(() => window.g15dQA.request());
    await capture('04-onboard-fixture-phone', 'onboard', 390, 844);
    await world.locator('.v2-transit-alight').click(); summary.phoneToggle = await world.evaluate(() => window.g15dQA.request());
    await world.locator('.v2-transit-alight').click(); summary.phoneCancel = await world.evaluate(() => window.g15dQA.request());
    await capture('05-ferry-south-pc', 'ferry', 1280, 720);
    await capture('06-ferry-south-phone', 'ferry', 390, 844);
    await captureMap('07-map-bus-pc', 'bus', 1280, 720);
    await captureMap('08-map-bus-phone', 'bus', 390, 844);
    await captureMap('09-map-ferry-pc', 'ferry', 1280, 720);
    await captureMap('10-map-ferry-phone', 'ferry', 390, 844);
    fs.writeFileSync(path.join(out, `round-${round}.json`), JSON.stringify(summary, null, 2) + '\n');
    if (!argv.includes('--review')) break;
    // Agent visual inspection checkpoint, not user permission. Repeat navigates in this SAME browser.
    stage('review round ' + round + ': write review.json with action finish, repeat or reload');
    const reviewFile = path.join(out, 'review.json');
    while (!fs.existsSync(reviewFile)) { if (helperExit) throw Error('Helper exited during review'); await pause(1000); }
    const review = JSON.parse(fs.readFileSync(reviewFile)); fs.unlinkSync(reviewFile);
    summary.visualReview = review;
    if (review.action === 'finish') break;
    if (review.action === 'reload') {
      const updated = await import(pathToFileURL(fileURLToPath(import.meta.url)).href + '?review=' + Date.now());
      Object.assign(summary, await updated.runShooter([...argv.filter(a => a !== '--reuse'), '--reuse']));
      return summary;
    }
    if (review.action !== 'repeat') throw Error('Unknown review action');
    await world.evaluate(() => window.g15dQA.dispose());
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await world.goto('http://127.0.0.1:' + port + '/index.html?quality=lite&v2=1&qa=1&aq=0&labels=0&time=10&timefreeze=1&weather=clear',
      { waitUntil: 'domcontentloaded', timeout: 180000 });
    await enter(world);
    await world.evaluate(() => { window.requestAnimationFrame = () => 0; }); await pause(1000);
    await install();
  }
  stage('per-profile calls/triangles/geometry/texture bytes');
  await viewport(1280, 720); await world.evaluate(() => window.g15dQA.view('bus'));
  summary.profiles = await world.evaluate(() => window.g15dQA.profileStats());
  fs.writeFileSync(path.join(out, 'profiles.json'), JSON.stringify(summary.profiles, null, 2) + '\n');
  summary.finalCalls = await world.evaluate(() => window.g15dQA.calls());
  summary.assets = await world.evaluate(() => window.__hp.assetFetchLog?.());
  const lastAssets = new Map((summary.assets || []).filter(e => e?.url).map(e => [e.url, e]));
  summary.failedAssets = [...lastAssets.values()].filter(e => e.error);
  await world.evaluate(() => { window.g15dQA.dispose(); delete window.g15dQA; });
  stage('flag-off navigation');
  const offRequests = [], offAll = [];
  const recordOff = request => {
    const pathname = new URL(request.url()).pathname;
    offAll.push({ path: pathname, type: request.resourceType() });
    if (pathname.startsWith('/js/v2/')) offRequests.push(pathname);
  };
  world.on('request', recordOff);
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await viewport(640, 360);
  const offURL = 'http://127.0.0.1:' + port + '/index.html?quality=lite&qa=1&aq=0&labels=0&time=10&timefreeze=1&weather=clear';
  await world.goto(offURL, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await enter(world); await pause(2000);
  summary.flagOff = { url: offURL, pass: offRequests.length === 0, jsV2Requests: offRequests, requests: offAll,
    debugAbsent: await world.evaluate(() => !window.__hp.v2transit), sameBrowserSession: true, cacheDisabled: true };
  await world.screenshot({ path: path.join(shotDir, '11-flag-off.png'), timeout: 180000 });
  world.off('request', recordOff);
  summary.flagOff.pass = offRequests.length === 0 && summary.flagOff.debugAbsent;
  fs.writeFileSync(path.join(out, 'flag_off_proof.md'), [
    '# Flag off: ' + (summary.flagOff.pass ? 'PASS' : 'FAIL'), '',
    'Navigation: ' + offURL, 'Same CPU Chromium session; service workers blocked; HTTP cache disabled.',
    'Entered game; observed ' + offAll.length + ' network requests through entry + 2 seconds.',
    '/js/v2/ requests: ' + offRequests.length, 'Transit debug absent: ' + summary.flagOff.debugAbsent, '',
    '```json', JSON.stringify(offAll, null, 2), '```', '',
  ].join('\n'));
  const t = summary.liveDiag.traffic, s = summary.liveDiag.stats;
  summary.liveDiagPass = summary.liveDiag.diag.length === 0 && t.wrongSide <= .01 * Math.max(1, t.vehicles) &&
    t.offRoad <= .01 * Math.max(1, t.vehicles) && t.overlap <= .01 * Math.max(1, t.vehicles) && !t.wrongWay &&
    t.walkInBuilding <= .01 * Math.max(1, t.walkers) && t.walkOnRoad <= .03 * Math.max(1, t.walkers) && !t.outside &&
    !!s.bikes && !!s.cars;
  summary.pass = summary.failedAssets.length === 0 && summary.errors.length === 0 && summary.consoleErrors.length === 0 && summary.failedRequests.length === 0 &&
    summary.flagOff.pass && summary.closedGate.prompt === null && Object.values(summary.finalCalls).every(n => n === 0) &&
    !!summary.requestToggle && summary.requestCancel === null && !!summary.phoneToggle && summary.phoneCancel === null &&
    summary.screenshots.length === 10 && summary.screenshots.every(s => !s.overlays.length && !s.overlaps?.length) &&
    summary.profiles.every(p => p.busCalls <= 4 && p.ferryCalls <= 3 && p.deltaCalls <= 7 && !p.eyeFailure);
  stage('complete');
} catch (error) {
  summary.fatal = String(error.stack || error); stage('failed');
  fs.writeFileSync(path.join(out, 'failure-' + Date.now() + '.json'), JSON.stringify(summary, null, 2));
  if (argv.includes('--review') && browser && !helperExit) {
    const retryFile = path.join(out, 'retry.json');
    console.log('Same browser retained for repair; write retry.json when ready.');
    while (!fs.existsSync(retryFile)) await pause(1000);
    fs.unlinkSync(retryFile);
    // Reload the updated runner without launching another browser.
    const updated = await import(pathToFileURL(fileURLToPath(import.meta.url)).href + '?retry=' + Date.now());
    Object.assign(summary, await updated.runShooter([...argv.filter(a => a !== '--reuse'), '--reuse']));
    delete summary.fatal;
    return summary;
  }
  fs.writeFileSync(path.join(out, 'flag_off_proof.md'), '# Flag off: FAIL\n\n' +
    (summary.flagOff ? JSON.stringify(summary.flagOff, null, 2) : 'Navigation not completed: ' + summary.phase) + '\n');
} finally {
  try { await world?.evaluate(() => window.g15dQA?.dispose()); } catch { /* Page may already have closed. */ }
  // The installed helper launches the only browser; this runner owns all D4 validation and its lifetime.
  try { await browser?.close(); } catch { /* Already closed. */ }
  if (helper && !helperExit) {
    helper.kill('SIGTERM');
    await Promise.race([new Promise(resolve => helper.once('exit', resolve)), pause(5000)]);
    if (!helperExit) helper.kill('SIGKILL');
  }
  summary.helperExit = helperExit;
  summary.helperNote = helper
    ? 'Launcher deliberately stopped after CDP validation; its timed second shot is not an acceptance result.'
    : 'Reused original browser; its owning helper retains process lifetime.';
  save();
}
return summary;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const result = await runShooter();
  console.log(JSON.stringify({ pass: result.pass, screenshots: result.screenshots.length, fatal: result.fatal?.split('\n')[0] || null }));
  process.exitCode = result.pass ? 0 : 1;
}
