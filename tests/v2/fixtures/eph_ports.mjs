import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';

export async function listenEphemeral(server, host = '127.0.0.1') {
  await new Promise((resolve, reject) => {
    const failed = error => { server.off('listening', ready); reject(error); };
    const ready = () => { server.off('error', failed); resolve(); };
    server.once('error', failed);
    server.once('listening', ready);
    server.listen(0, host);
  });
  return server.address().port;
}

export function parseDevToolsActivePort(text) {
  if (typeof text !== 'string') return null;
  const [first, second] = text.split(/\r?\n/);
  if (!/^\d+$/.test(first) || !second?.startsWith('/devtools/browser/')) return null;
  const port = Number(first);
  return Number.isInteger(port) && port >= 1 && port <= 65535 ? { port, path: second } : null;
}

export async function waitDevToolsPort(dir, { timeoutMs = 45000, intervalMs = 200, alive = () => true } = {}) {
  const deadline = performance.now() + timeoutMs;
  let listing = [];
  do {
    if (!alive()) throw Error('EPHPORTS owner exited before DevToolsActivePort');
    const directories = [dir]; listing = [];
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        listing.push(entry.name + (entry.isDirectory() ? '/' : ''));
        if (entry.isDirectory()) directories.push(path.join(dir, entry.name));
      }
    } catch (error) { listing.push(error.code || error.message); }
    const found = [];
    for (const directory of directories) {
      if (directory !== dir) {
        try { listing.push(...(await readdir(directory)).map(name => path.relative(dir, path.join(directory, name)))); }
        catch (error) { listing.push(`${path.relative(dir, directory)}: ${error.code || error.message}`); }
      }
      const file = path.join(directory, 'DevToolsActivePort');
      try { found.push({ file, value: parseDevToolsActivePort(await readFile(file, 'utf8')) }); }
      catch (error) { if (error.code !== 'ENOENT') listing.push(`${file}: ${error.code || error.message}`); }
    }
    if (found.length > 1) throw Error('EPHPORTS ambiguous DevToolsActivePort');
    if (found[0]?.value) return { ...found[0].value, file: found[0].file };
    const remaining = deadline - performance.now();
    if (remaining <= 0) break;
    await new Promise(resolve => setTimeout(resolve, Math.min(intervalMs, remaining)));
  } while (true);
  throw Error(`EPHPORTS DevToolsActivePort timeout ${dir}: ${listing.join(', ') || '(empty)'}`);
}

export function spawnBounded(cmd, args, opts, ms) {
  const grouped = process.platform !== 'win32';
  const child = spawn(cmd, args, { ...opts, detached: grouped });
  let timer, escalation, timedOut = false, escalated = false, closed = false, outcome, settled = false;
  const signalOwned = signal => {
    // This process group was created by this spawn; never find targets by
    // executable name, port or a shared checkout identity.
    try { if (child.pid) process.kill(grouped ? -child.pid : child.pid, signal); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  };
  const groupAlive = () => {
    try { process.kill(grouped ? -child.pid : child.pid, 0); return true; }
    catch (error) { if (error.code === 'ESRCH') return false; throw error; }
  };
  const done = new Promise((resolve, reject) => {
    const finish = error => {
      if (settled) return;
      settled = true; clearTimeout(timer); clearTimeout(escalation);
      if (error) reject(error); else resolve({ ...outcome, timedOut });
    };
    child.once('error', finish);
    child.once('close', (code, signal) => {
      closed = true; outcome = { code, signal };
      // An ignoring descendant may outlive the direct child, even with no
      // inherited pipes. Keep the group escalation until it has been handled.
      if (!timedOut || escalated || !grouped || !groupAlive()) finish();
    });
    timer = setTimeout(() => {
      timedOut = true;
      try { signalOwned('SIGTERM'); } catch (error) { finish(error); return; }
      escalation = setTimeout(() => {
        escalated = true;
        try { signalOwned('SIGKILL'); if (closed) finish(); }
        catch (error) { finish(error); }
      }, 5000);
    }, ms);
  });
  return { child, done };
}
