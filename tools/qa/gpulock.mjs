// tools/qa/gpulock.mjs — KHOÁ GPU TOÀN MÁY cho Chrome headless chạy WebGL trên GPU thật.
// BÀI HỌC 2026-10-04: 8 agent song song cùng mở Chrome headless (ANGLE d3d11) dựng cảnh 5-10 M tam giác trên
// Radeon 890M → máy BSOD 0x133 DPC_WATCHDOG_VIOLATION 3 lần (driver đồ hoạ treo). Quy tắc:
//   - Chụp ảnh kiểm tra (nhìn) → SwiftShader (CPU, không đụng driver GPU): mặc định của tools/qa/shoot.mjs.
//   - GPU thật → PHẢI giữ khoá này: tối đa 2 Chrome/GPU; HPW_GPU_SLOTS=1..2, TDR override=1.
// Dùng làm module: const rel = await acquireGpu('wp2 perf'); try { ... } finally { rel(); }
// Dùng CLI:        node tools/qa/gpulock.mjs run -- node my_probe.mjs --gpu ...
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const LOCK = path.join(os.tmpdir(), 'hpworld_gpu.lock');
// HAI GPU (2026-10-19, chủ dự án: "máy có 2 GPU, tận dụng cả 2"): Radeon 890M (iGPU, mặc định) + RTX 4060 Laptop (dGPU).
// Mỗi GPU có 2 khe: khoá cũ là khe 1, thêm thư mục .lock.2 cho khe 2. Chọn GPU bằng env HPW_GPU=igpu|dgpu
// (hoặc `gpulock.mjs run --gpu dgpu -- …`); Chrome phải được mở với gpuChromeArgs() — `--force_high_performance_gpu` chọn
// RTX 4060 (đo: WebGL renderer 'NVIDIA GeForce RTX 4060 Laptop GPU'), `--force_low_power_gpu` giữ Radeon 890M;
// cờ đánh dấu `--hpw-slot=` cho tools/qa/gpu_watchdog.ps1 đếm Chrome theo từng GPU.
export const GPU_SLOT = () => (String(process.env.HPW_GPU || '').toLowerCase() === 'dgpu' ? 'dgpu' : 'igpu');
const LOCK_DGPU = path.join(os.tmpdir(), 'hpworld_gpu_dgpu.lock');
const lockFor = (slot) => (slot === 'dgpu' ? LOCK_DGPU : LOCK);
const envFor = (slot) => (slot === 'dgpu' ? 'HPWORLD_GPU_LOCK_DGPU' : 'HPWORLD_GPU_LOCK');
const tokenEnvFor = slot => `${envFor(slot)}_TOKEN`;
const dirEnvFor = slot => `${envFor(slot)}_DIR`;
export const GPU_SLOTS_OVERRIDE = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'hpworld', 'gpu_slots_override');
export function gpuSlots() {
  try { if (fs.readFileSync(GPU_SLOTS_OVERRIDE, 'utf8').trim() === '1') return 1; } catch {}
  return process.env.HPW_GPU_SLOTS === undefined || process.env.HPW_GPU_SLOTS === '2' ? 2 : 1;
}
const slotDir = (gpu, n) => lockFor(gpu) + (n === 1 ? '' : `.${n}`);
export function gpuChromeArgs(slot = GPU_SLOT()) {
  return slot === 'dgpu' ? ['--force_high_performance_gpu', '--hpw-slot=dgpu'] : ['--force_low_power_gpu', '--hpw-slot=igpu'];
}
const STALE_MS = 20 * 60 * 1000;     // khoá không có nhịp tim quá 20 phút (chủ treo/chết) thì cướp
const BEAT_MS = 60 * 1000;           // chủ khoá chạm mtime thư mục khoá mỗi phút (nhịp tim)
// BÀI HỌC 2026-10-14: bản cũ cướp theo TUỔI khoá (> 20 phút) kể cả khi chủ còn sống → lượt chụp 480 ảnh (~60 phút) bị
// cướp giữa chừng → 2 Chrome GPU song song (đúng kịch bản BSOD). Nay: chủ còn sống + còn nhịp tim thì KHÔNG bao giờ cướp.

const alive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } };
const generation = () => randomBytes(24).toString('hex');
const LIVE_STALE_MS = 3 * 60 * 60 * 1000;

// Directory identity also covers old/malformed owner records. A missing token
// must never turn an observation of one directory into authority over another.
function identity(dir) {
  try {
    const before = fs.lstatSync(dir, { bigint: true });
    if (!before.isDirectory()) return null;
    let text = null;
    try { text = fs.readFileSync(path.join(dir, 'owner.txt'), 'utf8'); } catch {}
    const after = fs.lstatSync(dir, { bigint: true });
    const key = st => `${st.dev}:${st.ino}:${st.birthtimeNs}`;
    if (key(before) !== key(after)) return null;
    const pid = Number(/(?:^|\s)pid=(\d+)(?=\s|$)/.exec(text || '')?.[1] || 0);
    return { key: key(after), text, pid: Number.isSafeInteger(pid) && pid > 0 ? pid : 0,
      token: /(?:^|\s)token=(\S+)/.exec(text || '')?.[1], mtimeMs: Number(after.mtimeNs) / 1e6 };
  } catch { return null; }
}
const same = (a, b) => !!a && !!b && a.key === b.key && a.text === b.text;
const parentsMatch = parents => parents.every(p => same(p.owner, identity(p.dir)) && alive(p.owner.pid));
const reapable = owner => owner.pid && !alive(owner.pid) || Date.now() - owner.mtimeMs > (owner.pid ? LIVE_STALE_MS : STALE_MS);

// Only unique, never-reused claim/retirement paths may be recursively removed.
// In particular this helper never rm's the reusable GPU/child pathname.
function removeUnique(dir, parent, pattern) {
  const absolute = path.resolve(dir);
  if (path.dirname(absolute) !== path.resolve(parent) || !pattern.test(path.basename(absolute))) throw new Error('gpulock: invalid cleanup target');
  try { fs.rmSync(absolute, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); return true; }
  catch { return false; } // transient EBUSY/EPERM: leave it; the gate ages it out
}

// A short filesystem bakery gate serializes *synchronous* ownership transitions
// for both slots of one GPU. Each participant first announces "choosing", then
// publishes an atomic ticket directory; lower (ticket, name) goes first. Unlike
// a reusable mutex file, dead participants have unique names and cannot suffer
// an ABA unlink race. An unparseable participant fails closed. This is metadata
// for this lease helper, not another GPU allocation policy/manager.
const inTransition = new Set();
const BUSY = Symbol('transition busy');
const claimPattern = /^\d+-[a-f0-9]{48}$/;
// A transition takes milliseconds; an older gate entry is stale (hung waiter,
// reused PID, unparseable name) and must not wedge the GPU forever.
const GATE_STALE_MS = 30000;
function transition(slot, action, waitMs = 0) {
  if (inTransition.has(slot)) return action();
  const gate = `${lockFor(slot)}.transitions`;
  fs.mkdirSync(gate, { recursive: true });
  const name = `${process.pid}-${generation()}`, mine = path.join(gate, name);
  fs.mkdirSync(mine);
  const participants = () => {
    const entries = [];
    for (const name of fs.readdirSync(gate)) {
      const dir = path.join(gate, name);
      let age;
      try { age = Date.now() - fs.statSync(dir).mtimeMs; } catch { continue; }
      if (age > GATE_STALE_MS && dir !== mine) {
        if (claimPattern.test(name)) removeUnique(dir, gate, claimPattern);
        else try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch {}
        continue;
      }
      if (!claimPattern.test(name)) { entries.push({ name, ticket: null }); continue; }
      const pid = Number(name.split('-')[0]);
      if (!alive(pid)) { removeUnique(dir, gate, claimPattern); continue; }
      try {
        const ticket = fs.readdirSync(dir).find(n => /^ticket-\d+$/.test(n));
        entries.push({ name, ticket: ticket ? BigInt(ticket.slice(7)) : null });
      } catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
    return entries;
  };
  try {
    const ticket = participants().reduce((max, p) => p.ticket !== null && p.ticket > max ? p.ticket : max, 0n) + 1n;
    fs.mkdirSync(path.join(mine, `ticket-${ticket}`));
    const deadline = Date.now() + waitMs;
    for (;;) {
      const blocked = participants().some(p => p.name !== name &&
        (p.ticket === null || p.ticket < ticket || p.ticket === ticket && p.name < name));
      if (!blocked) {
        inTransition.add(slot);
        try { return action(); } finally { inTransition.delete(slot); }
      }
      if (Date.now() >= deadline) return BUSY;
      // Release/exit must stay synchronous. Acquisition and heartbeat use a
      // nonblocking attempt; release allows a bounded wait for a short transition.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  } finally { removeUnique(mine, gate, claimPattern); }
}

// First validate under the gate, then atomically retire to a unique path and
// validate again *there*, including the reap decision. Cleanup can only target
// that claimed generation. A delayed observation/mismatched claim is restored.
function retire(dir, observed, allowed = () => true, parents = []) {
  const current = identity(dir);
  if (!parentsMatch(parents) || !same(observed, current) || !allowed(current)) return false;
  const retired = `${dir}.retired.${generation()}`;
  try { fs.renameSync(dir, retired); } catch { return false; }
  const claimed = identity(retired);
  if (!same(observed, claimed) || !parentsMatch(parents) || !allowed(claimed)) {
    try { if (!fs.existsSync(dir)) fs.renameSync(retired, dir); } catch {}
    return false;
  }
  removeUnique(retired, path.dirname(dir), /\.retired\.[a-f0-9]{48}$/);
  return true;
}

function lease(dir, owner, slot, parents) {
  let released = false;
  const beat = setInterval(() => {
    try { transition(slot, () => {
      if (parentsMatch(parents) && same(owner, identity(dir))) {
        const now = new Date(); fs.utimesSync(dir, now, now);
      }
    }); } catch {}
  }, BEAT_MS);
  beat.unref();
  function onExit() { release(); }
  function onSigint() { release(); process.exit(130); }
  function onSigterm() { release(); process.exit(130); }
  function release() {
    if (released) return;
    released = true;
    clearInterval(beat);
    process.removeListener('exit', onExit);
    process.removeListener('SIGINT', onSigint);
    process.removeListener('SIGTERM', onSigterm);
    try { transition(slot, () => retire(dir, owner, undefined, parents), 5000); } catch {}
  }
  process.on('exit', onExit);
  process.on('SIGINT', onSigint);
  process.on('SIGTERM', onSigterm);
  release.lockDir = dir;
  release.generation = owner.token;
  return release;
}

// Lấy khoá thư mục `dir` (mkdir nguyên tử trên NTFS). Chủ khoá đã chết → cướp ngay; khoá cũ quá 20 phút → cướp.
// Optional short polling for a queued QA job; never changes ownership or stale/live guards.
export function gpuWaitPollMs(value=process.env.HPW_GPU_WAIT_POLL_MS) {
  const n=Number(value);return value && Number.isFinite(n)?Math.max(250,Math.min(5000,n)):3000;
}
function acquireDir(dir, who, slot, parents = []) {
  if (!parentsMatch(parents)) return null;
  const observed = identity(dir);
  if (observed && (!reapable(observed) || !retire(dir, observed, reapable, parents))) return null;
  try { fs.mkdirSync(dir); }
  catch (e) {
    if (e.code === 'EEXIST' || e.code === 'ENOENT' && path.basename(dir) === 'child') return null;
    throw e;
  }
  const token = generation();
  // Keep pid= readable by existing callers/watchdogs. The generated fields go
  // first so a free-form diagnostic label cannot impersonate an owner record.
  try {
    fs.writeFileSync(path.join(dir, 'owner.txt'), `pid=${process.pid} token=${token} at=${new Date().toISOString()} ${who}`, { flag: 'wx' });
  } catch (e) {
    // A vanished parent or an already-published replacement record gives this
    // attempt no authority over that path (and must not overwrite its owner).
    if (e.code === 'EEXIST' || e.code === 'ENOENT' && path.basename(dir) === 'child') return null;
    throw e;
  }
  const owner = identity(dir);
  if (!owner || owner.pid !== process.pid || owner.token !== token || !parentsMatch(parents)) return null;
  return lease(dir, owner, slot, parents);
}

// MÁY CHỦ GAME ĐANG PHỤC VỤ NGƯỜI CHƠI (chủ dự án 14/10/2026: "đảm bảo an toàn 100% cho máy tôi"): script
// server/ops/mo-may-chu.ps1 ghi tệp đánh dấu này và chạm mtime mỗi phút; khi nó còn tươi (< 10 phút) MỌI việc GPU (chụp,
// đo perf, Chrome 3D) phải CHỜ — màn xanh giữa buổi chơi thử = sập máy chủ. tat-may-chu.ps1 xoá tệp. Bỏ qua (chỉ khi chủ
// dự án đồng ý): HPWORLD_ALLOW_GPU_WHILE_LIVE=1. Chạy thử server trong lúc phát triển KHÔNG ghi tệp này (chế độ test).
export const SERVER_LIVE = path.join(os.tmpdir(), 'hpworld_server_live.txt');
const LIVE_FRESH_MS = 10 * 60 * 1000;
const serverLive = () => { try { return Date.now() - fs.statSync(SERVER_LIVE).mtimeMs < LIVE_FRESH_MS; } catch { return false; } };
async function waitServerIdle(who, timeoutMs) {
  if (process.env.HPWORLD_ALLOW_GPU_WHILE_LIVE === '1' || !serverLive()) return;
  console.error(`gpulock: máy chủ game đang chạy (${SERVER_LIVE}) — ${who} chờ tới khi tắt máy chủ`);
  const t0 = Date.now();
  while (serverLive()) {
    if (Date.now() - t0 > timeoutMs) throw new Error('gpulock: máy chủ game vẫn chạy — không mở GPU');
    await new Promise((r) => setTimeout(r, 15000));
  }
}

function inheritedOwner(slot) {
  const pid = Number(process.env[envFor(slot)] || 0);
  if (!pid || !alive(pid)) return null;
  const supplied = process.env[tokenEnvFor(slot)];
  const suppliedDir = process.env[dirEnvFor(slot)];
  for (let n = 1; n <= 2; n++) {
    const base = slotDir(slot, n);
    const dir = supplied !== undefined && suppliedDir ? path.resolve(suppliedDir) : base;
    const relative = path.relative(base, dir);
    if (relative && relative.split(path.sep).some(part => part !== 'child')) continue;
    const dirs = [base];
    for (const part of relative ? relative.split(path.sep) : []) dirs.push(path.join(dirs.at(-1), part));
    const parents = dirs.map(dir => ({ dir, owner: identity(dir) }));
    const owner = parents.at(-1).owner;
    if (!owner || owner.pid !== pid || !parentsMatch(parents)) continue;
    // A present (even empty) stale token never falls back to PID-only. Entirely
    // absent metadata retains the legacy live-PID protocol. Legacy callers
    // cannot authenticate generations, PID reuse or same-PID replacement.
    if (supplied !== undefined && (!supplied || supplied !== owner.token)) continue;
    return { dir, n, parents };
  }
  return null;
}

export async function acquireGpu(who = 'unknown', timeoutMs = 3 * 60 * 60 * 1000, slot = GPU_SLOT()) {
  const t0 = Date.now();
  let inherited; // Capture once; a waiting child never switches to a replacement parent.
  for (;;) {
    await waitServerIdle(who, Math.max(0, timeoutMs - (Date.now() - t0)));
    let rel;
    try { rel = transition(slot, () => {
      if (inherited === undefined) inherited = inheritedOwner(slot);
      if (inherited && !parentsMatch(inherited.parents)) inherited = null;
      if (inherited) {
        // Existing slot-2 wrappers remain serialized after a safety downgrade,
        // but may continue their batch only after slot 1 drains.
        if (inherited.n === 2 && gpuSlots() === 1 && alive(identity(slotDir(slot, 1))?.pid)) return null;
        return acquireDir(path.join(inherited.dir, 'child'), who, slot, inherited.parents);
      }
      for (let n = 1; n <= gpuSlots(); n++) {
        // With one slot, drain an existing slot-2 owner before admitting slot 1.
        if (gpuSlots() === 1 && alive(identity(slotDir(slot, 2))?.pid)) break;
        const next = acquireDir(slotDir(slot, n), who, slot);
        if (next) {
          if (n > gpuSlots()) { next(); break; }
          return next;
        }
      }
      return null;
    }); } catch (e) { // transient gate trouble is retried until the timeout
      if (!['EBUSY', 'EPERM', 'ENOTEMPTY', 'ENOENT'].includes(e?.code)) throw e;
      rel = BUSY;
    }
    if (rel && rel !== BUSY) return rel;
    if (Date.now() - t0 > timeoutMs) throw new Error('gpulock: hết thời gian chờ khoá GPU');
    await new Promise(r => setTimeout(r, gpuWaitPollMs() + Math.random() * (process.env.HPW_GPU_WAIT_POLL_MS ? 100 : 2000)));
  }
}

// CLI: node tools/qa/gpulock.mjs run -- <cmd> [args...]
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--');
  if (process.argv[2] !== 'run' || i < 0) { console.error('usage: node tools/qa/gpulock.mjs run [--gpu igpu|dgpu] -- <cmd> [args]'); process.exit(2); }
  const gi = process.argv.indexOf('--gpu');
  if (gi > 0 && gi < i) process.env.HPW_GPU = process.argv[gi + 1];
  const slot = GPU_SLOT();
  const [cmd, ...args] = process.argv.slice(i + 1);
  const rel = await acquireGpu(`cli[${slot}] ${cmd} ${args.join(' ').slice(0, 80)}`, undefined, slot);
  // spawn BẤT ĐỒNG BỘ (không spawnSync): vòng sự kiện phải chạy để nhịp tim giữ khoá trong lúc lệnh con chạy lâu
  // Native executables need spawn's argument quoting (node.exe may live under
  // Program Files). Retain the Windows shell for command/batch-file callers.
  const useShell = process.platform === 'win32' && !/^(?:node(?:\.exe)?|.*\.exe)$/i.test(cmd);
  const child = spawn(cmd, args, { cwd: process.cwd(), stdio: 'inherit', shell: useShell, env: {
    ...process.env, HPW_GPU: slot, [envFor(slot)]: String(process.pid),
    [tokenEnvFor(slot)]: rel.generation, [dirEnvFor(slot)]: rel.lockDir,
  } });
  const code = await new Promise((res) => { child.on('exit', (c) => res(c ?? 1)); child.on('error', () => res(1)); });
  rel();
  process.exit(code);
}
