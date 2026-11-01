// D3: host-side supervisor. No Docker socket mount, no system changes, no implicit credentials.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { createOutageRecorder, defaultAlertLog } from './alert-watchdog.mjs';
import { opsEvent, appendOpsEvent } from '../src/ops-journal.js';
import { parseEnv, SECRET_KEYS, OPTIONAL_SECRET_KEYS } from '../src/config.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PG_IMAGE = 'postgres:17@sha256:2d2b8998d31037bf721cfdf764d76ba74171b4fab3431b7f72c27c56ddbdf9e3';
// Non-port part of the test guard: explicit project/env file, never hpworld or
// server/.env (also via realpath), env file <= 64 KB. Callers that publish port 0
// (server/test/operations_docker.mjs) run this BEFORE any Docker command, then the
// full isolateTestEnvironment once the real ports are known.
export async function assertTestEnvFile(c) {
  if (!c.test || !c.envFile || c.project === 'hpworld' || c.tunnelService) throw new Error('Explicit isolated test environment required');
  const selected = path.resolve(c.envFile), real = path.join(root, 'server/.env');
  const normalized = p => process.platform === 'win32' ? p.toLowerCase() : p;
  if (normalized(selected) === normalized(real)) throw new Error('Production env file forbidden in test mode');
  const actual = await fs.realpath(selected), production = await fs.realpath(real).catch(() => real);
  if (normalized(actual) === normalized(production) || (await fs.stat(actual)).size > 65536) throw new Error('Unsafe test env file');
  return actual;
}
export async function isolateTestEnvironment(c, env = process.env) {
  if (!c.test) return;
  const actual = await assertTestEnvFile(c);
  const values = parseEnv(await fs.readFile(actual, 'utf8'));
  const game = Number(values.HPMP_GAME_PORT), admin = Number(values.HPMP_ADMIN_PORT);
  if (![game, admin].every(p => Number.isInteger(p) && p > 0 && p <= 65535 && p !== 9100 && p !== 9101) || game === admin || game !== Number(new URL(c.baseUrl).port)) throw new Error('Unsafe test ports');
  for (const key of Object.keys(env)) if (key.startsWith('HPMP_') || key.startsWith('TURNSTILE_') || key.startsWith('TELEGRAM_') || [...SECRET_KEYS, ...OPTIONAL_SECRET_KEYS, 'CAPACITY', 'DOCKER_HOST', 'DOCKER_TLS_VERIFY', 'DOCKER_CERT_PATH'].includes(key)) delete env[key];
  env.DOCKER_CONTEXT = process.platform === 'win32' ? 'desktop-linux' : 'default';
  env.HPMP_ENV_FILE = actual.replaceAll('\\', '/');
  env.HPMP_GAME_PORT = String(game); env.HPMP_ADMIN_PORT = String(admin);
  env.HPMP_IMAGE = c.project + ':local'; env.CAPACITY = '500';
}
export function run(args, input, timeout = 120000) {
  return new Promise((resolve, reject) => {
    const p = spawn('docker', args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const out = [], err = []; let bytes = 0;
    const timer = setTimeout(() => { p.kill(); reject(new Error('docker timeout')); }, timeout);
    p.stdout.on('data', b => { bytes += b.length; if (bytes > 512 * 1024 * 1024) p.kill(); else out.push(b); });
    p.stderr.on('data', b => { if (err.length < 100) err.push(b); });
    p.on('error', e => { clearTimeout(timer); reject(e); });
    p.on('close', code => { clearTimeout(timer); code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`docker failed (${code}): ${Buffer.concat(err).toString().slice(-500)}`)); });
    p.stdin.on('error', () => {}); p.stdin.end(input);
  });
}
export function encrypt(data, key) {
  if (key.length !== 32) throw new Error('Backup key must be 32 bytes');
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([Buffer.from('HPB1'), iv, c.getAuthTag(), body]);
}
export function decrypt(data, key) {
  if (data.subarray(0, 4).toString() !== 'HPB1') throw new Error('Invalid backup');
  const d = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(4, 16)); d.setAuthTag(data.subarray(16, 32));
  return Buffer.concat([d.update(data.subarray(32)), d.final()]);
}
export async function probe(base) {
  const r = await fetch(`${base}/healthz`, { signal: AbortSignal.timeout(4000) });
  if (!r.ok || !(await r.json()).ok) throw new Error('HTTP unhealthy');
  await new Promise((resolve, reject) => {
    const w = new WebSocket(base.replace(/^http/, 'ws') + '/probe');
    const end = e => { clearTimeout(t); w.terminate(); e ? reject(e) : resolve(); };
    const t = setTimeout(() => end(new Error('WS timeout')), 4000);
    w.on('error', end); w.on('open', () => { const b = Buffer.alloc(5); b[0] = 0x13; b.writeUInt32LE(1, 1); w.send(b); });
    w.on('message', b => end(b[0] === 0x88 ? null : new Error('WS invalid PONG')));
    w.on('close', () => end(new Error('WS closed')));
  });
}
const compose = c => ['compose', '-p', c.project, '-f', path.resolve(root, c.compose || 'server/docker-compose.yml'), ...(c.envFile ? ['--env-file', path.resolve(c.envFile)] : [])];
async function container(c, service) {
  const id = (await run([...compose(c), 'ps', '-aq', service])).toString().trim();
  if (!id || id.includes('\n')) throw new Error(`Missing/ambiguous ${service} container`);
  return id;
}
export async function restoreTrial(data) {
  const name = 'hp-d3-restore-' + crypto.randomBytes(6).toString('hex');
  try {
    await run(['run', '-d', '--name', name, '--network', 'none', '--user', '999:999', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true', '--cpus', '0.5', '--memory', '512m', '--pids-limit', '128', '--log-opt', 'max-size=1m', '--log-opt', 'max-file=1', '--tmpfs', '/var/lib/postgresql/data:uid=999,gid=999,size=512m', '--tmpfs', '/var/run/postgresql:uid=999,gid=999', '--tmpfs', '/tmp:size=16m', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', '-e', 'POSTGRES_USER=hp', '-e', 'POSTGRES_DB=hp', PG_IMAGE]);
    let ready = false;
    for (let i = 0; i < 40; i++) { try { await run(['exec', name, 'pg_isready', '-U', 'hp']); ready = true; break; } catch { await new Promise(r => setTimeout(r, 500)); } }
    if (!ready) throw new Error('Restore scratch DB not ready');
    await run(['exec', '-i', name, 'pg_restore', '-U', 'hp', '-d', 'hp', '--no-owner', '--exit-on-error'], data);
    const tables = +(await run(['exec', name, 'psql', '-U', 'hp', '-d', 'hp', '-tAc', "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'"])).toString().trim();
    if (!tables) throw new Error('Empty restore');
    return tables;
  } finally { await run(['rm', '-f', '-v', name]).catch(() => {}); }
}
export async function backup(c) {
  if (!c.backup?.destination || !c.backup?.keyFile) throw new Error('Configure external destination and separate backup key file');
  const key = Buffer.from((await fs.readFile(c.backup.keyFile, 'utf8')).trim(), 'base64');
  if (path.resolve(c.backup.keyFile).startsWith(path.resolve(c.backup.destination) + path.sep)) throw new Error('Store backup key separately from backups');
  const data = await run(['exec', await container(c, 'db'), 'pg_dump', '-U', 'hp', '-d', 'hp', '-Fc', '--no-owner']);
  const encrypted = encrypt(data, key);
  // Verify exactly the encrypted artifact before publishing it or pruning older copies.
  const tables = await restoreTrial(decrypt(encrypted, key));
  const dir = path.resolve(c.backup.destination); await fs.mkdir(dir, { recursive: true });
  const name = 'hp-' + new Date().toISOString().replace(/[:.]/g, '-') + '.hpb';
  await fs.writeFile(path.join(dir, name + '.partial'), encrypted, { mode: 0o600, flag: 'wx' });
  await fs.rename(path.join(dir, name + '.partial'), path.join(dir, name));
  const reread = await fs.readFile(path.join(dir, name));
  if (!crypto.timingSafeEqual(crypto.createHash('sha256').update(reread).digest(), crypto.createHash('sha256').update(encrypted).digest())) throw new Error('Backup copy mismatch');
  const files = (await fs.readdir(dir)).filter(n => /^hp-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.hpb$/.test(n)).sort().reverse();
  for (const n of files.slice(14)) await fs.unlink(path.join(dir, n));
  return { name, tables, bytes: encrypted.length };
}
export async function withWatchAction(c, action) {
  const file = c.enabledFile + '.action.lock'; let lock;
  try { lock = await fs.open(file, 'wx', 0o600); }
  catch (e) {
    if (e.code !== 'EEXIST') throw e;
    const pid = Number(await fs.readFile(file, 'utf8').catch(() => ''));
    if (pid > 0) {
      try { process.kill(pid, 0); }
      catch (err) { if (err.code === 'ESRCH') await fs.unlink(file).catch(() => {}); }
    } else if (Date.now() - (await fs.stat(file)).mtimeMs > 10000) await fs.unlink(file).catch(() => {});
    return false;
  }
  try {
    await lock.writeFile(String(process.pid));
    if (!(await fs.stat(c.enabledFile).then(() => true, () => false))) return false;
    await action(); return true;
  } finally { await lock.close(); await fs.unlink(file).catch(() => {}); }
}
export async function watchdog(c) {
  // Desired-state file: deleting it stops supervision; never resurrect an intentionally stopped server.
  let failures = 0, day = await fs.readFile(c.enabledFile + '.backup-day', 'utf8').catch(() => ''), nextBackup = 0, lastAlert = new Map();
  const logFile = c.logFile || c.enabledFile + '.log';
  const alertLog = c.alertLog || defaultAlertLog;
  const outage = createOutageRecorder(alertLog);
  const recordAlert = kind => appendOpsEvent(alertLog, opsEvent(kind));
  const log = async text => {
    if ((await fs.stat(logFile).catch(() => ({ size: 0 }))).size > 1024 * 1024) {
      await fs.unlink(logFile + '.1').catch(e => { if (e.code !== 'ENOENT') throw e; });
      await fs.rename(logFile, logFile + '.1');
    }
    await fs.appendFile(logFile, new Date().toISOString() + ' ' + text + '\n', { mode: 0o600 });
    console.log(text);
  };
  const notify = async text => {
    if (Date.now() - (lastAlert.get(text) || 0) < 900000) return;
    lastAlert.set(text, Date.now());
    const kind = /backup restore verified/i.test(text) ? 'backup_ok' : /backup/i.test(text) ? 'backup' : /tunnel/i.test(text) ? 'tunnel' : /disk|quota|storage/i.test(text) ? 'storage' : /cpu|ram|overload/i.test(text) ? 'capacity' : /health|unhealthy/i.test(text) ? 'health' : 'ops';
    recordAlert(kind);
    await log(text).catch(() => console.error('Cannot write local ops log'));
  };
  while (await fs.stat(c.enabledFile).then(() => true, () => false)) {
    if (!c.test) await fs.writeFile(path.join(os.tmpdir(), 'hpworld_server_live.txt'), 'Pho Cang watchdog live');
    try {
      await probe(c.baseUrl);
      outage.observe('health', true);
      failures = 0;
    }
    catch {
      outage.observe('health', false);
      if (++failures >= 3) {
        await withWatchAction(c, async () => {
        await notify('Game unhealthy; restarting');
        const existingDb = (await run([...compose(c), 'ps', '-aq', 'db'])).toString().trim();
        if (existingDb) {
          const before = JSON.parse((await run(['inspect', existingDb])).toString())[0].State;
          if (before.Paused) await run(['unpause', existingDb]);
        }
        await run([...compose(c), 'up', '-d', '--no-build', 'db']);
        const dbId = await container(c, 'db');
        const state = JSON.parse((await run(['inspect', dbId])).toString())[0].State;
        if (state.Paused) await run(['unpause', dbId]);
        if (state.Health?.Status !== 'starting') {
          try { await run(['exec', dbId, 'pg_isready', '-U', 'hp', '-d', 'hp'], undefined, 5000); }
          catch { await run([...compose(c), 'restart', 'db']); }
        }
        await run([...compose(c), 'up', '-d', '--no-build', 'game', 'portal']);
        await run([...compose(c), 'restart', 'game', 'portal']); failures = 0;
        });
      }
    }
    // cloudflared automatically reconnects; stalled connector is identified by its own readiness endpoint.
    if (!c.test && c.tunnelService) {
      try {
        const id = await container(c, c.tunnelService);
        await run(['exec', id, 'cloudflared', 'tunnel', '--metrics', '127.0.0.1:20241', 'ready']);
        outage.observe('tunnel', true);
      } catch { outage.observe('tunnel', false); await withWatchAction(c, async () => { await notify('Tunnel unhealthy; reconnecting'); await run([...compose(c), '--profile', c.tunnelService, 'restart', c.tunnelService]); }); }
    }
    try {
      const space = await fs.statfs(c.diskPath || root);
      if (Number(space.bavail) / Number(space.blocks) < 0.2) await notify('Disk free below 20%');
      if (Number(space.bavail) * Number(space.bsize) < (c.minFreeBytes ?? 5 * 1024 ** 3)) {
        await notify('Critical disk reserve reached; stopping game to protect Windows');
        await run([...compose(c), 'stop', 'game']);
        await fs.unlink(c.enabledFile).catch(e => { if (e.code !== 'ENOENT') throw e; }); return;
      }
      const sizes = (await run(['system', 'df', '-v', '--format', '{{json .}}'])).toString();
      // Storage accounting is recorded without reading any personal directory.
      if (c.storageLog) await fs.writeFile(c.storageLog, sizes);
      const stats = (await run(['stats', '--no-stream', '--format', '{{.CPUPerc}} {{.MemPerc}}', await container(c, 'game')])).toString().trim().split(/\s+/).map(parseFloat);
      if (stats[0] >= 350 || stats[1] >= 85) await notify('Game overload: CPU or RAM threshold');
      let kb = 0;
      for (const [service, directory] of [['game','/data'], ['db','/var/lib/postgresql/data']]) {
        kb += parseInt((await run(['exec', await container(c, service), 'du', '-sk', directory])).toString(), 10);
      }
      const quota = c.dataQuotaBytes || 10 * 1024 ** 3;
      if (kb * 1024 >= quota * 0.8) await notify('Data storage above 80% quota');
      if (kb * 1024 >= quota) {
        await notify('Data quota reached; stopping game to protect host disk');
        await run([...compose(c), 'stop', 'game']);
        await fs.unlink(c.enabledFile).catch(e => { if (e.code !== 'ENOENT') throw e; }); return;
      }
    } catch { await notify('Cannot inspect host capacity'); }
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    if (day !== today && Date.now() >= nextBackup) {
      try { await withWatchAction(c, async () => { const b = await backup(c); day = today; await fs.writeFile(c.enabledFile + '.backup-day', day); await notify(`Backup restore verified (${b.tables} tables)`); }); }
      catch { nextBackup = Date.now() + 3600000; await notify('Backup FAILED; check destination, key, Docker'); }
    }
    await new Promise(r => setTimeout(r, c.intervalMs || 30000));
  }
}
async function main() {
  const [action, configFile, artifact] = process.argv.slice(2);
  const c = JSON.parse(await fs.readFile(configFile, 'utf8'));
  if (!/^[a-z0-9][a-z0-9_-]+$/.test(c.project) || !/^http:\/\/127\.0\.0\.1:\d+$/.test(c.baseUrl)) throw new Error('Local URL and explicit compose project required');
  if (c.test && (c.project === 'hpworld' || /:(9100|9101)$/.test(c.baseUrl) || c.tunnelService)) throw new Error('Unsafe test config');
  await isolateTestEnvironment(c);
  if (action === 'backup') console.log(await backup(c));
  else if (action === 'watch') await watchdog(c);
  else if (action === 'verify') console.log({ tables: await restoreTrial(decrypt(await fs.readFile(artifact), Buffer.from((await fs.readFile(c.backup.keyFile, 'utf8')).trim(), 'base64'))) });
  else if (action === 'probe') { await probe(c.baseUrl); console.log('HTTP + WS OK'); }
  else throw new Error('Use backup|watch|verify|probe CONFIG [artifact]');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(() => { console.error('Ops failed; check local configuration / Docker / backup destination (secrets suppressed)'); process.exitCode = 1; });
