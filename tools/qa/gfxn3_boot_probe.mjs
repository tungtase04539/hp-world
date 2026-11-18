// tools/qa/gfxn3_boot_probe.mjs — GFX-N3: đo bước khởi động `final` + lấy DẤU VÂN TAY đồ vỉa hè đã đặt trong bản chạy thật
// (trình duyệt, thế giới đầy đủ) để so trước/sau một thay đổi "không được đổi kết quả".
//
// Tự mở server tĩnh ở gốc worktree. --ref <rev> = thêm nhánh CŨ: server phục vụ js/props.js, js/clearance.js, js/roadnet.js
// lấy từ `git show <rev>:…` (mọi tệp khác giữ nguyên) và chạy XEN KẼ cũ/mới từng lượt ⇒ A/B đúng 3 tệp, không cần
// worktree thứ hai, nhiễu máy chia đều hai nhánh.
//   node tools/qa/gfxn3_boot_probe.mjs --tiers 3,1 --runs 3 [--ref <rev>] [--software] [--port 8391] [--out file.json]
//   --cpuprofile <file.cpuprofile>: ghi hồ sơ CPU (CDP Profiler) của lượt MỚI đầu tiên, từ trước khi nạp trang tới khi sẵn sàng.
// Mặc định GPU thật: openGame giữ khoá GPU toàn máy từng lượt (CHỈ 1 Chrome GPU). Muốn cả loạt dưới MỘT lần giữ khoá:
//   node tools/qa/gpulock.mjs run -- node tools/qa/gfxn3_boot_probe.mjs …      (--software = SwiftShader, không cần khoá)
// Dấu vân tay (sha256 của JSON): mọi danh sách đồ đã đặt (__hpProps.lists), danh sách chân bị loại theo thứ tự
// (stats.placementRejects), tên + tổng số instance từng InstancedMesh, số liệu đếm (bỏ các khoá ms*), collider thế giới.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openGame, args } from './launch.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const A = args();
const tiers = A.get('tiers', A.get('tier', '3')).split(',').map(Number), runs = +A.get('runs', '3'), port = +A.get('port', '8391');
const ref = A.get('ref', ''), software = A.has('software'), cpuprofile = A.get('cpuprofile', ''), outFile = A.get('out', '');
const OVERRIDE = ['js/props.js', 'js/clearance.js', 'js/roadnet.js'];
const old = new Map(ref ? OVERRIDE.map((f) => ['/' + f, execFileSync('git', ['-C', root, 'show', `${ref}:${f}`], { maxBuffer: 64 << 20 })]) : []);
let serveOld = false;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.gz': 'application/gzip', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const hit = serveOld ? old.get(p) : null;
  if (hit) { res.writeHead(200, { 'content-type': MIME['.js'], 'cache-control': 'no-store' }); res.end(hit); return; }
  const file = path.join(root, p === '/' ? 'index.html' : p);
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(buf);
  });
});
await new Promise((ok) => server.listen(port, '127.0.0.1', ok));

// chạy trong trang: số đo + dấu vân tay
const collect = async () => {
  const sha = async (v) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(typeof v === 'string' ? v : JSON.stringify(v))))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const noTimes = (v) => Array.isArray(v) ? v.map(noTimes) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !/^ms/i.test(k)).map(([k, x]) => [k, noTimes(x)])) : v;
  const P = window.__hpProps, hp = window.__hp, lists = {};
  const item = (it) => [it.x, it.z, it.heading ?? null, it.v ?? null, it.y ?? null, it.yo ?? null, it.lean ?? null, it.roll ?? null, it.sc ?? null, it.g ?? null];
  for (const k of Object.keys(P.lists).sort()) lists[k] = [P.lists[k].length, await sha(P.lists[k].map(item))];
  const meshes = P.cull().map(([name, , total]) => [name, total]);
  const cols = hp.world.colliders || [];
  const parts = { lists: await sha(lists), meshes: await sha(meshes), rejects: await sha(P.stats.placementRejects), stats: await sha(noTimes(P.stats)), colliders: await sha(cols.map((c) => [c.x, c.z, c.r])) };
  return {
    tier: hp.tier, gpu: hp.gpu, final: hp.bootProfile.final, boot: { ...hp.bootProfile }, propsMs: P.stats.ms, inst: P.stats.msBreak.inst,
    rejects: P.stats.placementRejects.length, instances: meshes.reduce((n, m) => n + m[1], 0), colliders: cols.length, detached: cols.filter((c) => c.x === 1e7).length,
    print: await sha(parts), parts,
  };
};

const rows = [];
let profiled = false;
try {
  for (let i = 0; i < runs; i++) for (const tier of tiers) for (const arm of ref ? ['old', 'new'] : ['new']) {
    serveOld = arm === 'old';
    let cdp = null;
    const profile = cpuprofile && arm === 'new' && !profiled;
    const g = await openGame({ port, quality: '', extra: `&qaTier=${tier}`, software, blockServiceWorkers: true, start: true,
      beforeNavigate: profile ? async (pg) => {
        cdp = await pg.context().newCDPSession(pg);
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
      } : null });
    try {
      if (cdp) { const got = await cdp.send('Profiler.stop'); fs.writeFileSync(cpuprofile, JSON.stringify(got.profile)); profiled = true; }
      const r = await g.pg.evaluate(collect);
      Object.assign(r, { arm, run: i + 1, errors: g.errors.filter((e) => e.startsWith('pageerror')).length, hpReadyMs: g.hpReadyMs });
      rows.push(r);
      console.log(`${arm.toUpperCase()} tier ${r.tier} #${i + 1}: final ${Math.round(r.final)} ms · buildProps ${Math.round(r.propsMs)} ms (inst ${Math.round(r.inst)}) · print ${r.print.slice(0, 16)} · ${r.instances} inst, ${r.rejects} rejects, ${r.detached}/${r.colliders} colliders detached · ${r.errors} page errors`);
    } finally { await g.close(); }
    if (outFile) fs.writeFileSync(outFile, JSON.stringify({ ref, software, rows }, null, 1));
  }
} finally { server.close(); }

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? Math.round(s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const summary = [];
for (const tier of tiers) for (const arm of ref ? ['old', 'new'] : ['new']) {
  const R = rows.filter((r) => r.tier === tier && r.arm === arm);
  summary.push({ tier, arm, n: R.length, finalMs: R.map((r) => Math.round(r.final)), finalMedian: med(R.map((r) => r.final)), propsMedian: med(R.map((r) => r.propsMs)), instMedian: med(R.map((r) => r.inst)),
    prints: [...new Set(R.map((r) => r.print))] });
}
for (const tier of tiers) {
  const prints = new Set(rows.filter((r) => r.tier === tier).map((r) => r.print));
  console.log(`tier ${tier}: ${prints.size === 1 ? 'IDENTICAL placement fingerprint across all runs' : 'FINGERPRINTS DIFFER (' + prints.size + ')'}`);
  if (prints.size !== 1) process.exitCode = 1;
}
console.log(JSON.stringify({ ref, gpu: rows[0]?.gpu, software, summary }, null, 1));
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ ref, gpu: rows[0]?.gpu, software, summary, rows }, null, 1));
