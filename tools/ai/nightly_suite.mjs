#!/usr/bin/env node
// Laptop → VPS2, không qua hàng việc, không checkout/push/fetch. noibo do vpssync2 cập nhật.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { groupSummary } from './box/suite.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const VPS2 = { host: 'root@160.22.106.84', port: 6032, key: 'C:/Users/Admin/.ssh/hp_vps_ed25519' };
const DEFAULT_WORK = 'C:/Users/Admin/hp-world-work';
const quote = (s) => "'" + String(s).replaceAll("'", "'\\''") + "'";
const clean = (s) => String(s).replace(/[\x00-\x1f\x7f\u2028\u2029]/g, ' ').slice(0, 240);
const json = (file) => {
  if (fs.statSync(file).size > 64 << 20) throw new Error(`JSON quá lớn: ${path.basename(file)}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};
const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
export function nightlyDate(now = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
function validDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
function checkTests(summary) {
  for (const group of ['client', 'server']) {
    const tests = summary?.[group]?.tests;
    if (!tests || typeof tests !== 'object' || Array.isArray(tests) || Object.values(tests).some((s) => !['ok', 'not ok', 'skip'].includes(s)))
      throw new Error(`Summary ${group} không hợp lệ`);
  }
}
export function diffSummaries(current, previous = null) {
  checkTests(current);
  if (previous) checkTests(previous);
  const newFailures = [], recovered = [];
  for (const group of ['client', 'server']) {
    const before = previous?.[group]?.tests || {};
    for (const [name, status] of Object.entries(current[group].tests)) {
      const old = Object.hasOwn(before, name) ? before[name] : null;
      if (status === 'not ok' && old !== 'not ok') newFailures.push({ group, name, previous: old });
      if (status === 'ok' && old === 'not ok') recovered.push({ group, name });
    }
  }
  newFailures.sort((a, b) => `${a.group}:${a.name}`.localeCompare(`${b.group}:${b.name}`));
  return { new_fail: newFailures.length, new_failures: newFailures, recovered };
}
export function previousNight(root, date) {
  if (!fs.existsSync(root)) return null;
  const dates = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() && validDate(e.name) && e.name < date).map((e) => e.name).sort().reverse();
  for (const d of dates) {
    const file = path.join(root, d, 'summary.json');
    if (!fs.existsSync(file)) continue;
    const summary = json(file);
    // Một lượt bị cắt không được làm baseline mất các test chưa kịp chạy.
    if (summary.complete !== true) continue;
    checkTests(summary);
    return summary;
  }
  return null;
}
export function gateLines(summary) {
  const lines = [`NIGHTLY ${summary.date} noibo=${summary.noibo} client ${summary.client.counts.pass}/${summary.client.counts.total} server ${summary.server.counts.pass}/${summary.server.counts.total} new_fail=${summary.diff.new_fail}`];
  if (summary.diff.new_fail > 0) lines.push(`STALL nightly ${summary.diff.new_fail} new failures: ${summary.diff.new_failures.slice(0, 5).map((t) => `${t.group}: ${clean(t.name)}`).join('; ')}`);
  return lines;
}
export function sshArgs(config = VPS2) {
  return ['-T', '-p', String(config.port), '-i', config.key, '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
    '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=3', config.host];
}
export function remoteScript(tag, timeoutMin = 150) {
  if (!/^nightly-\d{4}-\d{2}-\d{2}-[a-f0-9]{12}$/.test(tag)) throw new Error('Tag nightly không hợp lệ');
  if (!(timeoutMin > 1 && timeoutMin <= 720)) throw new Error('--timeout-min > 1..720');
  return [
    'set -eu',
    'export HP_WORK=/srv/hp/work HP_APINEW=/srv/hp/apinew HP_DISK=/srv/hp',
    'export NODE_OPTIONS=--import=file:///srv/hp/tools/pin.mjs',
    'mkdir -p /srv/hp/work/nightly',
    `task=${quote(`/srv/hp/work/nightly/${tag}.md`)}`,
    'trap \'rm -f -- "$task"\' EXIT',
    `printf '%s\\n' 'Nightly integration suite: test only, no model calls.' > "$task"`,
    `node /srv/hp/tools/box_codex.mjs --repo /srv/hp/repo --base noibo --task-file "$task" --tag ${quote(tag)} --dry-suite --deps both --timeout-min ${quote(timeoutMin)} --exclude audit --cpus 4 --memory 6g`,
    '',
  ].join('\n');
}

// stdout ghi dần xuống đĩa (nhất là evidence.tar.gz), có trần; không chờ đồng bộ 150 phút.
export function runCommand(command, args, { input = '', stdoutFile, stderrFile, capBytes = 8 << 20, timeoutMs = 180000 } = {}) {
  return new Promise((resolve, reject) => {
    const out = fs.openSync(stdoutFile, 'wx');
    let err;
    try { err = fs.openSync(stderrFile, 'wx'); } catch (error) { fs.closeSync(out); throw error; }
    let bytes = 0, errors = 0, failure, killTimer;
    const child = spawn(command, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const stop = (why) => {
      failure ||= new Error(why); child.kill();
      killTimer ||= setTimeout(() => { child.kill('SIGKILL'); child.stdout.destroy(); child.stderr.destroy(); }, 5000);
    };
    const timer = setTimeout(() => stop(`${command}: quá thời gian`), timeoutMs);
    child.stdout.on('data', (data) => { bytes += data.length; if (bytes > capBytes) stop(`${command}: stdout vượt trần`); else fs.writeSync(out, data); });
    child.stderr.on('data', (data) => { errors += data.length; if (errors > 8 << 20) stop(`${command}: stderr vượt trần`); else fs.writeSync(err, data); });
    child.on('error', (e) => { failure = e; });
    child.stdin.on('error', (e) => { if (e.code !== 'EPIPE') stop(e.message); });
    child.on('close', (status, signal) => {
      clearTimeout(timer); clearTimeout(killTimer); fs.closeSync(out); fs.closeSync(err);
      failure ? reject(failure) : resolve({ status, signal, bytes });
    });
    child.stdin.end(input);
  });
}

async function verifyEvidence(file, expected) {
  if (!Number.isSafeInteger(expected.bytes) || expected.bytes <= 0 || expected.bytes > 300 << 20 || !/^[a-f0-9]{64}$/.test(expected.sha256 || ''))
    throw new Error('Metadata evidence không hợp lệ');
  if (fs.statSync(file).size !== expected.bytes) throw new Error('Cỡ evidence kéo từ VPS2 không khớp');
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  if (hash.digest('hex') !== expected.sha256) throw new Error('SHA256 evidence kéo từ VPS2 không khớp');
}

function appendGateOnce(file, summary) {
  const prefix = `NIGHTLY ${summary.date} `;
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').split('\n').some((line) => line.startsWith(prefix))) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Một append chứa cả NIGHTLY và STALL, không chia đôi khi có nhiều bộ ghi log.
  fs.appendFileSync(file, gateLines(summary).join('\n') + '\n');
}
function acquireLock(file) {
  try { fs.writeFileSync(file, String(process.pid), { flag: 'wx' }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const pid = Number(fs.readFileSync(file, 'utf8'));
    if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error('Khoá nightly hỏng, cần kiểm tra tệp .lock');
    let alive = true;
    try { process.kill(pid, 0); } catch (e) { if (e.code === 'ESRCH') alive = false; }
    if (alive) throw new Error(`Nightly đang chạy (PID ${pid})`);
    fs.unlinkSync(file); fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
  }
}

export async function runNightly({ date = nightlyDate(), work = DEFAULT_WORK, ssh = VPS2, timeoutMin = 150 } = {}, execute = runCommand) {
  if (!validDate(date)) throw new Error('--date cần ngày YYYY-MM-DD hợp lệ');
  if (!(timeoutMin > 1 && timeoutMin <= 720)) throw new Error('--timeout-min > 1..720');
  const root = path.join(work, 'nightly'), dir = path.join(root, date), gate = path.join(work, 'phaseD', 'final_gate.log');
  fs.mkdirSync(dir, { recursive: true });
  const lock = path.join(root, '.nightly.lock');
  acquireLock(lock);
  let attempt;
  try {
    const final = path.join(dir, 'summary.json');
    if (fs.existsSync(final)) { const saved = json(final); appendGateOnce(gate, saved); return saved; }
    attempt = fs.mkdtempSync(path.join(dir, 'run-'));
    const tag = `nightly-${date}-${crypto.randomBytes(6).toString('hex')}`;
    const remoteFile = path.join(attempt, 'box.json');
    // Hai cache deps có thể cần 15 phút/phần, pull ảnh nền tới 10 phút, host box có 10 phút dự phòng xuất.
    const launched = await execute('ssh', [...sshArgs(ssh), 'bash', '-se'], { input: remoteScript(tag, timeoutMin), stdoutFile: remoteFile,
      stderrFile: path.join(attempt, 'box.stderr'), timeoutMs: (timeoutMin * 60 + 3600) * 1000 });
    if (![0, 1].includes(launched.status)) throw new Error(`SSH/box thoát ${launched.status}; xem box.stderr`);
    const box = json(remoteFile);
    if (box.tag !== tag || !/^[a-f0-9]{40}$/.test(box.base || '') || !/^\/srv\/hp\/work\/box\/[A-Za-z0-9][A-Za-z0-9._-]{0,159}\/out$/.test(box.out || '') || box.out.includes('..'))
      throw new Error('Đường dẫn/base/tag kết quả VPS2 không hợp lệ');
    if (box.reject || box.killed || !box.dry_suite?.no_patch || !box.evidence || box.evidence.reject || box.key_leaks?.length)
      throw new Error('Box thiếu evidence hoặc lỗi hạ tầng/nhập; xem box.json');
    const archive = path.join(attempt, 'evidence.tar.gz');
    const copied = await execute('ssh', [...sshArgs(ssh), `cat -- ${quote(`${box.out}/evidence.tar.gz`)}`], { stdoutFile: archive,
      stderrFile: path.join(attempt, 'copy.stderr'), capBytes: 300 << 20, timeoutMs: 600000 });
    if (copied.status !== 0) throw new Error('Không kéo được evidence từ VPS2');
    await verifyEvidence(archive, box.evidence);
    const openedDir = path.join(attempt, 'opened');
    const opened = await execute(process.execPath, [path.join(HERE, 'box_codex.mjs'), '--open-evidence', archive, '--out', openedDir], {
      stdoutFile: path.join(attempt, 'open.json'), stderrFile: path.join(attempt, 'open.stderr'), timeoutMs: 600000 });
    if (opened.status !== 0 || json(path.join(attempt, 'open.json')).ok !== true) throw new Error('Bộ mở evidence từ chối bản nén');
    const suiteDir = path.join(openedDir, 'evidence', 'suite'), raw = json(path.join(suiteDir, 'summary.json'));
    checkTests(raw);
    const groups = {};
    for (const group of ['client', 'server']) {
      const exit = raw[group].exit;
      if (!Number.isInteger(exit) || exit < 0 || exit > 255) throw new Error(`Mã thoát ${group} không hợp lệ`);
      // Tự tính lại từ TAP đã mở an toàn, không tin tổng số do hộp cung cấp.
      groups[group] = groupSummary(fs.readFileSync(path.join(suiteDir, `${group}.tap`), 'utf8'), exit);
      const entries = (tests) => Object.entries(tests).sort(([a], [b]) => a.localeCompare(b));
      if (JSON.stringify(entries(groups[group].tests)) !== JSON.stringify(entries(raw[group].tests))) throw new Error(`TAP/summary ${group} không khớp`);
    }
    const previous = previousNight(root, date);
    const summary = { version: 1, date, noibo: box.base, at: new Date().toISOString(), previous: previous?.date ?? null,
      complete: groups.client.complete && groups.server.complete, ...groups, diff: diffSummaries(groups, previous),
      evidence: path.relative(dir, suiteDir).replaceAll('\\', '/'), vps2: { tag, out: box.out, ok: box.ok } };
    const pending = path.join(dir, 'summary.json.tmp');
    writeJson(pending, summary); fs.renameSync(pending, final);
    appendGateOnce(gate, summary);
    return summary;
  } catch (error) {
    if (attempt) writeJson(path.join(attempt, 'error.json'), { at: new Date().toISOString(), error: clean(error.message) });
    fs.mkdirSync(path.dirname(gate), { recursive: true });
    fs.appendFileSync(gate, `STALL nightly runner ${date}: ${clean(error.message)}\n`);
    throw error;
  } finally { fs.unlinkSync(lock); }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('node tools/ai/nightly_suite.mjs [--date YYYY-MM-DD] [--timeout-min 150] [--work-dir <hp-world-work>]\nVPS2 160.22.106.84:6032, BatchMode SSH; không đăng nhập tương tác. Mã thoát 0: không lỗi mới, 1: lỗi mới, 2: runner/lượt chưa đầy đủ.'); return;
  }
  const opts = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = { '--date': 'date', '--work-dir': 'work', '--timeout-min': 'timeoutMin' }[args[i]];
    if (!key || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Tham số lạ/thiếu: ${args[i]}`);
    opts[key] = key === 'timeoutMin' ? Number(args[i + 1]) : args[i + 1];
  }
  const summary = await runNightly(opts);
  console.log(gateLines(summary).join('\n'));
  console.log(`Summary: ${path.join(opts.work || DEFAULT_WORK, 'nightly', summary.date, 'summary.json')}`);
  process.exitCode = !summary.complete ? 2 : summary.diff.new_fail > 0 ? 1 : 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((error) => { console.error(`nightly_suite: ${clean(error.message)}`); process.exitCode = 2; });
