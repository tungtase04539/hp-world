// Mac operator primitives: builtins only, no shell, no secret-file reads.
import { spawn, execFileSync } from 'node:child_process';
import { readlinkSync } from 'node:fs';
import path from 'node:path';

export class UsageError extends Error {}
export const PROJECT_RE = /^hpmac-[a-z0-9-]+$/;
export const IMAGE_RE = /^hpmac-[a-z0-9][a-z0-9._/-]*(?::[A-Za-z0-9_][A-Za-z0-9_.-]*)?$/;
// Measured on OrbStack; the protected ancestor must remain 0700. See MAC_SERVER.md.
export const SECRET_FILE_MODE = 0o600;

export function assertProject(name) {
  if (!PROJECT_RE.test(name || '')) throw new UsageError('project must match /^hpmac-[a-z0-9-]+$/');
  return name;
}
export function assertImage(tag) {
  if (!IMAGE_RE.test(tag || '') || tag.includes('..')) throw new UsageError('image must be a local hpmac-* tag');
  return tag;
}

export function assertSafeArgs(argv, { mode } = {}) {
  if (!Array.isArray(argv) || argv.some(a => typeof a !== 'string' || /[\0\r\n]/.test(a))) throw new UsageError('invalid argv');
  if (mode !== 'prod-execute' && argv.some(a => /phocang-prod|hp-box/i.test(a))) throw new UsageError('production Docker argv forbidden');
  if (argv.some(a => /^(?:prune|system|builder)$/i.test(a) || /^--privileged(?:=|$)/i.test(a))) throw new UsageError('unsafe Docker operation forbidden');
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (/^(?:-v|--volume)$/.test(a) && /^\s*\/:/.test(argv[i + 1] || '') || /^(?:-v\s*|--volume[=\s]+)\/:/.test(a) || /(?:^|,)\s*(?:src|source)=\/(?:,|$)/.test(a)) throw new UsageError('host root mount forbidden');
  }
  return argv;
}

export function redact(value) {
  let s = typeof value === 'string' ? value : JSON.stringify(value);
  if (s == null) return '';
  // A diagnostic containing a secret path can also contain arbitrary unlabelled file bytes.
  // Drop the entire diagnostic rather than trying to recognise those bytes.
  if (/(?:[\\/]|\b)secrets[\\/]|-----BEGIN [\s\S]*PRIVATE KEY/i.test(s)) return '[redacted: secret material]';
  return s
    .replace(/\b(?:postgres(?:ql)?|https?):\/\/[^\s/@]+:[^\s@]+@[^\s"']*/gi, '[redacted: credential URL]')
    .replace(/((?:["']?[\w.-]*(?:token|password|private[_-]?key|hmac[_-]?key|pepper|secret|authorization|contents)[\w.-]*["']?)\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s,;}]+)/gi, '$1[redacted]')
    .replace(/\bBearer\s+[^\s"']+/gi, 'Bearer [redacted]');
}

function ownedChild(child, cwd) {
  try {
    const ppid = Number(execFileSync('ps', ['-p', String(child.pid), '-o', 'ppid='], { encoding: 'utf8', timeout: 1000 }).trim());
    const actual = process.platform === 'linux' ? readlinkSync(`/proc/${child.pid}/cwd`) : execFileSync('/usr/sbin/lsof', ['-a', '-p', String(child.pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 1000 }).split('\n').find(s => s.startsWith('n'))?.slice(1);
    return ppid === process.pid && (actual === cwd || actual?.startsWith(cwd + path.sep));
  } catch { return false; }
}

export async function run(cmd, args, { fake, transcript = [], cwd = process.cwd(), env = process.env, mode, timeoutMs = 30000 } = {}) {
  if (cmd === 'docker') assertSafeArgs(args, { mode });
  const start = Date.now();
  const entry = { cmd, args: args.map(redact) };
  transcript.push(entry);
  let result;
  try {
    result = fake ? await fake(cmd, [...args], { cwd, env, timeoutMs, mode }) : await new Promise((resolve, reject) => {
      const child = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '', stderr = '', timedOut = false, hard;
      const timer = setTimeout(() => {
        timedOut = true;
        if (ownedChild(child, cwd)) {
          child.kill('SIGTERM');
          hard = setTimeout(() => { if (ownedChild(child, cwd)) child.kill('SIGKILL'); }, 2000);
        }
      }, timeoutMs);
      child.stdout.on('data', b => { stdout += b; });
      child.stderr.on('data', b => { stderr += b; });
      child.once('error', e => { clearTimeout(timer); clearTimeout(hard); reject(e); });
      child.once('close', code => { clearTimeout(timer); clearTimeout(hard); resolve({ code: timedOut ? 124 : (code ?? 1), stdout, stderr }); });
    });
  } catch (e) { entry.code = 1; throw new Error(redact(e.message)); }
  entry.code = result.code ?? result.status ?? 0;
  entry.durationMs = Date.now() - start;
  return { code: entry.code, stdout: result.stdout || '', stderr: result.stderr || '' };
}

export function evaluateHealth(obs, { expectBuild, expectProto } = {}) {
  const h = obs?.healthz || {}, body = h.body || {};
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok: !!ok, detail: redact(detail) });
  add('healthz_ok', h.status === 200 && body.ok === true && (expectProto == null || body.proto === expectProto), `HTTP ${h.status ?? 'unobserved'}; proto ${body.proto ?? 'unobserved'}; expected ${expectProto ?? 'unspecified'}`);
  add('build_match', typeof expectBuild === 'string' && expectBuild.length > 0 && body.build === expectBuild, `build ${body.build ?? 'unobserved'}; expected ${expectBuild ?? 'unobserved'}`);
  add('transport_uws', body.transport === 'uws', `transport ${body.transport ?? 'unobserved'}`);
  add('ws_allowed_101', obs?.wsAllowed === 101, `HTTP ${obs?.wsAllowed ?? 'unobserved'}`);
  add('ws_evil_403', obs?.wsEvil === 403, `HTTP ${obs?.wsEvil ?? 'unobserved'}`);
  add('root_no_upgrade', Number.isInteger(obs?.wsRoot) && obs.wsRoot >= 200 && obs.wsRoot < 600 && obs.wsRoot !== 101, `HTTP ${obs?.wsRoot ?? 'unobserved'}`);
  add('status_200', obs?.status === 200, `HTTP ${obs?.status ?? 'unobserved'}`);
  add('admin_404', obs?.admin === 404, `HTTP ${obs?.admin ?? 'unobserved'}`);
  add('containers_healthy', Array.isArray(obs?.containers) && obs.containers.length > 0 && obs.containers.every(c => c.state === 'running' && (c.health === 'healthy' || c.service === 'cloudflared' && c.health == null)), `${obs?.containers?.length ?? 0} containers; running required; game/DB/workers must be healthy`);
  add('no_startup_error', Array.isArray(obs?.logs) && obs.logs.length === obs?.containers?.length && obs.logs.length > 0 && obs.logs.every(l => l.ok === true && !/startup failed|startup error|Database migration required|uWS: NOT LOADABLE|unhandled rejection/i.test(l.text)), 'logs scoped to each StartedAt; complete and free of startup failures required');
  return { ok: checks.every(c => c.ok), checks };
}
