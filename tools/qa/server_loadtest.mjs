// Local production-like Compose load drill. Never starts a tunnel or uses cloud credentials.
// Prepare disposable Compose/runtime env files outside Git; see LOAD_TEST_REPORT.md.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { parseEnv, generateSecrets } from '../../server/src/config.js';
import { parseProm, cpuSnapshot, cpuBusyPct } from '../../server/bots/lib/metrics.mjs';
import { acquireGpu } from './gpulock.mjs';
const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = process.env.HP_LOAD_OUT;
if (!out || !path.isAbsolute(out)) throw Error('HP_LOAD_OUT must be an external absolute evidence directory');
const envFile = path.join(out, 'compose.env');
fs.mkdirSync(out, { recursive: true });
if (!fs.existsSync(envFile)) {
  const secrets = generateSecrets();
  const runtimeFile = path.join(out, 'runtime.env').replaceAll('\\', '/');
  fs.writeFileSync(runtimeFile, Object.entries({ ...secrets, INVITE_REQUIRED: 'false', CAPACITY: '1000', QUEST3_ENABLED: 'true', PUBLIC_WS_URL: 'ws://127.0.0.1:11180/play', PUBLIC_HTTP_URL: 'http://127.0.0.1:11180' }).map(([k,v]) => `${k}=${v}`).join('\n'), { mode: 0o600 });
  fs.writeFileSync(envFile, `DB_PASSWORD=${secrets.DB_PASSWORD}\nHPMP_ENV_FILE=${runtimeFile}\nHPMP_GAME_PORT=11180\nHPMP_ADMIN_PORT=11181\nHPMP_IMAGE=hpworld-loadtest:local\nHPMP_EDGE_SUBNET=172.28.181.0/24\nHPMP_BACKEND_SUBNET=172.28.182.0/24\nHPMP_ADMINLINK_SUBNET=172.28.183.0/24\nHPMP_PORTAL_IP=172.28.183.10\nHPMP_HOSTLINK_SUBNET=172.28.184.0/24\nHPMP_HOSTLINK_GATEWAY=172.28.184.1\nCAPACITY=1000\n`, { mode: 0o600 });
}
const cfg = parseEnv(fs.readFileSync(envFile, 'utf8'));
if (cfg.HPMP_GAME_PORT !== '11180' || cfg.HPMP_ADMIN_PORT !== '11181' || cfg.HPMP_IMAGE !== 'hpworld-loadtest:local') throw Error('Only isolated drill configuration accepted');
const runtime = parseEnv(fs.readFileSync(cfg.HPMP_ENV_FILE, 'utf8'));
if (runtime.DB_URL || runtime.SUPABASE_URL || runtime.TUNNEL_TOKEN) throw Error('No external database, identity or tunnel permitted');
const args = ['compose', '--env-file', envFile, '-p', 'hp-loadtest', '-f', path.join(root, 'server/docker-compose.yml')];
const docker = async a => (await exec('docker', a, { cwd: root, windowsHide: true, maxBuffer: 8e6, timeout: 120000 })).stdout.trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const result = { started: new Date().toISOString(), host: { cpu: os.cpus()[0].model, cores: os.cpus().length, ram: os.totalmem() }, stages: [] };
const save = () => fs.writeFileSync(path.join(out, 'drill.json'), JSON.stringify(result, null, 2));
let child, releaseGpu, previousCpu = cpuSnapshot();
async function sample(stage) {
  const at = Date.now(), cpu = cpuSnapshot();
  const s = { at, hostCpu: cpuBusyPct(previousCpu, cpu), hostUsedRam: os.totalmem() - os.freemem() }; previousCpu = cpu;
  try {
    const r = await fetch('http://127.0.0.1:11181/metrics', { headers: { authorization: 'Bearer ' + runtime.ADMIN_TOKEN }, signal: AbortSignal.timeout(3000) });
    s.metricsStatus = r.status;
    const raw = await r.text();
    s.m = parseProm(raw);
    fs.appendFileSync(path.join(out, 'metrics.prom.log'), `# ${stage} ${at}\n${raw}\n`);
    s.containers = (await docker(['stats', '--no-stream', '--format', '{{json .}}', 'hp-loadtest-game-1', 'hp-loadtest-db-1', 'hp-loadtest-portal-1'])).split('\n').filter(Boolean).map(x => JSON.parse(x));
    s.db = await docker([...args, 'exec', '-T', 'db', 'psql', '-U', 'hp', '-d', 'hp', '-Atc', "SELECT json_build_object('talentPending',(SELECT count(*) FROM game.talent_outbox WHERE status='pending'),'authPending',(SELECT count(*) FROM auth_deletions),'storagePending',(SELECT count(*) FROM storage_deletions),'dbActive',(SELECT count(*) FROM pg_stat_activity WHERE datname='hp' AND state='active'),'oldestTxnMs',(SELECT coalesce(max(extract(epoch FROM now()-xact_start)*1000),0) FROM pg_stat_activity WHERE datname='hp' AND state='active'));"]);
  } catch (e) { s.error = e.message; }
  fs.appendFileSync(path.join(out, 'samples.jsonl'), JSON.stringify({ stage, ...s }) + '\n');
  return s;
}
try {
  releaseGpu = await acquireGpu('local headless server load drill', undefined, 'dgpu');
  console.log('Building and starting isolated Compose game/db/portal (no tunnel).');
  await docker([...args, 'up', '-d', '--build', 'db', 'game', 'portal']);
  for (let i=0;i<60;i++) { try { if ((await fetch('http://127.0.0.1:11180/healthz')).ok) break; } catch {} await sleep(1000); }
  result.sha = (await exec('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim();
  result.image = await docker(['image', 'inspect', 'hpworld-loadtest:local', '--format', '{{.Id}}']);
  result.baseline = [];
  for (let i = 0; i < 6; i++) { result.baseline.push(await sample('baseline')); await sleep(5000); }
  save();
  for (const n of [50, 100, 200, 400, 800]) {
    // Restart only our disposable game to clear previous bots' 60s limbo.
    await docker([...args, 'restart', 'game']);
    for (let i=0;i<40;i++) { try { if ((await fetch('http://127.0.0.1:11180/healthz')).ok) break; } catch {} await sleep(1000); }
    const dir = path.join(out, String(n)); fs.mkdirSync(dir, { recursive: true });
    const log = fs.openSync(path.join(dir, 'bots.log'), 'w');
    child = spawn(process.execPath, ['server/bots/run.mjs', '--gpu-lock', '--scenario', 'ramp', '--n', String(n), '--dur', '370', '--ramp', '45', '--steady-from', '70', '--drop-per-min', '0', '--gameplay', '--url', 'http://127.0.0.1:11180', '--ws', 'ws://127.0.0.1:11180/play', '--admin', 'http://127.0.0.1:11181', '--out', dir, '--capacity', '1000'], { cwd: root, windowsHide: true, stdio: ['ignore', log, log] });
    const stage = { n, started: Date.now(), samples: [] }; result.stages.push(stage); save();
    let exited = false, code; child.on('exit', c => { exited = true; code = c; });
    while (!exited) {
      const s = await sample(n); stage.samples.push(s); save();
      // Stop increasing after a completed stage if tick budget/availability broke.
      await sleep(5000);
    }
    fs.closeSync(log); child = null;
    stage.ended = Date.now(); stage.exitCode = code;
    const reportFile = path.join(dir, 'report.json');
    if (fs.existsSync(reportFile)) stage.report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
    const steady = stage.samples.filter(s => s.at >= stage.started + 70000);
    stage.overloaded = code !== 0 || !stage.report || steady.length < 30 || steady.filter(s => s.error || (s.m?.hp_ccu ?? 0) < n * .95 || (s.m?.hp_sim_tick_ms_p99 ?? 1e9) > 40 || (s.m?.hp_degrade_level ?? 0) >= 2).length > steady.length * 0.1;
    console.log(JSON.stringify({ n, seconds: (stage.ended-stage.started)/1000, overloaded: stage.overloaded, report: !!stage.report })); save();
    if (stage.overloaded) break;
  }
} catch (e) { result.error = e.message; console.error(e.message); process.exitCode = 1; }
finally {
  if (child) { child.kill(); await sleep(2000); }
  try { result.cleanup = await docker([...args, 'down', '-v', '--remove-orphans']); } catch(e) { result.cleanupError=e.message; }
  for (const file of [cfg.HPMP_ENV_FILE, envFile]) fs.rmSync(file, { force: true });
  releaseGpu?.();
  result.ended = new Date().toISOString(); save();
}
