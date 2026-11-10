#!/usr/bin/env node
// A diagnostic pass of every MIG1 daemon against a new, disposable state clone.
// Unsupported native dry modes remain explicit diagnostics, never a health GO.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
function option(name, fallback) { const at = argv.indexOf('--' + name); if (at < 0) return fallback; const value = argv[at + 1]; if (!value || value.startsWith('--')) throw new Error(`--${name} needs a value`); return path.resolve(value); }
const defaultWork = path.join(os.homedir(), 'hp-world-work');
const code = option('code', defaultWork), repo = option('repo', path.join(os.homedir(), 'hp-world'));
const source = option('source', path.join(defaultWork, '.migration/MIG2/laptop'));
const out = option('out', path.join(defaultWork, '.migration/MIG2', 'verify-' + new Date().toISOString().replace(/[:.]/g, '-')));
const inside = (parent, value) => value === parent || value.startsWith(parent + path.sep);
const secretName = name => /^(?:\.(?:codex.*|claude.*|ssh|anthropic|apinew|aws|azure|git)|\.env(?:\..*)?|\.hp-claude-token|id_(?:rsa|ed25519)|console_key|auth\.json|credentials.*)$/i.test(name);
const skipName = name => secretName(name) || ['node_modules', 'wt', 'noibo', 'archive', 'archives', 'archived', '.migration'].includes(name) || /\.bundle$/i.test(name);
function copyState(from, to, stats) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (skipName(entry.name)) { stats.excluded++; continue; }
    const src = path.join(from, entry.name), dst = path.join(to, entry.name);
    if (entry.isSymbolicLink()) { stats.linksSkipped++; continue; }
    if (entry.isDirectory()) copyState(src, dst, stats);
    else if (entry.isFile()) { const info = fs.statSync(src); fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL | fs.constants.COPYFILE_FICLONE); fs.utimesSync(dst, info.atime, info.mtime); stats.files++; stats.bytes += info.size; }
  }
}
const sanitize = text => String(text).split(/\r?\n/).map(line => /(?:bearer\s|(?:api[_-]?key|access[_-]?token|oauth[_-]?token|password|secret)\s*[:=]|sk-[a-zA-Z0-9])/i.test(line) ? '[credential-like diagnostic omitted]' : line.replace(/\b[a-zA-Z0-9_+\/-]{80,}={0,2}\b/g, '[long value omitted]')).join('\n');
const shellPrelude = `#!/bin/bash
# Only trusted port configuration may be sourced. Queue assignments stay data.
_mig_event() { printf '{"event":"%s","kind":"%s"}\\n' "$1" "$2" >> "$MIG_VERIFY_EVENTS"; }
_mig_event guard-active shell-filesystem-network-process-fence
source() {
 local _mig_resolved
 _mig_resolved="$(cd -P -- "$(dirname -- "$1")" && pwd)/$(basename -- "$1")"
 case "$_mig_resolved" in "$MIG_VERIFY_CODE"/phaseD/env.sh|"$MIG_VERIFY_CODE"/phaseD/sys.sh) builtin source "$@";;
 *) _mig_event blocked queue-source; exit 86;; esac
}
_mig_block() { _mig_event blocked shell-command; return 125; }
for _mig_bin in ssh scp sftp rsync curl wget docker claude codex powershell pwsh nc ncat telnet sudo launchctl osascript open kill caffeinate; do
 eval "$_mig_bin() { _mig_block; }"; export -f "$_mig_bin"
done
git() {
 local -a a=("$@")
 local i=0
 while [ "\${a[$i]:-}" = -C ]; do i=$((i+2)); done
 case "\${a[$i]:-}" in rev-parse|show|diff|log|merge-base|ls-files|ls-tree|for-each-ref|cat-file|status|grep) command git --no-optional-locks -c core.hooksPath=/dev/null -c diff.external= "$@";;
 *) _mig_event blocked git-mutation; return 125;; esac
}
sleep() { _mig_event bounded-cycle shell-sleep; exit 85; }
export -f source _mig_event _mig_block git sleep
`;
function readEvents(file) { return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(s => { try { return [JSON.parse(s)]; } catch { return [{ event: 'invalid-guard-event' }]; } }) : []; }
function sandboxProfile(clone) {
  const escapedHome = os.homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const auth = `^${escapedHome}/\\.(codex[^/]*|claude[^/]*|ssh|anthropic|apinew|aws|azure)(/|$)|^${escapedHome}/\\.hp-claude-token$|^${escapedHome}/\\.config/(gcloud|claude|codex)(/|$)`;
  const binaries = '/(node|bash|sh|ps|vm_stat|df|git|g?cat|g?head|g?tail|awk|gawk|g?sed|g?grep|g?sort|g?cut|g?tr|g?ls|g?mkdir|g?mv|g?cp|g?touch|g?rm|g?basename|g?dirname|g?date|which|g?stat|g?du|g?readlink|g?wc|g?seq|g?timeout|printf|true|false)$';
  return `(version 1)\n(allow default)\n(deny network*)\n(deny file-write* (require-not (require-any (subpath ${JSON.stringify(clone)}) (literal "/dev/null"))))\n(deny file-read* (regex #${JSON.stringify(auth)}))\n(deny process-exec (require-not (regex #${JSON.stringify(binaries)})))\n`;
}
async function run(command, args, env, cwd) {
  const started = Date.now();
  return new Promise(resolve => {
    const child = spawn(command, args, { env, cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', capped = false, timedOut = false;
    const keep = (value, chunk) => { if (value.length > 2 ** 20) { capped = true; return value; } return value + chunk.toString(); };
    child.stdout.on('data', chunk => { stdout = keep(stdout, chunk); });
    child.stderr.on('data', chunk => { stderr = keep(stderr, chunk); });
    const stopGroup = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} };
    const deadline = setTimeout(() => { timedOut = true; stopGroup(); }, 60000);
    child.once('error', e => { clearTimeout(deadline); stopGroup(); resolve({ code: null, error: e.code || 'spawn-error', stdout, stderr, durationMs: Date.now() - started, timedOut, capped }); });
    child.once('close', (status, signal) => { clearTimeout(deadline); stopGroup(); resolve({ code: status, signal, stdout, stderr, durationMs: Date.now() - started, timedOut, capped }); });
  });
}
function completedTag(work) {
  for (const lane of ['queue2', 'queue-vps', 'queue-vps2']) {
    const dir = path.join(work, 'phaseD/box', lane);
    if (!fs.existsSync(dir)) continue;
    const found = fs.readdirSync(dir).sort().find(f => /^\d[a-z0-9]*-[A-Za-z0-9][A-Za-z0-9._-]*\.done$/.test(f));
    if (found) return found.replace(/^\d[a-z0-9]*-/, '').replace(/\.done$/, '');
  }
  return null;
}
async function main() {
  if (process.platform !== 'darwin' && !argv.includes('--allow-non-mac-test')) throw new Error('Run on the Mac; --allow-non-mac-test is for isolated regression fixtures only');
  for (const target of [code, repo, source]) if (!fs.statSync(target).isDirectory()) throw new Error('Required input directory is absent');
  const actualSource = fs.realpathSync(source), actualCode = fs.realpathSync(code), actualRepo = fs.realpathSync(repo);
  if ([actualSource, actualCode, actualRepo].some(p => inside(p, out)) && !inside(path.join(actualCode, '.migration/MIG2'), out)) throw new Error('Evidence output must be separate from source, repo and installed runtime');
  if (inside(actualSource, out) || inside(actualRepo, out) || fs.existsSync(out)) throw new Error('Choose a fresh evidence directory outside source/repo');
  const guard = path.join(path.dirname(fileURLToPath(import.meta.url)), 'mig_verify_guard.mjs');
  if (!fs.existsSync(guard)) throw new Error('Verification guard is absent');
  const kernelSandbox = process.platform === 'darwin';
  if (kernelSandbox && !fs.existsSync('/usr/bin/sandbox-exec')) throw new Error('Required kernel sandbox-exec is unavailable; refusing daemon verification');
  fs.mkdirSync(out, { recursive: false });
  const work = path.join(out, 'work'), stats = { files: 0, bytes: 0, excluded: 0, linksSkipped: 0 };
  copyState(actualSource, work, stats);
  const pd = path.join(work, 'phaseD'), evidence = path.join(work, '.verification');
  for (const rel of ['jobs/queue', 'box/queue', 'box/queue2', 'box/queue-vps', 'box/queue-vps2', 'events', 'logs', 'run']) fs.mkdirSync(path.join(pd, rel), { recursive: true });
  for (const rel of ['advreview/state', 'advreview/args', 'tmp']) fs.mkdirSync(path.join(work, rel), { recursive: true });
  fs.mkdirSync(evidence); fs.writeFileSync(path.join(evidence, 'bash-env.sh'), shellPrelude, { mode: 0o600 });
  const profile = path.join(evidence, 'sandbox.sb');
  fs.writeFileSync(profile, sandboxProfile(fs.realpathSync(work)), { mode: 0o600 });
  if (!fs.existsSync(path.join(pd, 'final_gate.log'))) fs.writeFileSync(path.join(pd, 'final_gate.log'), '');
  const overrides = { HPW_WORK: work, HPW_PD: pd, HPW_REPO: actualRepo, HPW_KIT: path.join(actualCode, 'mac-kit'), HPW_LOCAL_MAC: '1',
    HPW_CODEX_HOME: path.join(evidence, 'accounts/mac'), HPW_CODEX_X20: path.join(evidence, 'accounts/x20'), HPW_CODEX_CX: path.join(evidence, 'accounts/cx'),
    HPW_CLAUDE_HOME: path.join(evidence, 'accounts/claude'), HPW_CLAUDE_REVIEW: path.join(evidence, 'accounts/review'), HPW_CLAUDE_KEY_FILE: path.join(evidence, 'absent-provider-key'),
    HPW_SSH_KEY: path.join(evidence, 'absent-ssh-key'), HPW_TMP: path.join(work, 'tmp'), HPW_MAC_LOCK_ROOT: path.join(work, '.locks'), HPW_MAC_GPU_SLOTS: '3',
    HPW_DRY_RUN: '1', HPW_ONCE: '1', MAX_JOBS: '8', MAC_SLOTS: '8', MAC_GPU_SLOTS: '3', CI_HOST: 'vps2',
    HP_REDO_WORK: work, HP_REDO_GIT: actualRepo, TWINPICK_DIR: path.join(work, 'advreview'), TWINPICK_LOG: path.join(pd, 'final_gate.log') };
  Object.assign(process.env, overrides);
  // This verifier owns the disposable clone. Materialize only pending inputs;
  // running/done records and logs keep their original bytes and offsets.
  const paths = await import(pathToFileURL(path.join(actualCode, 'phaseD/migrate_paths.mjs')).href);
  const groups = [['advreview/args', /\.json$/], ['phaseD/jobs', /\.md$/], ['phaseD/jobs/phaseE', /\.draft$/],
    ...['jobs/queue', 'box/queue', 'box/queue2', 'box/queue-vps', 'box/queue-vps2'].map(d => ['phaseD/' + d, /\.job$/])];
  let pathsChanged = 0;
  for (const [relative, pattern] of groups) {
    const dir = path.join(work, relative); if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !pattern.test(entry.name)) continue;
      const file = path.join(dir, entry.name), old = fs.readFileSync(file, 'utf8'), next = paths.rewriteLegacyPaths(old, overrides);
      if (next !== old) { fs.writeFileSync(file, next); pathsChanged++; }
    }
  }
  const controller = await import(pathToFileURL(path.join(actualCode, 'phaseD/daemonctl.mjs')).href);
  // Include both optional monitors without inspecting either real account home.
  const plan = controller.daemonPlan({ work, scriptPD: path.join(actualCode, 'phaseD'), exists: () => true });
  plan.push({ name: 'selfcheck', command: process.execPath, args: [path.join(actualCode, 'phaseD/selfcheck.mjs')] });
  const known = new Set(['depsd', 'stallwatch', 'specq', 'overflow', 'fillq', 'twinauto', 'dailyretro', 'noibo_ci', 'gpusmoke', 'hostq', 'vpssync', 'vpssync2', 'boxq', 'balwatch', 'lowcredit', 'maintwatch', 'approach_ok', 'advwatch', 'twinpick', 'x20_pace', 'q9watch', 'caffeinate', 'selfcheck']);
  const supported = { depsd: ['--dry', '--once'], stallwatch: ['--dry', '--once'], specq: ['--dry', '--once'], overflow: ['--dry', '--once'], fillq: ['--dry-run'],
    twinauto: ['--once', '--dry', '--no-ssh'], noibo_ci: ['--list'], hostq: ['--dry', '--once'], twinpick: ['--once'], selfcheck: ['--dry', '--quick'] };
  const tag = completedTag(work), results = [];
  for (const item of plan) {
    const eventFile = path.join(evidence, item.name + '.events.jsonl');
    let mode = supported[item.name] ? 'native-bounded-mode' : 'guarded-first-cycle-native-mode-absent';
    let args = [...item.args, ...(supported[item.name] || [])], skip = '';
    if (!known.has(item.name)) skip = 'Unknown daemon: a reviewed adapter is required';
    if (item.name === 'gpusmoke') { if (tag) { args.push('--once', tag, '--dry'); mode = 'native-tag-plan'; } else skip = 'No completed BOX job in copied state for required --once TAG; --dry alone would run a daemon'; }
    if (item.name === 'maintwatch') mode = 'invalid-default-plan-no-maintenance-schedule';
    if (item.name === 'caffeinate') skip = 'Power assertion has no once/dry interface; inspect controller plan only';
    if (skip) { results.push({ name: item.name, mode, status: 'diagnostic-skipped', reason: skip }); continue; }
    const env = Object.fromEntries(['PATH', 'HOME', 'USER', 'LOGNAME', 'LANG', 'LC_ALL', 'TERM'].filter(k => process.env[k]).map(k => [k, process.env[k]]));
    Object.assign(env, overrides, { TMPDIR: path.join(work, 'tmp'), TMP: path.join(work, 'tmp'), TEMP: path.join(work, 'tmp'),
      MIG_VERIFY_CLONE: work, MIG_VERIFY_CODE: actualCode, MIG_VERIFY_REPO: actualRepo, MIG_VERIFY_EVENTS: eventFile,
      BASH_ENV: path.join(evidence, 'bash-env.sh'), NODE_OPTIONS: `--import=${pathToFileURL(guard).href}`,
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_OPTIONAL_LOCKS: '0' });
    const result = await run(kernelSandbox ? '/usr/bin/sandbox-exec' : item.command, kernelSandbox ? ['-f', profile, item.command, ...args] : args, env, work), events = readEvents(eventFile);
    const guardSeen = events.some(e => e.event === 'guard-active'), blocked = events.filter(e => e.event === 'blocked').map(e => e.kind), boundedCycle = events.some(e => e.event === 'bounded-cycle');
    const status = result.timedOut ? 'timeout' : !guardSeen ? 'guard-not-observed' : item.name === 'maintwatch' ? 'diagnostic-invalid-start-plan' : !supported[item.name] && item.name !== 'gpusmoke' ? 'diagnostic-native-mode-absent' : blocked.length ? 'diagnostic-guard-blocked' : result.code === 0 ? 'pass' : 'diagnostic-nonzero';
    fs.writeFileSync(path.join(out, item.name + '.log'), sanitize(result.stdout + '\n' + result.stderr));
    results.push({ name: item.name, mode, status, code: result.code, signal: result.signal, durationMs: result.durationMs, timedOut: result.timedOut, capped: result.capped,
      guardSeen, boundedCycle, kernelSandbox, blocked: [...new Set(blocked)], stdoutBytes: Buffer.byteLength(result.stdout), stderrBytes: Buffer.byteLength(result.stderr),
      outputSha256: crypto.createHash('sha256').update(result.stdout).update(result.stderr).digest('hex') });
    console.log(`MIG_VERIFY_DAEMON ${item.name} status=${status} code=${result.code} guard=${guardSeen} blocked=${blocked.length}`);
  }
  const result = { version: 1, source: actualSource, code: actualCode, repo: actualRepo, out, work, cloned: { ...stats, copyMode: 'COPYFILE_FICLONE (APFS copy-on-write when supported)' }, kernelSandbox, providerOrVpsCallsAllowed: false,
    optionalAccountPolicy: 'Both optional monitors included with isolated absent account paths; real account homes were not inspected',
    results, pathsChanged, passed: results.filter(r => r.status === 'pass').length, diagnostics: results.filter(r => r.status !== 'pass').length,
    healthyCutoverCertificate: false, note: 'Native-mode gaps, maintenance schedule, caffeinate and copied running state require explicit cutover review' };
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(`MIG_VERIFY_SUMMARY total=${results.length} passed=${result.passed} diagnostics=${result.diagnostics} result=${path.join(out, 'result.json')}`);
  process.exitCode = results.some(r => ['timeout', 'guard-not-observed'].includes(r.status)) ? 1 : 0;
}
main().catch(e => { console.error(`MIG_VERIFY_ERROR ${sanitize(e.message)}`); process.exitCode = 1; });
