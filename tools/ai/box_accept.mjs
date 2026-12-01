#!/usr/bin/env node
// box_accept.mjs — NGHIỆM THU một máy chạy hộp (laptop / VPS) TRƯỚC khi giao việc thật (05/11/2026). Bắt buộc chạy sau khi dựng máy mới,
// nâng cấp Docker/hệ điều hành, đổi tools/ai/box*, hoặc khởi động lại máy. Lý do: hôm 04/11 (VPS1) và 05/11 (VPS2) Docker 29 in cấu hình
// mạng khác ⇒ mọi hộp dùng --deps hỏng ngay khi việc thật chạy (G0bF mất một lượt); một lần --dry-deps lúc dựng máy đã bắt được.
//   node tools/ai/box_accept.mjs [--repo <kho có noibo>] [--base noibo] [--test .:tests/ld_queue_unit.test.mjs]
// Trên VPS đặt HP_WORK / HP_APINEW / HP_DISK + NODE_OPTIONS pin như hàng hộp. In MỘT dòng JSON {ok, steps:[{step, ok, ms, tail}]}; mã thoát 0 = đạt.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const REPO = arg('repo', process.platform === 'win32' ? 'C:/Users/Admin/hp-world-work/phaseC/wt' : '/srv/hp/repo'), BASE = arg('base', 'noibo');
const TEST = arg('test', '.:tests/ld_queue_unit.test.mjs');
const steps = [];
const run = (step, args, { timeoutMs = 1800000, okIf = (r) => r.status === 0 } = {}) => {
  const t0 = Date.now(), r = spawnSync(process.execPath, ['tools/ai/box_codex.mjs', ...args], { cwd: ROOT, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 << 20 });
  const ok = okIf(r); steps.push({ step, ok, ms: Date.now() - t0, tail: ok ? '' : `${(r.stderr || '').slice(-600)}${(r.stdout || '').slice(-400)}` }); return { ok, r };
};
const dockerV = spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], { encoding: 'utf8' });
steps.push({ step: 'docker', ok: dockerV.status === 0, ms: 0, tail: (dockerV.stdout || dockerV.stderr || '').trim().slice(0, 200) });
if (steps[0].ok) {
  run('ensure (ảnh + mạng hp-box-net + proxy)', ['--ensure'], { okIf: (r) => r.status === 0 && /"ok":true/.test(r.stdout) });
  run('egress-test (cô lập mạng)', ['--egress-test'], { timeoutMs: 600000, okIf: (r) => r.status === 0 && /"pass":\s*true/.test(r.stdout) });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'boxaccept-')); const repo = path.join(tmp, 'repo'); fs.mkdirSync(repo);
  const g = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't'); fs.writeFileSync(path.join(repo, 'a.txt'), 'hi\n'); g('add', 'a.txt'); g('commit', '-qm', 'init');
  const task = path.join(tmp, 'task.md'); fs.writeFileSync(task, 'dry\n');
  const tag = `acc${Date.now().toString(36)}`;
  run('dry (đường ống vào/ra)', ['--repo', repo, '--base', 'HEAD', '--task-file', task, '--tag', `${tag}d`, '--dry', '--cpus', '1', '--memory', '1g'], { timeoutMs: 900000, okIf: (r) => r.status === 0 && /"ok":\s*true/.test(r.stdout) });
  run(`dry-deps (mạng hp-box-deps-net + bộ dựng + ${TEST})`, ['--repo', REPO, '--base', BASE, '--task-file', task, '--tag', `${tag}p`, '--dry-deps', '--dry-deps-test', TEST, '--deps', 'both', '--exclude', 'audit', '--cpus', '2', '--memory', '4g', '--work-mb', '2560'],
    { timeoutMs: 2400000, okIf: (r) => r.status === 0 && /"ok":\s*true/.test(r.stdout) });
  fs.rmSync(tmp, { recursive: true, force: true });
}
const ok = steps.every((s) => s.ok);
console.log(JSON.stringify({ ok, host: os.hostname(), steps }));
process.exitCode = ok ? 0 : 1;
