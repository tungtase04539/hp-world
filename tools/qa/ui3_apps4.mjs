// Real-game P-APPS4 review. Requires complete Pages artifact, uses gpulock via openGame.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { openGame } from './launch.mjs';
import { PW_URL } from './pw.mjs';

const [artifact, out] = process.argv.slice(2);
if (!artifact || !out) throw Error('Pass Pages artifact and external evidence directory');
fs.mkdirSync(out, { recursive: true });
const design = 'C:/Users/Admin/hp-world-work/design/v3';
const refs = { home: 'Phone-House-Day', quan: 'Phone-Quan-Day', activities: 'Phone-Activities-Day', camera: 'Phone-Camera-Night', settings: 'Phone-Settings-Night' };
const blobs = { '171743c52d0161ca24e857f9787992e9': 'wallA.jpg', '9c804c54595eb9dea64b834a3f4fbc8e': 'wallB.jpg', '12842e44b8060882cd97b4720fda89b5': 'heroDay.jpg', 'ddffca2619aa3209da32a9d4d0125b64': 'heroNight.jpg', 'dc4d7e49603545320eaa1db05d16eae6': 'logoF3.webp' };
blobs.ec0e2f6aff5f7b4d96afe035f23db954 = 'hudNight.jpg';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  let name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1);
  try {
    if (name.startsWith('reference/')) {
      let html = fs.readFileSync(`${design}/canvas/${path.basename(name)}.dc.html`, 'utf8');
      html=html.replace('<head>','<head><meta name="viewport" content="width=device-width,initial-scale=1">');
      html = html.replace(/<script src="\.\/support.js"><\/script>/, '').replace(/<link[^>]+fonts.googleapis.com[^>]+>/, '<link rel="stylesheet" href="/css/ui3/fonts.css">');
      html = html.replace(/\/_blob\/([a-f0-9]+)/g, (s, id) => blobs[id] ? `/design-img/${blobs[id]}` : s);
      res.writeHead(200, { 'Content-Type': types['.html'] }).end(html); return;
    }
    let root = path.resolve(artifact);
    if (name.startsWith('design-img/')) { root = path.resolve(design, 'img'); name = path.basename(name); }
    const file = path.resolve(root, name || 'index.html');
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const bytes=fs.readFileSync(file);res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(15180, '127.0.0.1', resolve));
const report = { artifact: path.resolve(artifact), runs: [] };
if(process.argv.includes('--refresh-comparisons')){
  const {chromium}=await import(PW_URL),browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
  try{const ctx=await browser.newContext();for(const label of ['pc','phone'])for(const theme of ['day','night'])for(const [id,name]of Object.entries(refs)){
    const stem=`${label}-${theme}-${id}`;if(fs.existsSync(`${out}/${stem}-game.png`))await comparison({ctx},stem,name,label==='pc'?{width:1280,height:720}:{width:390,height:844});
  }}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}process.exit(0);
}
try {
  for (const [label, viewport, mobile] of [['pc', { width: 1280, height: 720 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    const g = await openGame({ port: 15180, quality: 'lite', viewport, mobile, extra: '&assetsrc=pages&time=12&timefreeze=1', captureNetwork: true, blockServiceWorkers: true });
    const run = { label, tier: g.tier, gpu: g.gpu, captures: [], checks: [] }; report.runs.push(run);
    try {
      assert.ok(g.hpReadyMs && g.startReadyMs, 'real game starts');
      if(mobile)await g.pg.addLocatorHandler(g.pg.locator('#rotateHint:visible'),async()=>{await g.pg.locator('#rotateDismiss').click();});
      await g.pg.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
      if (mobile && await g.pg.locator('#rotateDismiss').isVisible()) await g.pg.locator('#rotateDismiss').click();
      for (const theme of ['day', 'night']) {
        await g.pg.evaluate(theme => { window.__hp.setTime(theme === 'day' ? .5 : 22 / 24); window.hp3dTheme.setMode(theme); }, theme);
        for (const id of ['home', 'quan', 'activities', 'photo', 'settings', 'guide']) {
          await g.pg.evaluate(async id => { const p = await import('./js/phone/registry.js'); p.openPhone(id); }, id);
          await g.pg.waitForSelector('.u3-apps4-' + ({ home: 'house', photo: 'camera' }[id] || id));
          if (id === 'home' && theme === 'day') {
            for (const [item,x,z] of [['home_chair',2,2],['home_table',4,2],['home_sofa',2,5],['home_plant',8,2]]) {
              await g.pg.locator(`.a4-furniture[data-item="${item}"]`).click();
              const fields=g.pg.locator('.a4-house-fields input');await fields.nth(0).fill(String(x));await fields.nth(1).fill(String(z));
              await g.pg.locator('[data-coach="home.place"]').click();
              await g.pg.waitForFunction(item=>document.querySelector(`.a4-furniture[data-item="${item}"] small`)?.textContent==='Đã đặt',item);
            }
            run.checks.push('four furniture items placed through real solo controls');
          }
          await g.pg.evaluate(() => document.fonts.ready); await g.pg.waitForTimeout(700);
          await g.pg.locator('#phoneScreen').evaluate(n=>{n.scrollTop=0;});
          const stem = `${label}-${theme}-${id}`;
          await g.pg.screenshot({ path: `${out}/${stem}-game.png` });
          const layout = await g.pg.locator('.u3-apps4').evaluate(root => ({ overflow: root.scrollWidth > root.clientWidth + 1, controls: [...root.querySelectorAll('button,a,input,select,summary')].filter(n => n.getClientRects().length).map(n => ({ text: n.textContent?.trim().slice(0,60), type: n.type, h: n.getBoundingClientRect().height })) }));
          assert.equal(layout.overflow, false, stem + ' has no horizontal overflow');
          const short = layout.controls.filter(n => n.h < 43.5 && !['radio', 'checkbox'].includes(n.type));
          assert.deepEqual(short, [], stem + ' controls have 44px targets');
          run.captures.push({ stem, layout });
          if (refs[id]) await comparison(g, stem, refs[id], viewport);
          if (id === 'home' && theme === 'day') {
            await g.pg.locator('[data-coach="home.enter"]').click();
            await g.pg.waitForSelector('.homeRoom');
            await g.pg.locator('.homeRoom').getByRole('button',{name:'Ra phố',exact:true}).click();
            await g.pg.waitForSelector('.homeRoom',{state:'detached'});
            run.checks.push('enter furnished home and return to street');
          }
          if (id === 'quan' && theme === 'day') {
            const before=await g.pg.evaluate(()=>localStorage.getItem('hp3d.quan.solo.v1'));
            await g.pg.locator('[data-coach="quan.name"]').fill('Quán Góc Phố');await g.pg.locator('[data-coach="quan.open"]').click();
            await g.pg.waitForSelector('.u3-apps4-quan [role=status]');
            assert.equal(await g.pg.evaluate(()=>localStorage.getItem('hp3d.quan.solo.v1')),before);
            run.checks.push('stall opening outside market fails without debiting or creating stall');
          }
          if (id === 'settings') {
            const mode = g.pg.locator('.u3-apps4-settings .a4-choices').first();
            await mode.locator('label').nth(1).click();
            assert.equal(await g.pg.evaluate(() => window.hp3dTheme.getMode()), 'day');
            await mode.locator('label').nth(2).click();
            assert.equal(await g.pg.evaluate(() => document.documentElement.dataset.theme), 'night');
            await mode.locator('label').nth(0).click();
            assert.equal(await g.pg.evaluate(() => window.hp3dTheme.getMode()), 'auto');
            assert.equal(await g.pg.evaluate(() => document.documentElement.dataset.glass), 'solid');
            run.checks.push(theme + ': theme choices and TIER1 solid fallback');
            if(theme==='day'){
              const scale=g.pg.locator('.u3-apps4-settings input[type=range]').last();
              await scale.fill('1.5');await scale.dispatchEvent('input');
              assert.equal(await g.pg.locator('.u3-apps4').evaluate(n=>n.scrollWidth>n.clientWidth+1),false,'150% text has no horizontal overflow');
              await scale.fill('1');await scale.dispatchEvent('input');
              run.checks.push('text size 150% remains within app width');
            }
            await g.pg.evaluate(theme => window.hp3dTheme.setMode(theme), theme);
          }
        }
        // Real capture mode, driven by the same public camera launcher as players.
        await g.pg.evaluate(async () => { const p = await import('./js/phone/registry.js'); p.openPhone('photo'); });
        await g.pg.locator('[data-coach="photo.open"]').click();
        await g.pg.waitForSelector('.u3-photo4:not([hidden])'); await g.pg.waitForTimeout(700);
        await g.pg.locator('.a4-photo-filters label').last().click();
        assert.equal(await g.pg.evaluate(()=>document.body.style.getPropertyValue('--d4-photo-filter')),'saturate(1.12) contrast(1.06)');
        const cameraStem = `${label}-${theme}-camera`;
        await g.pg.screenshot({ path: `${out}/${cameraStem}-game.png` });
        await comparison(g, cameraStem, refs.camera, viewport);
        const download = g.pg.waitForEvent('download');
        await g.pg.locator('.a4-shutter').click();
        const photo = await download; await photo.saveAs(`${out}/${cameraStem}-saved.png`);
        await g.pg.locator('.u3-photo4 [data-coach="photo.back"]').click();
        assert.equal(await g.pg.locator('.u3-photo4').isVisible(), false);
        run.checks.push(theme + ': camera saves PNG and closes');
      }
      // Exercise both activity families through the actual UI and keyboard.
      await g.pg.evaluate(async () => { const p = await import('./js/phone/registry.js'); p.openPhone('activities', { activity: 'activities' }); });
      await g.pg.locator('[role=tab][aria-selected=true]').focus(); await g.pg.keyboard.press('ArrowRight');
      assert.equal(await g.pg.locator('[data-coach="activity.thu-vui"]').getAttribute('aria-selected'), 'true');
      await g.pg.locator('[data-coach="life.tab.kite"]').click();
      await g.pg.locator('[data-coach="life.checkin.tab"]').click();
      run.checks.push('activity family keyboard navigation, fishing/kites/check-ins reachable');
      run.errors = [...g.errors]; run.failedResponses = [...g.failedResponses];
      assert.deepEqual(run.errors, []); assert.deepEqual(run.failedResponses, []);
    } finally { fs.writeFileSync(`${out}/browser.json`, JSON.stringify(report, null, 2)); await g.close(); }
  }
} finally { await new Promise(resolve => server.close(resolve)); }
console.log(JSON.stringify(report.runs.map(({ label, tier, gpu, checks, errors }) => ({ label, tier, gpu, checks, errors }))));

async function comparison(g, stem, name, viewport) {
  const page = await g.ctx.newPage();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:15180/reference/${name}`); await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}/${stem}-reference.png` });
    const actual = fs.readFileSync(`${out}/${stem}-game.png`).toString('base64'), reference = fs.readFileSync(`${out}/${stem}-reference.png`).toString('base64');
    await page.setViewportSize({ width: viewport.width + 390, height: 900 });
    await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;display:flex;font:16px sans-serif"><figure style="margin:0"><figcaption>Game ${stem}</figcaption><img width="${viewport.width}" src="data:image/png;base64,${actual}"></figure><figure style="margin:0"><figcaption>Design ${name}</figcaption><img width="390" src="data:image/png;base64,${reference}"></figure>`);
    await page.screenshot({ path: `${out}/${stem}-comparison.png`, fullPage: true });
  } finally { await page.close(); }
}
