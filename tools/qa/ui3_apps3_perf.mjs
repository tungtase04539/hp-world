// A/B P-APPS3 bodies against pinned tonghop, using tools/perf.mjs's
// existing five-view sampler unchanged. QA camera placement, no progression.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { openGame } from './launch.mjs';

const [artifact, out, base = 'tonghop'] = process.argv.slice(2);
if (!artifact || !out) throw new Error('Pass Pages artifact, evidence directory and optional baseline SHA');
fs.mkdirSync(out, { recursive: true });
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const baseSha = git('rev-parse', base).trim();
const sampler = git('show', `${baseSha}:tools/perf.mjs`);
const begin = sampler.indexOf('async ([x, z, yaw, pitch, dist]) => {');
const end = sampler.indexOf('}, [x, z, yaw, pitch, dist]);', begin);
if (begin < 0 || end < 0) throw new Error('Cannot locate unchanged existing performance sampler');
const sample = new Function(`return (${sampler.slice(begin, end + 1)})`)();
const views = new Function(`return ${sampler.match(/const VIEWS = (\[[\s\S]*?\n\]);/)[1]}`)();
const overrides = Object.fromEntries(['css/club.css','css/economy.css','css/talent.css','js/club_app.js','js/phone/wallet.js','js/talent/ui/index.js','js/talent/group/view.js'].map(p => [p, git('show', `${baseSha}:${p}`)]));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1);
  const file = path.resolve(artifact, name);
  if (!file.startsWith(path.resolve(artifact) + path.sep)) { res.writeHead(403).end(); return; }
  try { res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(fs.readFileSync(file)); }
  catch { res.writeHead(404).end(); }
});
const cpuTimes = () => os.cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle, total: a.total + Object.values(c.times).reduce((x, y) => x + y, 0) }), { idle: 0, total: 0 });
const report = { baseSha, artifact, sampler: 'tools/perf.mjs, unchanged five views and 90 RAF/120 MessageChannel samples', runs: [] };
await new Promise(resolve => server.listen(15163, '127.0.0.1', resolve));
try {
  for (const tier of [1, 3]) for (const variant of ['baseline', 'apps3']) {
    const hostCpu = [];
    for (let i = 0; i < 3; i++) { const a = cpuTimes(); await new Promise(r => setTimeout(r, 1000)); const b = cpuTimes(); hostCpu.push(100 * (1 - (b.idle - a.idle) / (b.total - a.total))); }
    const run = { tierRequested: tier, variant, hostCpu, views: {} }; report.runs.push(run);
    // Match the existing tool's idle gate; busy-host numbers are not acceptance.
    if (Math.max(...hostCpu) > 10) { run.status = 'machine_busy'; fs.writeFileSync(`${out}/perf.json`, JSON.stringify(report, null, 2)); continue; }
    const g = await openGame({ port: 15163, quality: tier === 1 ? 'lite' : 'full', seed: 314159, extra: `&assetsrc=pages&server=off&qaTier=${tier}&time=12&timefreeze=1`, blockServiceWorkers: true,
      beforeNavigate: async pg => {
        if (variant === 'baseline') await pg.route('**/*', route => {
          const p = new URL(route.request().url()).pathname.slice(1);
          return Object.hasOwn(overrides, p) ? route.fulfill({ status: 200, contentType: types[path.extname(p)], body: overrides[p] }) : route.continue();
        });
      } });
    try {
      if (!g.hpReadyMs || !g.startReadyMs) throw new Error('Game did not start');
      run.tier = g.tier; run.gpu = g.gpu; run.hpReadyMs = g.hpReadyMs; run.startReadyMs = g.startReadyMs;
      await g.pg.waitForTimeout(8000); await g.cleanUI();
      await g.pg.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('wallet'));
      await g.pg.waitForTimeout(1000);
      for (const [id, ...view] of views) run.views[id] = await g.pg.evaluate(sample, view);
      run.errors = g.errors; run.status = g.errors.length ? 'errors' : 'measured';
    } finally { await g.close(); }
    fs.writeFileSync(`${out}/perf.json`, JSON.stringify(report, null, 2));
  }
} finally { await new Promise(resolve => server.close(resolve)); }
console.log(JSON.stringify(report.runs.map(({ variant, tierRequested, status, hostCpu }) => ({ variant, tierRequested, status, hostCpu }))));
process.exitCode = report.runs.every(run => run.status === 'measured') ? 0 : 2;
