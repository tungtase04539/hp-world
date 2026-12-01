import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';

// Every subprocess has a deadline. On POSIX it owns a process group, including
// grandchildren that keep stdout open after their parent exits.
export function run(command, args = [], options = {}) {
  const { timeoutMs = 60000, input, outputFile, maxBytes = 32 * 1024 * 1024,
    cwd, env = process.env, inherit = false, signal, onSpawn } = options;
  if (!(timeoutMs > 0 && Number.isFinite(timeoutMs))) throw new Error('A finite subprocess timeout is required');
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, detached: process.platform !== 'win32',
      windowsHide: true, stdio: inherit ? 'inherit' : ['pipe', 'pipe', 'pipe'] });
    child.once('spawn',()=>onSpawn?.(child.pid));
    let stdout = [], stderr = [], bytes = 0, timedOut = false, aborted = false, overflow = false;
    let killTimer, drainTimer, settled = false;
    const fd = outputFile ? fs.openSync(outputFile, 'w', 0o600) : null;
    const stop = () => {
      if (!child.pid) return;
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { timeout: 10000, windowsHide: true, stdio: 'ignore' });
      } else {
        try { process.kill(-child.pid, 'SIGTERM'); } catch {}
        killTimer ??= setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} }, 2000);
      }
    };
    const abort = () => { aborted = true; stop(); };
    const timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    if (!inherit) {
      child.stdin.on('error', () => {});
      if (input?.pipe) input.pipe(child.stdin); else child.stdin.end(input);
      child.stdout.on('data', d => {
        bytes += d.length;
        if (bytes > maxBytes) { overflow = true; stop(); return; }
        if (fd !== null) fs.writeSync(fd, d); else stdout.push(d);
      });
      child.stderr.on('data', d => {
        bytes += d.length;
        if (bytes > maxBytes) { overflow = true; stop(); return; }
        stderr.push(d);
      });
    }
    function finish(code, error) {
      if (settled) return;
      settled = true; clearTimeout(timer); clearTimeout(killTimer); clearTimeout(drainTimer);
      signal?.removeEventListener('abort', abort);
      if (fd !== null) fs.closeSync(fd);
      if (error) { reject(error); return; }
      resolve({ code: code ?? 1, stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr), timedOut, aborted, overflow });
    }
    child.once('error', e => finish(1, e));
    child.once('exit', code => {
      // Kill background descendants too, before a caller can release a GPU lease.
      if(process.platform!=='win32') { try { process.kill(-child.pid,'SIGKILL'); } catch {} }
      drainTimer = setTimeout(() => {
        if (process.platform !== 'win32') { try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
        child.stdout?.destroy(); child.stderr?.destroy(); finish(code);
      }, 3000);
    });
    child.once('close', code => finish(code));
  });
}

export async function checked(command, args = [], options = {}) {
  const result = await run(command, args, options);
  if (result.code !== 0 || result.timedOut || result.aborted || result.overflow)
    throw new Error(`${command} failed (exit=${result.code}, timeout=${result.timedOut}, aborted=${result.aborted}, outputLimit=${result.overflow}): ${result.stderr.toString().slice(-1200)}`);
  return result.stdout.toString('utf8').trim();
}

export const shellQuote = value => "'" + String(value).replaceAll("'", "'\\''") + "'";
