// QAF2: real G14 composition, software Chromium only. No world/payout/perf claim.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const sourcePaths = ['js/jobs4/service/frame.js', 'css/v2/service.css', 'css/v2/service_fishing.css'];
export const layouts = [{ width: 1280, height: 720 }, { width: 390, height: 844 }];
export const orders = ['service-before-kit', 'kit-before-service'];
const jobs = ['musician', 'photo', 'guide', 'mechanic', 'market', 'fishing'];

function styles(order) {
  const service = '<link rel="stylesheet" data-g6-service-css href="/css/v2/service.css">\n<link rel="stylesheet" data-g6-fishing-css href="/css/v2/service_fishing.css">';
  const kit = '<link rel="stylesheet" data-v2kit href="/css/v2/kit.css">';
  return '<link rel="stylesheet" href="/css/ui3/components.css">\n' + (order === orders[0] ? service + kit : kit + service);
}

function frameHtml(order) {
  return `<!doctype html><html lang="vi" data-theme="day" data-motion="reduced"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css">${styles(order)}
<style>html,body,#stage{margin:0;width:100%;height:100%;overflow:hidden}</style><main id="stage"></main>
<script type="module">
import { createV2Kit } from '/js/ui/v2kit.js';
import { createServiceFrame } from '/js/jobs4/service/frame.js';
import { musicianPlugin } from '/js/shared/v2/jobs/service/musician.js';
const tables={};for(const name of ['jobs','economy','ranks'])tables[name]=await(await fetch('/content/v2/'+name+'.json')).json();
let now=0;const calls={press:0,release:0,cancel:0,cameraUpdate:0,sceneUpdate:0,cameraDispose:0,sceneDispose:0,sfxDispose:0};
const task=musicianPlugin.makeTask(313,'tho'), kit=createV2Kit({doc:document,tables,lang:'vi',tier:1});
let cameraRoot,sceneRoot;
const frame=createServiceFrame({root:document.querySelector('#stage'),task,kit,clock:{now:()=>now},
 runner:{record(){},finish(){},cancel(){calls.cancel++;}},
 camera:{enter({root}){cameraRoot=root;return {update(){calls.cameraUpdate++;},dispose(){calls.cameraDispose++;}};}},
 scene:{mount({root}){sceneRoot=root;return {update(){calls.sceneUpdate++;},dispose(){calls.sceneDispose++;}};}},
 sfx:{stopAll(){calls.sfxDispose++;}}});
frame.setStep('1 / 4');
const button=document.createElement('button');button.type='button';button.className='g6-action';button.textContent='Giữ · Space';frame.body.append(button);
frame.bindHold(button,{target:document,keyCodes:['Space'],onPress(){calls.press++;},onRelease(){calls.release++;}});
window.__qaf2={frame,task,calls,portsCorrect:cameraRoot===frame.body&&sceneRoot===frame.body,
 update(ms,value){now=ms;frame.update(ms);frame.setQuality(value);},
 dispose(){const a=frame.dispose(),b=frame.dispose();button.click();return {a,b,calls,children:document.querySelector('#stage').children.length};}};
</script></html>`;
}

// Only the kit dependency is replaced in memory. Stock stage/modules/ports stay on disk.
function realStageHtml(source, order) {
  const call = 'kit: createKitDouble({ doc: document, tables })';
  assert.equal(source.split(call).length - 1, 2, 'stock stage kit injection points changed');
  return source.replace('<link rel="stylesheet" href="../../css/v2/service.css">', styles(order))
    .replace("import { createServiceFrame }", "import { createV2Kit } from '../../js/ui/v2kit.js';\nimport { createServiceFrame }")
    .replaceAll(call, 'kit: createQaf2Kit({ doc: document, tables })')
    .replace("'G14 kit double'", "'real createV2Kit (QAF2 injection)'")
    .replace('const params =', `function createQaf2Kit(options) {
      const kit=createV2Kit({...options,lang:'vi',tier:1}), state={kit,updates:[]};
      window.__qaf2Kit=state;
      return Object.freeze({...kit,render:Object.freeze({...kit.render,
        ShiftTimer(props){return state.timer=kit.render.ShiftTimer(props);},
        QualityMeter(props){return state.quality=kit.render.QualityMeter(props);}}),
        update(el,props){state.updates.push({kind:el===state.timer?'timer':'quality',props});return kit.update(el,props);}});
    }
    const params =`);
}

export async function startProbeServer({ root = '.', sourceRef } = {}) {
  root = path.resolve(root);
  const overrides = new Map();
  if (sourceRef) for (const name of sourcePaths) overrides.set('/' + name,
    execFileSync('git', ['show', `${sourceRef}:${name}`], { cwd: root, encoding: 'utf8', timeout: 10000 }));
  const stage = await readFile(path.join(root, 'tools/qa/g6_stage.html'), 'utf8');
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  const failures = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      let body, type;
      if (url.pathname === '/__qaf2/frame.html') { body = frameHtml(url.searchParams.get('order')); type = 'text/html'; }
      else if (url.pathname === '/tools/qa/qaf2_stage.html') { body = realStageHtml(stage, url.searchParams.get('order')); type = 'text/html'; }
      else {
        const relative = decodeURIComponent(url.pathname), file = path.resolve(root, '.' + relative);
        if (!file.startsWith(root + path.sep)) throw Error('outside root');
        body = overrides.get(relative) ?? await readFile(file); type = mime[path.extname(file)] || 'application/octet-stream';
      }
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body);
    } catch (error) { failures.push({ url: url.pathname, error: error.message }); res.writeHead(404); res.end('Missing probe input'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { origin: `http://127.0.0.1:${server.address().port}`, failures,
    close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }) };
}

export async function launchProbeBrowser() {
  const { chromium } = await import(pathToFileURL(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs').href);
  return chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
}

const selectors = { host: '#stage', frame: '.g6-service-frame', header: '.g6-header', body: '.g6-body', footer: '.g6-footer',
  jobChip: '[data-service-slot="jobChip"]', quality: '[data-service-slot="quality"]', timer: '[data-service-slot="timer"]',
  step: '[data-service-slot="step"]', leave: '[data-service-slot="leave"]', water: '.g6-fish-view', hint: '.g6-fish-hint', gauges: '.g6-fish-gauges', feedback: '.g6-feedback' };

export async function trackAnchors(page) {
  await page.evaluate(selectors => { window.__qaf2Anchors = Object.fromEntries(Object.entries(selectors).map(([name, s]) => [name, document.querySelector(s)])); }, selectors);
}

export async function measureFrame(page) {
  return page.evaluate(selectors => {
    const rect = el => { if (!el) return null; const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; };
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
    const elements = Object.fromEntries(Object.entries(selectors).map(([name, s]) => [name, document.querySelector(s)]));
    const controls = [...elements.frame.querySelectorAll('button,input,select')].filter(visible).map(el => {
      const r = rect(el), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { action: el.dataset.serviceAction || el.dataset.action || el.tagName, text: el.textContent, disabled: el.disabled,
        rect: r, reachable: hit === el || el.contains(hit) };
    });
    return { rects: Object.fromEntries(Object.entries(elements).map(([name, el]) => [name, rect(el)])),
      stable: Object.fromEntries(Object.entries(window.__qaf2Anchors || {}).filter(([name, el]) => el).map(([name, el]) => [name, el === elements[name]])),
      counts: Object.fromEntries(['.g6-header', '.g6-body', '.g6-footer', '.v2k-shift-timer', '.v2k-quality-meter', '[data-service-slot="leave"]', '[data-action="abandon"]', '.v2k-mini-header > .v2k-title'].map(s => [s, elements.frame.querySelectorAll(s).length])),
      text: { quality: elements.quality.textContent, timer: elements.timer.textContent, step: elements.step.textContent },
      qualityContents: [...elements.quality.querySelectorAll('.v2k-title,.v2k-data,.v2k-bar,.v2k-state')].map(el => ({ text: el.textContent, rect: rect(el) })),
      timerContents: [...elements.timer.querySelectorAll('.v2k-data,.v2k-label,.v2k-state')].map(el => ({ text: el.textContent, rect: rect(el) })),
      qualityValue: elements.quality.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
      stylesheetOrder: [...document.styleSheets].map(s => s.href).filter(h => /\/(kit|service|service_fishing)\.css$/.test(h || '')),
      controls };
  }, selectors);
}

const inside = (a, b) => a && b && a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.width <= b.x + b.width + 1 && a.y + a.height <= b.y + b.height + 1;
const intersection = (a, b) => a && b ? Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)) : 0;

export function assertFrameGeometry(snapshot, { fishing = false } = {}) {
  const { rects: r, counts } = snapshot;
  assert.ok(Math.abs(r.frame.width - r.host.width) <= 1, `frame width ${r.frame.width}, host ${r.host.width}`);
  assert.ok(Math.abs(r.frame.height - r.host.height) <= 1, 'frame height equals host');
  for (const s of ['.g6-header', '.g6-body', '.g6-footer', '.v2k-shift-timer', '.v2k-quality-meter', '[data-service-slot="leave"]']) assert.equal(counts[s], 1, s);
  assert.equal(counts['[data-action="abandon"]'], 0, 'no fallback leave');
  assert.equal(counts['.v2k-mini-header > .v2k-title'], 0, 'no fallback title');
  for (const name of ['header', 'jobChip', 'quality', 'timer', 'step', 'leave', 'footer']) assert.ok(inside(r[name], r.frame), `${name} stays inside frame: ${JSON.stringify(r[name])}`);
  const hud = ['jobChip', 'quality', 'timer', 'step', 'leave', 'feedback'];
  for (let i = 0; i < hud.length; i++) for (let j = i + 1; j < hud.length; j++) assert.equal(intersection(r[hud[i]], r[hud[j]]), 0, `HUD overlap: ${hud[i]}, ${hud[j]}`);
  for (const [name, stable] of Object.entries(snapshot.stable)) assert.equal(stable, true, `${name} identity`);
  for (const c of snapshot.qualityContents) { assert.ok(c.rect.width > 0 && c.rect.height > 0, 'quality content visible'); assert.ok(inside(c.rect, r.quality), `quality content contained: ${c.text}`); }
  for (const c of snapshot.timerContents) { assert.ok(c.rect.width > 0 && c.rect.height > 0, 'timer content visible'); assert.ok(inside(c.rect, r.timer), `timer content contained: ${c.text}`); }
  if (!fishing) return;
  assert.ok(r.water.width >= 240 && r.water.height >= 200, `useful water: ${JSON.stringify(r.water)}`);
  for (const name of ['quality', 'timer', 'step', 'leave', 'feedback']) assert.equal(intersection(r[name], r.water), 0, `${name} obstructs water`);
  // The desktop fishing prompt is an intentional water HUD. Portrait has its own row.
  if (r.frame.width <= 600) for (const name of ['hint', 'gauges']) assert.equal(intersection(r[name], r.water), 0, `${name} obstructs portrait water`);
  for (const c of snapshot.controls) {
    assert.ok(c.rect.width >= 44 && c.rect.height >= 44, `44px target: ${c.action}`);
    assert.ok(inside(c.rect, r.frame), `${c.action} inside frame`);
    assert.ok(c.reachable, `${c.action} reachable`);
  }
  for (let i = 0; i < snapshot.controls.length; i++) for (let j = i + 1; j < snapshot.controls.length; j++) {
    const a = snapshot.controls[i], b = snapshot.controls[j];
    assert.equal(intersection(a.rect, b.rect), 0, `controls overlap: ${a.action}, ${b.action}`);
  }
}

function collectErrors(page) {
  const errors = { page: [], console: [], requests: [] };
  page.on('pageerror', e => errors.page.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.console.push(e.text()); });
  page.on('requestfailed', req => errors.requests.push({ url: req.url(), failure: req.failure() }));
  page.on('response', res => { if (res.status() >= 400) errors.requests.push({ url: res.url(), status: res.status() }); });
  return errors;
}

async function trustedFishingInput(page, context, mode) {
  const plan = await page.evaluate(mode => window.__g6Stage.plan(mode), mode);
  const inputs = [];
  // Through the first scored cast/hook/spread, without completing/settling a shift.
  for (const action of plan.slice(0, 4)) {
    await page.evaluate(ms => window.__g6Stage.advanceTo(ms), action.atMs);
    if (action.type === 'key') await page.keyboard.press(action.code);
    else if (action.type === 'keyDown') await page.keyboard.down(action.code);
    else if (action.type === 'keyUp') await page.keyboard.up(action.code);
    else if (action.type === 'tap') await page.locator(action.selector).tap();
    else if (action.type === 'pointerDown' || action.type === 'pointerUp') {
      const r = await page.locator(action.selector).boundingBox(); assert.ok(r);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: action.type === 'pointerDown' ? 'touchStart' : 'touchEnd',
        touchPoints: action.type === 'pointerDown' ? [{ x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 }] : [] });
      await cdp.detach();
    } else throw Error('unsupported fishing instruction: ' + action.type);
    await page.waitForFunction(n => window.__g6Stage.getState().session.log.length >= n, action.waitForLogCount, { timeout: 10000 });
    inputs.push(action);
  }
  return inputs;
}

export async function runProbe({ root = '.', out, sourceRef } = {}) {
  assert.ok(out, '--out is required'); await mkdir(out, { recursive: true });
  const server = await startProbeServer({ root, sourceRef });
  let browser;
  const report = { pass: false, contract: 'G6_SERVICE_CONTRACT_V1 / real createV2Kit', sourceRef: sourceRef || 'working tree',
    functionalOnly: true, renderer: 'Chromium / ANGLE SwiftShader', productionWiring: false, payout: false, cases: [], sources: {} };
  for (const file of [...sourcePaths, 'js/ui/v2kit.js', 'css/v2/kit.css', 'tools/qa/g6_stage.html', 'tools/qa/qaf2_service_frame.mjs']) {
    const bytes = sourceRef && sourcePaths.includes(file) ? execFileSync('git', ['show', `${sourceRef}:${file}`], { cwd: path.resolve(root), timeout: 10000 }) : await readFile(path.join(root, file));
    report.sources[file] = createHash('sha256').update(bytes).digest('hex');
  }
  const save = () => writeFile(path.join(out, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
  try {
    browser = await launchProbeBrowser(); report.browser = browser.version();
    for (const layout of layouts) for (const order of orders) {
      const context = await browser.newContext({ viewport: layout, deviceScaleFactor: 1, hasTouch: layout.width === 390, serviceWorkers: 'block' });
      try {
        const page = await context.newPage(), errors = collectErrors(page);
        page.setDefaultTimeout(30000);
        await page.goto(`${server.origin}/tools/qa/qaf2_stage.html?jobs=${jobs.join(',')}&clock=manual&order=${order}`, { waitUntil: 'networkidle' });
        await page.waitForFunction(() => window.__g6Stage?.ready, null, { timeout: 60000 });
        await page.evaluate(() => document.fonts.ready);
        for (const job of jobs) {
          const name = `${layout.width}-${order}-${job}`, entry = { name, layout, order, job, snapshots: [] };
          report.cases.push(entry);
          await page.evaluate(job => window.__g6Stage.mountJob(job, { rank: 'tho', seed: 313 }), job);
          await trackAnchors(page);
          const capture = async label => {
            const snapshot = await measureFrame(page); entry.snapshots.push({ label, ...snapshot });
            await writeFile(path.join(out, `${name}-rects.json`), JSON.stringify(entry, null, 2) + '\n');
            if (entry.snapshots.length > 1) for (const anchor of ['frame', 'header', 'footer', 'timer', 'quality']) assert.deepEqual(snapshot.rects[anchor], entry.snapshots[0].rects[anchor], `${name}: stable ${anchor} rect`);
            assertFrameGeometry(snapshot, { fishing: job === 'fishing' }); return snapshot;
          };
          await capture('initial');
          await page.screenshot({ path: path.join(out, `${name}-initial.png`) });
          for (const [ms, value] of [[250, 1], [500, 1.25]]) {
            await page.evaluate(({ ms, value }) => {
              window.__g6Stage.advanceTo(ms);
              // Exercise two genuine kit repaints as the host supplies new estimates.
              const { kit, quality } = window.__qaf2Kit; kit.update(quality, { value });
            }, { ms, value });
            const snapshot = await capture(`kit-update-${ms}`); assert.equal(Number(snapshot.qualityValue), value);
          }
          if (job === 'fishing') {
            entry.inputs = await trustedFishingInput(page, context, layout.width === 390 ? 'touch' : 'keyboard');
            await capture('trusted-input');
            entry.session = await page.evaluate(() => structuredClone(window.__g6Stage.getState().session));
            assert.ok(entry.session.log.length >= 4); assert.equal(entry.session.finished, false);
            const trace = await page.evaluate(() => window.__g6Stage.exportEvidence().inputs);
            entry.trustedInputs = trace.filter(e => e.trusted && (e.code || e.action));
            assert.ok(entry.trustedInputs.length >= 4, 'trusted input trace');
            entry.presentation = await page.evaluate(() => { const { profile, renderer, bowEyePlaceholder } = window.__g6Stage.getState().inspect.graphics; return { profile, renderer, bowEyePlaceholder }; });
          }
          await page.screenshot({ path: path.join(out, `${name}-updated.png`) });
          entry.kitUpdates = await page.evaluate(() => window.__qaf2Kit.updates);
          entry.cleanup = await page.evaluate(() => {
            const mounted = window.__g6Stage.getState();
            const first = window.__g6Stage.dispose(), second = window.__g6Stage.dispose();
            return { first, second, finished: mounted.session?.finished || false };
          });
          for (const result of [entry.cleanup.first, entry.cleanup.second]) for (const value of Object.values(result)) assert.equal(value, 0, 'no live DOM/scene/camera/assets/input');
          await page.keyboard.press('Space');
          entry.postCleanupRecorded = await page.evaluate(() => window.__g6Stage.getState().session.log.length);
          assert.equal(entry.postCleanupRecorded, entry.session?.log.length || 0, 'disposed input records nothing');
          entry.errors = structuredClone(errors); for (const list of Object.values(errors)) assert.equal(list.length, 0, JSON.stringify(errors));
          await writeFile(path.join(out, `${name}-rects.json`), JSON.stringify(entry, null, 2) + '\n'); await save();
        }
      } finally { await context.close(); }
    }
    assert.equal(server.failures.length, 0, JSON.stringify(server.failures));
    report.pass = true;
  } catch (error) { report.failure = String(error.stack || error); throw error; }
  finally { await browser?.close(); await server.close(); report.serverFailures = server.failures; report.cleanup = { browserClosed: !browser?.isConnected(), serverClosed: true }; await save(); }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const args = process.argv.slice(2), value = flag => args[args.indexOf(flag) + 1];
  try {
    const report = await runProbe({ root: args.includes('--root') ? value('--root') : '.', out: value('--out'), sourceRef: args.includes('--source-ref') ? value('--source-ref') : undefined });
    console.log(`QAF2: ${report.cases.length} real-kit mounts passed; browser/server closed.`);
  } catch (error) { console.error(error.stack || error); process.exitCode = 1; }
}
