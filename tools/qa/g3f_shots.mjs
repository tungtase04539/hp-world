// One installed game-shot Chromium, reused over CDP for every stage and default boot.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
if (process.argv.includes('--bridge-child')) {
  const args = process.argv.slice(process.argv.indexOf('--bridge-child') + 1).filter(a => a !== '--remote-debugging-pipe');
  const port = args.find(a => a.startsWith('--remote-debugging-port='))?.split('=')[1];
  const chrome = spawn('/usr/bin/chromium', args, { stdio: ['ignore', 'inherit', 'inherit'] }); chrome.on('exit', code => process.exit(code ?? 1));
  let endpoint;
  for (let i = 0; i < 150; i++) { try { endpoint = (await fetch(`http://127.0.0.1:${port}/json/version`).then(r => r.json())).webSocketDebuggerUrl; break; } catch { await pause(100); } }
  if (!endpoint) throw Error('CDP startup');
  const ws = new WebSocket(endpoint); await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const input = fs.createReadStream(null, { fd: 3, autoClose: false }), output = fs.createWriteStream(null, { fd: 4, autoClose: false }); let buffer = '';
  input.setEncoding('utf8'); input.on('data', chunk => { buffer += chunk; let end; while ((end = buffer.indexOf('\0')) >= 0) { const body = buffer.slice(0, end); buffer = buffer.slice(end + 1); if (body) ws.send(body); } });
  ws.onmessage = event => { const message = JSON.parse(event.data); if (message.method === 'Network.requestWillBeSent' && process.env.G3F_NETWORK_LOG) fs.appendFileSync(process.env.G3F_NETWORK_LOG, JSON.stringify({ url: message.params.request.url, type: message.params.type }) + '\n'); output.write(event.data + '\0'); };
  const close = () => { try { ws.close(); } finally { chrome.kill('SIGTERM'); } }; input.on('close', close); input.on('error', close); output.on('error', close); ws.onclose = () => chrome.kill('SIGTERM'); process.on('SIGTERM', close); process.on('SIGINT', close);
  await new Promise(() => {});
}

export const visualCases = Object.freeze([
  { name: 'signals-desktop', role: 'ra_hieu', profile: 'T1', hour: 12, w: 1280, h: 720 },
  { name: 'bindings-handoff', role: 'chang_buoc', profile: 'T1', hour: 12, w: 1280, h: 720 },
  { name: 'crane-local-lift', role: 'lai_cau', profile: 'T1', hour: 12, w: 1280, h: 720 },
  { name: 'truck-local-bay', role: 'xe_tai', profile: 'T1', hour: 12, w: 1280, h: 720 },
  { name: 'truck-desktop', role: 'xe_tai', profile: 'T1', hour: 12, w: 1280, h: 720 },
  { name: 'chang-night-desktop', role: 'chang_buoc', profile: 'T1', hour: 21, w: 1280, h: 720 },
  { name: 'signals-portrait', role: 'ra_hieu', profile: 'T1', hour: 12, w: 390, h: 844 },
  { name: 'bindings-portrait', role: 'chang_buoc', profile: 'T1', hour: 12, w: 390, h: 844 },
  { name: 'crane-portrait', role: 'lai_cau', profile: 'T1', hour: 12, w: 390, h: 844 },
  { name: 'truck-portrait', role: 'xe_tai', profile: 'T1', hour: 12, w: 390, h: 844 },
  { name: 'signals-landscape-night', role: 'ra_hieu', profile: 'T0', hour: 21, w: 844, h: 390, reduced: true },
  { name: 'crane-landscape-night', role: 'lai_cau', profile: 'T0', hour: 21, w: 844, h: 390, reduced: true }
]);
export function checkLayout(s, c) {
  const errors = [], inside = (a, b) => a.left >= b.left - .5 && a.top >= b.top - .5 && a.right <= b.right + .5 && a.bottom <= b.bottom + .5;
  for (const b of s.controls) {
    if (b.width < 44 || b.height < 44) errors.push('small_target:' + b.name);
    if (b.left < -.5 || b.top < -.5 || b.right > c.w + .5 || b.bottom > c.h + .5) errors.push('clipped:' + b.name);
  }
  if (s.boxes.stage.height < 60 || !inside(s.boxes.stage, s.boxes.body)) errors.push('stage_clipped');
  if (s.localRecorders !== 1 || s.life.input - s.life.released !== 1 || s.life.camera - s.life.restored !== 1) errors.push('local_lease_count');
  if (s.error) errors.push(s.error);
  if (!s.renderer.calls || s.renderer.calls > s.counts.calls) errors.push('render_counts');
  return errors;
}
export function checkFraming(f, s) {
  if (!['xe_tai', 'chang_buoc'].includes(s.role) || s.camera.aspect < 1.8) return [];
  const errors = [];
  if (!f.inside) errors.push('truck_bay_out_of_frame');
  if (f.occlusion.length !== 2) errors.push('missing_truck_geometry');
  for (const p of f.occlusion) {
    if (!p.inside || !p.samples) errors.push('truck_not_visible:' + p.part);
    if (p.blocked) errors.push('crane_occludes:' + p.part + ':' + p.blocked);
  }
  if (!f.containers.length || f.containers.some(p => !p.inside)) errors.push('container_cropped');
  return errors;
}
async function main() {
  const root = fileURLToPath(new URL('../../', import.meta.url)), args = process.argv.slice(2), index = args.indexOf('--out'), out = path.resolve(index < 0 ? '/work/evidence/g3f' : args[index + 1]);
  fs.mkdirSync(out, { recursive: true });
  const helperAPI = fs.readFileSync('/opt/box/game-shot.mjs', 'utf8'); assert.ok(helperAPI.includes("args('chrome-arg')"));
  const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  const socket = net.createServer(); await new Promise(r => socket.listen(0, '127.0.0.1', r)); const port = socket.address().port; await new Promise(r => socket.close(r));
  const quote = s => "'" + s.replaceAll("'", "'\\''") + "'", bridge = path.join(out, 'chrome-bridge.sh');
  fs.writeFileSync(bridge, '#!/bin/sh\nexec ' + quote(process.execPath) + ' ' + quote(fileURLToPath(import.meta.url)) + ' --bridge-child "$@"\n', { mode: 0o700 });
  const networkFile = path.join(out, 'flag-off-network.jsonl'); fs.writeFileSync(networkFile, '');
  const command = ['/opt/box/game-shot.mjs', '--root', root, '--name', 'flag-off', '--out', out, '--path', '/index.html', '--qa', 'off', '--w', '640', '--h', '360', '--title-shot', 'off', '--shots', '0', '--frames', '0', '--settle-s', '300', '--ready-timeout-s', '600', '--timeout-s', '1500', '--chrome-arg', '--remote-debugging-port=' + port];
  const fd = fs.openSync(path.join(out, 'game-shot.log'), 'w'), child = spawn(process.execPath, command, { cwd: root, stdio: ['ignore', fd, fd], env: { ...process.env, CHROME_PATH: bridge, G3F_NETWORK_LOG: networkFile, PLAYWRIGHT_CHROMIUM_USE_HEADLESS_NEW: '1' } });
  const exit = new Promise(resolve => child.on('exit', (code, signal) => resolve({ code, signal })));
  const result = { command: ['node', ...command], browserSessions: 1, shots: [], attempts: [], errors: [], denied: [], pass: false,
    limitations: ['SwiftShader: function and counts only; no frame-time/performance claim.', 'Labelled G14 render double and local reducer transport; G3g/G3h own durable authority and real-kit integration.'] };
  const sourceFiles = ['js/shared/v2/jobs/port/ship_shift.js', 'js/shared/v2/jobs/port/truck_physics.js', 'js/shared/v2/jobs/port/ship_settle.js', 'js/jobs4/port/ship_shift.js', 'js/jobs4/port/truck.js', 'js/jobs4/port/truck_props.js', 'css/v2/port/ship_shift.css', 'tools/qa/g3f_stage.html', 'tools/qa/g3f_shots.mjs'];
  const hashes = () => Object.fromEntries(sourceFiles.map(f => [f, createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex')]));
  const save = () => fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify(result, null, 2) + '\n');
  let browser, world, stage;
  async function landing() {
    const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json()), page = pages.find(p => p.type === 'page' && p.url.includes('/index.html')); if (!page) return false;
    const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    const reply = new Promise((resolve, reject) => { const timer = setTimeout(() => { ws.close(); reject(Error('landing timeout')); }, 10000); ws.onmessage = event => { const m = JSON.parse(event.data); if (m.id === 1) { clearTimeout(timer); ws.close(); resolve(m); } }; });
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { userGesture: true, expression: '(()=>{if(window.__hp||!document.getElementById("brandPlay")?.onclick)return false;document.getElementById("brandPlay").click();document.getElementById("brandYear").value="2000";document.getElementById("brandAgeForm").requestSubmit();return true;})()' } }));
    return (await reply).result?.result?.value === true;
  }
  try {
    const summaryFile = path.join(out, 'flag-off/summary.json'); let ready = false, entered = false;
    console.log('One installed Chromium: waiting for default-URL game readiness.');
    for (const until = Date.now() + 650000; Date.now() < until;) {
      if (child.exitCode !== null) throw Error('game-shot exited before readiness');
      if (fs.existsSync(summaryFile)) { const s = JSON.parse(fs.readFileSync(summaryFile, 'utf8')); if (s.phase === 'settle') { ready = true; break; } if (s.fatal) throw Error(s.fatal); }
      if (!entered) try { entered = await landing(); } catch {} await pause(500);
    }
    if (!ready) throw Error('world readiness timeout');
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 30000 }); world = browser.contexts().flatMap(c => c.pages()).find(p => p.url().includes('/index.html')); assert.ok(world);
    const origin = new URL(world.url()).origin;
    result.world = await world.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu, entered: document.querySelector('#titleScreen')?.classList.contains('hidden'), assets: __hp.assetFetchLog?.(),
      diag: __hp.diag?.(), traffic: __hp.traffic?.check?.(), trafficStats: __hp.traffic?.stats?.(), npc4: __hp.npc4?.check?.(), boats: (__hp.vehicles ?? []).map(v => [v.type, v.pos.x, v.pos.z, __hp.gh(v.pos.x, v.pos.z), v.land]) }));
    assert.equal(result.world.entered, true);
    const requests = fs.readFileSync(networkFile, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line).url);
    result.flagOff = { requestCount: requests.length, portRequests: requests.filter(url => /^\/(?:js\/jobs4\/port\/|css\/v2\/port)/.test(new URL(url).pathname)) };
    assert.ok(requests.length > 100); assert.equal(result.flagOff.portRequests.length, 0);
    // Capture world diagnostics before releasing the sole software WebGL world.
    await world.screenshot({ path: path.join(out, 'flag-off-world.png'), timeout: 60000 });
    const latest = new Map((result.world.assets ?? []).map(a => [a.url, a])); result.world.failedAssets = [...latest.values()].filter(a => a.error);
    fs.writeFileSync(path.join(out, 'diag-reuse.json'), JSON.stringify(result.world, null, 2) + '\n');
    await world.goto('about:blank');
    fs.writeFileSync(path.join(out, 'session.json'), JSON.stringify({ cdpURL: `http://127.0.0.1:${port}`, origin, stageURL: origin + '/tools/qa/g3f_stage.html' }, null, 2) + '\n');
    stage = await world.context().newPage(); stage.on('pageerror', error => result.errors.push(String(error))); stage.on('console', message => { if (message.type() === 'error') result.errors.push(message.text()); });
    const stageCDP = await stage.context().newCDPSession(stage);
    await stageCDP.send('Network.enable'); await stageCDP.send('Network.setCacheDisabled', { cacheDisabled: true });
    stage.on('response', response => { if (response.status() >= 400) result.denied.push({ url: response.url(), status: response.status() }); });
    stage.on('requestfailed', request => { if (!/ERR_ABORTED/.test(request.failure()?.errorText ?? '')) result.denied.push({ url: request.url(), error: request.failure()?.errorText }); });
    await stage.goto(origin + '/tools/qa/g3f_stage.html', { waitUntil: 'networkidle', timeout: 120000 }); await stage.waitForFunction(() => !!window.g3fQA);
    save(); console.log('Default boot recorded; same Chromium now runs all G3f scenes.');
    let attempt = 0;
    do {
      const record = { attempt: ++attempt, before: hashes(), shots: [], problems: [] };
      for (const c of visualCases) {
        await stage.setViewportSize({ width: c.w, height: c.h }); await stage.emulateMedia({ reducedMotion: c.reduced ? 'reduce' : 'no-preference' });
        await stage.evaluate(c => g3fQA.setup(c), c); await stage.waitForFunction(() => [...document.querySelectorAll('link[data-port-css]')].every(link => link.sheet)); await stage.evaluate(() => g3fQA.resize());
        if (c.name === 'bindings-handoff') {
          await stage.evaluate(() => g3fQA.advance(9000));
          for (let corner = 1; corner <= 4; corner++) { await stage.click(`[data-corner="${corner}"]`); await stage.evaluate(() => g3fQA.flush()); await stage.evaluate(() => g3fQA.advance(g3fQA.snapshot().nowMs + 431)); }
          await stage.evaluate(() => g3fQA.advance(57000));
        } else if (c.name === 'crane-local-lift') {
          await stage.click('[data-crane="command"]'); await stage.keyboard.down('KeyF'); await stage.evaluate(() => g3fQA.advance(2000)); await stage.keyboard.up('KeyF');
          await stage.evaluate(() => g3fQA.advance(37000)); await stage.click('[data-crane="lock"]'); await stage.evaluate(() => g3fQA.flush());
          await stage.keyboard.down('KeyR'); await stage.evaluate(() => g3fQA.advance(44000)); await stage.keyboard.up('KeyR'); await stage.evaluate(() => g3fQA.flush());
        } else if (c.name === 'truck-local-bay') {
          await stage.keyboard.down('KeyW'); await stage.evaluate(() => g3fQA.advance(2291)); await stage.keyboard.up('KeyW'); await stage.evaluate(() => g3fQA.advance(2500));
          await stage.click('[data-truck="park"]'); await stage.evaluate(() => g3fQA.flush()); await stage.evaluate(() => g3fQA.advance(65000));
        } else if (c.role === 'ra_hieu' && c.name === 'signals-desktop') {
          const op = await stage.evaluate(() => g3fQA.task().signals[0]); await stage.evaluate(t => g3fQA.advance(t), op.cueAtMs + 350); await stage.click(`[data-signal="${op.kind}"]`); await stage.evaluate(() => g3fQA.flush());
        } else await stage.evaluate(() => g3fQA.advance(2000));
        const snapshot = await stage.evaluate(() => g3fQA.snapshot()), problems = checkLayout(snapshot, c);
        if (c.name === 'bindings-handoff' && !snapshot.milestones.some(m => m.kind === 'crane_lifted')) problems.push('handoff_not_lifted');
        if (c.name === 'crane-local-lift' && !snapshot.milestones.some(m => m.kind === 'crane_lifted' && !m.npc)) problems.push('local_crane_not_lifted');
        if (c.name === 'truck-local-bay' && !snapshot.milestones.some(m => m.kind === 'truck_parked' && !m.npc)) problems.push('local_truck_not_parked');
        const filename = `${attempt > 1 ? 'attempt' + attempt + '-' : ''}${c.name}.png`;
        const framing = await stage.evaluate(() => g3fQA.framing());
        problems.push(...checkFraming(framing, snapshot));
        await stage.screenshot({ path: path.join(out, filename), timeout: 60000 }); record.shots.push({ ...c, filename, snapshot, framing, problems }); record.problems.push(...problems.map(p => c.name + ':' + p));
        result.shots = record.shots; save(); console.log(JSON.stringify({ shot: c.name, counts: snapshot.counts, problems }));
      }
      result.cleanup = await stage.evaluate(() => g3fQA.shutdown()); record.after = hashes();
      if (JSON.stringify(record.after) !== JSON.stringify(record.before)) record.problems.push('sources_changed_during_capture');
      record.pass = !record.problems.length; result.attempts.push(record); save();
      if (record.pass) break;
      // A failed capture remains evidence. Repairs can request a recapture in THIS browser.
      console.log('Capture failed; existing session available for 120s. Create recapture.request after repairs.');
      const request = path.join(out, 'recapture.request'); let retry = false;
      for (const until = Date.now() + 120000; Date.now() < until && child.exitCode === null;) { if (fs.existsSync(request)) { fs.unlinkSync(request); retry = true; break; } await pause(500); }
      if (!retry) break;
      await stage.reload({ waitUntil: 'networkidle' }); await stage.waitForFunction(() => !!window.g3fQA);
    } while (attempt < 3);
    await stage.close(); stage = null;
    console.log('Stage complete; waiting for the installed helper to close its session.');
    result.launcherExit = await exit; result.helper = JSON.parse(fs.readFileSync(summaryFile, 'utf8'));
    result.pass = result.launcherExit.code === 0 && result.helper.pass && result.attempts.at(-1)?.pass && !result.errors.length && !result.denied.length && !result.world.failedAssets.length;
  } catch (error) { result.fatal = String(error.stack ?? error); }
  finally {
    if (stage) await stage.close().catch(() => {});
    if (child.exitCode === null) { child.kill('SIGTERM'); await Promise.race([exit, pause(10000)]); if (child.exitCode === null) { child.kill('SIGKILL'); await exit; } }
    await browser?.close().catch(() => {}); fs.closeSync(fd); save();
  }
  console.log(JSON.stringify({ pass: result.pass, fatal: result.fatal, shots: result.shots.length, out })); process.exitCode = result.pass ? 0 : 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
