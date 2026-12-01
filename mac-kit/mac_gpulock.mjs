import { HPW_MAC_LOCK_ROOT, HPW_MAC_GPU_SLOTS } from '../phaseD/env.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { alive } from './protocol.mjs';
import { run } from './process.mjs';

// macOS TMPDIR changes between GUI/SSH sessions: never put a machine lock there.
const root = () => path.resolve(process.env.HPW_MAC_LOCK_ROOT || HPW_MAC_LOCK_ROOT);
export const GPU_SLOT = () => 'apple';
export const gpuSlots = () => 1;
export const gpuChromeArgs = () => ['--use-angle=metal', '--enable-gpu'];
export const GPU_SLOTS_OVERRIDE = path.join(root(), 'gpu_slots_override');
export const SERVER_LIVE = path.join(root(), 'hpworld_server_live.txt');
export const gpuWaitPollMs = () => 250;
const readOwner = dir => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'owner.json'), 'utf8')); } catch { return null; } };
const sameOwner = (a,b) => a && b && a.pid === b.pid && a.token === b.token;
const leaseAlive = owner => owner && (alive(owner.pid) || (owner.pids||[]).some(alive));
const descendantsAlive = dir => {
  let child=path.join(dir,'child');
  for(let depth=0;depth<32&&fs.existsSync(child);depth++,child=path.join(child,'child'))if(leaseAlive(readOwner(child)))return true;
  return false;
};

async function take(dir, who, deadline) {
  for (;;) {
    try {
      fs.mkdirSync(dir);
      const lease = { dir, pid: process.pid, token: crypto.randomUUID(), who, at: new Date().toISOString() };
      fs.writeFileSync(path.join(dir, 'owner.json'), JSON.stringify(lease), { mode: 0o600 });
      let released = false;
      const beat = setInterval(() => { try { const t = new Date(); fs.utimesSync(dir, t, t); } catch {} }, 10000);
      beat.unref();
      const release = () => {
        if (released) return;
        // Retain the lease after an abnormal exit if a tracked child is alive.
        if((lease.pids||[]).some(alive)||descendantsAlive(dir))return;
        released = true; clearInterval(beat);
        if (sameOwner(readOwner(dir), lease)) fs.rmSync(dir, { recursive: true, force: true });
        process.removeListener('exit', release);
      };
      release.lease = lease; release.lockDir = dir; process.once('exit', release);
      release.track = pid => {lease.pids??=[];lease.pids.push(pid);fs.writeFileSync(path.join(dir,'owner.json'),JSON.stringify(lease),{mode:0o600});};
      return release;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const owner = readOwner(dir);
      // A live process NEVER loses its lease because of age or a busy event loop.
      // Serialize reclaimers, then re-read the token before removing a dead owner.
      if (owner && !leaseAlive(owner) && !descendantsAlive(dir)) {
        const reaper = `${dir}.reap`;
        try {
          fs.mkdirSync(reaper);
          try { const current=readOwner(dir);if (sameOwner(current, owner) && !leaseAlive(current) && !descendantsAlive(dir)) fs.rmSync(dir, { recursive: true, force: true }); }
          finally { fs.rmdirSync(reaper); }
          continue;
        } catch (re) { if (!['EEXIST','ENOENT'].includes(re.code)) throw re; }
      }
      // An interrupted mkdir/owner write is diagnosed, never stolen on a timer.
      if (Date.now() >= deadline) throw new Error(`GPU lock timeout: ${dir}; inspect owner.json before manual recovery`);
      await new Promise(r => setTimeout(r, gpuWaitPollMs()));
    }
  }
}
export async function acquireGpu(who = 'unknown', timeoutMs = 180000, _slot) {
  const deadline = Date.now() + timeoutMs;
  fs.mkdirSync(root(), { recursive: true, mode: 0o700 });
  const base = path.join(root(), 'apple-gpu.lock');
  // 10/11 (chủ dự án: "Mac có GPU 40+ lõi, tận dụng"): M5 Ultra 64 lõi GPU ⇒ HPW_MAC_GPU_SLOTS suất (mặc định 3): apple-gpu.lock, -2, -3.
  // The pool is a Mac runtime policy.  Keep the three-slot default on Darwin,
  // while Linux/Windows fixture runs use one logical lock unless they opt into
  // a pool explicitly through HPW_MAC_GPU_SLOTS.
  const SLOTS = Number(process.env.HPW_MAC_GPU_SLOTS || (process.platform === 'darwin' ? HPW_MAC_GPU_SLOTS : '1'));
  if (!Number.isSafeInteger(SLOTS) || SLOTS < 1 || SLOTS > 3) throw new Error('HPW_MAC_GPU_SLOTS must be 1..3');
  const slotDirs = Array.from({ length: SLOTS }, (_, i) => i === 0 ? base : `${base}-${i + 1}`);
  let dir = null, parent;
  try { parent = JSON.parse(process.env.HPW_MAC_GPU_LEASE || 'null'); } catch {}
  const parentSlot = parent && slotDirs.find(s => parent.dir === s || parent.dir.startsWith(s + path.sep));
  if (parentSlot && path.relative(parentSlot, parent.dir).split(path.sep).every(s => !s || s === 'child') &&
      sameOwner(readOwner(parent.dir), parent) && alive(parent.pid)) dir = path.join(parent.dir, 'child');
  while (fs.existsSync(SERVER_LIVE) && process.env.HPWORLD_ALLOW_GPU_WHILE_LIVE !== '1') {
    if (Date.now() >= deadline) throw new Error('GPU blocked: game server live marker exists');
    await new Promise(r => setTimeout(r, 250));
  }
  if (dir) return take(dir, who, deadline);
  for (;;) {
    for (const s of slotDirs) {
      try { return await take(s, who, Math.min(deadline, Date.now() + 800)); }
      catch (e) { if (!/GPU lock timeout/.test(e.message)) throw e; }
    }
    if (Date.now() >= deadline) throw new Error(`GPU lock timeout: ${base} (${SLOTS} slots busy); inspect owner.json before manual recovery`);
    await new Promise(r => setTimeout(r, 1000));
  }
}
export const leaseEnv = release => ({ HPW_MAC_GPU_LEASE: JSON.stringify(release.lease), HPWORLD_GPU_LOCK: String(release.lease.pid), HPW_GPU: 'apple', HPW_GPU_SLOTS: '1' });
export async function runCli(argv = process.argv.slice(2)) {
  const sep = argv.indexOf('--');
  if (argv[0] !== 'run' || sep < 0 || !argv[sep+1]) throw new Error('Usage: mac_gpulock.mjs run [--timeout-sec 300] -- command args...');
  const i = argv.indexOf('--timeout-sec'), seconds = i < 0 ? 300 : Number(argv[i+1]);
  if (!(seconds > 0 && seconds <= 86400)) throw new Error('Invalid GPU command deadline');
  const release = await acquireGpu(argv[sep+1], Math.min(seconds * 1000, 180000));
  const controller = new AbortController(), abort = () => controller.abort();
  process.once('SIGTERM', abort); process.once('SIGINT', abort);
  try {
    const r = await run(argv[sep+1], argv.slice(sep+2), { inherit: true, env: { ...process.env, ...leaseEnv(release) }, timeoutMs: seconds*1000, signal: controller.signal, onSpawn:release.track });
    process.exitCode = r.timedOut ? 124 : r.aborted ? 130 : r.code;
  } finally { release(); process.removeListener('SIGTERM', abort); process.removeListener('SIGINT', abort); }
}
const entry = process.argv[1] && path.resolve(process.argv[1]);
if (entry === fileURLToPath(import.meta.url) || /[/\\]tools[/\\]qa[/\\]gpulock\.mjs$/.test(entry || ''))
  await runCli().catch(e => { console.error(e.message); process.exitCode = 1; });
