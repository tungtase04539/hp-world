#!/usr/bin/env node
// Dry by default. This module never executes on import.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { PROTO_VERSION } from '../../../js/shared/protocol.js';
import { run, redact, evaluateHealth, assertProject, assertImage, UsageError, SECRET_FILE_MODE } from './lib.mjs';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const PROD = 'phocang-prod';
export const SECRET_PATH_KEYS = ['HP_RUNTIME_ENV', 'HP_GAME_DB_FILE', 'HP_DB_CA_FILE', 'HP_SUPABASE_CONFIG_FILE', 'HP_STORAGE_KEY_FILE', 'HP_VAPID_KEY_FILE', 'HP_VOICE_KEY_FILE', 'HP_TUNNEL_TOKEN_FILE'];
const PATH_KEYS = [...SECRET_PATH_KEYS, 'HP_PROD_TOOLS_DIR', 'HP_OPS_ALERT_DIR'];
const VALUES = new Set(['ref', 'platform', 'tag', 'save', 'env-file', 'project', 'public', 'local', 'origin', 'expect-build', 'expect-proto', 'image', 'owner-said']);
const FLAGS = new Set(['json', 'prod', 'execute', 'help']);
const ALLOWED = {
  build: ['ref','platform','tag','save'], 'image-check': [],
  render: ['env-file','project','prod'], preflight: ['env-file','project','public','prod'],
  health: ['local','public','origin','expect-build','expect-proto','project','prod'],
  'plan-up': ['image','env-file','project','prod'], 'plan-down': ['image','env-file','project','prod'],
  'rollback-plan': ['image','env-file','project','prod'],
  up: ['execute','owner-said','env-file','public','project','prod'], down: ['execute','owner-said','env-file','public','project','prod'],
};

function parse(argv) {
  const [command, ...rest] = argv, opts = {}, positional = [];
  if (!ALLOWED[command]) throw new UsageError('usage: srvmac build|image-check|render|preflight|health|plan-up|plan-down|rollback-plan|up|down [--json]');
  for (let i = 0; i < rest.length; i++) {
    if (!rest[i].startsWith('--')) { positional.push(rest[i]); continue; }
    const key = rest[i].slice(2);
    if (!VALUES.has(key) && !FLAGS.has(key)) throw new UsageError('unknown option: --' + key);
    if (Object.hasOwn(opts, key)) throw new UsageError('duplicate option: --' + key);
    if (key !== 'json' && key !== 'help' && !ALLOWED[command].includes(key)) throw new UsageError('option not valid for ' + command + ': --' + key);
    if (FLAGS.has(key)) opts[key] = true;
    else { if (rest[i + 1] == null || rest[i + 1].startsWith('--')) throw new UsageError('missing value: --' + key); opts[key] = rest[++i]; }
  }
  if (command !== 'image-check' && positional.length || command === 'image-check' && positional.length !== 1) throw new UsageError('unexpected or missing positional argument');
  return { command, opts, positional };
}

function context(deps = {}) {
  const env = deps.env ?? process.env, transcript = [];
  const ctx = { env, transcript, fetcher: deps.fetcher ?? fetch, wsProbe: deps.wsProbe ?? probeUpgrade, wait: deps.wait ?? delay, now: deps.now ?? Date.now };
  ctx.exec = (cmd, args, extra = {}) => run(cmd, args, { fake: deps.runner, env: { ...env, DOCKER_CONTEXT: 'orbstack' }, cwd: REPO, transcript, ...extra });
  ctx.must = async (cmd, args, extra) => {
    const r = await ctx.exec(cmd, args, extra);
    if (r.code !== 0) throw new Error(`${cmd} ${args[0]} failed (exit ${r.code}): ${redact(r.stderr).slice(0, 1500)}`);
    return r.stdout;
  };
  return ctx;
}

function json(text, label) { try { return JSON.parse(text); } catch { throw new Error('invalid ' + label + ' JSON'); } }
export function parsePathEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(?:export\s+)?([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
    if (!m) throw new UsageError('compose env must contain NAME=value lines');
    const [, k] = m;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!PATH_KEYS.includes(k) && !['HPMP_IMAGE', 'HPMP_BUILD', 'HP_COMPOSE_PROJECT_NAME'].includes(k)) throw new UsageError('compose env permits runtime paths, image and build only: ' + k);
    if (Object.hasOwn(out, k) || /[\0\r\n$`]/.test(v)) throw new UsageError('invalid/duplicate compose env key: ' + k);
    out[k] = v;
  }
  return out;
}

async function loadPaths(opts, ctx) {
  const file = path.resolve(opts['env-file'] ?? path.join(os.homedir(), '.hp-prod/compose.env'));
  const data = parsePathEnv(await fs.readFile(file, 'utf8'));
  for (const k of PATH_KEYS) {
    if (!data[k] || !path.isAbsolute(data[k])) throw new Error('missing absolute path: ' + k);
    const s = await fs.lstat(data[k]).catch(() => null);
    if (!s || s.isSymbolicLink() || (k.endsWith('_DIR') ? !s.isDirectory() : !s.isFile())) throw new Error('missing/unsafe path: ' + k);
  }
  assertImage(data.HPMP_IMAGE);
  if (!/^[a-f0-9]{7,40}$/.test(data.HPMP_BUILD || '')) throw new Error('HPMP_BUILD must be a git SHA');
  const worker = await fs.lstat(path.join(data.HP_PROD_TOOLS_DIR, 'prod-worker.mjs')).catch(() => null);
  if (!worker?.isFile() || worker.isSymbolicLink()) throw new Error('missing worker script');
  const project = opts.project ?? (opts.prod ? PROD : data.HP_COMPOSE_PROJECT_NAME ?? 'hpmac-render');
  if (project === PROD) { if (!opts.prod) throw new UsageError('production project requires --prod'); }
  else assertProject(project);
  return { file, data, project };
}

export function composeArgs({ file, project }) {
  return ['compose', '--project-directory', REPO, '--env-file', file, '-p', project, '-f', 'server/docker-compose.prod.yml', '-f', 'server/ops/mac/compose.mac.yml', '--profile', 'tunnel'];
}

export async function renderConfig(opts, ctx) {
  const config = await loadPaths(opts, ctx);
  const text = await ctx.must('docker', [...composeArgs(config), 'config', '--format', 'json'], { mode: opts.prod ? 'prod-execute' : undefined, env: { PATH: ctx.env.PATH ?? process.env.PATH, DOCKER_CONTEXT: 'orbstack', ...config.data } });
  const rendered = json(text, 'compose config');
  const checks = [], services = rendered.services ?? {};
  const add = (id, ok) => checks.push({ id, ok: !!ok });
  add('project', rendered.name === config.project);
  const required = ['game', 'auth-worker', 'storage-worker', 'cloudflared'];
  for (const name of new Set([...required, ...Object.keys(services)])) {
    const s = services[name];
    add(name + '_present', !!s);
    add(name + '_no_ports', !!s && !Object.hasOwn(s, 'ports'));
    add(name + '_read_only', s?.read_only === true);
    add(name + '_cap_drop_all', s?.cap_drop?.includes('ALL'));
    add(name + '_no_privileges', s?.privileged !== true && s?.security_opt?.includes('no-new-privileges:true'));
    if (['game', 'auth-worker', 'storage-worker'].includes(name)) add(name + '_arm64', s?.platform === 'linux/arm64');
    for (const [i, v] of (s?.volumes ?? []).entries()) if (v.type === 'bind') {
      const st = await fs.lstat(v.source).catch(() => null);
      add(name + '_bind_' + i, !!st && !st.isSymbolicLink() && v.read_only === true && v.source !== '/');
    }
  }
  return { ok: checks.every(c => c.ok), project: config.project, checks, config };
}

export async function preflight(opts, ctx) {
  const checks = [], add = (id, ok, detail) => checks.push({ id, ok: !!ok, detail: redact(detail) });
  const arch = (await ctx.must('docker', ['version', '--format', '{{.Server.Arch}}'])).trim();
  add('docker_arm64', arch === 'arm64', arch);
  const rendered = await renderConfig(opts, ctx);
  add('render_ok', rendered.ok, `${rendered.checks.length} render checks`);
  // Names/modes only. Runtime/key/CA contents are deliberately never opened here.
  for (const k of SECRET_PATH_KEYS) {
    const f = rendered.config.data[k], st = await fs.lstat(f);
    const parent = await fs.lstat(path.dirname(f));
    const resolved = await fs.realpath(f);
    add(k + '_directory_0700', parent.isDirectory() && !parent.isSymbolicLink() && (parent.mode & 0o7777) === 0o700 && resolved === path.resolve(f), `${k}: parent mode ${(parent.mode & 0o7777).toString(8)}; no symlink ancestors permitted`);
    const expected = k === 'HP_RUNTIME_ENV' ? 0o600 : SECRET_FILE_MODE;
    add(k + '_mode', st.isFile() && !st.isSymbolicLink() && st.size > 0 && (st.mode & 0o7777) === expected && (process.getuid == null || st.uid === process.getuid()), `${k}: mode ${(st.mode & 0o7777).toString(8)}; required ${expected.toString(8)}; current owner required`);
  }
  const publicUrl = endpoint(opts.public ?? 'https://play.phocang.app');
  const live = await get(ctx, publicUrl, '/healthz');
  add('another_server_live', !(live.status === 200 && live.body?.ok === true), live.status === 200 && live.body?.ok === true ? 'another_server_live' : `public health not ok (HTTP ${live.status})`);
  return { ok: checks.every(c => c.ok), checks, config: rendered.config };
}

function endpoint(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) throw new UsageError('URL must be an HTTP(S) origin without credentials');
  return url.origin;
}
async function get(ctx, base, pathname) {
  try {
    const r = await ctx.fetcher(base + pathname, { signal: AbortSignal.timeout(8000), redirect: 'error' });
    let body = null;
    if (pathname === '/healthz') { try { body = await r.json(); } catch {} }
    else await r.arrayBuffer?.();
    return { status: r.status, body };
  } catch { return { status: 0, body: null }; }
}

export function probeUpgrade(base, pathname, origin) {
  return new Promise(resolve => {
    const url = new URL(pathname, base), transport = url.protocol === 'https:' ? https : http;
    const req = transport.request(url, { method: 'GET', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'), Origin: origin } });
    let settled = false;
    const finish = status => { if (settled) return; settled = true; clearTimeout(timer); req.destroy(); resolve(status); };
    const timer = setTimeout(() => finish(0), 8000);
    req.once('upgrade', (res, socket) => { socket.destroy(); finish(res.statusCode); });
    req.once('response', res => { res.destroy(); finish(res.statusCode); });
    req.once('error', () => finish(0)); req.end();
  });
}

const CONTAINER_FORMAT = '{"name":{{json .Name}},"service":{{json (index .Config.Labels "com.docker.compose.service")}},"state":{{json .State.Status}},"health":{{if .State.Health}}{{json .State.Health.Status}}{{else}}null{{end}},"startedAt":{{json .State.StartedAt}},"revision":{{json (index .Config.Labels "org.opencontainers.image.revision")}}}';
export async function observeContainers(project, ctx, mode) {
  const ids = (await ctx.must('docker', ['ps', '-aq', '--filter', 'label=com.docker.compose.project=' + project], { mode })).trim().split(/\s+/).filter(Boolean);
  const containers = [], logs = [];
  for (const id of ids) {
    if (!/^[a-f0-9]{12,64}$/.test(id)) throw new Error('invalid container id');
    const c = json(await ctx.must('docker', ['inspect', '--format', CONTAINER_FORMAT, id], { mode }), 'container');
    containers.push(c);
    if (typeof c.startedAt !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(c.startedAt)) { logs.push({ name: c.name, ok: false, text: '' }); continue; }
    const l = await ctx.exec('docker', ['logs', '--since', c.startedAt, id], { mode });
    logs.push({ name: c.name, ok: l.code === 0, text: l.stdout + '\n' + l.stderr });
  }
  return { containers, logs };
}

export async function health(opts, ctx) {
  const project = opts.project ?? (opts.prod ? PROD : 'hpmac-smoke');
  if (project === PROD) { if (!opts.prod) throw new UsageError('production project requires --prod'); } else assertProject(project);
  const bases = [...new Set([opts.local, opts.public].filter(Boolean).map(endpoint))];
  if (!bases.length) bases.push('https://play.phocang.app');
  const origin = endpoint(opts.origin ?? 'https://phocang.app');
  const docker = await observeContainers(project, ctx, opts.prod ? 'prod-execute' : undefined);
  const game = docker.containers.find(c => /-game-\d+$/.test(c.name));
  const expected = opts['expect-build'] ?? game?.revision?.slice(0, 12);
  const proto = opts['expect-proto'] == null ? PROTO_VERSION : Number(opts['expect-proto']);
  if (!Number.isInteger(proto) || proto < 1) throw new UsageError('invalid --expect-proto');
  const endpoints = [];
  for (const base of bases) {
    const [healthz, status, admin, wsAllowed, wsEvil, wsRoot] = await Promise.all([
      get(ctx, base, '/healthz'), get(ctx, base, '/status'), get(ctx, base, '/admin'),
      ctx.wsProbe(base, '/play', origin), ctx.wsProbe(base, '/play', 'https://evil.example'), ctx.wsProbe(base, '/', origin),
    ]);
    const result = evaluateHealth({ healthz, status: status.status, admin: admin.status, wsAllowed, wsEvil, wsRoot, ...docker }, { expectBuild: expected, expectProto: proto });
    endpoints.push({ url: base, ...result, observed: { build: typeof healthz.body?.build === 'string' ? redact(healthz.body.build.slice(0, 48)) : null, proto: Number.isInteger(healthz.body?.proto) ? healthz.body.proto : null, transport: ['uws','ws'].includes(healthz.body?.transport) ? healthz.body.transport : 'unknown', wsAllowed, wsEvil, wsRoot } });
  }
  return { ok: endpoints.every(e => e.ok), project, endpoints, checks: endpoints[0].checks, containers: docker.containers.map(({ name, state, health }) => ({ name, state, health })) };
}

async function imageCheck(tag, ctx, expectArch) {
  assertImage(tag);
  const format = '{"id":{{json .Id}},"arch":{{json .Architecture}},"os":{{json .Os}},"size":{{json .Size}},"revision":{{json (index .Config.Labels "org.opencontainers.image.revision")}}}';
  const image = json(await ctx.must('docker', ['image', 'inspect', '--format', format, tag]), 'image inspect');
  if (image.os !== 'linux' || !['arm64', 'amd64'].includes(image.arch) || expectArch && image.arch !== expectArch) throw new Error('unexpected image architecture');
  const expectedNodeArch = image.arch === 'amd64' ? 'x64' : 'arm64';
  const script = `import assert from 'node:assert/strict';import {createRequire} from 'node:module';assert.equal(process.arch,${JSON.stringify(expectedNodeArch)});assert.equal(process.versions.node.split('.')[0],'24');createRequire('/app/server/package.json')('uWebSockets.js');await import('/app/server/src/main.js');console.log(JSON.stringify({arch:process.arch,node:process.versions.node,uws:true,mainImport:true}));`;
  const text = await ctx.must('docker', ['run', '--rm', '--name', 'hpmac-imagecheck-' + process.pid + '-' + crypto.randomBytes(4).toString('hex'), '--pull', 'never', '--platform', 'linux/' + image.arch, '--network', 'none', '--read-only', '--user', 'node', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true', '--entrypoint', 'node', tag, '--input-type=module', '-e', script], { timeoutMs: 120000 });
  const check = json(text.trim().split('\n').at(-1), 'image-check');
  if (check.arch !== expectedNodeArch || !/^24\./.test(check.node) || check.uws !== true || check.mainImport !== true) throw new Error('image-check failed (Node24/uWS/main import required)');
  return { ok: true, tag, image, check };
}

async function build(opts, ctx) {
  if (!opts.ref || opts.ref.startsWith('-') || /[\0\r\n]/.test(opts.ref)) throw new UsageError('build requires --ref <git-ref>');
  const platform = opts.platform ?? 'linux/arm64';
  if (!['linux/arm64', 'linux/amd64'].includes(platform)) throw new UsageError('platform must be linux/arm64 or linux/amd64');
  const sha = (await ctx.must('git', ['rev-parse', '--verify', '--end-of-options', opts.ref + '^{commit}'])).trim();
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('git did not resolve a commit');
  const arch = platform.split('/')[1], tag = assertImage(opts.tag ?? `hpmac-game:${sha.slice(0, 12)}-${arch}`);
  if (opts.save && !opts.save.endsWith('.tar.gz')) throw new UsageError('--save requires F.tar.gz');
  const tempRoot = ctx.env.HPMAC_TMP_DIR ?? path.join(ctx.env.E ?? path.join(REPO, 'server/test/fixtures/srvmac'), 'tmp');
  await fs.mkdir(tempRoot, { recursive: true, mode: 0o700 });
  const temp = await fs.mkdtemp(path.join(tempRoot, 'hpmac-build-'));
  const start = ctx.now();
  try {
    const archive = path.join(temp, 'source.tar'), tree = path.join(temp, 'source');
    await fs.mkdir(tree);
    await ctx.must('git', ['archive', '--format=tar', '--output', archive, sha, '--', 'server', 'js', 'content', 'css/talent.css', 'assets/talent', 'lib', 'tools', 'assets/ui3/icons.svg'], { timeoutMs: 300000 });
    await ctx.must('tar', ['-xf', archive, '-C', tree], { timeoutMs: 300000 });
    // The legacy frontend avoids downloading the Dockerfile's unpinned syntax frontend.
    await ctx.must('docker', ['build', '--file', 'server/Dockerfile', '--build-arg', 'HPMP_BUILD=' + sha.slice(0, 12), '--label', 'org.opencontainers.image.revision=' + sha, '--platform', platform, '--tag', tag, '.'], { cwd: tree, timeoutMs: 2300000, env: { ...ctx.env, DOCKER_CONTEXT: 'orbstack', DOCKER_BUILDKIT: '0' } });
    const checked = await imageCheck(tag, ctx, arch);
    if (checked.image.revision !== sha) throw new Error('image revision label mismatch');
    if (opts.save) {
      const output = path.resolve(opts.save), tar = path.join(temp, 'image.tar');
      await ctx.must('docker', ['save', '--output', tar, tag], { timeoutMs: 300000 });
      await fs.mkdir(path.dirname(output), { recursive: true });
      await pipeline(createReadStream(tar), createGzip(), createWriteStream(output, { flags: 'wx', mode: 0o600 }));
    }
    return { ...checked, sha, platform, buildMs: ctx.now() - start, ...(opts.save ? { saved: path.resolve(opts.save) } : {}) };
  } finally { await fs.rm(temp, { recursive: true, force: true }); }
}

export function makePlan(command, opts = {}) {
  if (opts.image) assertImage(opts.image);
  const project = opts.project ?? PROD;
  if (project !== PROD) assertProject(project);
  const base = ['docker', ...composeArgs({ file: opts['env-file'] ?? '~/.hp-prod/compose.env', project })];
  const steps = command === 'plan-up' ? [
    { command: [...base, 'up', '-d', '--no-deps', 'game'] },
    { wait: 'game Docker health == healthy (<=120 s), otherwise STOP' },
    { command: [...base, 'up', '-d', '--no-deps', 'auth-worker', 'storage-worker'] },
    { command: [...base, 'up', '-d', '--no-deps', 'cloudflared'] },
  ] : command === 'plan-down' ? [
    { command: [...base, 'stop', 'cloudflared'] },
    { command: [...base, 'stop', '-t', '45', 'game'] },
    { command: [...base, 'stop', 'auth-worker', 'storage-worker'] },
  ] : [
    { id: 'R1', instruction: 'Owner selects the retained N-1 arm64 image; set HPMP_IMAGE in compose.env; recreate game; verify expected build/proto before reconnecting.', command: [...base, 'up', '-d', '--no-deps', '--force-recreate', 'game'] },
    { id: 'R2', instruction: 'Stop Mac using plan-down (cloudflared first); verify every Mac service stopped. Owner starts laptop Docker, loads the same-SHA amd64 archive after inspection, dry-runs prod_up.ps1 and authorizes its execution. Never two connectors.' },
    { id: 'R3', instruction: 'Emergency: stop the active connector immediately; keep data.', command: [...base, 'stop', 'cloudflared'] },
  ];
  return { ok: true, dryRun: true, ...(opts.image ? { environment: { HPMP_IMAGE: opts.image } } : {}), steps };
}

async function waitGame(config, ctx) {
  const deadline = ctx.now() + 120000;
  while (ctx.now() < deadline) {
    const ids = (await ctx.must('docker', [...composeArgs(config), 'ps', '-q', 'game'], { mode: 'prod-execute' })).trim();
    if (ids) {
      const state = (await ctx.must('docker', ['inspect', '--format', '{{if .State.Health}}{{.State.Health.Status}}{{end}}', ids], { mode: 'prod-execute' })).trim();
      if (state === 'healthy') return;
      if (state === 'unhealthy') throw new Error('game unhealthy; connector remains stopped');
    }
    await ctx.wait(1000);
  }
  throw new Error('game health timeout; connector remains stopped');
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const ctx = context(deps);
  try {
    const { command, opts, positional } = parse(argv);
    if (opts.help) return { code: 0, ok: true, usage: 'See docs/multiplayer/MAC_SERVER.md; build/render/preflight/health/plans are non-production gates.', transcript: [] };
    let result;
    if (command === 'up' || command === 'down') {
      if (!opts.execute || ctx.env.HPW_SRV_EXECUTE !== '1' || typeof opts['owner-said'] !== 'string' || [...opts['owner-said'].trim()].length < 8) throw new UsageError('--execute requires HPW_SRV_EXECUTE=1 and --owner-said "<owner text >= 8 characters>"');
      let pf;
      try { pf = await preflight({ ...opts, prod: true }, ctx); }
      catch (e) { throw new UsageError('preflight failed; no service mutation: ' + redact(e.message)); }
      if (!pf.ok) return { code: 2, ok: false, error: 'preflight failed; no service mutation', checks: pf.checks, transcript: ctx.transcript };
      const base = composeArgs(pf.config);
      if (command === 'down') {
        for (const tail of [['stop','cloudflared'], ['stop','-t','45','game'], ['stop','auth-worker','storage-worker']]) await ctx.must('docker', [...base, ...tail], { mode: 'prod-execute', timeoutMs: 90000 });
      } else {
        await ctx.must('docker', [...base,'up','-d','--no-deps','game'], { mode: 'prod-execute', timeoutMs: 120000 });
        await waitGame(pf.config, ctx);
        await ctx.must('docker', [...base,'up','-d','--no-deps','auth-worker','storage-worker'], { mode: 'prod-execute', timeoutMs: 120000 });
        await ctx.must('docker', [...base,'up','-d','--no-deps','cloudflared'], { mode: 'prod-execute', timeoutMs: 120000 });
      }
      result = { ok: true, executed: command };
    } else if (command === 'build') result = await build(opts, ctx);
    else if (command === 'image-check') result = await imageCheck(positional[0], ctx);
    else if (command === 'render') { const r = await renderConfig(opts, ctx); const { config, ...safe } = r; result = safe; }
    else if (command === 'preflight') { const r = await preflight(opts, ctx); const { config, ...safe } = r; result = safe; }
    else if (command === 'health') result = await health(opts, ctx);
    else result = makePlan(command, opts);
    return { code: result.ok ? 0 : 1, ...result, transcript: ctx.transcript };
  } catch (e) { return { code: e instanceof UsageError ? 2 : 1, ok: false, error: redact(e.message), transcript: ctx.transcript }; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await main();
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  else if (result.steps) {
    if (result.environment) process.stdout.write(JSON.stringify({ environment: result.environment }) + '\n');
    for (const step of result.steps) process.stdout.write(JSON.stringify(step) + '\n');
  }
  else process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  process.exitCode = result.code;
}
