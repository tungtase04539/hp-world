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
const out = path.resolve(option('out', '/work/evidence/g5a'));
const helper = '/opt/box/game-shot.mjs';
const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
fs.mkdirSync(path.join(out, 'shots'), { recursive: true });
const save = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const run = promisify(execFile);
async function freePort() {
  const server = net.createServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port;
}
const port = await freePort(), cdp = await freePort();
const helperArgs = [helper, '--root', root, '--name', 'world', '--out', path.join(out, 'shots'), '--port', String(port),
  '--path', '/index.html?quality=lite&aq=0', '--w', '640', '--h', '360', '--time', '10', '--title-shot', 'off',
  // Leave the helper alive for the serial matrix, height probes and two 3D
  // stages. Its former 300s settle deadline closed Chromium during stage QA.
  '--shots', '1', '--frames', '0', '--settle-s', '600', '--ready-timeout-s', '900', '--timeout-s', '1800',
  '--chrome-arg', `--remote-debugging-port=${cdp}`, '--chrome-arg', '--remote-debugging-address=127.0.0.1'];
const log = fs.createWriteStream(path.join(out, 'game-shot.txt'));
const child = spawn(process.execPath, helperArgs, { cwd: root, env: { ...process.env,
  PW_PATH: process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs',
  CHROME_PATH: process.env.CHROME_PATH || '/usr/bin/chromium' }, stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false });
let finished = false;
const done = new Promise(resolve => child.once('exit', (code, signal) => { finished = true; resolve({ code, signal }); }));
const report = { rendererPurpose: 'functional CPU QA; no GPU or timing acceptance', helperArgs,
  startedAt: new Date().toISOString(),
  helperSha256: createHash('sha256').update(fs.readFileSync(helper)).digest('hex'),
  sourceSha256: Object.fromEntries(['tools/qa/g5a_shots.mjs', 'css/v2/transport.css', 'css/v2/kit.css', 'js/ui/v2kit.js'].map(file =>
    [file, createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')])),
  cases: [], heightChecks: [], pageerrors: [], consoleErrors: [], requestFailures: [] };
let browser, stage, worldSession;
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
 const s=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(out, 'shots/world/summary.json'))},'utf8'));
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
    scope: 'unchanged stock assertions from this tree; launcher replaced with CDP attach to the same live world' };
}
async function inspectQuality(page) {
  return page.evaluate(() => {
    const slot = window.__g5a.frame.slot('quality'), bar = slot.querySelector('.v2k-bar'), fill = bar.querySelector('.v2k-bar-fill');
    const rect = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
    const labels = ['.g5t-estimate', '.v2k-data', '.v2k-state'].map(selector => {
      const el = slot.querySelector(selector), style = getComputedStyle(el);
      return { selector, text: el.textContent, ...rect(el), fontSize: parseFloat(style.fontSize), lineHeight: parseFloat(style.lineHeight) };
    });
    const marker = getComputedStyle(fill, '::after');
    return { orientation: slot.dataset.orientation, slot: rect(slot), labels, bar: rect(bar), fill: rect(fill),
      value: Number(bar.getAttribute('aria-valuenow')), min: Number(bar.getAttribute('aria-valuemin')), max: Number(bar.getAttribute('aria-valuemax')),
      marker: { content: marker.content, width: parseFloat(marker.width), height: parseFloat(marker.height), color: marker.backgroundColor } };
  });
}
function checkQuality(q, name) {
  const contains = (outer, inner) => inner.width > 0 && inner.height > 0 && inner.x >= outer.x - .1 && inner.y >= outer.y - .1 &&
    inner.x + inner.width <= outer.x + outer.width + .1 && inner.y + inner.height <= outer.y + outer.height + .1;
  const items = [...q.labels, q.bar];
  if (items.some(r => !contains(q.slot, r)) || !contains(q.bar, q.fill)) throw Error(`quality content clipped: ${name}`);
  for (const [i, a] of items.entries()) for (const b of items.slice(i + 1)) {
    if (Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > .1 &&
        Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > .1) throw Error(`quality content overlaps: ${name}`);
  }
  if (q.labels.some(r => r.fontSize !== (r.selector === '.g5t-estimate' ? 10 : 12))) throw Error(`quality font size: ${name}`);
  const vertical = q.orientation === 'vertical', axis = vertical ? 'height' : 'width';
  if (vertical ? q.bar.height <= q.bar.width : q.bar.width <= q.bar.height) throw Error(`quality bar orientation: ${name}`);
  const expected = (q.value - q.min) / (q.max - q.min);
  if (Math.abs(q.fill[axis] - expected * q.bar[axis]) > 1) throw Error(`quality fill differs from real kit value: ${name}`);
  if (q.marker.content !== '""' || !(q.marker.width > 0 && q.marker.height > 0) || q.marker.color === 'rgba(0, 0, 0, 0)') throw Error(`quality endpoint tick missing: ${name}`);
}
try {
  const deadline = Date.now() + 180000;
  while (!browser && Date.now() < deadline && !finished) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${cdp}`, { timeout: 2000 }); }
    catch { await pause(500); }
  }
  if (!browser) throw Error('box Chromium CDP did not become available');
  let world;
  while (!world && !finished) {
    world = browser.contexts().flatMap(c => c.pages()).find(p => p.url().startsWith(`http://127.0.0.1:${port}/index.html`));
    if (!world) await pause(500);
  }
  if (!world) throw Error('helper world page unavailable');
  await world.waitForFunction(() => window.__hp && document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 900000 });
  const diag = await world.evaluate(() => {
    const hp = window.__hp;
    return { tier: hp.tier, gpu: hp.gpu, diag: hp.diag(), traffic: hp.traffic.check(), stats: hp.traffic.stats(), npc4: hp.npc4?.check(),
      vehicles: hp.vehicles.map(v => ({ type: v.type, x: v.pos.x, z: v.pos.z, ground: hp.gh(v.pos.x, v.pos.z), land: v.land })) };
  });
  const problems = [...diag.diag];
  const t = diag.traffic, tv = Math.max(1, t.vehicles), tw = Math.max(1, t.walkers);
  for (const [name, limit] of [['wrongSide', .01 * tv], ['offRoad', .01 * tv], ['overlap', .01 * tv], ['wrongWay', 0],
    ['walkInBuilding', .01 * tw], ['walkOnRoad', .03 * tw], ['outside', 0]]) if (t[name] > limit) problems.push(`${name}: ${t[name]} > ${limit}`);
  for (const v of diag.vehicles) if (v.land ? v.ground < .3 : v.ground > -.6) problems.push(`vehicle ground: ${JSON.stringify(v)}`);
  if (!diag.stats.bikes || !diag.stats.cars || !(diag.stats.walkers || diag.npc4?.active)) problems.push('missing traffic category');
  if (diag.npc4 && (diag.npc4.invalid.length || diag.npc4.overCap)) problems.push('NPC4 invariant');
  save('diag_live.json', { ...diag, problems, subsetPass: !problems.length, stockDiag: false,
    limitation: 'This snapshot is a subset. Separate diag_base/diag_branch logs run the unchanged stock assertions through a CDP launcher adapter; no second browser or world load.' });
  report.world = { tier: diag.tier, gpu: diag.gpu };
  // Run stock assertions while the world is live, before the screenshot matrix.
  // Freeze only that background page during HUD QA to avoid CPU render contention;
  // the helper retains ownership and resumes for its final world shot/checks.
  report.stockDiag = [];
  const baseline = path.resolve(option('base-root', '/work/base'));
  report.baselineAvailable = fs.existsSync(path.join(baseline, 'tools/diag.mjs'));
  if (report.baselineAvailable) report.stockDiag.push(await stockDiag(baseline, 'base'));
  report.stockDiag.push(await stockDiag(root, 'branch'));
  report.stockDiagGate = report.stockDiag.every(d => d.exit === 0) ? 'passed with shared live page' : 'failed; retain exact stock diagnostic failures, including any missing hero keep input';
  save('shots.json', report);
  worldSession = await world.context().newCDPSession(world);
  await worldSession.send('Page.setWebLifecycleState', { state: 'frozen' });
  report.worldPause = { reason: 'background CPU world paused only during HUD QA', resumed: false };
  stage = await world.context().newPage();
  stage.on('pageerror', e => report.pageerrors.push(e.message));
  stage.on('console', m => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
  stage.on('requestfailed', r => report.requestFailures.push({ url: r.url(), error: r.failure()?.errorText }));
  stage.on('response', r => { if (r.status() >= 400) report.requestFailures.push({ url: r.url(), status: r.status() }); });
  await stage.setViewportSize({ width: 1280, height: 720 });
  await stage.goto(`http://127.0.0.1:${port}/tools/qa/g5a_stage.html`, { waitUntil: 'networkidle', timeout: 120000 });
  await stage.waitForFunction(() => !!window.__g5a, null, { timeout: 60000 });
  await stage.evaluate(() => document.fonts.ready);
  const profiles = [
    { name: 'pc', width: 1280, height: 720, touch: false, lang: 'vi' },
    { name: 'portrait', width: 390, height: 844, touch: true, lang: 'vi' },
    { name: 'landscape', width: 844, height: 390, touch: true, lang: 'en', reducedMotion: true },
  ];
  const cases = [false, true].flatMap(kitAfter => [false, true].flatMap(night => profiles.map(profile => ({ ...profile,
    name: `${profile.name}-${night ? 'night' : 'day'}-${kitAfter ? 'kit-after' : 'kit-before'}`, night, kitAfter }))));
  cases.push(
    { name: 'portrait-left', width: 390, height: 844, touch: true, leftHand: true, safeArea: { top: 14, right: 18, bottom: 20, left: 18 } },
    { name: 'landscape-left', width: 844, height: 390, touch: true, leftHand: true },
  );
  for (const view of cases) {
    report.inProgress = view.name; save('shots.json', report);
    await stage.setViewportSize({ width: view.width, height: view.height });
    await stage.evaluate(view => window.__g5a.configure(view), view);
    const result = await stage.evaluate(() => window.__g5a.inspect());
    if (result.overflow || !result.visible) throw Error(`HUD hidden or overflowing: ${view.name}`);
    if (result.kitSource !== 'createV2Kit' || result.widgets.timers !== 1 || result.widgets.meters !== 1 || result.widgets.abandon !== 0) throw Error(`real kit composition: ${view.name}`);
    const after = result.kitCssOrder.indexOf('/css/v2/kit.css') > result.kitCssOrder.indexOf('/css/v2/transport.css');
    if (after !== !!view.kitAfter) throw Error(`CSS order not exercised: ${view.name}`);
    const transparent = 'rgba(0, 0, 0, 0)', zero = '0px', style = result.chrome.root;
    const edges = ['Top', 'Right', 'Bottom', 'Left'];
    if (style.backgroundColor !== transparent || style.maxWidth !== 'none' || style.boxShadow !== 'none' || edges.some(side => style['padding' + side] !== zero || style['border' + side + 'Width'] !== zero)) throw Error(`kit frame chrome survived: ${view.name}`);
    for (const wrapper of result.chrome.wrappers) {
      const c = wrapper.style;
      if (c.backgroundColor !== transparent || c.position !== 'static' || c.minHeight !== zero || wrapper.height > 1 || edges.some(side => c['padding' + side] !== zero || c['margin' + side] !== zero || c['border' + side + 'Width'] !== zero)) throw Error(`kit wrapper adds a box: ${view.name}/${wrapper.name}`);
    }
    if (result.estimateLabels !== 1 || result.orientation !== (view.touch ? 'horizontal' : 'vertical') || !result.qualityText.includes(view.lang === 'en' ? 'Estimate' : 'Ước tính')) throw Error(`transport estimate slot: ${view.name}`);
    if (!result.timerText.includes('04:12') || !result.qualityText.includes('1,18')) throw Error(`real kit values: ${view.name}`);
    const gap = (a, b) => Math.max(b.x - a.x - a.width, a.x - b.x - b.width, b.y - a.y - a.height, a.y - b.y - b.height);
    const gaps = [];
    for (const [i, a] of result.rectangles.entries()) for (const b of result.rectangles.slice(i + 1)) gaps.push(gap(a, b));
    if (gaps.some(n => n < 7.99)) throw Error(`HUD overlap or gap below 8px: ${view.name}`);
    if (view.touch) for (const a of result.rectangles) for (const b of Object.values(result.layout.drive)) if (gap(a, b) < 7.99) throw Error(`HUD overlaps driving controls: ${view.name}`);
    const primary = result.rectangles.find(r => r.id === 'C1'), secondary = result.rectangles.find(r => r.id === 'C2');
    const leave = result.rectangles.find(r => r.id === 'leave');
    if (Math.min(primary.width, primary.height) < 48 || [secondary, leave].some(r => Math.min(r.width, r.height) < 44)) throw Error(`small action target: ${view.name}`);
    result.computedChecks = { cssOrder: after ? 'kit-after' : 'kit-before', transparentFrame: true, emptyWrappers: true, layoutTolerancePx: .1, minimumHudGapPx: Math.min(...gaps), primaryPx: Math.min(primary.width, primary.height), secondaryPx: Math.min(secondary.width, secondary.height) };

    for (const rect of result.rectangles) {
      const expected = result.layout.slots[rect.id] || result.layout.actions[rect.id];
      if (['x', 'y', 'width', 'height'].some(k => Math.abs(rect[k] - expected[k]) > .1)) throw Error(`DOM/layout mismatch ${view.name}:${rect.id}`);
    }
    result.quality = await inspectQuality(stage); checkQuality(result.quality, view.name);
    if (view.photo !== false) {
      const file = path.join(out, 'shots', `${view.name}.png`); await stage.screenshot({ path: file, timeout: 120000 });
      result.file = file; if (fs.statSync(file).size < 8000) throw Error(`unexpectedly empty shot ${view.name}`);
    }
    const beforeActions = await stage.evaluate(() => window.__g5a.actions.length);
    await stage.locator('[data-action="C1"]').click();
    await stage.locator('[data-action="C2"]').click();
    if (view.touch) await stage.locator('#throttle').click();
    result.pointerActions = await stage.evaluate(start => window.__g5a.actions.slice(start), beforeActions);
    const expectedActions = view.touch ? ['C1', 'C2', 'throttle'] : ['C1', 'C2'];
    if (JSON.stringify(result.pointerActions) !== JSON.stringify(expectedActions)) throw Error(`pointer actions missing: ${view.name}`);
    if (!view.touch) {
      try {
        for (const factor of [.8, 1.2]) {
          await stage.evaluate(factor => {
            const qa = window.__g5a, slot = qa.frame.slot('quality');
            slot.style.height = `${qa.frame.layout.slots.quality.height * factor}px`;
            // This isolated meter probe can extend into the next HUD slot.
            // Keep that neighboring card from occluding the cropped proof.
            slot.style.zIndex = '1';
          }, factor);
          const facts = { name: view.name, factor, ...await inspectQuality(stage) };
          report.heightChecks.push(facts); save('shots.json', report); checkQuality(facts, `${view.name}/${factor}`);
          const file = path.join(out, 'shots', `${view.name}-height-${Math.round(factor * 100)}.png`);
          await stage.locator('[data-slot="quality"]').screenshot({ path: file, timeout: 120000 }); facts.file = file;
        }
      } finally {
        await stage.evaluate(() => {
          const qa = window.__g5a, slot = qa.frame.slot('quality');
          slot.style.height = `${qa.frame.layout.slots.quality.height}px`; slot.style.removeProperty('z-index');
        });
      }
    }
    report.cases.push({ view, ...result }); report.inProgress = null; save('shots.json', report);
    console.log(`HUD ${report.cases.length}/${cases.length}: ${view.name}`);
  }
  // Real DOM input suppression, a disabled action, restoration and no orphaned
  // leases after repeated remounts. No simulated game reward or authority.
  report.lifecycle = await stage.evaluate(() => {
    const qa = window.__g5a;
    qa.configure({ jobId: 'taxi', touch: true });
    const count = () => qa.actions.length, key = value => document.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true }));
    const start = count(); key('T'); qa.frame.update({ chatOpen: true }); key('E');
    qa.frame.update({ chatOpen: false, modalOpen: true }); key('E');
    qa.frame.update({ modalOpen: false, actions: { C1: { enabled: false } } }); key('E');
    const suppressed = count() === start;
    qa.frame.update({ actions: { C1: { enabled: true } } }); key('E'); const active = count() === start + 1;
    qa.configure({ jobId: 'xe_tai', touch: true }); qa.frame.setCamera('cam.chase_vehicle');
    qa.frame.update({ reversing: true, distanceToBayM: 20 }); const reverse = qa.poses.at(-1).desc.type === 'chase-rear';
    qa.frame.update({ reversing: false }); const restored = qa.poses.at(-1).desc.type === 'chase';
    const before = { ...qa.ownership }; qa.frame.dispose(); qa.frame.dispose(); qa.frame.mount();
    return { suppressed, active, reverse, restored, before, after: { ...qa.ownership }, children: document.getElementById('stage').children.length };
  });
  const life = report.lifecycle;
  if (![life.suppressed, life.active, life.reverse, life.restored].every(Boolean) || Object.values(life.after).some(Boolean) || life.children) throw Error('HUD lifecycle failure');
  report.otherStages = [];
  await stage.setViewportSize({ width: 1280, height: 720 });
  for (const family of ['g5c', 'g5d']) {
    report.inProgress = `${family} mount/dispose`; save('shots.json', report);
    await stage.goto(`http://127.0.0.1:${port}/tools/qa/${family}_stage.html`, { waitUntil: 'networkidle', timeout: 120000 });
    await stage.waitForFunction(name => { const qa = window['__' + name], api = qa?.api || qa?.ui; return !!api?.frame?.element; }, family, { timeout: 120000 });
    const facts = await stage.evaluate(name => {
      const qa = window['__' + name], api = qa.api || qa.ui, mounted = !!api.frame.element.parentNode;
      const state = api.state, active = { ...(qa.ownership || qa.inspect().ownership) };
      api.update(); api.dispose(); api.dispose();
      const after = { ...(qa.ownership || qa.inspect().ownership) };
      return { family: name, mounted, state, active, after, hostChildren: document.getElementById(name === 'g5c' ? 'stage' : 'hud').children.length };
    }, family);
    report.otherStages.push(facts); save('shots.json', report);
    if (!facts.mounted || facts.state.error || facts.hostChildren || Object.values(facts.after).some(Boolean) ||
        ['camera', 'controls', 'scene'].some(key => facts.active[key] !== 1) ||
        ('bounds' in facts.active && facts.active.bounds !== 1)) throw Error(`stage mount/dispose failed: ${family}`);
    console.log(`${family}: mounted and disposed without orphaned leases`);
  }
  report.inProgress = null; save('shots.json', report);
  await stage.close(); stage = null;
  await worldSession.send('Page.setWebLifecycleState', { state: 'active' });
  await worldSession.detach(); worldSession = null; report.worldPause.resumed = true;
  report.helper = await done;
  const summary = JSON.parse(fs.readFileSync(path.join(out, 'shots/world/summary.json'), 'utf8'));
  report.pass = report.cases.length === 14 && report.heightChecks.length === 8 && report.helper.code === 0 && summary.pass && !report.pageerrors.length && !report.requestFailures.length && !report.consoleErrors.length;
} catch (error) {
  report.fatal = error.stack; report.pass = false;
  if (stage) await stage.screenshot({ path: path.join(out, 'shots', 'failure.png'), timeout: 30000 }).catch(() => {});
} finally {
  if (worldSession) {
    await worldSession.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {});
    await worldSession.detach().catch(() => {});
  }
  report.finishedAt = new Date().toISOString();
  save('shots.json', report);
  // The box helper owns shutdown. On failure close its one browser to unblock
  // it and then terminate the helper; never launch a replacement in this run.
  if (!finished) {
    await Promise.race([browser?.close().catch(() => {}), pause(10000)]);
    child.kill('SIGTERM');
    await Promise.race([done, pause(20000)]);
    if (!finished) { child.kill('SIGKILL'); await done; }
  }
  log.end();
}
console.log(JSON.stringify({ pass: report.pass, cases: report.cases.length, fatal: report.fatal?.split('\n')[0], out }));
process.exitCode = report.pass ? 0 : 1;
