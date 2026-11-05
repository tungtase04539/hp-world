// Functional G0b smoke only. One CPU Chromium session, at most three world loads.
// Reuses /opt/box/game-shot.mjs's launch, SW blocking, readiness and UI3 solo entry.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const root = path.resolve(process.argv[2] || fileURLToPath(new URL('../../', import.meta.url)));
const base = path.resolve(process.argv[3] || '/work/base');
const out = path.resolve(process.argv[4] || '/work/evidence/g0b');
const pw = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';
const chrome = process.env.CHROME_PATH || '/usr/bin/chromium';
const run = promisify(execFile), servers = [], summary = { renderer: 'CPU SwiftShader; functional evidence only', loads: [] };
let browser;
fs.mkdirSync(out, { recursive: true });
const save = () => fs.writeFileSync(path.join(out, 'boot_smoke.json'), JSON.stringify(summary, null, 2));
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
  const adapter = `import {chromium} from ${JSON.stringify(pw.startsWith('/') ? pathToFileURL(pw).href : pw)};
export function args(){return {get:(_key,fallback)=>fallback,has:()=>false};}
export async function openGame(){const browser=await chromium.connectOverCDP('http://127.0.0.1:18279');const pg=browser.contexts()[0].pages()[0];const facts=await pg.evaluate(()=>({...window.__g0bTimes,tier:window.__hp.tier,gpu:window.__hp.gpu,errors:window.__g0bErrors}));return {...facts,pg,close:async()=>{}};}`;
  const loader = path.join(out, 'diag-loader.mjs'), preload = path.join(out, 'diag-register.mjs');
  fs.writeFileSync(loader, `export async function resolve(spec,ctx,next){const result=await next(spec,ctx);return result.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify('data:text/javascript;base64,' + Buffer.from(adapter).toString('base64'))},shortCircuit:true}:result;}`);
  fs.writeFileSync(preload, `import {register} from 'node:module';register(${JSON.stringify(new URL('file://' + loader).href)},import.meta.url);`);
  try {
    const result = await run(process.execPath, ['--import', preload, 'tools/diag.mjs'], { cwd: tree, timeout: 120000, maxBuffer: 1024 * 1024 });
    fs.writeFileSync(path.join(out, `diag_${label}.txt`), result.stdout + result.stderr); return { code: 0 };
  } catch (e) {
    fs.writeFileSync(path.join(out, `diag_${label}.txt`), (e.stdout || '') + (e.stderr || '') + '\nexit=' + e.code + '\n');
    return { code: e.code, signal: e.signal };
  }
}

try {
  const branchURL = await serve(root, 18260), hasBase = fs.existsSync(path.join(base, 'index.html'));
  const baseURL = hasBase ? await serve(base, 18261) : null;
  const { chromium } = await import(pw);
  browser = await chromium.launch({ executablePath: chrome, headless: true, timeout: 180000,
    args: ['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',
      '--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync',
      '--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port=18279'] });
  summary.chromium = browser.version();
  const phases = [...(hasBase ? [{ name:'base', origin:baseURL, tree:base }] : []), { name:'off', origin:branchURL, tree:root }, { name:'on', origin:branchURL, tree:root }];
  for (const phase of phases) {
    const context = await browser.newContext({ viewport:{ width:640, height:360 }, deviceScaleFactor:1, serviceWorkers:'block' });
    const page = await context.newPage(), started = Date.now();
    const record = { name:phase.name, url:phase.origin+'/index.html?quality=lite&qa=1&aq=0'+(phase.name==='on'?'&v2=1':''), pageErrors:[], consoleErrors:[], failedRequests:[], v2Requests:[] };
    summary.loads.push(record); save(); console.log('load', phase.name);
    page.on('pageerror', e => { record.pageErrors.push(e.message); save(); });
    page.on('console', msg => { if(msg.type()==='error'){record.consoleErrors.push(msg.text());save();} });
    page.on('request', req => { if(/\/(?:js\/v2\/|js\/phone\/v2_apps\.js)/.test(req.url())) record.v2Requests.push(req.url().replace(phase.origin,'')); });
    page.on('requestfailed', req => { if(req.url().startsWith(phase.origin) && !/ERR_ABORTED/.test(req.failure()?.errorText||'')) record.failedRequests.push(req.url().replace(phase.origin,'')+' '+req.failure()?.errorText); });
    page.on('response', res => { if(res.status()>=400 && res.url().startsWith(phase.origin)) record.failedRequests.push(res.url().replace(phase.origin,'')+' '+res.status()); });
    try {
      await page.goto(record.url, { waitUntil:'domcontentloaded', timeout:180000 });
      await page.waitForFunction(() => !!window.__hp?.teleport, null, { polling:1000, timeout:600000 });
      record.hpReadyMs = Date.now()-started; save();
      await page.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading'), null, { polling:1000, timeout:600000 });
      record.entry = await page.evaluate(() => {
        document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
        const ok = el => el && !el.disabled && !el.classList.contains('hidden') && getComputedStyle(el).display!=='none';
        const button = ['mpSolo','startBtn'].map(id=>document.getElementById(id)).find(ok); button?.click();return button?.id;
      });
      await page.waitForFunction(() => !document.getElementById('titleScreen') || document.getElementById('titleScreen').classList.contains('hidden'), null, { polling:1000, timeout:180000 });
      record.startReadyMs = Date.now()-started; record.entered = true; save();
      await page.waitForTimeout(10000);
      const phone = await page.evaluate(async () => {
        const registry = await import('/js/phone/registry.js');
        return { online:registry.visiblePhoneApps(false).map(a=>a.id), solo:registry.visiblePhoneApps(true).map(a=>a.id) };
      });
      record.phone = phone;
      record.screenshot = phase.name+'.png';
      await page.screenshot({ path:path.join(out,record.screenshot), timeout:180000 });
      record.assets = await page.evaluate(() => {
        const last = new Map(); for(const item of window.__hp.assetFetchLog?.()||[])if(item?.url)last.set(item.url,item);
        return { failed:[...last.values()].filter(item=>item.error).map(item=>({url:item.url,error:item.error})) };
      });
      await page.evaluate(({times,errors})=>{window.__g0bTimes=times;window.__g0bErrors=errors;}, {times:{hpReadyMs:record.hpReadyMs,startReadyMs:record.startReadyMs},errors:record.pageErrors});
      if(phase.name!=='on') record.diag = await diag(phase.tree,phase.name==='base'?'base':'final');
      record.pass = record.pageErrors.length===0 && record.consoleErrors.length===0 && !record.failedRequests.some(url=>/\.(?:m?js|glb)(?:\?| |$)/.test(url)) && record.assets.failed.length===0 && (phase.name==='on'?record.v2Requests.length>0:record.v2Requests.length===0);
    } catch(e) { record.fatal=e.message;record.pass=false; }
    save(); console.log(phase.name, record.pass, record.pageErrors.length, record.consoleErrors.length, record.v2Requests);
    await context.close();
  }
  const baseline = summary.loads.find(load=>load.name==='base'), off=summary.loads.find(load=>load.name==='off');
  if(baseline?.phone && off?.phone) summary.offPhoneEqual=JSON.stringify(baseline.phone)===JSON.stringify(off.phone);
  summary.pass=summary.loads.every(load=>load.pass)&&summary.offPhoneEqual!==false; save();
  process.exitCode=summary.pass?0:1;
} catch(e) { summary.fatal=e.stack;save();process.exitCode=1; }
finally { await browser?.close();for(const server of servers)await new Promise(resolve=>server.close(resolve)); }
