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

export async function runShooter(argv = process.argv.slice(2)) {
const arg = (key, fallback) => {
  const i = argv.indexOf('--' + key); return i < 0 ? fallback : argv[i + 1];
};
const out = path.resolve(arg('out', '/work/evidence/g15d')), shotDir = path.join(out, 'shots');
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
  await settleV2Entry(page);
}

try {
  if (!fs.existsSync('/opt/box/game-shot.mjs')) throw Error('Installed box game-shot helper required');
  summary.sourceHashes = Object.fromEntries(['js/v2/transit.js', 'js/v2/transit_meshes.js', 'js/v2/transit_ui.js',
    'js/v2/vehicle_kit_transit.js', 'assets/v2/d7/ferry_bow_eye.svg', 'content/v2/transit_geo.json'].map(file =>
    [file, createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')]));
  const port = await freePort(), chromePort = await freePort();
  const log = fs.openSync(path.join(out, 'game-shot.log'), 'w');
  helper = spawn(process.execPath, ['/opt/box/game-shot.mjs', '--root', root, '--out', out, '--name', 'helper',
    '--port', String(port), '--path', '/index.html?quality=lite&v2=1&aq=0&labels=0&timefreeze=1&weather=clear',
    '--time', '10', '--shots', '2', '--every-s', '600', '--settle-s', '5', '--frames', '0',
    '--w', '960', '--h', '540', '--title-shot', 'off', '--ready-timeout-s', '900', '--timeout-s', '1800',
    '--chrome-arg', '--remote-debugging-port=' + chromePort], { cwd: root, stdio: ['ignore', log, log] });
  fs.closeSync(log);
  helper.on('exit', (code, signal) => { helperExit = { code, signal }; });
  helper.on('error', error => { helperExit = { code: 1, error: String(error) }; });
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
  fs.writeFileSync(path.join(out, 'session.json'), JSON.stringify({ port, chromePort, pid: helper.pid }) + '\n');
  for (let i = 0; i < 120 && !world; i++) { world = context.pages().find(page => page.url().includes('/index.html')); if (!world) await pause(1000); }
  if (!world) throw Error('No helper game page');
  stage('wait for real game entry'); await enter(world); await pause(5000);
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
  summary.ports = await world.evaluate(async ({ worldCopyPresent }) => {
    const h = window.__hp, THREE = h.THREE;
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
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x7b8588, roughness: .9 });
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
      modal = false; map.closeMap(); previewModel = null; previewUI.render(null); request.cancel(); deck.visible = false;
      document.querySelector('#hud-map')?.removeAttribute('hidden');
      if (kind === 'ferry') {
        time = Math.ceil(clock.V2_CLOCK_EPOCH_MS + clock.GAME_DAY_S * 1000 * 5 / 24) + 90000;
        h.teleport(...deckBox.c, 0, .2, 12); h.pState.pos.y = deck.position.y + .075;
        h.player.group.position.copy(h.pState.pos); h.hooks.emit('frame', .016, 0, {});
        deck.visible = true; h.camera.position.set(-277, 5, -954); h.camera.lookAt(-262, .9, -974);
        h.camera.fov = 48; h.camera.aspect = innerWidth / innerHeight; h.camera.updateProjectionMatrix();
        scope.textContent = 'QA độc lập · sàn tạm ở bến nam · G15c chưa gộp · chưa lên đò';
      } else {
        time = Math.ceil(arrival.arrivalMs) + 4000; h.teleport(stop.x, stop.z, 0, .2, 12);
        h.player.group.position.copy(h.pState.pos); h.hooks.emit('frame', .016, 0, {});
        const bus = h.v2transit.buses().find(b => b.routeId === '01' && b.busIndex === 0);
        cameraAt(bus, [-12, 5, 14]);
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
        } else scope.style.top = '12px';
      }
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
    window.g15dQA = { view, counts, profileStats, inspect: dispose.inspect,
      use: () => prompt?.use(), request: () => request.target(), calls: () => ({ buyCalls, poseCalls, modeCalls }),
      async mapView() {
        modal = true; previewModel = null; previewUI.render(null); h.hooks.emit('frame', .016, 0, {});
        const phone = await import('/js/phone/registry.js'); phone.openPhone('maps'); map.openMap();
        document.querySelector('#map2Expand')?.click();
        const canvas = document.querySelector('#map2Canvas');
        for (let i = 0; i < 13; i++) canvas?.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
        document.querySelector('#map2LayerButton')?.click();
        scope.textContent = 'QA độc lập · lớp v2bus / v2ferry · 25/60 marker LITE'; scope.style.top = '12px';
        return { ...counts(), layers: [...document.querySelectorAll('#map2Layers button')].map(b => ({ text: b.textContent, on: b.getAttribute('aria-pressed') })) };
      },
      dispose() { previewUI.dispose(); dispose(); unprompt(); unpose(); document.removeEventListener('keydown', previewAction);
        scope.remove(); deck.removeFromParent(); deckGeo.dispose(); deckMat.dispose(); },
    };
    return { scene: '__hp.scene', camera: '__hp.camera', player: '__hp.pState + gamehooks.addPose (never called)',
      prompt: 'gamehooks.addInteraction + ui.setPrompt', map: 'existing map2 named exports', buy: 'unbound refusal; no fake success',
      riding: 'unbound; hard refusal', view: 'runtime camera/tracker callbacks unbound; labelled UI preview only' };
  }, { worldCopyPresent });
  async function capture(name, kind, width, height) {
    stage(name);
    await settleV2Entry(world);
    await world.setViewportSize({ width, height });
    const data = await world.evaluate(kind => window.g15dQA.view(kind), kind);
    await world.screenshot({ path: path.join(shotDir, name + '.png'), timeout: 180000 });
    const layout = await world.evaluate(() => [...document.querySelectorAll('.v2-transit-card,.v2-transit-strip,.v2-transit-alight')]
      .map(e => { const r = e.getBoundingClientRect(); return { className: e.className, x: r.x, y: r.y, w: r.width, h: r.height, text: e.textContent }; }));
    summary.screenshots.push({ name, file: 'shots/' + name + '.png', viewport: { width, height }, ...data, layout }); save();
  }
  await capture('01-s04-pc', 'bus', 960, 540);
  summary.refusal = await world.evaluate(() => ({ result: window.g15dQA.use(), calls: window.g15dQA.calls() }));
  await capture('02-s04-phone', 'bus', 390, 844);
  await capture('03-onboard-preview-pc', 'onboard', 960, 540);
  await world.keyboard.press('e'); summary.requestToggle = await world.evaluate(() => window.g15dQA.request());
  await world.keyboard.press('e'); summary.requestCancel = await world.evaluate(() => window.g15dQA.request());
  await capture('04-onboard-preview-phone', 'onboard', 390, 844);
  await world.locator('.v2-transit-alight').click();
  summary.phoneToggle = await world.evaluate(() => window.g15dQA.request());
  await world.locator('.v2-transit-alight').click();
  summary.phoneCancel = await world.evaluate(() => window.g15dQA.request());
  await capture('05-ferry-south-pc', 'ferry', 960, 540);
  await capture('06-ferry-south-phone', 'ferry', 390, 844);
  for (const [name, width, height] of [['07-map-pc', 960, 540], ['08-map-phone', 390, 844]]) {
    stage(name); await world.setViewportSize({ width, height });
    const record = await world.evaluate(() => window.g15dQA.mapView());
    await pause(1000); await world.screenshot({ path: path.join(shotDir, name + '.png'), timeout: 180000 });
    summary.screenshots.push({ name, file: 'shots/' + name + '.png', viewport: { width, height }, ...record }); save();
  }
  stage('per-profile calls/triangles/geometry/texture bytes');
  await world.evaluate(() => window.g15dQA.view('bus'));
  summary.profiles = await world.evaluate(() => window.g15dQA.profileStats());
  fs.writeFileSync(path.join(out, 'profiles.json'), JSON.stringify(summary.profiles, null, 2) + '\n');
  summary.finalCalls = await world.evaluate(() => window.g15dQA.calls());
  await world.evaluate(() => { window.g15dQA.dispose(); delete window.g15dQA; });
  stage('flag-off navigation');
  const offRequests = [];
  world.on('request', request => { if (new URL(request.url()).pathname.startsWith('/js/v2/')) offRequests.push(request.url()); });
  await world.setViewportSize({ width: 640, height: 360 });
  await world.goto('http://127.0.0.1:' + port + '/index.html?quality=lite&qa=1&aq=0&labels=0&time=10&timefreeze=1&weather=clear',
    { waitUntil: 'domcontentloaded', timeout: 180000 });
  await enter(world); await pause(2000);
  summary.flagOff = { pass: offRequests.length === 0, jsV2Requests: offRequests,
    debugAbsent: await world.evaluate(() => !window.__hp.v2transit) };
  await world.screenshot({ path: path.join(shotDir, '09-flag-off.png'), timeout: 180000 }); save();
  stage('wait for helper final shot and clean exit');
  while (!helperExit) await pause(1000);
  summary.helperExit = helperExit;
  summary.helper = JSON.parse(fs.readFileSync(path.join(out, 'helper/summary.json'), 'utf8'));
  const t = summary.liveDiag.traffic, s = summary.liveDiag.stats;
  summary.liveDiagPass = summary.liveDiag.diag.length === 0 && t.wrongSide <= .01 * Math.max(1, t.vehicles) &&
    t.offRoad <= .01 * Math.max(1, t.vehicles) && t.overlap <= .01 * Math.max(1, t.vehicles) && !t.wrongWay &&
    t.walkInBuilding <= .01 * Math.max(1, t.walkers) && t.walkOnRoad <= .03 * Math.max(1, t.walkers) && !t.outside &&
    !!s.bikes && !!s.cars;
  summary.pass = helperExit.code === 0 && summary.helper.pass && summary.errors.length === 0 &&
    summary.consoleErrors.length === 0 && summary.failedRequests.length === 0 && summary.flagOff.pass &&
    summary.refusal.result?.code === 'riding_unavailable' && Object.values(summary.finalCalls).every(n => n === 0) &&
    !!summary.requestToggle && summary.requestCancel === null && !!summary.phoneToggle && summary.phoneCancel === null &&
    summary.profiles.every(p => p.busCalls <= 4 && p.ferryCalls <= 3 && p.deltaCalls <= 7 && !p.eyeFailure);
  stage('complete');
} catch (error) {
  summary.fatal = String(error.stack || error); stage('failed');
} finally {
  try { await world?.evaluate(() => window.g15dQA?.dispose()); } catch { /* A crashed page still releases resources on browser close. */ }
  try { await browser?.close(); } catch { /* Helper owns process lifetime. */ }
  if (helper && !helperExit) {
    helper.kill('SIGTERM');
    await Promise.race([new Promise(resolve => helper.once('exit', resolve)), pause(5000)]);
    if (!helperExit) helper.kill('SIGKILL');
  }
  save();
}
return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await runShooter();
  console.log(JSON.stringify({ pass: result.pass, screenshots: result.screenshots.length, fatal: result.fatal?.split('\n')[0] || null }));
  process.exitCode = result.pass ? 0 : 1;
}
