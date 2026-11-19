// TEACHER1 — chụp viewer.html bằng MỘT Chrome headless SwiftShader (CPU, không đụng GPU ⇒ không cần khoá GPU).
//   node shoot_viewer.mjs --port 9631 --m assets/nq/teacher/co_giao_aodai.glb.bin --out <thư mục> --tag full [--shots "full:Idle:0.3,face:Idle:0.3"]
import fs from 'node:fs';
import path from 'node:path';
import { PW_URL } from '../../qa/pw.mjs';
const { chromium } = await import(PW_URL);
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const out = arg('out'), tag = arg('tag', 'full'), m = arg('m');
const shots = arg('shots', 'full:Idle:0.3,q34:Idle:0.6,side:Idle:0.3,back:Idle:0.3,face:Idle:0.3,face34:Idle:0.3,faceside:Idle:0.3,bust:Talk:0.4,hands:Receive:0.45,full:Receive:0.3,full:Receive:0.5,full:Receive:0.75,full:Nod:0.4,full:Wave:0.5,full:Clap:0.4,full:Talk:0.4').split(',');
fs.mkdirSync(out, { recursive: true });
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const res = { tag, m, errors: [], shots: [] };
try {
  const ctx = await br.newContext({ viewport: { width: 720, height: 900 } }), pg = await ctx.newPage();
  pg.on('pageerror', e => res.errors.push(e.message)); pg.on('console', x => { if (x.type() === 'error') res.errors.push(x.text().slice(0, 200)); });
  for (const s of shots) {
    const [view, clip, t] = s.split(':');
    await pg.goto(`http://127.0.0.1:${arg('port', '9631')}/tools/char/teacher1/viewer.html?m=/${m}&view=${view}&clip=${clip}&t=${t}${arg('tint') ? '&tint=' + arg('tint') : ''}${arg('extra', '')}`, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.__v?.ready, null, { timeout: 60000 });
    const file = path.join(out, `${tag}_${view}_${clip}_${String(t).replace('.', '')}.png`);
    await pg.screenshot({ path: file }); res.shots.push(file);
    res.info = await pg.evaluate(() => window.__v);
  }
} finally { await br.close(); }
fs.writeFileSync(path.join(out, tag + '_viewer.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify({ errors: res.errors, n: res.shots.length, info: res.info }));
