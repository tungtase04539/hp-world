// Internal pano evidence: 956x474, KNOWLEDGE 8b camera; always reserve the real GPU.
// node tools/pano_loop/cap_win_lock.mjs list.json outdir [port=18040]
import fs from 'node:fs';
import path from 'node:path';
import { PW_URL } from '../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../qa/gpulock.mjs';

const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = process.argv[3], port = Number(process.argv[4] || 18040);
if (!out || !Number.isInteger(port) || port < 18040 || port > 18059) throw new Error('J5 requires an output directory and port 18040-18059');
fs.mkdirSync(out, { recursive: true });
const { chromium } = await import(PW_URL);
console.log(JSON.stringify({ phase: 'waiting-for-gpu', port, source: process.env.J5_CAPTURE_REF || 'worktree' }));
const release = await acquireGpu(`J5 pano :${port}`);
let browser;
const log = { source: process.env.J5_CAPTURE_REF || 'worktree', startedAt: new Date().toISOString(), port,
  viewport: [956, 474], pitch: 0.02, dist: 0.1, tier: null, gpu: null, captures: [], errors: [], failedResponses: [] };
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs()] });
  const pg = await browser.newPage({ viewport: { width: 956, height: 474 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  pg.on('pageerror', e => log.errors.push(e.message));
  pg.on('response', r => { if (r.status() >= 400) log.failedResponses.push({ status: r.status(), path: new URL(r.url()).pathname }); });
  await pg.addInitScript(() => {
    let s = 355;
    Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  });
  await pg.goto(`http://127.0.0.1:${port}/index.html?qa=1&quality=full&timefreeze=1&traffic=off`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await pg.waitForFunction(() => window.__hp?.teleport, null, { timeout: 180000 });
  await pg.evaluate(() => {
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
    document.getElementById('startBtn')?.click();
    __hp.pinQuality?.(true);
  });
  await pg.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading'), null, { timeout: 180000 });
  await pg.waitForTimeout(12000);
  Object.assign(log, await pg.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu })));
  console.log(JSON.stringify({ tier: log.tier, gpu: log.gpu, port }));
  await pg.addStyleTag({ content: 'body > :not(#scene):not(script):not(style) { visibility: hidden !important; } #scene { visibility: visible !important; }' });
  await pg.evaluate(() => {
    __hp.setTime(0.35);
    __hp.traffic?.setEnabled?.(false);
    __hp.player.group.visible = false;
    __hp.scene.traverse(o => { if (o.isInstancedMesh && o.count === 170 && !o.frustumCulled) o.count = 0; });
  });
  for (const p of list) {
    let first = true;
    for (const h of p.headings || [0, 90, 180, 270]) {
      const file = `${p.id}_h${String(h).padStart(3, '0')}.png`;
      await pg.evaluate(([x, z, h]) => { __hp.setTime(0.35); __hp.teleport(x, z, -h * Math.PI / 180, 0.02, 0.1); }, [p.X, p.Z, h]);
      await pg.waitForTimeout(first ? 3000 : 900);
      first = false;
      await pg.locator('#scene').screenshot({ path: path.join(out, file) });
      const meta = await pg.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu }));
      log.captures.push({ file, X: p.X, Z: p.Z, heading: h, at: new Date().toISOString(), ...meta });
      console.log(JSON.stringify(log.captures.at(-1)));
    }
  }
  log.trees = await pg.evaluate(async () => {
    const t = (await import('/js/trees.js')).treeSystem();
    return t?.recs.map(r => ({ x: r.x, z: r.z, sp: r.sp, src: r.src }));
  });
  if (log.errors.length) throw new Error(log.errors.join('\n'));
} finally {
  try {
    log.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(out, '_capture.json'), JSON.stringify(log, null, 2));
  } finally {
    try { await browser?.close(); } finally { release(); }
  }
}
