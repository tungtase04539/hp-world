// Use the host gpulock. Serve game code and pinned GLB bytes on loopback only.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { PW_URL } from '../pw.mjs';
import { gpuChromeArgs } from '../gpulock.mjs';

const [mode, out, temp] = process.argv.slice(2);
if (!['before', 'after', 'strips'].includes(mode) || !out || !temp) throw Error('capture.mjs before|after|strips OUTPUT_DIR TEMP_DIR');
const base = 'a83588af3768ff11d6dad5cbdcebfac778f8439c';
const git = args => execFileSync('git', args, { maxBuffer: 100 << 20, env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' } });
const pin = /ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync('js/assets.js', 'utf8'))[1];
const pathsAt = (ref, dirs) => new Map(git(['ls-tree', '-r', ref, '--', ...dirs]).toString().trim().split('\n').map(line => {
  const [meta, file] = line.split('\t'); return [file, meta.split(' ').at(-1)];
}));
const assets = pathsAt(pin, ['assets', 'assets_lite']);
const original = pathsAt(base, ['js', 'content']);
const mime = { js:'text/javascript', mjs:'text/javascript', json:'application/json', html:'text/html', css:'text/css',
  webp:'image/webp', png:'image/png', jpg:'image/jpeg', woff2:'font/woff2', svg:'image/svg+xml', wasm:'application/wasm' };
const server = http.createServer((req, res) => {
  const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1) || 'index.html';
  if (name === 'strip.html') return res.writeHead(200, { 'Content-Type':'text/html' }).end('<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body style="margin:0"></body>');
  if (!/^(?:(?:assets(?:_lite)?|js|lib|content|css|data|tools\/qa\/npclook1)\/|index\.html$|manifest\.json$|sw\.js$)/.test(name) || name.split('/').some(p => p.startsWith('.'))) return res.writeHead(404).end();
  res.setHeader('Content-Type', mime[name.split('.').at(-1)] || 'application/octet-stream');
  if (mode === 'before' && /^(?:js|content)\//.test(name)) {
    if (!original.has(name)) return res.writeHead(404).end();
    return res.end(git(['cat-file', 'blob', original.get(name)]));
  }
  if (fs.statSync(name, { throwIfNoEntry:false })?.isFile()) return fs.createReadStream(name).on('error', () => res.destroy()).pipe(res);
  if (!assets.has(name)) return res.writeHead(404).end();
  const obj = spawn('git', ['cat-file', 'blob', assets.get(name)], { stdio:['ignore','pipe','ignore'], env:{...process.env,GIT_NO_LAZY_FETCH:'1'} });
  obj.stdout.pipe(res); res.on('close', () => obj.stdout.destroy());
});

async function measure(page, street) {
  return page.evaluate(async street => {
    const h = __hp;
    if (!street) {
      const crowd = h.npc4.actors.filter(a => Math.hypot(a.home.x + 47, a.home.z - 120) < 200);
      const density = a => crowd.filter(b => Math.hypot(b.home.x - a.home.x, b.home.z - a.home.z) < 18).length;
      const focus = crowd.filter(a => !a.sit && !a.mobile).sort((a,b) => density(b) - density(a) || a.id.localeCompare(b.id))[0];
      if (!focus) throw Error('No standing central-street residents');
      street = {x:focus.home.x,z:focus.home.z,y:focus.y,id:focus.id};
    }
    h.teleport(street.x+8, street.z-8, 0, .08, 10); h.camOcclusion(false);
    const t = h.THREE, camera = new t.PerspectiveCamera(58, h.camera.aspect, .15, 6000);
    camera.position.set(street.x+8, street.y+2.55, street.z-8); camera.lookAt(street.x-4, street.y+1.15, street.z+4); camera.updateMatrixWorld(true);
    h._aerialCam = camera; h.camera.position.copy(camera.position); h.camera.quaternion.copy(camera.quaternion); h.camera.updateMatrixWorld(true);
    await new Promise(r => setTimeout(r, 10000));
    const old = h.scene.onAfterRender, times = []; let drew = false;
    h.scene.onAfterRender = function(...args) { old.apply(this, args); if (args[2] === camera) drew = true; };
    try {
      const start = performance.now();
      while (times.length < 721) {
        const now = await new Promise(requestAnimationFrame);
        if (now - start > 90000) throw Error('Street frame timeout: ' + times.length);
        if (drew) times.push(now);
        drew = false;
      }
    } finally { h.scene.onAfterRender = old; }
    const npc = h.npc4.stats(), frames = 600;
    if (!npc.enabled || npc.near < 1 || npc.near + npc.mid < 3) throw Error('Crowd missing ' + JSON.stringify(npc));
    return { street, tier:h.tier, gpu:h.gpu, frames, fps:1000 * frames / (times[720] - times[120]),
      windows:Array.from({length:5}, (_, i) => 120000 / (times[240+i*120] - times[120+i*120])),
      near:npc.near, mid:npc.mid, far:npc.far, active:npc.active, drawSize:[h.renderer.domElement.width,h.renderer.domElement.height] };
  },street);
}

let browser;
try {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  process.env.TMPDIR = path.resolve(temp);
  const origin = 'http://127.0.0.1:' + server.address().port;
  const { chromium } = await import(PW_URL);
  browser = await chromium.launch({headless:false,executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',...gpuChromeArgs()]});
  if (mode === 'strips') {
    const { makeStrips } = await import('./strips.mjs');
    await makeStrips(browser, origin, out);
  } else {
    const rows = [];
    let street = mode === 'after' ? JSON.parse(fs.readFileSync(path.join(out,'before_fps.json'))).rows[0].street : null;
    for (const tier of [3,1]) {
      const mobile = tier === 1;
      const ctx = await browser.newContext({viewport:mobile ? {width:932,height:430} : {width:1280,height:720},
        deviceScaleFactor:1, isMobile:mobile, hasTouch:mobile, serviceWorkers:'block',
        ...(mobile && {userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36'})});
      try {
        await ctx.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
        await ctx.addInitScript(() => { let s=49031; Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296); localStorage.setItem('hp3d.graphics.v1',JSON.stringify({fps:'60'})); });
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(origin+'/?qa=1&qaTier='+tier+'&server=off&weather=clear&time=10:00&timefreeze=1&labels=0', {waitUntil:'domcontentloaded',timeout:160000});
        await page.waitForFunction(() => window.__hp?.npc4 && !document.querySelector('#startBtn')?.classList.contains('loading'), null, {timeout:200000});
        await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close();
          document.querySelector('#appearanceChoice [data-gender="male"]')?.click(); document.querySelector('#mpSolo')?.click();
          document.querySelector('#startBtn')?.click(); __hp.pinQuality(true); });
        const row = await measure(page, street); street = row.street;
        if (row.tier !== tier || !/Apple|Metal/.test(row.gpu) || /SwiftShader/.test(row.gpu) || errors.length) throw Error(JSON.stringify({row,errors}));
        rows.push(row); console.log(mode, JSON.stringify(row));
        fs.writeFileSync(path.join(out,mode+'_fps.json'), JSON.stringify({base,pin,rows},null,2)+'\n');
      } finally { await ctx.close(); }
    }
  }
} finally { await browser?.close(); server.closeAllConnections(); if (server.listening) await new Promise(r => server.close(r)); }
