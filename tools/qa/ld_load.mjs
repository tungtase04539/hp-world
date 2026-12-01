// Local-only evidence server: missing heavy files are read from the pinned git
// objects into the external evidence directory. No production/CDN requests.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { PW_URL } from './pw.mjs';
import { gpuChromeArgs } from './gpulock.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = 'C:/Users/Admin/hp-world-work/phaseD/ld/evidence-load';
fs.mkdirSync(out, { recursive: true });
const label = process.argv[2] || 'before';
const mode = process.argv[3] || 'measure';
const base = '4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481';
const useBase = label.startsWith('base-');
const changed = ['js/assets.js','js/boot.js','js/ui/firstload.js'];
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 128 * 1024 * 1024 });
const pin = fs.readFileSync(path.join(root, 'js/assets.js'), 'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
const sha = useBase ? base : git('rev-parse', 'HEAD').toString().trim();
const sourceHash = createHash('sha256').update(changed.map(p => (useBase ? git('show',base+':'+p).toString() : fs.readFileSync(path.join(root,p),'utf8')).replace(/\r\n/g,'\n')).join('\n')).digest('hex');
if(useBase) for(const p of changed) { const dest=path.join(out,'base-source',p); fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.writeFileSync(dest,git('show',base+':'+p)); }
const cache = path.join(out, 'pinned', pin);
const objects = new Map(git('ls-tree', '-r', pin).toString().trim().split('\n').map(l => { const m = l.match(/^\d+ blob (\w+)\t(.+)$/); return m ? [m[2], m[1]] : ['', '']; }));
const requests = [];
const types = { '.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml', '.gz':'application/gzip', '.glb':'model/gltf-binary', '.woff2':'font/woff2', '.ogg':'audio/ogg' };
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
  const row = { name, at: Date.now(), body: 0, transfer: 0, status: 200 };
  requests.push(row);
  let p = path.resolve(root, name);
  if (!p.startsWith(path.resolve(root) + path.sep)) { res.writeHead(403); res.end(); return; }
  if(useBase && changed.includes(name)) p=path.join(out,'base-source',name);
  try {
    if (!fs.existsSync(p) && objects.has(name) && /^(assets|assets_lite)\//.test(name)) {
      p = path.join(cache, name);
      if (!fs.existsSync(p)) { fs.mkdirSync(path.dirname(p), { recursive:true }); fs.writeFileSync(p, git('cat-file', 'blob', objects.get(name))); }
    }
    const size = fs.statSync(p).size;
    res.writeHead(200, { 'Content-Type': types[path.extname(name)] || 'application/octet-stream', 'Content-Length':size, 'Cache-Control':'no-store' });
    res.flushHeaders();
    // Count actual response body chunks handed to Node's HTTP socket, including
    // partially completed requests at the playable boundary. HTTP headers included
    // in transfer; TCP/TLS framing excluded. Local HTTP, no gzip, no WAN claim.
    row.transfer = Buffer.byteLength(res._header);
    const stream = fs.createReadStream(p);
    stream.on('data', chunk => { row.body += chunk.length; row.transfer += chunk.length; });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
    res.on('finish', () => { row.done = Date.now(); });
  } catch { row.status = 404; res.writeHead(404); res.end(); }
});
let browser;
const close = async () => { await browser?.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); };
process.on('SIGTERM', () => close().finally(() => process.exit(130)));
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(9930, '127.0.0.1', resolve); });
try {
  if (mode === 'diag' || mode === 'tour') {
    for (const quality of ['lite', 'full']) {
      const args = mode === 'diag' ? ['tools/diag.mjs', '--quality', quality, '--port', '9930'] : ['tools/tour.mjs', '--quality', quality, '--port', '9930', '--out', path.join(out, label + '-tour-' + quality)];
      const log = fs.openSync(path.join(out, `${label}-${mode}-${quality}.log`), 'w');
      const code = await new Promise(resolve => { const child = spawn(process.execPath, args, { cwd:root, stdio:['ignore', log, log] }); child.on('exit', resolve); });
      fs.closeSync(log); console.log({ mode, quality, code });
      if (code) process.exitCode = 1;
    }
  } else {
    const { chromium } = await import(PW_URL);
    browser = await chromium.launch({ executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist', ...gpuChromeArgs()] });
    const results = [];
    for (const quality of ['lite','full']) for (let sample = 1; sample <= (mode === 'functional' ? 1 : 3); sample++) {
      const viewport = quality === 'lite' ? { width:390, height:844 } : { width:1366, height:768 };
      const ctx = await browser.newContext({ viewport, serviceWorkers:'block', hasTouch:quality === 'lite' });
      const pg = await ctx.newPage();
      const errors = [];
      pg.on('pageerror', e => errors.push(e.message));
      pg.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      await ctx.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
      await ctx.addInitScript(() => { window.__ld = {}; window.addEventListener('hp3d:boot-ready', () => { window.__ld.ready = performance.now(); }); });
      const cdp = await ctx.newCDPSession(pg);
      await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled:true });
      const begin = requests.length;
      await pg.goto(`http://127.0.0.1:9930/index.html?quality=${quality}&qa=1${mode === 'functional' ? '&lmproc=off' : ''}`, { waitUntil:'domcontentloaded', timeout:180000 });
      await pg.waitForFunction(() => window.__ld.ready && window.__hp, { timeout:180000 });
      const initialAssets = mode === 'functional' ? await pg.evaluate(async () => (await import('./js/assets.js')).assetLoadStats()) : null;
      const loadingUI = await pg.evaluate(() => ({ notice:document.getElementById('firstLoadNote')?.textContent, progress:document.getElementById('preloadTxt')?.textContent }));
      if(mode === 'functional')await pg.screenshot({path:path.join(out,`${label}-${quality}-loading.png`)});
      await pg.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#appearanceChoice [data-gender="male"]')?.click(); document.getElementById('startBtn').click(); });
      await pg.waitForFunction(() => document.getElementById('titleScreen').classList.contains('hidden'), { timeout:30000 });
      await pg.evaluate(() => document.getElementById('rotateDismiss')?.click());
      await pg.keyboard.press('Escape');
      const startPos = await pg.evaluate(() => ({ x:__hp.pState.pos.x,z:__hp.pState.pos.z }));
      await pg.keyboard.down('w');
      let moved=false;
      for(let attempt=0;attempt<40;attempt++) {
        await pg.waitForTimeout(100);
        moved=await pg.evaluate(p=>Math.hypot(__hp.pState.pos.x-p.x,__hp.pState.pos.z-p.z)>0.05 && __hp.input.forward>0,startPos);
        if(moved)break;
        await pg.keyboard.press('Escape');
      }
      await pg.keyboard.up('w');
      if(!moved)throw new Error('No movement from real keyboard input; playable is not established');
      const boundary = requests.slice(begin).map(r => ({ ...r }));
      const info = await pg.evaluate(async () => ({ readyMs:window.__ld.ready, playableMs:performance.now(), tier:__hp.tier, gpu:__hp.gpu, fetchLog:(await import('./js/assets.js')).assetFetchLog(), timing:__hp.timing }));
      await pg.keyboard.down('w'); await pg.waitForTimeout(700); await pg.keyboard.up('w');
      let functional = null;
      if (mode === 'functional') {
        await pg.keyboard.press('Escape');
        await pg.evaluate(() => { __hp.pinQuality(true); __hp.teleport(577.6,148.9); });
        const initialColliderCount = await pg.evaluate(() => __hp.world.colliders.length);
        const walking = await pg.evaluate(() => ({ ...__hp.pState.pos }));
        await pg.keyboard.down('Shift'); await pg.keyboard.down('w'); await pg.waitForTimeout(1000); await pg.keyboard.up('w'); await pg.keyboard.up('Shift');
        const ran = await pg.evaluate(p => Math.hypot(__hp.pState.pos.x-p.x,__hp.pState.pos.z-p.z)>0.1, walking);
        const mounted = await pg.evaluate(() => { const v=__hp.vehicles.find(v=>v.land && Math.hypot(v.pos.x-577.6,v.pos.z-148.9)<70); if(!v)return false; __hp.teleport(v.pos.x,v.pos.z); __hp.mount(v); return !!__hp.pState.mounted; });
        const vehicleStart = await pg.evaluate(() => ({ x:__hp.pState.pos.x,z:__hp.pState.pos.z }));
        await pg.keyboard.down('w'); await pg.waitForTimeout(1200); await pg.keyboard.up('w');
        const drove = await pg.evaluate(p => Math.hypot(__hp.pState.pos.x-p.x,__hp.pState.pos.z-p.z)>0.1, vehicleStart);
        await pg.waitForFunction(async () => { const a=await import('./js/assets.js'); return a.assetLoadStats().some(d=>d.url.endsWith('/ga.glb') && d.state==='done') && !a.assetsBusy(); }, { timeout:120000 });
        functional = await pg.evaluate(async () => ({ finalAssets:(await import('./js/assets.js')).assetLoadStats(), diag:__hp.diag(), colliderCount:__hp.world.colliders?.length, mounted:!!__hp.pState.mounted }));
        functional = { ...functional, initialAssets, initialColliderCount, ran, mounted, drove };
        if (!ran || !mounted || !drove || functional.colliderCount < initialColliderCount || functional.diag.length || !initialAssets.some(d=>d.url.endsWith('/ga.glb')&&!d.preload)) process.exitCode = 1;
      }
      await pg.screenshot({ path:path.join(out, `${label}-${quality}-${sample}.png`) });
      const notFound = requests.slice(begin).filter(r=>r.status===404);
      if(errors.length || notFound.length)process.exitCode=1;
      const row = { label, sha, sourceHash, pin, sample, quality, viewport, browser:browser.version(), profile:'fresh context, SW blocked, HTTP cache disabled, loopback HTTP unthrottled/no gzip', playableDefinition:'title hidden, portrait prompt dismissed, Esc to close onboarding, real W input moved player >0.05m in XZ', quietWindow:false, ...info, loadingUI, functional, bodyBytes:boundary.reduce((s,r) => s+r.body,0), transferBytes:boundary.reduce((s,r) => s+r.transfer,0), requestCount:boundary.length, requests:boundary, errors, notFound };
      results.push(row); fs.writeFileSync(path.join(out, label + '.json'), JSON.stringify(results,null,2));
      console.log(JSON.stringify({ quality, sample, bodyBytes:row.bodyBytes, transferBytes:row.transferBytes, requests:row.requestCount, playableMs:row.playableMs, tier:row.tier, gpu:row.gpu, errors }));
      await ctx.close();
    }
  }
} finally { await close(); }
