// Read-only host watchdog. No credentials or outbound messages; the optional tunnel
// request probes only the owner's explicitly configured /healthz endpoint.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { opsEvent, appendOpsEvent } from '../src/ops-journal.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const defaultAlertLog = path.join(root, 'server/data/ops-alerts/events.jsonl');
export function createOutageRecorder(file, { now = Date.now } = {}) {
  const stateFile = file + '.state.json';
  let state = {};
  try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const fd = fs.openSync(stateFile + '.tmp', 'w', 0o600);
    try { fs.writeFileSync(fd, JSON.stringify(state)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(stateFile + '.tmp', stateFile);
  }
  return { observe(kind, healthy) {
    if (!['health', 'tunnel'].includes(kind)) throw new Error('Invalid outage kind');
    if (state[kind]?.recovery) {
      // Finish an interrupted recovery before observing a possible new outage.
      appendOpsEvent(file, state[kind].recovery);
      delete state[kind]; save();
    }
    if (!healthy && !state[kind]) {
      state[kind] = opsEvent(kind + '_down', { at: now(), from: now() });
      save();
    }
    if (!healthy) { appendOpsEvent(file, state[kind]); return; }
    if (state[kind]) {
      // A restart between append and state clear can repeat this ID, but the DB importer ignores it.
      state[kind].recovery ||= opsEvent(kind + '_recovered', { at: now(), from: state[kind].from, to: now() });
      save();
      appendOpsEvent(file, state[kind].recovery);
      delete state[kind]; save();
    }
  } };
}
export async function healthProbe(url, fetchFn = fetch) {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.search || u.hash || u.pathname !== '/healthz') throw new Error('Use an explicit healthz URL without credentials');
  try { const r = await fetchFn(u, { redirect: 'error', signal: AbortSignal.timeout(4000) }); return r.ok && (await r.json()).ok === true; }
  catch { return false; }
}
export async function checkHostHealth(c, recorder, { now = Date.now, fetchFn = fetch } = {}) {
  recorder.observe('health', await healthProbe(c.baseUrl.replace(/\/$/, '') + '/healthz', fetchFn));
  if (c.tunnelUrl) recorder.observe('tunnel', await healthProbe(c.tunnelUrl.replace(/\/$/, '') + '/healthz', fetchFn));
  const file = c.alertLog || defaultAlertLog;
  const emit = kind => appendOpsEvent(file, opsEvent(kind, { at: now() }));
  if (!c.tunnelUrl) emit('tunnel'); // A missing probe configuration must remain visible to the owner.
  if (c.backup?.destination) {
    const dir = c.backup.destination;
    try {
      const files = fs.readdirSync(dir).filter(n => /\.(?:hpb|dump|enc)$/.test(n));
      const newest = Math.max(0, ...files.map(n => { const s = fs.statSync(path.join(dir, n)); return s.isFile() && s.size > 0 ? s.mtimeMs : 0; }));
      if (!newest || now() - newest > 26 * 3600_000 || fs.existsSync(path.join(dir, 'last_error.txt'))) emit('backup');
    } catch { emit('backup'); }
  } else emit('backup'); // Missing backup configuration is visible, never silently healthy.
  try {
    const d = fs.statfsSync(c.diskPath || root);
    if (Number(d.bavail) * Number(d.bsize) < 5 * 1024 ** 3 || Number(d.bavail) / Number(d.blocks) < 0.2) emit('disk');
  } catch { emit('disk'); }
}
export async function watchAlerts(c) {
  const u = new URL(c.baseUrl);
  if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1' || u.pathname !== '/' || u.username || u.password || u.search || u.hash) throw new Error('Loopback baseUrl required');
  const file = c.alertLog || defaultAlertLog;
  const recorder = createOutageRecorder(file);
  // Deliberate shutdown removes enabledFile. Independent process lives through game/DB restarts.
  while (fs.existsSync(c.enabledFile)) {
    await checkHostHealth(c, recorder);
    await new Promise(resolve => setTimeout(resolve, 60_000));
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [action, configFile] = process.argv.slice(2);
  if (action !== 'watch' || !configFile) throw new Error('Use: alert-watchdog.mjs watch CONFIG');
  watchAlerts(JSON.parse(fs.readFileSync(configFile, 'utf8'))).catch(() => { console.error('Local alert watchdog failed; check configuration and journal permissions'); process.exitCode = 1; });
}
