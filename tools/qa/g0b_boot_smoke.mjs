// Functional G0b smoke. One Chromium session, at most three world loads.
// Reuses /opt/box/game-shot.mjs's SW blocking, readiness and UI3 entry.
// Usage: node tools/qa/g0b_boot_smoke.mjs [root] [base] [out] [base|off|on|online] [--gpu]
// online: real loopback HTTP/WS service + disposable PGlite; requires server dependencies.
// --gpu: hardware renderer, >=6 GiB memory limit, always held through gpulock.mjs.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { V2_APPS } from '../../js/phone/v2_apps.js';
import { CAPS } from '../../js/shared/protocol.js';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';

const root = path.resolve(process.argv[2] || fileURLToPath(new URL('../../', import.meta.url)));
const base = path.resolve(process.argv[3] || '/work/base');
const out = path.resolve(process.argv[4] || '/work/evidence/g0b');
const pw = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';
const chrome = process.env.CHROME_PATH || '/usr/bin/chromium';
const phaseFilter = process.argv[5];
const hardware = process.argv.slice(6).includes('--gpu');
const run = promisify(execFile), servers = [], summary = {
  renderer: hardware ? 'Hardware GPU requested; functional evidence only' : 'CPU SwiftShader; functional evidence only', loads: [] };
let browser, onlineService, releaseGpu = () => {};
fs.mkdirSync(out, { recursive: true });
const save = () => fs.writeFileSync(path.join(out, 'boot_smoke.json'), JSON.stringify(summary, null, 2));
function memoryLimit() {
  const limits = [os.totalmem()];
  for (const file of ['/sys/fs/cgroup/memory.max', '/sys/fs/cgroup/memory/memory.limit_in_bytes']) {
    try { const n = Number(fs.readFileSync(file, 'utf8').trim()); if (Number.isFinite(n) && n > 0) limits.push(n); } catch {}
  }
  return Math.min(...limits);
}
const softwareRenderer = gpu => /swiftshader|llvmpipe|softpipe|software|lavapipe|microsoft basic render|\bwarp\b|unknown/i.test(gpu || '');
const mime = { '.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html', '.css':'text/css', '.json':'application/json', '.glb':'model/gltf-binary', '.wasm':'application/wasm', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.woff2':'font/woff2', '.ogg':'audio/ogg', '.mp3':'audio/mpeg' };
async function serve(tree, port) {
  const server = http.createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, ''); } catch { res.writeHead(400).end(); return; }
    if (rel.split('/').includes('..') || rel.includes('\0')) { res.writeHead(403).end(); return; }
    let file = path.join(tree, rel || 'index.html');
    // Worktrees contain tracked files only. Both loads use the same supplied ignored assets.
    if (!fs.existsSync(file) && /^assets(?:_lite)?\//.test(rel)) file = path.join(root, rel);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store', 'Access-Control-Allow-Origin':'*' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  servers.push(server); return `http://127.0.0.1:${port}`;
}

// Run the unchanged diagnostic assertions against this already-loaded world over CDP.
// This avoids additional Chrome sessions/world loads, and still retains its missing-fixture failure.
async function diag(tree, label) {
  const adapter = `import {chromium} from ${JSON.stringify(path.isAbsolute(pw) ? pathToFileURL(pw).href : pw)};
export function args(){return {get:(_key,fallback)=>fallback,has:()=>false};}
export async function openGame(){const browser=await chromium.connectOverCDP('http://127.0.0.1:18279');const pg=browser.contexts()[0].pages()[0];const facts=await pg.evaluate(()=>({...window.__g0bTimes,tier:window.__hp.tier,gpu:window.__hp.gpu,errors:window.__g0bErrors}));return {...facts,pg,close:async()=>{}};}`;
  const loader = path.join(out, 'diag-loader.mjs'), preload = path.join(out, 'diag-register.mjs');
  fs.writeFileSync(loader, `export async function resolve(spec,ctx,next){const result=await next(spec,ctx);return result.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify('data:text/javascript;base64,' + Buffer.from(adapter).toString('base64'))},shortCircuit:true}:result;}`);
  fs.writeFileSync(preload, `import {register} from 'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url);`);
  let output, code = 0, signal;
  try {
    const result = await run(process.execPath, ['--import', preload, 'tools/diag.mjs'], { cwd: tree, timeout: 120000, maxBuffer: 1024 * 1024 });
    output = result.stdout + result.stderr;
  } catch (e) { output = (e.stdout || '') + (e.stderr || ''); code = e.code; signal = e.signal; }
  fs.writeFileSync(path.join(out, `diag_${label}.txt`), output + '\nexit=' + code + '\n');
  const problems = output.split('VẤN ĐỀ:\n')[1]?.trim().split('\n').filter(Boolean) || [];
  const liveCompleted = output.includes('Phương tiện:') && /tier \d+ \|/.test(output);
  // checkHerokit reports one missing input with embedded git stderr/newlines.
  // Accept only that exact known failure; any additional diagnostic still fails.
  const expectedFixture = [
    'herokit: không đọc được tệp keep audit/herokit_keep_v1.json (keep phải là tệp cam kết trong audit/): Command failed: git show HEAD:audit/herokit_keep_v1.json',
    "fatal: path 'audit/herokit_keep_v1.json' does not exist in 'HEAD'",
    ' → chạy: node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json',
  ].join('\n');
  return { code, signal, liveCompleted, problems,
    expectedFixtureOnly: code === 1 && liveCompleted && problems.join('\n') === expectedFixture };
}

async function phoneContactSheet(page, screens) {
  const sheet = await page.context().newPage();
  try {
    await sheet.setViewportSize({ width: 864, height: 540 });
    const cells = screens.map(screen => {
      const png = fs.readFileSync(path.join(out, screen.screenshot)).toString('base64');
      const label = screen.id + (screen.mode.startsWith('online') ? ' (online launcher)' : ' (solo)');
      return `<figure><img src="data:image/png;base64,${png}" alt="${label}"><figcaption>${label}</figcaption></figure>`;
    });
    await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(3,288px);background:#0b1924;color:white;font:12px Arial}figure{margin:0;height:180px}img{display:block;width:288px;height:162px}figcaption{height:18px;text-align:center;line-height:18px}</style>${cells.join('')}`);
    await sheet.evaluate(() => Promise.all([...document.images].map(image => image.decode())));
    const screenshot = screens[0].screenshot.replace(/phone-[^.]+\.png$/, 'phone-all.png');
    await sheet.screenshot({ path: path.join(out, screenshot), timeout: 60000 });
    return screenshot;
  } finally { await sheet.close(); }
}

async function onlineProof(page) {
  const client = await page.evaluate(() => {
    const s = window.__hp.net?.status();
    return s ? { mode:s.mode, conn:s.conn, netId:s.netId, started:s.started, attached:s.attached } : null;
  });
  const session = onlineService.app.get('sessions').active.find(s => s.entity?.netId === client?.netId);
  const authority = session ? { state:session.state, netId:session.entity.netId, caps:session.caps,
    connected:!!session.conn, v2Capable:!!(session.caps & CAPS.V2) } : null;
  if (client?.mode !== 'online' || client.conn !== 'live' || !client.attached || !client.started ||
      authority?.state !== 'active' || !authority.connected || !authority.v2Capable) {
    throw Error('Expected live online client and active CAPS.V2 server session: ' + JSON.stringify({ client, authority }));
  }
  return { client, authority };
}

async function dismissOnlineNotice(page, record) {
  const dialog = page.locator('#demoFeedbackDialog[open]');
  if (await dialog.count()) {
    await dialog.getByRole('button', { name:/^(Đóng|Close)$/ }).click({ timeout:60000 });
    record.online.dismissedFeedbackDialog = true; save();
  }
}

async function checkV2PhoneAndPhoto(page, record) {
  const online = record.name === 'online', prefix = online ? 'online' : 'on';
  record.pendingScreens = [];
  await page.waitForFunction(async ids => {
    const registry = await import('/js/phone/registry.js');
    return ids.every(id => registry.visiblePhoneApps(false).some(app => app.id === id));
  }, V2_APPS.map(app => app.id), { timeout: 60000 });
  const all = record.phone.online.filter(id => V2_APPS.some(app => app.id === id));
  const solo = record.phone.solo.filter(id => V2_APPS.some(app => app.id === id));
  if (JSON.stringify(all) !== JSON.stringify(V2_APPS.map(app => app.id)) ||
      JSON.stringify(solo) !== JSON.stringify(V2_APPS.filter(app => app.soloOk).map(app => app.id))) throw Error('v2 phone declarations/solo policy mismatch');

  if (online) {
    await dismissOnlineNotice(page, record);
    record.online.start = await onlineProof(page);
    record.repOpenPhone = await page.evaluate(async () => {
      const registry = await import('/js/phone/registry.js');
      const accepted = registry.openPhone('rep');
      registry.closePhone();
      return accepted;
    });
    if (!record.repOpenPhone) throw Error("Live online openPhone('rep') was rejected");
    await page.evaluate(() => document.addEventListener('hp3d:phone-app', event => {
      window.__g0bPhoneRoute = { id:event.detail.id, appId:event.detail.appId };
    }));
  }
  for (const row of V2_APPS) {
    if (!online && !row.soloOk) {
      record.soloRepRejected = await page.evaluate(async id => !(await import('/js/phone/registry.js')).openPhone(id), row.id);
      if (!record.soloRepRejected) throw Error(row.id + ' must be hidden in solo');
      continue;
    }
    const mode = online ? 'online launcher and app tile' : 'solo navigation';
    if (online) {
      await page.locator('#phoneLauncher').click({ timeout:180000 });
      await page.evaluate(() => { window.__g0bPhoneRoute = null; });
      await page.locator('#phoneHome .phoneTile[data-app="' + row.id + '"]').click({ timeout:180000 });
    } else {
      await page.evaluate(async id => {
        const registry = await import('/js/phone/registry.js');
        if (!registry.openPhone(id)) throw Error('Cannot open ' + id);
      }, row.id);
    }
    await page.waitForFunction(() => document.querySelector('#phoneScreen h2')?.textContent === 'Sắp mở' &&
      document.querySelector('#phoneScreen p')?.textContent === 'Tính năng này sẽ mở sớm.', null, { timeout: 30000 });
    const screenshot = prefix + '-phone-' + row.id + '.png';
    await page.screenshot({ path: path.join(out, screenshot), timeout: 180000 });
    const screen = await page.evaluate(() => ({ heading: document.querySelector('#phoneScreen h2')?.textContent,
      explanation: document.querySelector('#phoneScreen p')?.textContent, visible: !document.querySelector('#phone').hidden,
      route: window.__g0bPhoneRoute || null }));
    if (!screen.visible || screen.heading !== 'Sắp mở' || screen.explanation !== 'Tính năng này sẽ mở sớm.') throw Error('Pending screen changed: ' + row.id);
    const session = online ? await onlineProof(page) : undefined;
    if (online && (screen.route?.id !== row.id || screen.route.appId !== row.id)) throw Error('Launcher route mismatch: ' + row.id);
    record.pendingScreens.push({ id: row.id, mode, ...screen, session, screenshot }); save();
    await page.evaluate(async () => {
      (await import('/js/phone/registry.js')).closePhone();
    });
  }
  record.phoneContactSheet = await phoneContactSheet(page, record.pendingScreens); save();
  if (online) return; // This phase checks the live launcher; solo 'on' retains the photo contract smoke.

  await page.evaluate(async () => {
    const photos = await import('/js/ui/tour-photos.js');
    window.__g0bPhoto = { shots: [], legacy: [] };
    window.addEventListener('hp3d:photo-taken', event => window.__g0bPhoto.legacy.push(event.detail.photoId));
    window.addEventListener('hp-photo-shot', event => {
      const d = event.detail;
      window.__g0bPhoto.shots.push({ photoId: d.photoId, version: d.version,
        keys: Object.keys(d).sort(), blobSize: d.blob?.size, blobType: d.blob?.type,
        width: d.width, height: d.height, capturedAtMs: d.capturedAtMs,
        frozen: [d, d.position, d.camera, d.tags].every(Object.isFrozen),
        acceptedRecord: photos.tourPhotos().some(photo => photo.photoId === d.photoId && photo.blob === d.blob),
        finiteMetadata: Object.values(d.position).every(Number.isFinite) && Object.values(d.camera).every(Number.isFinite) });
    });
    if (!(await import('/js/phone/registry.js')).openPhone('photo', { tags: ['tour'] })) throw Error('Cannot open camera');
  });
  const shutter = page.locator('.u3-photo4:not([hidden]) .a4-shutter');
  await shutter.waitFor({ state: 'visible', timeout: 60000 });
  const downloadPromise = page.waitForEvent('download', { timeout: 180000 });
  // Exactly one real shutter click; no synthetic photo notification.
  await shutter.click({ timeout: 60000 });
  const download = await downloadPromise;
  const original = prefix + '-photo-original.png';
  await download.saveAs(path.join(out, original));
  await page.waitForFunction(() => window.__g0bPhoto.shots.length > 0, null, { timeout: 60000 });
  await page.evaluate(async () => {
    const { on } = await import('/js/gamehooks.js');
    await new Promise(resolve => { let frames = 0; const off = on('rendered', () => { if (++frames === 2) { off(); resolve(); } }); });
  });
  record.photo = await page.evaluate(() => window.__g0bPhoto);
  record.photo.original = original;
  record.photo.screenshot = prefix + '-photo-saved.png';
  const shot = record.photo.shots[0];
  const keys = ['version', 'photoId', 'blob', 'capturedAtMs', 'width', 'height', 'position', 'camera', 'landmarkId', 'tags'].sort();
  record.photo.pass = record.photo.shots.length === 1 && record.photo.legacy.length === 1 &&
    shot.photoId === record.photo.legacy[0] && shot.acceptedRecord && shot.frozen && shot.finiteMetadata &&
    shot.version === 1 && shot.blobType === 'image/png' && shot.blobSize > 0 &&
    Number.isSafeInteger(shot.capturedAtMs) && shot.capturedAtMs >= 0 &&
    Number.isInteger(shot.width) && shot.width > 0 && Number.isInteger(shot.height) && shot.height > 0 &&
    JSON.stringify(shot.keys) === JSON.stringify(keys) && fs.statSync(path.join(out, original)).size === shot.blobSize;
  save();
  await page.screenshot({ path: path.join(out, record.photo.screenshot), timeout: 180000 });
  if (!record.photo.pass) throw Error('Expected one accepted G0c photo event with matching Blob/photoId');
  await page.keyboard.press('Escape');
}

try {
  summary.memoryLimitBytes = memoryLimit();
  summary.hardwareRequested = hardware;
  fs.copyFileSync(fileURLToPath(import.meta.url), path.join(out, 'smoke_source.mjs'));
  save();
  if (hardware && summary.memoryLimitBytes < 6 * 1024 ** 3) throw Error('Hardware smoke requires >=6 GiB RAM (including cgroup limit)');
  if (phaseFilter && !['base','off','on','online'].includes(phaseFilter)) throw Error('Unknown phase: ' + phaseFilter);
  const branchURL = await serve(root, 18260), hasBase = fs.existsSync(path.join(base, 'index.html'));
  const baseURL = hasBase ? await serve(base, 18261) : null;
  if (phaseFilter === 'online') {
    const { bootTestServer, testConfig } = await import('../../server/test/helpers/client.mjs');
    const config = { ...testConfig({ INVITE_REQUIRED:'0', ALLOWED_ORIGINS:branchURL, TRANSPORT:'ws' }), v2:{ enabled:true } };
    onlineService = await bootTestServer({}, { config });
    summary.onlineService = { http:onlineService.game, ws:onlineService.ws + '/play',
      storage:'PGlite memory; disposable guest via real UI/auth/join', transport:'ws', v2Enabled:true };
    save();
  }
  if (hardware) releaseGpu = await acquireGpu('G0b boot smoke ' + (phaseFilter || 'all'));
  const { chromium } = await import(path.isAbsolute(pw) ? pathToFileURL(pw).href : pw);
  browser = await chromium.launch({ executablePath: chrome, headless: true, timeout: 180000,
    args: ['--no-sandbox','--disable-dev-shm-usage',
      ...(hardware ? [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist',
        '--enable-unsafe-swiftshader=false', ...gpuChromeArgs()] : ['--use-angle=swiftshader','--enable-unsafe-swiftshader']),
      '--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync',
      '--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port=18279'] });
  summary.chromium = browser.version();
  summary.baseAvailable = hasBase;
  summary.phaseFilter = phaseFilter || null;
  const phases = [...(hasBase ? [{ name:'base', origin:baseURL, tree:base }] : []), { name:'off', origin:branchURL, tree:root }, { name:'on', origin:branchURL, tree:root },
    ...(phaseFilter === 'online' ? [{ name:'online', origin:branchURL, tree:root }] : [])].filter(phase => !phaseFilter || phase.name === phaseFilter);
  if (!phases.length) throw Error('Unknown/unavailable phase: ' + phaseFilter);
  for (const phase of phases) {
    const online = phase.name === 'online', enabled = online || phase.name === 'on';
    const context = await browser.newContext({ viewport:{ width:640, height:360 }, deviceScaleFactor:1, serviceWorkers:'block' });
    const page = await context.newPage(), started = Date.now();
    const record = { name:phase.name, url:phase.origin+'/index.html?quality=lite&qa=1&aq=0'+(enabled?'&v2=1':'&v2=0')+
      (online?'&server='+encodeURIComponent(onlineService.game):''), pageErrors:[], consoleErrors:[], failedRequests:[], v2Requests:[], expectedPending404s:[], expectedPendingConsoleErrors:[],
      ...(online ? { online:{ requests:[] } } : {}) };
    const pendingModule = url => enabled && V2_APPS.some(app =>
      new URL(url, phase.origin).pathname === '/' + app.module && !fs.existsSync(path.join(root, app.module)));
    summary.loads.push(record); save(); console.log('load', phase.name);
    page.on('pageerror', e => { record.pageErrors.push(e.message); save(); });
    page.on('console', msg => { if(msg.type()==='error'){
      if (pendingModule(msg.location().url) && /404/.test(msg.text())) record.expectedPendingConsoleErrors.push({ url:msg.location().url, text:msg.text() });
      else record.consoleErrors.push(msg.text());save();
    } });
    page.on('request', req => { if(/\/(?:js\/v2\/|js\/phone\/v2_apps\.js)/.test(req.url())) record.v2Requests.push(req.url().replace(phase.origin,'')); });
    page.on('requestfailed', req => {
      if ((req.url().startsWith(phase.origin + '/') || (online && req.url().startsWith(onlineService.game + '/'))) &&
          !/ERR_ABORTED/.test(req.failure()?.errorText || '')) {
        record.failedRequests.push(new URL(req.url()).pathname + ' ' + req.failure()?.errorText); save();
      }
    });
    page.on('response', res => {
      if (online && res.url().startsWith(onlineService.game + '/v1/')) {
        // Retain only paths/statuses; auth bodies, tokens and recovery codes never enter evidence.
        record.online.requests.push({ path:new URL(res.url()).pathname, method:res.request().method(), status:res.status() });
        if (res.status() >= 400) record.failedRequests.push(new URL(res.url()).pathname + ' ' + res.status());
        save();
      }
      if(res.status()>=400 && res.url().startsWith(phase.origin)) {
        const issue = res.url().replace(phase.origin,'')+' '+res.status();
        if (res.status() === 404 && pendingModule(res.url())) record.expectedPending404s.push(issue);
        else record.failedRequests.push(issue);
      }
    });
    try {
      await page.goto(record.url, { waitUntil:'domcontentloaded', timeout:180000 });
      await page.waitForFunction(() => !!window.__hp?.teleport, null, { polling:1000, timeout:600000 });
      record.hpReadyMs = Date.now()-started; record.stage = 'world ready'; save();
      await page.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading'), null, { polling:1000, timeout:600000 });
      await page.evaluate(() => {
        for (const dialog of document.querySelectorAll('dialog.demo-dialog[open]')) dialog.close();
        document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
      });
      if (online) {
        record.stage = 'guest form'; save();
        await page.locator('#mpNick').fill('G0bSmoke', { timeout:180000 });
        await page.locator('#startBtn').click({ timeout:180000 });
        record.stage = 'age band'; save();
        await page.locator('#mpAge button[data-band="18+"]').click({ timeout:180000 });
        record.stage = 'recovery acknowledgement'; save();
        await page.locator('#mpCode .mpOk').click({ timeout:180000 });
        record.entry = 'startBtn; disposable local guest, age band and recovery acknowledgement through UI';
        record.stage = 'waiting for live session'; save();
        await page.waitForFunction(() => {
          const s = window.__hp.net?.status();
          return s?.mode === 'online' && s.conn === 'live' && s.attached && s.started;
        }, null, { polling:1000, timeout:180000 });
      } else record.entry = await page.evaluate(() => {
        const ok = el => el && !el.disabled && !el.classList.contains('hidden') && getComputedStyle(el).display!=='none';
        const button = ['mpSolo','startBtn'].map(id=>document.getElementById(id)).find(ok); button?.click();return button?.id;
      });
      await page.waitForFunction(() => !document.getElementById('titleScreen') || document.getElementById('titleScreen').classList.contains('hidden'), null, { polling:1000, timeout:180000 });
      record.startReadyMs = Date.now()-started; record.entered = true; record.stage = 'entered'; save();
      Object.assign(record, await page.evaluate(() => ({ tier:__hp.tier, gpu:__hp.gpu, webgl2:__hp.renderer.capabilities.isWebGL2 })));
      save();
      if (hardware && (!record.gpu || softwareRenderer(record.gpu))) throw Error('Hardware smoke received a software/unknown renderer: ' + record.gpu);
      await page.waitForTimeout(10000);
      if (online) await dismissOnlineNotice(page, record);
      const phone = await page.evaluate(async () => {
        const registry = await import('/js/phone/registry.js');
        return { online:registry.visiblePhoneApps(false).map(a=>a.id), solo:registry.visiblePhoneApps(true).map(a=>a.id), actual:registry.visiblePhoneApps().map(a=>a.id) };
      });
      record.phone = phone;
      record.screenshot = phase.name+'.png';
      await page.screenshot({ path:path.join(out,record.screenshot), timeout:180000 });
      if (enabled) { record.stage = 'phone and photo'; save(); await checkV2PhoneAndPhoto(page, record); }
      if (online) {
        record.online.end = await onlineProof(page);
        for (const api of ['/v1/auth/guest', '/v1/join']) {
          if (!record.online.requests.some(r => r.path === api && r.method === 'POST' && r.status === 200)) throw Error('Missing real online API success: ' + api);
        }
      }
      record.assets = await page.evaluate(() => {
        const last = new Map(); for(const item of window.__hp.assetFetchLog?.()||[])if(item?.url)last.set(item.url,item);
        return { failed:[...last.values()].filter(item=>item.error).map(item=>({url:item.url,error:item.error})) };
      });
      await page.evaluate(({times,errors})=>{window.__g0bTimes=times;window.__g0bErrors=errors;}, {times:{hpReadyMs:record.hpReadyMs,startReadyMs:record.startReadyMs},errors:record.pageErrors});
      record.stage = 'diagnostic'; save();
      record.diag = await diag(phase.tree,phase.name);
      record.pass = record.pageErrors.length===0 && record.consoleErrors.length===0 && !record.failedRequests.some(url=>online || /\.(?:m?js|glb)(?:\?| |$)/.test(url)) && record.assets.failed.length===0 &&
        (enabled ? record.v2Requests.length>0 && record.pendingScreens.length===(online?9:8) && (online?record.repOpenPhone:record.soloRepRejected && record.photo.pass) : record.v2Requests.length===0) &&
        (record.diag.code === 0 || record.diag.expectedFixtureOnly);
      record.stage = 'complete';
    } catch(e) { record.fatal=e.message;record.pass=false; }
    save(); console.log(phase.name, record.pass, record.pageErrors.length, record.consoleErrors.length, record.v2Requests);
    await context.close();
  }
  const baseline = summary.loads.find(load=>load.name==='base'), off=summary.loads.find(load=>load.name==='off');
  if(baseline?.phone && off?.phone) summary.offPhoneEqual=JSON.stringify(baseline.phone)===JSON.stringify(off.phone);
  summary.pass=summary.loads.every(load=>load.pass)&&summary.offPhoneEqual!==false; save();
  process.exitCode=summary.pass?0:1;
} catch(e) { summary.fatal=e.stack;save();process.exitCode=1; }
finally {
  try { await browser?.close(); }
  finally {
    releaseGpu();
    try { await onlineService?.app.stop('G0b smoke complete'); }
    finally { for(const server of servers)await new Promise(resolve=>server.close(resolve)); }
  }
}
