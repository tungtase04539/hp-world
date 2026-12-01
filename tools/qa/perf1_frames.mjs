// Fixed real-GPU views and timestamped strips; never changes production quality.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { openGame, args } from './launch.mjs';
import { startHostSampler } from './perf1_hoststate.mjs';
import { sourceHashes } from './perf1_stall_gate.mjs';

const a = args(), port = Number(a.get('port', '18180')), tier = Number(a.get('tier', '2'));
if (port < 18180 || port > 18199) throw Error('PERF1 ports are 18180..18199');
const mobile = tier === 1, adapter = mobile ? 'igpu' : 'dgpu';
if (!process.env[adapter === 'dgpu' ? 'HPWORLD_GPU_LOCK_DGPU' : 'HPWORLD_GPU_LOCK']) throw Error('Launch images through gpulock');
process.env.HPW_GPU = adapter;
const out = path.resolve(a.get('out')), root = path.resolve(a.get('root'));
fs.mkdirSync(out, { recursive: true });
const row = { label: a.get('label'), root, startedAt: new Date().toISOString(), sourceHashes: sourceHashes(root), frames: [], strips: [],
  fixture: { treeWindSeconds: 0, trafficClockMs: 1793768400000, crowdCamera: 'fixed spawn coordinates' } };
const sleep = ms => new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));
const host = await startHostSampler(); let g, browser;
try {
  g = await openGame({ port, start: false, quality: mobile ? 'lite' : 'auto', seed: 314159, captureNetwork: true, blockServiceWorkers: true,
    ...(mobile ? { mobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 } : {}),
    extra: `&qaTier=${tier}&perfstatic=1&time=12&timefreeze=1&weather=clear&server=`,
    beforeNavigate: async pg => {
      browser = pg.context().browser();
      if (mobile) await pg.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { configurable: true,
        value: 'Mozilla/5.0 (Linux; Android 14; QA Phone) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36' }));
      // perfstatic freezes simulation, but the tree shader uses wall time.
      // Pin only that visual clock in both capture arms; production is untouched.
      await pg.route('**/js/trees.js', async route => {
        const response = await route.fetch(), original = await response.text();
        const anchor = 'U.uTime.value = (performance.now() * 0.001) % (200 * Math.PI);';
        if (original.split(anchor).length !== 2) throw Error('Tree wind capture anchor changed');
        row.fixture.treeAnchor = anchor;
        await route.fulfill({ response, body: original.replace(anchor, 'U.uTime.value = 0;') });
      });
      await pg.route('**/js/main.js', async route => {
        const response = await route.fetch(), original = await response.text();
        if (original.split('  started = true;').length !== 2) throw Error('Start capture anchor changed');
        let body = original.replace('  started = true;', '  started = true; window.__perf1StartAt = performance.now();');
        // Signal phases also read wall time independently of scene time.
        for (const anchor of ['let trafficClockMs = Date.now();', 'trafficClockMs = net?.weatherClock?.()?.now ?? Date.now();']) {
          if (body.split(anchor).length !== 2) throw Error('Traffic clock capture anchor changed');
          body = body.replace(anchor, anchor.startsWith('let ') ? 'let trafficClockMs = 1793768400000;' : 'trafficClockMs = 1793768400000;');
        }
        await route.fulfill({ response, body });
      });
    } });
  if (!g.hpReadyMs) throw Error('Image browser failed to boot');
  row.hp = { tier: g.tier, gpu: g.gpu };
  if (g.tier !== tier || !new RegExp(mobile ? 'AMD|Radeon' : 'NVIDIA|RTX').test(g.gpu)) throw Error('Wrong image GPU/TIER');
  const cdp = await g.br.newBrowserCDPSession();
  try { host.addOwnedPids((await cdp.send('SystemInfo.getProcessInfo')).processInfo.map(p => p.id)); } finally { await cdp.detach(); }
  await g.cleanUI();
  await g.pg.addStyleTag({ content: 'body > :not(#scene), body > :not(#scene) * { visibility: hidden !important; }' });
  await g.pg.evaluate(() => {
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
    document.getElementById('startBtn')?.click();
  });
  await g.pg.waitForFunction(() => !!window.__perf1StartAt, { timeout: 100000 });
  async function shot(name, group = 'frames') {
    const state = await g.pg.evaluate(() => {
      const h = __hp, c = h._aerialCam || h.camera;
      return { at: performance.now(), afterStartMs: performance.now() - __perf1StartAt, camera: c ? { position: c.position.toArray(), quaternion: c.quaternion.toArray(), fov: c.fov, near: c.near, far: c.far } : null,
        horizon: h.horizonCity.stats(), npc4: h.npc4?.stats() };
    });
    await g.pg.screenshot({ path: path.join(out, name + '.png') });
    row[group].push({ name, ...state });
  }
  async function strip(prefix) {
    const start = Date.now();
    for (let i = 0; i < 20; i++) { await sleep(start + i * 100 - Date.now()); await shot(prefix + '-' + String(i).padStart(2, '0'), 'strips'); }
  }
  if (a.has('strips')) await strip('start');
  await sleep(5000 - await g.pg.evaluate(() => performance.now() - __perf1StartAt));
  await g.cleanUI();
  await shot(mobile ? 'v7' : 'v1');
  {
    await g.pg.evaluate(() => {
      const h = __hp, heading = Math.atan2(-760, 152.7);
      h.teleport(-240, 120.8, heading + Math.PI, .18, 8);
      const v = h.vehicles.find(v => v.type === 'motorbike');
      v.pos.set(-240, h.gh(-240, 120.8), 120.8); v.mesh.position.copy(v.pos); v.heading = heading; v.vel = 0; h.mount(v);
    });
    await g.pg.keyboard.down('w');
    try { if (a.has('strips')) await strip('ride'); else await sleep(2000); } finally { await g.pg.keyboard.up('w'); }
  }
  const views = mobile ? [{ name: 'v8', hour: 21, spawn: true }] : [
    { name: 'v2', hour: 12, eye: [15, 7, 90], target: [0, 5, 10] },
    { name: 'v3', hour: 12, eye: [-240, 1.6, 120.8], target: [-340, 1.6, 140.9] },
    { name: 'v4', hour: 21, eye: [80, 1.6, -456.6], target: [220, 1.6, -454.5] },
    { name: 'v5', hour: 12, eye: [1450, 300, 0], target: [1650, 0, 0] },
    { name: 'v6', hour: 12, eye: [13.68, 1.6, 81.57], target: [10.68, 1.25, 76.57] },
  ];
  for (const view of views) {
    await g.pg.evaluate(async v => {
      const h = __hp; h.setTime(v.hour / 24);
      if (v.spawn) { delete h._aerialCam; h.teleport(15, 80, Math.PI, .3, 14); return; }
      const THREE = await import('/lib/three.module.js');
      h.teleport(v.eye[0], v.eye[2]);
      const c = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, h.camera.near, h.camera.far);
      c.position.set(v.eye[0], h.gh(v.eye[0], v.eye[2]) + v.eye[1], v.eye[2]);
      c.lookAt(v.target[0], h.gh(v.target[0], v.target[2]) + v.target[1], v.target[2]);
      c.updateMatrixWorld(true); h._aerialCam = c;
    }, view);
    await sleep(5000); await g.cleanUI(); await shot(view.name);
  }
  row.done = true;
} catch (e) { row.failure = e.stack; process.exitCode = 1; }
finally {
  if (g) { row.errors = g.errors; row.failedResponses = g.failedResponses; row.networkFailures = g.networkFailures.map(v => ({ path: new URL(v.url).pathname, error: v.error })); await g.close(); }
  else if (browser) await browser.close();
  row.host = await host.stop(); row.hostState = row.host.state;
  row.validHost = ['P', 'S'].includes(row.hostState) && !row.host.foreignGpuLocks.length && !row.host.errors.length;
  fs.writeFileSync(path.join(out, 'capture.json.gz'), gzipSync(JSON.stringify(row)));
  console.log(JSON.stringify({ label: row.label, hp: row.hp, hostState: row.hostState, validHost: row.validHost, done: row.done, errors: row.errors, failure: row.failure, frames: row.frames.length }));
}
