// Open the same release package, camera clock and Metal renderer as the tribute film.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bootstrapHtml, chromeArgs, enterGame} from '../capture.mjs';
import {installPromoClock} from '../clock.mjs';
import {startStaticServer} from '../server.mjs';
import {shotStorage, shotUrl} from '../shots.mjs';
import {gpuChromeArgs} from '../../qa/gpulock.mjs';
import {PW_URL} from '../../qa/pw.mjs';

export const here = fileURLToPath(new URL('./', import.meta.url));
export const sharedRoot = path.join(os.homedir(), 'hp-world-work');
export const actorDir = path.join(sharedRoot, 'promo/hen/3d');
export const output = path.join(sharedRoot, 'jobs-out/HENFILM3');
export const ffmpeg = path.join(sharedRoot, 'jobs-out/PROMO_SHARED/bin/ffmpeg');
export const ffprobe = path.join(path.dirname(ffmpeg), 'ffprobe');
export const live = '910876ac5eef80fc89fa87f28177de8fce81fdd2';
export const marketReplay = {revision:'5bc7978262fac09cc699c4265117488cb55000cc', build:path.resolve('E/h4')};

export async function session(width, height, actorFiles, run, {revision=live,build=path.resolve('E/fleet-city'),flags={},filmImports={}}={}) {
  if (!process.env.HPWORLD_GPU_LOCK && !process.env.HPWORLD_GPU_LOCK_DGPU) throw Error('Run via tools/qa/gpulock.mjs run --');
  const version = JSON.parse(fs.readFileSync(path.join(build, 'version.json')));
  if (version.sha !== revision) throw Error('Episode requires the pinned live build');
  const tmp = fs.mkdtempSync(path.join(sharedRoot, 'tmp/hen-camera-'));
  process.env.TMPDIR = tmp;
  const {chromium} = await import(PW_URL);
  const host = await startStaticServer({root:build});
  let browser;
  try {
    browser = await chromium.launch({...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
      headless:true, timeout:180000, args:[...gpuChromeArgs(), ...chromeArgs(process.platform,{width,height}), '--disable-dev-shm-usage']});
    const ctx = await browser.newContext({viewport:{width,height}, deviceScaleFactor:1, serviceWorkers:'block', locale:'vi-VN'});
    const shot = {tier:3,time:16,deps:[], flags:{timefreeze:1,labels:0,...flags}};
    await ctx.addInitScript(installPromoClock, {seed:21112026,timers:false,forceVisible:true,epochMs:Date.UTC(2026,10,21,8)});
    await ctx.addInitScript(entries => {for (const [k,v] of Object.entries(entries)) localStorage.setItem(k,v);}, shotStorage(shot));
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', err => {errors.push('pageerror: '+err.message); console.error(errors.at(-1));});
    page.on('crash', () => errors.push('Chrome renderer crashed'));
    page.on('console', msg => {if (/WebGLProgram: Shader Error|VALIDATE_STATUS false/.test(msg.text())) errors.push(msg.text().slice(0,500));});
    await ctx.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue();
      if (url.origin !== host.origin) return route.abort();
      if (url.pathname === '/index.html') {
        let html = fs.readFileSync(path.join(build,'index.html'),'utf8');
        if (Object.keys(filmImports).length) html = html.replace(/(<script type="importmap">)([\s\S]*?)(<\/script>)/,
          (_,open,json,close) => {const map=JSON.parse(json);Object.assign(map.imports,filmImports);return open+JSON.stringify(map)+close;});
        return route.fulfill({contentType:'text/html',body:bootstrapHtml(html)});
      }
      if (/^\/__hen\/[a-z_]+\.mjs$/.test(url.pathname)) return route.fulfill({contentType:'text/javascript',path:path.join(here,url.pathname.slice(7))});
      if (url.pathname.startsWith('/__cast/')) {
        const file = decodeURIComponent(url.pathname.slice(8));
        if (!actorFiles.has(file)) return route.abort();
        return route.fulfill({contentType:'model/gltf-binary',path:path.join(actorDir,file)});
      }
      return route.continue();
    });
    page.setDefaultTimeout(180000);
    await page.goto(shotUrl(host.origin,shot,{build:'dist'}),{waitUntil:'domcontentloaded',timeout:180000});
    await enterGame(page,errors);
    await page.evaluate(async () => {
      const h = window.__hp;
      h.pinQuality(true); h.setPR(1);
      h.player.group.visible = false;
      document.body.classList.add('d4-photograph');
      await import('/__hen/stage.mjs');
    });
    const gpu = await page.evaluate(() => ({tier:__hp.tier,gpu:__hp.gpu,canvas:[__hp.renderer.domElement.width,__hp.renderer.domElement.height]}));
    if (gpu.tier !== 3 || !gpu.gpu || /swiftshader|software|llvmpipe/i.test(gpu.gpu) || gpu.canvas[0] !== width || gpu.canvas[1] !== height) throw Error(JSON.stringify(gpu));
    gpu.revision=version.sha;
    console.log(JSON.stringify(gpu));
    return await run(page,gpu,errors);
  } finally {
    try {await browser?.close();} finally {await host.close(); fs.rmSync(tmp,{recursive:true,force:true});}
  }
}
