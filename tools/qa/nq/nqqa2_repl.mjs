// tools/qa/nq/nqqa2_repl.mjs — phiên QA tương tác: giữ máy chủ thử + trình duyệt sống, chạy lần lượt các tệp lệnh
// <OUT>/cmd/*.mjs (export default async (ctx) => kết quả) và ghi <tên>.out. Dừng: tạo tệp <OUT>/cmd/STOP.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { SITE, POLY } from '../../../js/nq/site.js';
import * as Q from './nqqa2_lib.mjs';
const DIR = path.join(Q.OUT, 'cmd');
fs.mkdirSync(DIR, { recursive: true });
for (const f of fs.readdirSync(DIR)) fs.rmSync(path.join(DIR, f), { force: true });
const ctx = { Q, SITE, POLY, C: {}, P: {}, mem: {}, sleep: Q.sleep, L: Q.L };
const envExtra = process.env.NQQA_ENV ? JSON.parse(process.env.NQQA_ENV) : {};
if (!(await Q.serverUp())) { Q.startServer(process.env.NQQA_TAG || 'repl', envExtra); }
Q.L('health', await Q.waitHealth());
fs.writeFileSync(path.join(DIR, 'READY'), String(process.pid));
const done = new Set();
async function shutdown() {
  for (const c of Object.values(ctx.C)) { try { await c.close(); } catch { /* ignore */ } }
  Q.stopPuppets(); await Q.sleep(300); await Q.killServer(); process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('unhandledRejection', (e) => Q.L('unhandledRejection', String(e && e.stack || e).slice(0, 600)));
process.on('uncaughtException', (e) => Q.L('uncaughtException', String(e && e.stack || e).slice(0, 600)));
for (;;) {
  if (fs.existsSync(path.join(DIR, 'STOP'))) break;
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.mjs') && !done.has(f)).sort();
  for (const f of files) {
    done.add(f);
    let out;
    const t = Date.now();
    try { const m = await import(pathToFileURL(path.join(DIR, f)).href + '?t=' + Date.now()); out = { ok: true, ms: 0, result: await m.default(ctx) }; }
    catch (e) { out = { ok: false, error: String(e && e.stack || e).slice(0, 1500) }; }
    out.ms = Date.now() - t;
    fs.writeFileSync(path.join(DIR, f.replace(/\.mjs$/, '.out')), JSON.stringify(out, null, 1));
  }
  await Q.sleep(300);
}
await shutdown();
