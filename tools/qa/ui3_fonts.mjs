// Real-game C-FONTS evidence. No position/progress/reward writes.
// node tools/qa/ui3_fonts.mjs <Pages artifact> <external evidence directory>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { openGame } from './launch.mjs';

const [artifact, out] = process.argv.slice(2);
if (!artifact || !out) throw new Error('Pass built Pages artifact and external evidence directory');
assert.ok(fs.existsSync(path.join(artifact, 'index.html')), 'Pages artifact must exist before opening Chrome');
fs.mkdirSync(out, { recursive: true });
const design = 'C:/Users/Admin/hp-world-work/design/v3';
const tokens = JSON.parse(fs.readFileSync(`${design}/ds/tokens.json`, 'utf8'));
const report = { artifact: path.resolve(artifact), runs: [] };
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gz': 'application/octet-stream', '.glb': 'model/gltf-binary' };
const blobs = { '171743c52d0161ca24e857f9787992e9': 'wallA.jpg', '9c804c54595eb9dea64b834a3f4fbc8e': 'wallB.jpg', '48399c4df96a2e251572f5d36397e344': 'logoF2.webp', 'dc4d7e49603545320eaa1db05d16eae6': 'logoF3.webp' };
const host = http.createServer((req, res) => {
  let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (pathname.startsWith('/reference/')) {
    const name = path.basename(pathname);
    let html = fs.readFileSync(`${design}/canvas/${name}`, 'utf8');
    html = html.replace(/<script src="\.\/support.js"><\/script>/, '').replace(/<link[^>]+fonts.googleapis.com[^>]+>/, '<link rel="stylesheet" href="/css/ui3/fonts.css">');
    html = html.replace(/\/_blob\/([a-f0-9]+)/g, (s, id) => blobs[id] ? `/design-img/${blobs[id]}` : s);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); return;
  }
  let root = path.resolve(artifact);
  if (pathname.startsWith('/design-img/')) { root = path.resolve(design, 'img'); pathname = '/' + path.basename(pathname); }
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  try {
    const bytes = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(bytes);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => host.listen(15040, '127.0.0.1', resolve));
try {
  for (const [label, viewport, mobile] of [['pc', { width: 1280, height: 720 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    const g = await openGame({ port: 15040, quality: 'lite', viewport, mobile, extra: '&assetsrc=pages&time=12&timefreeze=1', captureNetwork: true, blockServiceWorkers: true });
    try {
      assert.ok(g.hpReadyMs && g.startReadyMs, 'real game must start');
      const cdp = await g.ctx.newCDPSession(g.pg);
      await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
      for (const [theme, hour] of [['day', 12], ['night', 22]]) {
        await g.pg.evaluate(({ theme, hour }) => {
          window.__hp.setTime(hour / 24);
          document.documentElement.dataset.theme = theme;
          for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
        }, { theme, hour });
        const registry = await g.pg.evaluate(async () => { const p = await import('./js/phone/registry.js'); p.openPhone(); return true; });
        assert.ok(registry);
        if (mobile && await g.pg.locator('#rotateDismiss').isVisible()) await g.pg.locator('#rotateDismiss').click();
        await g.pg.waitForTimeout(1500);
        await g.pg.evaluate(() => document.fonts.ready);
        const stem = `${label}-${theme}`;
        await g.pg.screenshot({ path: `${out}/${stem}-game.png` });
        const run = { label, theme, tier: g.tier, gpu: g.gpu, glyphs: [] };
        // Explicit QA-only specimen over a real running world; no shipped UI changes.
        await g.pg.evaluate(({ tokens, theme }) => {
          const old = document.getElementById('font-proof'); if (old) old.remove();
          const box = document.createElement('aside'); box.id = 'font-proof'; box.setAttribute('aria-label', 'QA font specimen');
          const colorTokens = tokens.color.tokens;
          for (const t of colorTokens) box.style.setProperty(`--${t.name}`, typeof t.value === 'object' ? t.value[theme] : t.value);
          Object.assign(box.style, { position: 'fixed', inset: '0', zIndex: '2147483647', overflow: 'auto', padding: '16px', background: 'var(--bg)', color: 'var(--ink)' });
          const title = document.createElement('p'); title.textContent = 'QA font · Game đang chạy · ' + theme; title.style.fontFamily = tokens.type.families.ui; box.append(title);
          let i = 0;
          for (const [family, weights] of [['display', [600, 700, 800]], ['ui', [400, 500, 600, 700]], ['data', [600, 700]]]) for (const weight of weights) {
            const row = document.createElement('div'); row.id = `font-proof-${i++}`;
            row.style.cssText = `font-family:${tokens.type.families[family]};font-weight:${weight};font-size:20px;line-height:28px;margin-top:8px;overflow-wrap:anywhere`;
            row.textContent = `${family} ${weight} · Phượng Hạ · Cảng Đêm · Hải Phòng · 128.500 đ · Ā Ć Š Œ`;
            box.append(row);
          }
          const nfd = document.createElement('div'); nfd.id = `font-proof-${i}`;
          nfd.style.cssText = `font-family:${tokens.type.families.ui};font-size:16px;line-height:24px;margin-top:8px`;
          nfd.textContent = 'Ắ Ằ Ẳ Ẵ Ặ Ấ Ầ Ẩ Ẫ Ậ Ế Ề Ể Ễ Ệ Ố Ồ Ổ Ỗ Ộ Ớ Ờ Ở Ỡ Ợ Ứ Ừ Ử Ữ Ự Ỳ Ỷ Ỹ Ỵ đ Đ'.normalize('NFC'); box.append(nfd);
          document.body.append(box);
        }, { tokens, theme });
        await g.pg.evaluate(async () => {
          const text = 'Phượng Hạ Cảng Đêm Hải Phòng Ā Ć Š Œ 128.500 đ';
          for (const [family, weights] of [['Baloo 2', [600, 700, 800]], ['Be Vietnam Pro', [400, 500, 600, 700]], ['Saira Condensed', [600, 700]]]) for (const w of weights) await document.fonts.load(`${w} 20px "${family}"`, text);
          await document.fonts.ready;
        });
        const doc = await cdp.send('DOM.getDocument');
        for (let i = 0; i < 10; i++) {
          const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: `#font-proof-${i}` });
          const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
          assert.ok(fonts.length && fonts.every(f => f.isCustomFont), `fallback glyphs: ${stem}/${i}: ${JSON.stringify(fonts)}`);
          const expected = i < 3 ? 'Baloo 2' : i < 7 || i === 9 ? 'Be Vietnam Pro' : 'Saira Condensed';
          assert.ok(fonts.every(f => f.familyName.startsWith(expected)), `wrong family: ${stem}/${i}: ${JSON.stringify(fonts)}`);
          run.glyphs.push({ id: i, fonts });
        }
        // Advisory probe outside the NFC text contract. Fontsource lacks three
        // decomposed marks; player text filtering normalizes NFC before display.
        await g.pg.evaluate(() => { const row = document.getElementById('font-proof-9'); row.textContent = row.textContent.normalize('NFD'); });
        await g.pg.evaluate(() => document.fonts.ready);
        const nfdNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#font-proof-9' });
        run.decomposedAdvisory = (await cdp.send('CSS.getPlatformFontsForNode', { nodeId: nfdNode.nodeId })).fonts;
        await g.pg.evaluate(() => { const row = document.getElementById('font-proof-9'); row.textContent = row.textContent.normalize('NFC'); });
        await g.pg.screenshot({ path: `${out}/${stem}-type.png` });
        await g.pg.evaluate(() => document.getElementById('font-proof').remove());
        const reference = await g.ctx.newPage();
        await reference.setViewportSize({ width: 390, height: 844 });
        await reference.goto(`http://127.0.0.1:15040/reference/Phone-Home-${theme === 'day' ? 'Day' : 'Night'}.dc.html`);
        await reference.evaluate(() => document.fonts.ready);
        await reference.screenshot({ path: `${out}/${stem}-reference.png` });
        const game = fs.readFileSync(`${out}/${stem}-game.png`).toString('base64');
        const ref = fs.readFileSync(`${out}/${stem}-reference.png`).toString('base64');
        const specimen = fs.readFileSync(`${out}/${stem}-type.png`).toString('base64');
        await reference.setViewportSize({ width: viewport.width + 780, height: 900 });
        await reference.setContent(`<body style="margin:0;display:flex;font:16px sans-serif"><figure style="margin:0"><figcaption>Game ${label} ${theme}</figcaption><img width="${viewport.width}" src="data:image/png;base64,${game}"></figure><figure style="margin:0"><figcaption>Design Phone Home ${theme}</figcaption><img width="390" src="data:image/png;base64,${ref}"></figure><figure style="margin:0"><figcaption>QA type specimen (overlay)</figcaption><img width="390" src="data:image/png;base64,${specimen}"></figure>`);
        await reference.screenshot({ path: `${out}/${stem}-comparison.png`, fullPage: true });
        await reference.close();
        run.fontRequests = g.networkRequests.filter(u => /\.woff2/.test(u));
        run.errors = [...g.errors];
        run.failedResponses = [...g.failedResponses];
        report.runs.push(run);
        fs.writeFileSync(`${out}/browser.json`, JSON.stringify(report, null, 2));
      }
      await cdp.detach();
    } finally { await g.close(); }
  }
} finally { await new Promise(resolve => host.close(resolve)); }
console.log(JSON.stringify(report.runs.map(({ label, theme, tier, gpu, errors }) => ({ label, theme, tier, gpu, errors }))));
