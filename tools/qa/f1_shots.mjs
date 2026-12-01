// Functional evidence only. SwiftShader timings are not performance measurements.
// node tools/qa/f1_shots.mjs [--boot-only] --out /work/evidence/f1b/boot1
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const args = process.argv.slice(2);
const arg = (key, fallback) => { const i = args.indexOf('--' + key); return i < 0 ? fallback : args[i + 1]; };
const root = path.resolve(arg('root', fileURLToPath(new URL('../../', import.meta.url))));
const out = path.resolve(arg('out', '/work/evidence/f1b/shots'));
const bootOnly = args.includes('--boot-only');
fs.mkdirSync(out, {recursive: true});
const started = Date.now();
const report = {started: new Date().toISOString(), bootCount: 0, phase: 'start', shots: [], pageerrors: [], consoleErrors: [], failedRequests: [], httpErrors: [], pass: false,
  note: 'Functional checks only; SwiftShader frame times are not GPU performance measurements.'};
const save = () => {
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(report, null, 2));
  if (report.tokens) fs.writeFileSync(path.join(out, 'tokens_runtime.json'), JSON.stringify(report.tokens, null, 2));
};
let expectedTokens;
const mime = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.glb':'model/gltf-binary', '.wasm':'application/wasm', '.woff2':'font/woff2', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.ogg':'audio/ogg', '.mp3':'audio/mpeg', '.svg':'image/svg+xml'};
const server = http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400).end(); return; }
  const file = path.resolve(root, '.' + name);
  if (!file.startsWith(root + path.sep) || name.includes('\0')) { res.writeHead(403).end(); return; }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream', 'Content-Length':stat.size, 'Cache-Control':'no-store'});
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const origin = `http://127.0.0.1:${server.address().port}`;
let browser, page, context, finishing = false;
const bounded = async (promise, ms, label) => {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(Error(label)), ms); })]); }
  finally { clearTimeout(timer); }
};
const loopVisible = () => {
  const el = document.getElementById('bootLoopDialog');
  return !!el && !el.hidden && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
};
async function diagnose(error) {
  report.fatal = String(error?.stack || error);
  save();
  const details = {mainImport: 'unavailable: page not created', loopDialogVisible: null, pageerrors: report.pageerrors, consoleErrors: report.consoleErrors, failedJSRequests: [...report.failedRequests, ...report.httpErrors].filter(e => /\.m?js(?:[?#]|$)/.test(e.url))};
  if (page && !page.isClosed()) {
    details.loopDialogVisible = await bounded(page.evaluate(loopVisible), 20000, 'dialog inspection timed out').catch(String);
    details.mainImport = await bounded(page.evaluate(async () => await Promise.race([
      import(new URL('js/main.js', location.href).href).then(() => 'ok', e => String(e && e.stack || e)),
      new Promise(resolve => setTimeout(() => resolve('pending: main.js still evaluating'), 15000)),
    ])), 30000, 'mainImport inspection timed out').catch(String);
  }
  fs.writeFileSync(path.join(out, 'boot_error.json'), JSON.stringify(details, null, 2));
  if (page && !page.isClosed()) await page.screenshot({path: path.join(out, 'boot_error.png'), timeout: 60000}).catch(e => { report.errorScreenshot = String(e); });
}
async function finish(code) {
  if (finishing) return;
  finishing = true;
  clearTimeout(deadline);
  report.finished = new Date().toISOString(); report.wallS = (Date.now() - started) / 1000;
  save();
  await bounded(browser ? browser.close() : Promise.resolve(), 15000, 'browser close timeout').catch(() => {});
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  console.log(JSON.stringify({pass: report.pass, phase: report.phase, shots: report.shots.length, pageerrors: report.pageerrors.length, fatal: report.fatal || null, out}));
  process.exit(code);
}
const deadline = setTimeout(async () => { await diagnose(Error('25 minute shooter deadline')); await finish(2); }, 25 * 60000);
async function capture(name) {
  const file = path.join(out, name + '.png');
  await page.screenshot({path: file, timeout: 180000});
  const bytes = fs.statSync(file).size;
  assert.ok(bytes > 1500, name + ' is not empty');
  report.shots.push({name, file: path.basename(file), bytes}); save(); console.log('saved', name);
}
async function checkErrors() {
  report.assets = await page.evaluate(() => {
    const last = new Map(); for (const e of window.__hp.assetFetchLog?.() || []) last.set(e.url, e);
    return {urls: last.size, failed: [...last.values()].filter(e => e.error)};
  });
  assert.equal(report.pageerrors.length, 0, 'no pageerrors');
  assert.equal(report.assets.failed.length, 0, 'no final asset errors');
  for (const key of ['httpErrors', 'failedRequests']) assert.equal(report[key].filter(e => e.sameOrigin && /\.(m?js|glb)(?:[?#]|$)/.test(e.url)).length, 0, 'no same-origin JS/GLB ' + key);
}
async function runFull() {
  report.settings = []; report.tokens = [];
  await page.evaluate(() => { window.__hp.teleport(-6,91); });
  const open = async name => page.evaluate(async name => {
    const phone = await import('./js/phone/registry.js');
    phone.closePhone(); if (!phone.openPhone(name)) throw Error('app did not open: ' + name);
  }, name);
  const twoFrames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const device = async touch => {
    await page.setViewportSize(touch ? {width:390,height:540} : {width:960,height:540});
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', {enabled:touch,maxTouchPoints:1});
    await cdp.detach();
    await page.evaluate(async touch => {
      const {input} = await import('./js/input.js');
      input.isTouch = touch; document.body.classList.toggle('touch',touch);
      window.dispatchEvent(new Event('resize'));
    }, touch);
  };
  const group = selector => page.locator('.u3-apps4-settings>.a4-section').filter({has:page.locator(selector)});
  const showGroup = async section => section.evaluate(el => el.querySelector('h2').scrollIntoView({block:'start'}));
  for (const touch of [true,false]) {
    const name = touch ? 'touch' : 'pc';
    report.phase = name + ' settings'; save();
    await device(touch); await open('settings');
    await page.evaluate(() => document.querySelector('#phoneDetents [data-detent="full"]')?.click());
    await page.locator('[data-color-vision]').selectOption('red-green');
    const controls = group('[data-camera-sensitivity]'), display = group('[data-color-vision]');
    await showGroup(controls);
    if (!touch) {
      // A real key event captures the binding and exercises :focus-visible.
      const forward = page.locator('[data-binding="forward"]');
      await forward.focus(); await page.keyboard.press('i');
      assert.equal(await forward.inputValue(),'KeyI');
      report.keycap = await forward.evaluate(el => {
        const s=getComputedStyle(el);
        return {focusVisible:el.matches(':focus-visible'),outline:s.outline,outlineWidth:s.outlineWidth,outlineStyle:s.outlineStyle,shadow:s.boxShadow,value:el.value};
      });
      assert.equal(report.keycap.focusVisible,true);
      assert.ok(parseFloat(report.keycap.outlineWidth)>=2&&report.keycap.outlineStyle!=='none','keycap has a visible focus ring');
      await showGroup(controls);
    }
    await capture(name + '_settings_controls');
    await showGroup(display);
    const geometry = await display.evaluate(el => {
      const r=el.getBoundingClientRect(),phone=document.getElementById('phone'),screen=document.getElementById('phoneScreen');
      return {width:r.width,height:r.height,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,screenScrollWidth:screen.scrollWidth,screenClientWidth:screen.clientWidth,
        documentScrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,layout:phone.dataset.phoneLayout,
        titleWeight:getComputedStyle(el.querySelector('.u3-toggle-name')).fontWeight};
    });
    report.settings.push({device:name,...geometry});
    assert.ok(geometry.scrollWidth<=geometry.clientWidth+1,name+' display has no horizontal overflow');
    assert.ok(geometry.screenScrollWidth<=geometry.screenClientWidth+1,name+' Settings has no horizontal scroll');
    assert.ok(geometry.documentScrollWidth<=geometry.viewport+1,name+' page has no horizontal scroll');
    if(touch)assert.equal(geometry.layout,'portrait');
    await capture(name + '_settings_display');
  }

  report.phase='binding movement'; save();
  await page.setViewportSize({width:640,height:360});
  await page.evaluate(async()=>{
    (await import('./js/phone/registry.js')).closePhone();
    document.activeElement?.blur();
  });
  await twoFrames();
  const position=()=>page.evaluate(()=>window.__hp.camera.position.toArray());
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const before=await position(),startedHold=Date.now();
  await page.keyboard.down('i');
  try{
    await page.waitForFunction(({before,started})=>{
      const p=window.__hp.camera.position;
      return Math.hypot(p.x-before[0],p.y-before[1],p.z-before[2])>.5 || Date.now()-started>=20000;
    },{before,started:startedHold},{timeout:30000});
  }finally{await page.keyboard.up('i');}
  const heldMs=Date.now()-startedHold,after=await position();
  report.binding={forward:{code:'KeyI',heldMs,displacement:distance(before,after),before,after}};
  save();assert.ok(report.binding.forward.displacement>.5,'remapped forward moves the camera more than 0.5 m');
  // Let the normal camera interpolation settle before testing the retired key.
  await page.evaluate(()=>{window.__f1Still={position:window.__hp.camera.position.toArray(),frames:0};});
  await page.waitForFunction(()=>{
    const s=window.__f1Still,p=window.__hp.camera.position.toArray();
    const d=Math.hypot(...p.map((v,i)=>v-s.position[i]));
    s.frames=d<.005?s.frames+1:0;s.position=p;return s.frames>=4;
  },null,{timeout:120000});
  const beforeOld=await position(),oldStarted=Date.now();
  await page.keyboard.down('w');
  try{await new Promise(resolve=>setTimeout(resolve,heldMs));}finally{await page.keyboard.up('w');}
  const oldHeldMs=Date.now()-oldStarted,afterOld=await position();
  report.binding.oldForward={code:'KeyW',targetHeldMs:heldMs,heldMs:oldHeldMs,displacement:distance(beforeOld,afterOld),before:beforeOld,after:afterOld};
  save();assert.ok(report.binding.oldForward.displacement<.2,'old forward key moves the camera less than 0.2 m');

  report.phase='map palettes'; save();
  await page.setViewportSize({width:960,height:540});
  await page.evaluate(()=>{window.__hp.teleport(-6,91);window.__f1ThemeEvents=0;window.addEventListener('hp3d:theme-change',()=>window.__f1ThemeEvents++);});
  await open('maps');
  await page.evaluate(async()=>{
    const m=await import('./js/map2/index.js'),state=m.map2State;
    window.__f1MapState=state;
    state.metres=1000;state.fog=false;
    state.pins=[{id:'f1-evidence',x:100,z:70,color:'#cf2b1b',note:'Ghim thử'}];
    if(!m.setDestination({x:-120,z:-80,label:'Điểm đến thử'}))throw Error('destination rejected');
  });
  const selectMode=async mode=>{
    await open('settings');await page.locator('[data-color-vision]').selectOption(mode);await open('maps');
    await page.evaluate(()=>{if(!document.getElementById('phone').classList.contains('phoneExpanded'))document.getElementById('map2Expand').click();});
    await page.waitForFunction(expected=>window.__f1MapState.colorVision===expected,mode==='normal'?null:mode,{timeout:120000});
  };
  for(const theme of ['day','night']){
    await page.evaluate(theme=>{window.__hp.setTime(theme==='day'?10/24:21/24);window.hp3dTheme.setMode(theme);},theme);
    await page.waitForFunction(theme=>window.__f1MapState.night===(theme==='night'),theme,{timeout:120000});
    for(const mode of ['normal','red-green','blue-yellow']){
      const themeEventsBefore=await page.evaluate(()=>window.__f1ThemeEvents);
      await selectMode(mode);
      const row=await page.evaluate(async({theme,mode})=>{
        const {map2State:state}=await import('./js/map2/index.js'),css=getComputedStyle(document.documentElement),canvas=document.getElementById('map2Canvas');
        const names=['accent','teal','sun','sun-ink','ink-2','green','route','land'];
        const tokens=Object.fromEntries(names.map(n=>['--map-'+n,css.getPropertyValue('--map-'+n).trim()]));
        const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let hash=2166136261;
        for(let i=0;i<data.length;i+=4)hash=Math.imul(hash^data[i]^(data[i+1]<<8)^(data[i+2]<<16),16777619)>>>0;
        return {theme,mode,tokens,night:state.night,colorVision:state.colorVision,route:!!state.route,routeMetres:state.route?.metres,
          canvas:{width:canvas.width,height:canvas.height,hash},filter:getComputedStyle(canvas).filter,
          legendDisplay:getComputedStyle(document.getElementById('map2Legend')).display,themeEvents:window.__f1ThemeEvents};
      },{theme,mode});
      assert.equal(row.night,theme==='night');assert.equal(row.colorVision,mode==='normal'?null:mode);
      assert.equal(row.themeEvents,themeEventsBefore,'colour selector repaints without a theme event');
      assert.equal(row.filter,'none');assert.ok(row.route&&row.routeMetres>0,'real route exists');
      assert.ok(row.canvas.width>0&&row.canvas.height>0,'map is painted');
      assert.equal(row.legendDisplay,mode==='normal'?'none':'grid');
      const expected=expectedTokens.find(r=>r.mode===mode&&r.theme===theme);assert.ok(expected);
      for(const [name,value]of Object.entries(expected.tokens))assert.equal(row.tokens[name].trim().toLowerCase(),value.trim().toLowerCase(),`${theme}/${mode}/${name}`);
      report.tokens.push(row);save();
      await capture('map_'+mode+'_'+theme);
    }
  }
  for(const theme of ['day','night'])assert.equal(new Set(report.tokens.filter(r=>r.theme===theme).map(r=>r.canvas.hash)).size,3,'canvas repaints all three modes for '+theme);
  report.tokensMatch=true;
  await selectMode('red-green');
  await page.evaluate(()=>{
    const button=document.getElementById('map2LayerButton'),panel=document.getElementById('map2LayerPanel');
    if(panel.hidden)button.click();
    panel.scrollTop=panel.scrollHeight;
  });
  await page.locator('#map2Legend').waitFor({state:'visible'});
  report.legend=await page.locator('#map2Legend').evaluate(el=>({rows:el.children.length,text:el.textContent}));
  assert.equal(report.legend.rows,8);
  await capture('map_legend');
  assert.ok(report.shots.reduce((n,s)=>n+s.bytes,0)<=25*1024*1024,'PNG evidence is at most 25 MB');
}

try {
  if (!bootOnly) {
    report.phase = 'Node token parser'; save();
    const parsed = spawnSync(process.execPath, ['--input-type=module', '-e',
      "import fs from 'node:fs'; import {tokenRows} from './tests/f1_cvd_palette.test.mjs'; fs.writeFileSync(process.env.F1_TOKENS_FILE, JSON.stringify(tokenRows(),null,2));"],
      {cwd:root,env:{...process.env,F1_TOKENS_FILE:path.join(out,'tokens_node.json')},encoding:'utf8',timeout:30000});
    fs.writeFileSync(path.join(out,'tokens_node_check.txt'), (parsed.stdout||'') + (parsed.stderr||''));
    assert.equal(parsed.status,0,'Node parser and palette tests pass before the full boot');
    expectedTokens=JSON.parse(fs.readFileSync(path.join(out,'tokens_node.json'),'utf8'));
  }
  report.phase = 'launch'; save();
  const {chromium} = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true, chromiumSandbox: false, timeout: 180000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking',
      '--disable-component-update', '--no-first-run', '--disable-sync', '--disable-features=Translate,MediaRouter,OptimizationHints', '--mute-audio',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']});
  context = await browser.newContext({viewport: {width: 640, height: 360}, deviceScaleFactor: 1, serviceWorkers: 'block'});
  page = await context.newPage(); page.setDefaultTimeout(180000);
  report.chromium = browser.version();
  page.on('pageerror', error => { report.pageerrors.push(error.message); save(); });
  page.on('console', msg => { if (msg.type() === 'error') report.consoleErrors.push(msg.text().slice(0, 500)); });
  page.on('requestfailed', request => {
    const error = request.failure()?.errorText || 'failed';
    if (!/ERR_ABORTED/.test(error)) report.failedRequests.push({url: request.url().replace(origin, ''), sameOrigin: request.url().startsWith(origin + '/'), error});
  });
  page.on('response', response => { if (response.status() >= 400) report.httpErrors.push({url: response.url().replace(origin, ''), sameOrigin: response.url().startsWith(origin + '/'), status: response.status()}); });
  report.phase = 'ready'; report.bootCount++; save();
  await page.goto(origin + '/index.html?quality=lite&qa=1&aq=0&labels=0&time=10&timefreeze=1', {waitUntil: 'domcontentloaded', timeout: 300000});
  await page.waitForFunction(() => {
    const el = document.getElementById('bootLoopDialog');
    return window.__hp?.teleport || (el && !el.hidden && getComputedStyle(el).display !== 'none');
  }, null, {timeout: 900000});
  if (await page.evaluate(loopVisible)) throw Error('bootLoopDialog appeared');
  report.hpReadyMs = Date.now() - started; report.phase = 'world'; save();
  await page.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading') || document.getElementById('bootLoopDialog'), null, {timeout: 600000});
  if (await page.evaluate(loopVisible)) throw Error('bootLoopDialog appeared while loading world');
  report.worldReadyMs = Date.now() - started; report.phase = 'solo'; save();
  report.entry = await page.evaluate(() => {
    const available = el => el && !el.disabled && !el.hidden && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const solo = document.getElementById('mpSolo'), start = document.getElementById('startBtn');
    const button = available(solo) ? solo : available(start) ? start : null;
    if (!button) throw Error('No solo/start entry button');
    button.click(); return button.id;
  });
  await page.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden') || document.getElementById('bootLoopDialog'), null, {timeout: 300000});
  if (await page.evaluate(loopVisible)) throw Error('bootLoopDialog appeared entering solo');
  report.startReadyMs = Date.now() - started;
  Object.assign(report, await page.evaluate(() => { window.__hp.pinQuality?.(true); return {tier: window.__hp.tier, gpu: window.__hp.gpu}; }));
  await page.evaluate(() => document.fonts.ready);
  report.phase = 'boot screenshot'; save(); await capture('boot');
  if (!bootOnly) { report.phase = 'full'; save(); await runFull(); }
  report.phase = 'checks'; save(); await checkErrors();
  report.pass = true; report.phase = 'done'; await finish(0);
} catch (error) {
  await diagnose(error); await finish(2);
}
