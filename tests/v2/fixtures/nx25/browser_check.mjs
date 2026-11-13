// One Chromium process, owned by the stock hp-box shooter. All probes attach
// over CDP to that existing page; never launch a second browser for diagnostics.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnBounded, waitDevToolsPort } from '../eph_ports.mjs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '/usr/local/lib/node_modules/playwright-core/index.mjs';

const repo = fs.realpathSync(new URL('../../../../', import.meta.url));
const out = path.resolve(process.argv[2] || '/work/evidence/nx25'), shotDir = path.join(out, 'shots/nx25-host');
fs.mkdirSync(out, { recursive: true });
const log = fs.openSync(path.join(out, 'game-shot.log'), 'w');
const cdpTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nx25-cdp-'));
const args = ['/opt/box/game-shot.mjs', '--root', repo, '--name', 'nx25-host', '--out', path.join(out, 'shots'),
  '--path', '/index.html?quality=lite&aq=0&labels=0', '--time', '10', '--shots', '2', '--every-s', '1800', '--w', '640', '--h', '360',
  '--title-shot', 'off', '--settle-s', '5', '--frames', '0', '--port', '0', '--timeout-s', '2800', '--chrome-arg', '--remote-debugging-port=0'];
const { child: shooter, done: shooterDone } = spawnBounded(process.execPath, args, { cwd: repo, env: { ...process.env, TMPDIR: cdpTmp }, stdio: ['ignore', log, log] }, 2900000);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const result = { repo, command: `node ${args.join(' ')} (node-side deadline 2900s)`, mode: 'CPU SwiftShader functional evidence only', phases: [], assertions: [], errors: [], pass: false };
result.productionSHA256 = Object.fromEntries(['js/input.js', 'js/jobs4/transport/control_port.js', 'js/jobs4/transport/camera_port.js', 'js/jobs4/transport/vehicle_observation.js'].map(file => [file, createHash('sha256').update(fs.readFileSync(path.join(repo, file))).digest('hex')]));
let browser, page;
const save = () => fs.writeFileSync(path.join(out, 'browser-check.json'), JSON.stringify(result, null, 2) + '\n');
const check = (condition, message) => { result.assertions.push({ message, pass: !!condition }); save(); assert.ok(condition, message); };
const trace = async name => {
  const value = await page.evaluate(() => window.__nx25?.trace ?? []);
  fs.writeFileSync(path.join(out, `${name}.json.gz`), gzipSync(JSON.stringify(value)));
  return value;
};
async function phase(name, frames = 0) {
  console.log(`NX25_BROWSER ${name}`);
  const start = await page.evaluate(name => { window.__nx25.stage = name; return window.__nx25.trace.length; }, name);
  if (frames) await page.waitForFunction(({ start, frames }) => window.__nx25.trace.length >= start + frames, { start, frames }, { timeout: 600000, polling: 200 });
  const state = await page.evaluate(() => {
    const x = window.__nx25, g = x.game, c = g.camera;
    return { phase: x.stage, frames: x.trace.length, cameraEvents: x.cameraEvents, position: c.position.toArray(), fov: c.fov,
      matrix: c.matrixWorld.toArray(), projection: c.projectionMatrix.toArray(), cam: { dist: g.cam.dist, pitch: g.cam.pitch, cur: g.cam.cur, yaw: g.cam.yaw },
      lease: x.lease?.state, vehicle: g.pState.mounted ? { x: g.pState.mounted.pos.x, z: g.pState.mounted.pos.z, v: g.pState.mounted.vel, h: g.pState.mounted.heading } : null };
  });
  result.phases.push(state); await trace('camera-trace'); save(); return state;
}
try {
  const cdpDeadline = Date.now() + 240000;
  const { port } = await waitDevToolsPort(cdpTmp, { timeoutMs: 240000, alive: () => shooter.exitCode === null });
  for (let i = 0; i < 240 && Date.now() < cdpDeadline; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) break; } catch {}
    if (shooter.exitCode !== null) throw Error('game-shot exited before CDP');
    await sleep(1000);
  }
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 60000 });
  for (let i = 0; i < 30; i++) {
    page = browser.contexts().flatMap(ctx => ctx.pages()).find(pg => pg.url().includes('/index.html'));
    if (page) break; await sleep(1000);
  }
  if (!page) throw Error('game-shot page missing');
  result.ports = { cdp: port, shot: Number(new URL(page.url()).port) };
  fs.writeFileSync(path.join(out, 'ports.json'), JSON.stringify(result.ports, null, 2) + '\n'); save();
  page.on('pageerror', e => { result.errors.push(e.message); save(); });
  for (let i = 0; i < 1200 && !fs.existsSync(path.join(shotDir, '01.png')); i++) {
    if (shooter.exitCode !== null) throw Error('game-shot exited before its no-lease baseline');
    await sleep(1000);
  }
  check(fs.existsSync(path.join(shotDir, '01.png')), 'stock game-shot captured the no-lease baseline first');
  await page.bringToFront();
  await page.evaluate(async () => {
    const hooks = await import('/js/gamehooks.js');
    window.__nx25 = { trace: [], cameraEvents: 0, stage: 'capture-game', hooks, game: null };
    const off = hooks.on('frame', (_dt, _time, game) => { window.__nx25.game = game; off(); });
  });
  await page.waitForFunction(() => !!window.__nx25?.game, null, { timeout: 120000 });
  result.host = await page.evaluate(async () => {
    const x = window.__nx25, g = x.game;
    x.input = await import('/js/input.js');
    const [control, camera, observation, frame, kit] = await Promise.all([
      import('/js/jobs4/transport/control_port.js'), import('/js/jobs4/transport/camera_port.js'),
      import('/js/jobs4/transport/vehicle_observation.js'), import('/js/jobs4/transport/frame.js'), import('/js/ui/v2kit.js'),
    ]);
    x.table = await (await fetch('/content/v2/jobs_transport.json')).json();
    x.cameraPort = camera.createTransportCameraPort(g, { table: x.table });
    const blocked = () => g.ui.isAnyModalOpen() || !!g.photoMode || !!document.getElementById('chatBox')?.classList.contains('open');
    x.controls = control.createTransportControlPort(g, { isInputBlocked: blocked });
    x.observation = observation.createTransportVehicleObservation(g);
    x.frameFactory = frame.createTransportFrame; x.kitFactory = kit.createV2Kit; x.blocked = blocked;
    x.tables = Object.fromEntries(await Promise.all(['economy', 'ranks', 'jobs', 'houses', 'shops', 'fleet', 'needs'].map(async name => [name, await (await fetch(`/content/v2/${name}.json`)).json()])));
    x.hooks.on('camera', () => x.cameraEvents++);
    x.offTrace = x.hooks.on('rendered', () => {
      const rendered = g.photoMode?.camera || g.camera, v = g.pState.mounted;
      x.trace.push({ frame: x.trace.length, atMs: performance.now(), stage: x.stage, cameraEvents: x.cameraEvents,
        position: rendered.position.toArray(), fov: rendered.fov, matrix: rendered.matrixWorld.toArray(), projection: rendered.projectionMatrix.toArray(),
        hostPosition: g.camera.position.toArray(), hostFov: g.camera.fov, dist: g.cam.dist, pitch: g.cam.pitch, yaw: g.cam.yaw,
        lease: x.lease?.state ?? null, photo: !!g.photoMode, tour: document.body.classList.contains('tour-camera'), cine: !!window.__cine?.active,
        vehicle: v ? { x: v.pos.x, z: v.pos.z, v: v.vel, h: v.heading } : null });
    });
    x.originalBindings = localStorage.getItem('hp3d.ui3.display');
    x.baseline = { dist: g.cam.dist, pitch: g.cam.pitch, fov: g.camera.fov, aspect: g.camera.aspect };
    const spawned = g.vehicleApi.spawnApproved('motorbike');
    if (!spawned) throw Error('approved motorbike spawn unavailable');
    x.vehicle = spawned; window.__hp.mount(spawned); g.releaseKeys(); g.cam.snap = true;
    return { tier: window.__hp.tier, gpu: window.__hp.gpu, missingAnchors: x.cameraPort.capabilities.missingAnchors, preflight: x.cameraPort.capabilities.preflight('xe_om'),
      ctxInputIdentity: g.input === x.input.input, ctxCameraIdentity: g.camera === window.__hp.camera, base: x.baseline };
  });
  check(result.host.ctxInputIdentity && result.host.ctxCameraIdentity, 'ports use the actual host input and rendered THREE camera');
  check(result.host.missingAnchors.length === 3 && result.host.preflight.ok, 'base anchors are missing; authored chase is supported');
  const baseline = await phase('mounted-no-lease', 8);
  await page.screenshot({ path: path.join(out, 'mounted-no-lease.png'), timeout: 120000 });
  await page.evaluate(() => { const x = window.__nx25; x.lease = x.cameraPort.acquire('xe_om'); x.lease.apply({ ...x.table.defaults.frame.cameras['cam.chase_vehicle'], ...x.table.transportDetails.xe_om.camera.override }, { blendMs: 350, aspect: x.game.camera.aspect }); });
  const applied = await phase('chase-acquire', 22);
  check(applied.cam.dist === baseline.cam.dist + .5, 'actual authored +0.5 m is relative to acquired host distance');
  check(Math.abs(Math.sin(applied.cam.pitch) * applied.cam.dist - (Math.sin(baseline.cam.pitch) * baseline.cam.dist + .3)) < 1e-9, 'actual authored +0.3 m is relative to host orbit elevation');
  check(JSON.stringify(applied.matrix) !== JSON.stringify(baseline.matrix), 'actually rendered camera matrix changes across main.js camera events');
  await page.screenshot({ path: path.join(out, 'chase-applied.png'), timeout: 120000 });
  await page.evaluate(() => {
    const x = window.__nx25;
    // A projection-only probe uses the table's 50-degree lens on the real chase
    // descriptor. It does not advertise a door/cockpit anchor on the base.
    x.lease.apply({ ...x.table.defaults.frame.cameras['cam.chase_vehicle'], ...x.table.transportDetails.xe_om.camera.override,
      fovV: x.table.defaults.frame.cameras['cam.door'].fovV }, { blendMs: 350, aspect: x.game.camera.aspect });
  });
  const lens = await phase('chase-lens-probe', 12);
  check(lens.fov === 50 && JSON.stringify(lens.projection) !== JSON.stringify(baseline.projection), 'host event updates rendered FOV in degrees and projection matrix');
  await page.evaluate(() => window.__nx25.lease.release());
  const restored = await phase('chase-release', 22);
  check(restored.cam.dist === baseline.cam.dist && restored.cam.pitch === baseline.cam.pitch && restored.fov === baseline.fov, 'stationary handback exactly restores owned host fields/FOV');
  const stationary = await trace('stationary-camera-trace');
  const rows = stationary.filter(row => ['mounted-no-lease', 'chase-acquire', 'chase-lens-probe', 'chase-release'].includes(row.stage));
  let maxDelta = 0;
  for (let i = 1; i < rows.length; i++) maxDelta = Math.max(maxDelta, Math.hypot(...rows[i].position.map((n, j) => n - rows[i - 1].position[j])));
  result.stationaryTrace = { frames: rows.length, maxDeltaM: maxDelta, boundM: .2, fieldsExact: true,
    matrixMaxError: Math.max(...restored.matrix.map((n, i) => Math.abs(n - baseline.matrix[i]))) };
  check(maxDelta <= .2, 'camera position delta per actual rendered frame stays within 0.2 m across lease acquire/release');
  check(result.stationaryTrace.matrixMaxError < 1e-7, 'stationary rendered camera matrix restores (floating point tolerance 1e-7)');

  result.nativeInput = await page.evaluate(() => {
    const x = window.__nx25, g = x.game, calls = [], phases = [];
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;inset:0;pointer-events:none'; document.body.append(host);
    const capture = event => phases.push(['document', event.eventPhase]);
    const bubble = event => phases.push(['window', event.eventPhase]);
    document.addEventListener('keydown', capture, true); window.addEventListener('keydown', bubble);
    const frame = x.frameFactory(host, { table: x.table, kit: x.kitFactory({ doc: document, tables: x.tables, lang: 'vi', tier: window.__hp.tier }),
      jobId: 'xe_om', controls: x.controls, camera: x.cameraPort, settings: { touch: false }, isInputBlocked: x.blocked,
      actions: { C1: () => calls.push('C1'), C2: () => calls.push('C2') } });
    try {
      frame.mount();
      // PC keyboard composition uses the authored 1280x720 work rect; the game
      // render stays 640x360. This fixture makes no touch/layout-size claim.
      frame.resize({ width: 1280, height: 720 });
      if (frame.element.hidden) throw Error('NX25 keyboard fixture frame hidden');
      x.frame = frame;
      document.activeElement?.blur?.();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', bubbles: true, cancelable: true }));
      const pc = { calls: [...calls], phases: [...phases], world: x.input.consumeInteract() };
      x.input.pressInteract(false); x.input.pressJump(); const touch = { calls: [...calls], world: x.input.consumeInteract(), jump: x.input.consumeJump() };
      x.input.pressInteract(true); const vehicleTarget = x.input.consumeInteract(true);
      x.input.setBindings({ jump: 'KeyJ', interact: 'KeyK' });
      for (const [key, code] of [['j', 'KeyJ'], ['k', 'KeyK'], ['Enter', 'Enter']]) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }));
      const rebound = { calls: [...calls], world: x.input.consumeInteract(), jump: x.input.consumeJump() };
      const select = document.createElement('select'); document.body.append(select); select.focus();
      select.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', bubbles: true, cancelable: true }));
      const form = { calls: [...calls], world: x.input.consumeInteract() }; select.remove();
      return { pc, touch, vehicleTarget, rebound, form };
    } finally {
      x.input.loadSavedBindings(); frame.dispose(); x.frame = null; host.remove();
      document.removeEventListener('keydown', capture, true); window.removeEventListener('keydown', bubble);
    }
  });
  const input = result.nativeInput;
  check(JSON.stringify(input.pc) === JSON.stringify({ calls: ['C1'], phases: [['document', 1]], world: false }), 'native Document capture handles PC once before real initInput window bubble');
  check(JSON.stringify(input.touch.calls) === JSON.stringify(['C1', 'C1', 'C2']) && !input.touch.world && !input.touch.jump, 'real touch entry points dispatch once without legacy edges');
  check(input.vehicleTarget === 'vehicle' && input.rebound.calls.length === 3 && !input.rebound.world && !input.rebound.jump && input.form.calls.length === 3 && !input.form.world, 'native rebound keys/Enter/SELECT stay suppressed; vehicle-targeted touch remains distinct');
  await phase('frame-disposed', 12);
  await page.evaluate(() => { const x = window.__nx25; x.lease = x.cameraPort.acquire('xe_om'); x.lease.apply(undefined, { blendMs: 350 }); });
  await phase('same-job-reentry', 12);
  await page.keyboard.down('w'); await page.keyboard.down('a');
  const driving = await phase('drive-turn', 24);
  await page.keyboard.up('w'); await page.keyboard.up('a'); await page.keyboard.down('s');
  await phase('braking', 24); await page.keyboard.up('s');
  check(Math.hypot(driving.vehicle.x - baseline.vehicle.x, driving.vehicle.z - baseline.vehicle.z) > 1 && Math.abs(driving.vehicle.h - baseline.vehicle.h) > .01, 'actual mounted host controller drives and turns while camera is leased');
  result.observation = await page.evaluate(() => { const x = window.__nx25; return x.observation.snapshot(); });
  check(result.observation.valid && Object.keys(result.observation.pose).sort().join(',') === 'h,v,x,z', 'actual mounted observation is valid and G5 wire DTO has no lifecycle fields');
  await page.evaluate(async () => { const x = window.__nx25; const { createPhotoMode } = await import('/js/ui/photo4.js'); x.photo = createPhotoMode({ ctx: x.game, entitlements: () => [], lang: () => 'vi' }); x.photo.show(); });
  const photo = await phase('photo-open', 3);
  check(photo.lease === 'suspended' && photo.cam.dist === baseline.cam.dist, 'real Photo4 suspends the lease and restores borrowed host fields');
  await page.screenshot({ path: path.join(out, 'photo-open.png'), timeout: 120000 });
  await page.evaluate(() => window.__nx25.photo.hide());
  const photoClosed = await phase('photo-closed', 12); check(photoClosed.lease === 'active', 'lease resumes after real Photo4 closes');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('hp3d:landmark-intro', { detail: { id: 'opera', force: true } })));
  await page.waitForFunction(() => document.body.classList.contains('tour-camera'), null, { timeout: 180000 });
  const tour = await phase('tour-open', 1);
  check(tour.lease === 'suspended', 'real landmark tour/cinematic takes priority over transport');
  await page.evaluate(() => document.querySelector('#tour-camera button')?.click());
  await page.waitForFunction(() => !document.body.classList.contains('tour-camera'), null, { timeout: 30000 });
  const tourClosed = await phase('tour-closed', 12); check(tourClosed.lease === 'active', 'lease resumes after real tour closes');
  await page.evaluate(() => window.__nx25.lease.release());
  const final = await phase('final-release', 16);
  check(final.lease === 'released' && final.cam.dist === baseline.cam.dist && final.cam.pitch === baseline.cam.pitch, 'final release restores host controller exactly');
  result.savedBindingsIntact = await page.evaluate(() => localStorage.getItem('hp3d.ui3.display') === window.__nx25.originalBindings);
  check(result.savedBindingsIntact, 'ports and native input probe preserve saved bindings');
  await page.screenshot({ path: path.join(out, 'final-release.png'), timeout: 120000 });
  await trace('camera-trace');
  await page.evaluate(() => { const x = window.__nx25; x.cameraPort.dispose(); x.controls.dispose(); x.observation.dispose(); x.photo.destroy(); x.game.releaseKeys(); x.game.dismountNow(); x.game.vehicleApi.remove(x.vehicle); });
  console.log('NX25_BROWSER tools/diag.mjs on the SAME session');
  const diagLog = fs.openSync(path.join(out, 'diag.log'), 'w');
  // Keep the resumed assertion slice self-contained; its parameter list is shared.
  const { pathToFileURL } = await import('node:url');
  const { spawnBounded: runDiag } = await import(pathToFileURL(path.join(result.repo, 'tests/v2/fixtures/eph_ports.mjs')));
  const { done: diagDone } = runDiag(process.execPath, ['--import', './tests/v2/fixtures/nx25/diag_register.mjs', 'tools/diag.mjs', '--port', String(result.ports.shot), '--quality', 'lite', '--software', '--settle', '0'], { cwd: result.repo, env: { ...process.env, NX25_BROWSER_OUT: out, NX25_CDP_PORT: String(result.ports.cdp) }, stdio: ['ignore', diagLog, diagLog] }, 240000);
  try { result.diag = await diagDone; } finally { fs.closeSync(diagLog); }
  check(result.errors.length === 0, 'no JavaScript page errors during the host probes');
  result.pass = true; save();
} catch (error) {
  result.fatal = String(error.stack || error); save();
  if (page) await trace('camera-trace').catch(() => {});
  console.error(result.fatal);
} finally {
  result.shooter = await shooterDone;
  fs.rmSync(cdpTmp, { recursive: true, force: true }); fs.closeSync(log);
  result.stockSummary = fs.existsSync(path.join(shotDir, 'summary.json')) ? JSON.parse(fs.readFileSync(path.join(shotDir, 'summary.json'))) : null;
  result.pass = result.pass && result.shooter.code === 0; save();
  console.log(JSON.stringify({ pass: result.pass, shooter: result.shooter, diag: result.diag, assertions: result.assertions.length, fatal: result.fatal, out }));
  // The stock shooter owns and has closed Chromium. This is a borrowed CDP
  // connection, so the probe never invokes browser.close() on that owner.
  process.exit(result.pass ? 0 : 1);
}
