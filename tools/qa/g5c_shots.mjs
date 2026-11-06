// Functional CPU QA only. The box helper owns the sole Chromium process; CDP
// attaches to that process for HUD views and live world diagnostics.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const args = process.argv.slice(2);
const option = (key, fallback) => { const i = args.indexOf(`--${key}`); return i < 0 ? fallback : args[i + 1]; };
const root = path.resolve(option('root', fileURLToPath(new URL('../../', import.meta.url))));
const out = path.resolve(option('out', '/work/evidence/g5c/shots'));
const helper = '/opt/box/game-shot.mjs';
const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
fs.mkdirSync(path.join(out, 'images'), { recursive: true });
const save = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const run = promisify(execFile);
async function supplementary(connection) {
  const existing = await chromium.connectOverCDP(`http://127.0.0.1:${connection.cdp}`);
  const page = await existing.contexts()[0].newPage(), errors = [], traces = [], result = { fixture: 'same Chromium; final scene poses/secondary controls/resources, partial logs only', views: [] };
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(`${r.url()}: ${r.failure()?.errorText}`));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.url()}: HTTP ${r.status()}`); });
  await page.setViewportSize({ width: 1280, height: 720 }); await page.bringToFront();
  try {
    await page.goto(`http://127.0.0.1:${connection.port}/tools/qa/g5c_stage.html?quality=lite&followup=1`, { waitUntil: 'networkidle', timeout: 180000 });
    await page.waitForFunction(() => !!window.__g5c, null, { timeout: 120000 }); await page.evaluate(() => document.fonts.ready);
    for (const view of [
      { name: 'final-xe-route', jobId: 'xe_om', width: 1280, height: 720, touch: false, night: false },
      { name: 'final-taxi-cockpit', jobId: 'taxi', width: 1280, height: 720, touch: false, night: true },
      { name: 'final-xe-landscape', jobId: 'xe_om', width: 844, height: 390, touch: true, leftHand: true, night: true, reducedMotion: true },
      { name: 'final-taxi-landscape', jobId: 'taxi', width: 844, height: 390, touch: true, leftHand: true, night: true, reducedMotion: true },
    ]) {
      await page.setViewportSize({ width: view.width, height: view.height }); await page.evaluate(v => window.__g5c.configure(v), view); await page.waitForTimeout(701);
      for (let n = 0; n < (view.jobId === 'xe_om' ? 3 : 2); n++) { await page.waitForTimeout(307); await page.locator('[data-action="C1"]').click(); }
      await page.locator('[data-action="C2"]').click(); await page.waitForTimeout(601);
      const inspection = await page.evaluate(() => window.__g5c.inspect()); checkLayout(inspection, view.name);
      if (!inspection.passengerOnVehicle || !inspection.passenger.loaded || inspection.passenger.fallback) throw Error(`${view.name}: passenger did not board canonical N1`);
      if (view.jobId === 'xe_om' && !inspection.routeRendered) throw Error(`${view.name}: route view not rendered`);
      if (view.jobId === 'taxi' && (inspection.camera.type !== 'attached' || !inspection.font.includes('Saira'))) throw Error(`${view.name}: cockpit or meter font missing`);
      const pose = inspection.passengerLocal;
      if (Math.abs(pose[1] - (view.jobId === 'taxi' ? .32 - .86 : .94 - .86)) > 1e-10) throw Error(`${view.name}: existing seat/hip anchor mismatch`);
      if (view.jobId === 'taxi' && ['width', 'height', 'depth'].some((key, i) => inspection.meterDimensions[key] !== [.16, .05, .07][i])) throw Error('D5 meter dimensions');
      await page.screenshot({ path: path.join(out, 'images', view.name + '.png'), timeout: 120000 });
      result.views.push({ view, inspection }); traces.push(await page.evaluate(() => window.__g5c.exportRun()));
    }
    result.cycles = await page.evaluate(() => window.__g5c.renderedCycles());
    result.errors = errors;
    const steady = result.cycles.slice(2), first = steady[0].rendererMemory;
    result.pass = !errors.length && result.cycles.length === 10 && result.cycles.every(r => !Object.values(r.ownership).some(Boolean) && !r.hostChildren && !r.styleLinks && !r.propsResources && r.sceneChildren === r.sceneBaseline && r.vehiclePool === 2) &&
      steady.every(r => r.rendererMemory.geometries === first.geometries && r.rendererMemory.textures === first.textures);
    const { gzipSync } = await import('node:zlib'); fs.writeFileSync(path.join(out, 'final-scene-traces.json.gz'), gzipSync(JSON.stringify(traces)));
    if (!result.pass) throw Error('final scene/resource check failed');
  } catch (e) { result.fatal = e.stack; result.pass = false; }
  finally { save('final_scene.json', result); await page.close(); }
  console.log(JSON.stringify({ supplementary: true, pass: result.pass, views: result.views.length }));
  return result.pass;
}
const reuse = option('reuse', null);
if (reuse) { process.exitCode = await supplementary(JSON.parse(fs.readFileSync(reuse, 'utf8'))) ? 0 : 1; process.exit(); }
async function freePort() {
  const server = net.createServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port;
}
const port = await freePort(), cdp = await freePort();
const helperArgs = [helper, '--root', root, '--name', 'world', '--out', path.join(out, 'images'), '--port', String(port),
  '--path', '/index.html?quality=lite&aq=0', '--w', '640', '--h', '360', '--time', '10', '--title-shot', 'off',
  '--shots', '1', '--frames', '0', '--settle-s', '2100', '--ready-timeout-s', '900', '--timeout-s', '3600',
  '--chrome-arg', `--remote-debugging-port=${cdp}`, '--chrome-arg', '--remote-debugging-address=127.0.0.1'];
const log = fs.createWriteStream(path.join(out, 'game-shot.txt'));
const child = spawn(process.execPath, helperArgs, { cwd: root, env: { ...process.env,
  PW_PATH: process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs',
  CHROME_PATH: process.env.CHROME_PATH || '/usr/bin/chromium' }, stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false });
let finished = false;
const done = new Promise(resolve => child.once('exit', (code, signal) => { finished = true; resolve({ code, signal }); }));
const report = { rendererPurpose: 'functional CPU QA; no GPU or timing acceptance', helperArgs,
  helperSha256: createHash('sha256').update(fs.readFileSync(helper)).digest('hex'), cases: [], pageerrors: [], consoleErrors: [], requestFailures: [] };
let browser, stage;
// Same launcher-only substitution as tools/qa/g0b_boot_smoke.mjs: retain every
// stock diagnostic assertion, but attach to the box helper's live page. Actual
// readiness/error observations come from its incremental summary, never a fake
// ready flag. The loader and its exact source remain in the evidence directory.
async function stockDiag(tree, label) {
  const pw = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';
  const adapter = `import fs from 'node:fs';
import {chromium} from ${JSON.stringify(path.isAbsolute(pw) ? pathToFileURL(pw).href : pw)};
export function args(){const a=process.argv.slice(2);return {get:(k,d)=>{const i=a.indexOf('--'+k);return i<0?d:a[i+1];},has:k=>a.includes('--'+k)};}
export async function openGame(){
 const browser=await chromium.connectOverCDP(${JSON.stringify(`http://127.0.0.1:${cdp}`)});
 const pg=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith(${JSON.stringify(`http://127.0.0.1:${port}/index.html`)}));
 if(!pg)throw Error('helper page missing');
 const s=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(out, 'images/world/summary.json'))},'utf8'));
 const facts=await pg.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu}));
 return {...facts,pg,hpReadyMs:s.hpReadyMs,startReadyMs:s.startReadyMs,errors:[...s.pageerrors,...s.consoleErrors],close:async()=>{}};
}`;
  const loader = path.join(out, 'diag-loader.mjs'), preload = path.join(out, 'diag-register.mjs');
  fs.writeFileSync(loader, `export async function resolve(spec,ctx,next){const r=await next(spec,ctx);return r.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify('data:text/javascript;base64,' + Buffer.from(adapter).toString('base64'))},shortCircuit:true}:r;}\n`);
  fs.writeFileSync(preload, `import {register} from 'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url);\n`);
  const command = ['--import', preload, 'tools/diag.mjs', '--port', String(port), '--quality', 'lite'];
  let text = '', exit = 0, signal = null;
  try { const result = await run(process.execPath, command, { cwd: tree, timeout: 60000, maxBuffer: 2 * 1024 * 1024 }); text = result.stdout + result.stderr; }
  catch (e) { text = (e.stdout || '') + (e.stderr || ''); exit = e.code; signal = e.signal; }
  fs.writeFileSync(path.join(out, `diag_${label}.txt`), text + `\nexit=${exit}\n`);
  return { command, cwd: tree, exit, signal, liveCompleted: text.includes('Phương tiện:') && /tier \d+ \|/.test(text),
    assertionSha256: createHash('sha256').update(fs.readFileSync(path.join(tree, 'tools/diag.mjs'))).digest('hex'),
    scope: 'unchanged stock assertions from each tree; both attach to the same live branch world; boot/vehicle bytes and ride behavior have separate parity tests, with the authorized ride listener seam' };
}
let worldSession;
const gzip = async (name, value) => {
  const { gzipSync } = await import('node:zlib');
  fs.writeFileSync(path.join(out, name), gzipSync(JSON.stringify(value)));
};
function checkLayout(result, name) {
  if (!result.visible) throw Error(`${name}: frame hidden`);
  for (const r of result.rectangles) {
    const expected = result.layout.slots[r.id] || result.layout.actions[r.id];
    if (!expected || ['x', 'y', 'width', 'height'].some(k => Math.abs(r[k] - expected[k]) > .2)) throw Error(`${name}: DOM/frame mismatch ${r.id}`);
    if (r.overflow) throw Error(`${name}: overflowing slot ${r.id}`);
  }
  const a = result.layout.actions;
  if (a.C1.width < 48 || a.C1.height < 48 || a.C2.width < 44 || a.C2.height < 44) throw Error(`${name}: undersized action`);
  const rectangles = [...Object.entries(result.layout.slots).filter(([, r]) => !r.hidden), ...Object.entries(a),
    ...Object.entries(result.layout.drive || {})];
  for (let i = 0; i < rectangles.length; i++) for (const [id, b] of rectangles.slice(i + 1)) {
    const [aid, r] = rectangles[i];
    const gap = Math.max(b.x-r.x-r.width,r.x-b.x-b.width,b.y-r.y-r.height,r.y-b.y-b.height);
    if (gap < 7.99) throw Error(`${name}: gap ${aid}/${id}=${gap}`);
  }
  if (result.glass && (result.glass.width !== 40 || result.glass.height !== 64)) throw Error(`${name}: glass dimensions`);
}
async function primary(view) {
  const before = await stage.evaluate(() => window.__g5c.api.events.filter(e => e.kind !== 'tel').length);
  // Genuine visible-stimulus delay; no synthetic event times or reactions.
  await stage.waitForTimeout(307);
  if (view.touch) await stage.locator('[data-action="C1"]').click();
  else { await stage.locator('#view').click({ position: { x: 20, y: 180 } }); await stage.keyboard.press('E'); }
  const after = await stage.evaluate(() => window.__g5c.api.events.filter(e => e.kind !== 'tel').length);
  if (after !== before + 1) throw Error(`${view.name}: primary did not emit exactly one beat`);
}
async function runViews(attempt) {
  report.cases = [];
  await stage.setViewportSize({ width: 1280, height: 720 });
  await stage.goto(`http://127.0.0.1:${port}/tools/qa/g5c_stage.html?attempt=${attempt}`, { waitUntil: 'networkidle', timeout: 180000 });
  await stage.waitForFunction(() => !!window.__g5c, null, { timeout: 180000 });
  await stage.evaluate(() => document.fonts.ready);
  const views = [
    { name: 'xe-pc', jobId: 'xe_om', width: 1280, height: 720, touch: false, night: false },
    { name: 'xe-portrait', jobId: 'xe_om', width: 390, height: 844, touch: true, night: true, reducedMotion: true },
    { name: 'taxi-pc', jobId: 'taxi', width: 1280, height: 720, touch: false, night: true },
    { name: 'taxi-portrait', jobId: 'taxi', width: 390, height: 844, touch: true, night: false, reducedMotion: true },
  ];
  for (const view of views) {
    await stage.setViewportSize({ width: view.width, height: view.height });
    await stage.evaluate(view => window.__g5c.configure(view), view);
    await stage.waitForTimeout(601);
    const inspection = await stage.evaluate(() => window.__g5c.inspect()); checkLayout(inspection, view.name);
    await stage.screenshot({ path: path.join(out, 'images', `${attempt}-${view.name}-pickup.png`), timeout: 120000 });
    for (let i = 0; i < (view.jobId === 'xe_om' ? 3 : 2); i++) await primary(view);
    // Bracket the stopped boarding with real stationary telemetry before motion.
    await stage.waitForTimeout(1051);
    await stage.evaluate(() => window.__g5c.startDrive());
    const deadline = Date.now() + 600000;
    let snapshot;
    while (Date.now() < deadline) {
      await stage.waitForTimeout(1000);
      snapshot = await stage.evaluate(() => window.__g5c.snapshot());
      save('progress.json', { attempt, view, snapshot });
      if (snapshot.state.error) throw Error(`${view.name}: ${snapshot.state.error}`);
      if (!snapshot.bot) break;
    }
    if (snapshot.bot) throw Error(`${view.name}: driving did not finish in real ten-minute limit`);
    await stage.waitForTimeout(1063);
    for (let i = 0; i < (view.jobId === 'xe_om' ? 1 : 2); i++) await primary(view);
    await stage.waitForFunction(() => window.__g5c.api.state.completed || window.__g5c.api.state.error, null, { timeout: 10000 });
    const run = await stage.evaluate(() => window.__g5c.exportRun());
    await gzip(`${attempt}-${view.name}-trace.json.gz`, run);
    if (!run.score?.valid || run.completed.length !== 1) throw Error(`${view.name}: invalid real scoreLog ${JSON.stringify(run.score)} ${run.inspection.state.error}`);
    checkLayout(run.inspection, view.name);
    await stage.screenshot({ path: path.join(out, 'images', `${attempt}-${view.name}-drop.png`), timeout: 120000 });
    const result = { view, inspection, final: run.inspection, score: run.score, events: run.events.length,
      requestBytes: Buffer.byteLength(JSON.stringify(run.completed[0])), trace: `${attempt}-${view.name}-trace.json.gz` };
    report.cases.push(result); save('shots.json', report);
  }
  for (const jobId of ['xe_om', 'taxi']) {
    const view = { name: `${jobId}-landscape`, jobId, width: 844, height: 390, touch: true, leftHand: true, night: true, reducedMotion: true };
    await stage.setViewportSize({ width: view.width, height: view.height });
    await stage.evaluate(view => window.__g5c.configure(view), view); await stage.waitForTimeout(613);
    const inspection = await stage.evaluate(() => window.__g5c.inspect()); checkLayout(inspection, view.name);
    await stage.screenshot({ path: path.join(out, 'images', `${attempt}-${view.name}.png`), timeout: 120000 });
    report.cases.push({ view, inspection });
  }
  report.lifecycle = await stage.evaluate(() => window.__g5c.cycles());
  if (report.lifecycle.some(r => Object.values(r.ownership).some(Boolean) || r.hostChildren || r.styleLinks || r.propsResources || r.sceneChildren !== r.sceneBaseline || r.vehiclePool !== 2)) throw Error('ten cycles leaked a lease/DOM/style/resource');
}
try {
  save('connection.json', { port, cdp, helperPid: child.pid });
  const deadline = Date.now() + 180000;
  while (!browser && Date.now() < deadline && !finished) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${cdp}`, { timeout: 2000 }); } catch { await pause(500); }
  }
  if (!browser) throw Error('sole box Chromium CDP unavailable');
  let world;
  while (!world && !finished) { world = browser.contexts().flatMap(c => c.pages()).find(p => p.url().startsWith(`http://127.0.0.1:${port}/index.html`)); if (!world) await pause(500); }
  if (!world) throw Error('helper world missing');
  await world.waitForFunction(() => window.__hp && document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 900000 });
  const diag = await world.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu, diag: __hp.diag(), traffic: __hp.traffic.check(), stats: __hp.traffic.stats(), npc4: __hp.npc4?.check() }));
  save('diag_live.json', { ...diag, stockDiag: false, scope: 'live subset only; stock assertions in separate logs' });
  report.world = { tier: diag.tier, gpu: diag.gpu };
  report.stockDiag = [await stockDiag('/work/base', 'base'), await stockDiag(root, 'branch')];
  worldSession = await world.context().newCDPSession(world);
  // Keep the helper world active. Chromium 156 can stall another same-origin
  // page during reload when its sibling page is frozen; this run is functional
  // QA and makes no performance claims about either page.
  await world.evaluate(() => {
    window.__g5cPausedRAF = { original: window.requestAnimationFrame, callbacks: [] };
    window.requestAnimationFrame = fn => { window.__g5cPausedRAF.callbacks.push(fn); return 0; };
  });
  stage = await world.context().newPage();
  await stage.bringToFront();
  stage.on('pageerror', e => report.pageerrors.push(e.message));
  stage.on('console', m => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
  stage.on('requestfailed', r => report.requestFailures.push({ url: r.url(), error: r.failure()?.errorText }));
  stage.on('response', r => { if (r.status() >= 400) report.requestFailures.push({ url: r.url(), status: r.status() }); });
  report.attempts = [];
  let succeeded = false;
  for (let attempt = 1; attempt <= 5 && !succeeded; attempt++) {
    report.pageerrors = []; report.consoleErrors = []; report.requestFailures = [];
    try { await runViews(attempt); succeeded = true; }
    catch (e) {
      const failure = { attempt, fatal: e.stack, pageerrors: [...report.pageerrors], consoleErrors: [...report.consoleErrors], requests: [...report.requestFailures] };
      report.attempts.push(failure); save(`attempt${attempt}-failure.json`, failure); save('shots.json', report);
      await stage.screenshot({ path: path.join(out, 'images', `${attempt}-failure.png`), timeout: 30000 }).catch(() => {});
      await gzip(`${attempt}-failure-trace.json.gz`, await stage.evaluate(() => window.__g5c?.exportRun()).catch(() => null));
      const retry = path.join(out, 'retry'), until = Date.now() + 180000;
      // A repair can reload this page in the SAME process. Failed attempts remain
      // evidence; no replacement browser is ever launched.
      while (!fs.existsSync(retry) && Date.now() < until && !finished) await pause(1000);
      if (!fs.existsSync(retry)) throw e;
      fs.unlinkSync(retry);
    }
  }
  if (!succeeded) throw Error('functional attempts exhausted');
  await stage.close(); stage = null;
  await world.evaluate(() => { const p = window.__g5cPausedRAF; window.requestAnimationFrame = p.original; for (const fn of p.callbacks) p.original.call(window, fn); delete window.__g5cPausedRAF; });
  await worldSession.send('Page.setWebLifecycleState', { state: 'active' });
  report.functionalPass = !report.pageerrors.length && !report.consoleErrors.length && !report.requestFailures.length;
  save('shots.json', report);
  report.helper = await done;
  const summary = JSON.parse(fs.readFileSync(path.join(out, 'images/world/summary.json'), 'utf8'));
  report.pass = report.functionalPass && report.helper.code === 0 && summary.pass;
  report.stockDiagGate = report.stockDiag.every(d => d.exit === 0) ? 'PASS' : 'FAIL; exact stock assertion/environment failures preserved';
} catch (error) {
  report.fatal = error.stack; report.pass = false;
} finally {
  await worldSession?.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {});
  await worldSession?.send('Runtime.evaluate', { expression: '(()=>{const p=window.__g5cPausedRAF;if(p){window.requestAnimationFrame=p.original;for(const fn of p.callbacks)p.original.call(window,fn);delete window.__g5cPausedRAF;}})()' }).catch(() => {});
  save('shots.json', report);
  if (!finished) {
    await Promise.race([browser?.close().catch(() => {}), pause(10000)]);
    child.kill('SIGTERM'); await Promise.race([done, pause(20000)]);
    if (!finished) { child.kill('SIGKILL'); await done; }
  }
  log.end();
}
console.log(JSON.stringify({ pass: report.pass, cases: report.cases.length, fatal: report.fatal?.split('\n')[0], out }));
process.exitCode = report.pass ? 0 : 1;
