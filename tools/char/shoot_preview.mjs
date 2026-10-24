// N1 — chụp tools/char/preview.html qua Chrome headless GPU thật (khoá GPU tools/qa/gpulock.mjs) + đo số.
// node tools/char/shoot_preview.mjs --port 9502 --out <thư mục> --quality full|lite [--v 2 (N1 bản 2)]   (HPW_GPU=dgpu|igpu chọn card)
// Ghi <out>/<quality>_<tên>.png + <out>/<quality>_stats.json. Máy chủ tĩnh chạy ở GỐC worktree; glb chép vào tools/char/out/.
import fs from 'fs';
import path from 'path';
import { PW_URL } from '../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../qa/gpulock.mjs';
const { chromium } = await import(PW_URL);
const A = process.argv.slice(2);
const arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const PORT = arg('port', '9502'), OUT = arg('out', 'n1_preview'), QUAL = arg('quality', 'full');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
fs.mkdirSync(OUT, { recursive: true });
const release = await acquireGpu(`n1 preview ${QUAL}`);
const br = await chromium.launch({ executablePath: CHROME, headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs(),
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const V2 = arg('v', '1') === '2';
const V3 = arg('v', '1') === '3';
const shots = V3 ? [
  ['v3_line_idle', 'v=3&view=line&clip=Idle', 2500],
  ['v3_face', 'v=3&view=face&clip=Idle', 2500],
  ['v3_line_walk', 'v=3&view=line&clip=Walk', 2600],
  ['v3_crowd', 'v=3&view=crowd&n=25&clip=Walk', 5000],
] : V2 ? [
  ['v2_line_idle', 'v=2&view=line&clip=Idle', 2500], ['v2_line_walk', 'v=2&view=line&clip=Walk', 2600], ['v2_line_run', 'v=2&view=line&clip=Run', 2600],
  ['v2_line_wave', 'v=2&view=line&clip=Wave', 2600], ['v2_line_sit', 'v=2&view=line&clip=Sit', 2600], ['v2_face', 'v=2&view=face&clip=Idle', 2500],
  ['v2_crowd', 'v=2&view=crowd&n=25&clip=Walk', 5000],
] : [
  ['line_idle', 'view=line&clip=Idle', 2500], ['line_walk', 'view=line&clip=Walk', 2600], ['face', 'view=face&clip=Idle', 2500],
  ['line_heavy', 'view=line&clip=Idle&shape=DayDan', 2000], ['line_slim', 'view=line&clip=Idle&shape=Gay', 2000],
  ['crowd_n1', 'view=crowd&n=25&clip=Walk', 5000], ['crowd_old', 'view=crowd&n=25&old=1', 5000],
];
const res = { quality: QUAL, shots: {} , errors: [] };
try {
  for (const [name, qs, wait] of shots) {
    const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => res.errors.push(name + ': ' + e.message));
    pg.on('console', (m) => { if (m.type() === 'error') res.errors.push(name + ': ' + m.text().slice(0, 200)); });
    await pg.goto(`http://127.0.0.1:${PORT}/tools/char/preview.html?quality=${QUAL}&${qs}`, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.__n1 && window.__n1.ready, null, { timeout: 60000 }).catch(() => res.errors.push(name + ': timeout'));
    await pg.waitForTimeout(wait);
    await pg.screenshot({ path: path.join(OUT, `${QUAL}_${name}.png`) });
    res.shots[name] = await pg.evaluate(() => window.__n1 && { ...window.__n1.stats(), clips: window.__n1.info.clips }).catch((e) => String(e));
    await ctx.close();
  }
} finally { await br.close(); release(); }
fs.writeFileSync(path.join(OUT, `${QUAL}_stats.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
