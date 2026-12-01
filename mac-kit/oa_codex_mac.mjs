import * as HPW from '../phaseD/env.mjs';
// Portable counterpart of tools/ai/oa_codex.mjs. Uses this Mac's own account.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checked, run } from './process.mjs';
import { plainFile, safePath } from './protocol.mjs';

const kit = path.dirname(fileURLToPath(import.meta.url));
export function accountEnv(source = process.env) {
  const result = {};
  // Do not inherit laptop/provider credentials, Claude credentials, or relay config.
  for (const name of ['HOME','USER','LOGNAME','PATH','LANG','LC_ALL','TMPDIR','SHELL','TERM',
    'CHROME_PATH','BLENDER_PATH','PW_PATH','NODE_PATH','HPW_MAC_WORK','HPW_MAC_REPO',
    'HPW_WORK','HPW_REPO','HPW_PD','HPW_CODEX_HOME','HPW_MAC_GPU_SLOTS','HPW_MAC_LOCK_ROOT','HPW_MAC_GPU_LEASE','HPWORLD_GPU_LOCK','HPW_GPU','HPW_GPU_SLOTS'])
    if (source[name] !== undefined) result[name] = source[name];
  result.CODEX_HOME = source.HPW_CODEX_HOME || (source.HOME ? path.join(source.HOME, '.codex-mac') : HPW.HPW_CODEX_HOME);
  result.NODE_OPTIONS = `--import=${pathToFileURL(path.join(kit, 'mac_compat.mjs')).href}`;
  result.HPW_NO_PUSH = '1'; result.HPW_NO_DEPLOY = '1';
  return result;
}
export async function executeCodex({ cwd, taskFile, out, model = 'gpt-6.1-sol', timeoutMin = 180, signal, env = process.env, onSpawn }) {
  const work = path.resolve(env.HPW_WORK || env.HPW_MAC_WORK || HPW.HPW_WORK);
  safePath(work, path.relative(work, cwd).split(path.sep).join('/'));
  const top = await checked('git', ['-C', cwd, 'rev-parse', '--show-toplevel']);
  if (path.resolve(top) !== path.resolve(cwd) || !cwd.startsWith(path.join(work, 'macq', 'wt') + path.sep)) throw new Error('Codex requires a Mac job worktree');
  plainFile(taskFile);
  // Keep the repository's prompt/secret guard, but never import its Windows CLI wrapper.
  const { guardText } = await import(pathToFileURL(path.join(cwd, 'tools/ai/ds_min.mjs')).href);
  // Luật cứng (10/11, chạy không sandbox): như HOST_RULES của tools/ai/oa_codex.mjs trên laptop.
  const MAC_RULES = HPW.MAC_HOST_RULES;
  const task = MAC_RULES + guardText(fs.readFileSync(taskFile, 'utf8'), 'oa_codex_mac');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // 10/11: Codex 0.162.1 workspace-write luôn để .git chỉ đọc (kể cả --add-dir .git) ⇒ không commit được (MAC_ONBOARD: index.lock bị chặn).
  // Mac chỉ chạy Codex CHÍNH HÃNG (không relay) ⇒ áp chính sách laptop chủ dự án đã duyệt: không sandbox; cấm push/deploy = MAC_RULES ở đầu task + remote của repo Mac đặt pushurl "no-push" (setup 10/11).
  const args = ['exec', '-m', model, '-c', 'model_reasoning_effort="max"', '-s', 'danger-full-access',
    '-C', cwd, '--add-dir', work, '--add-dir', path.join(env.HPW_REPO || env.HPW_MAC_REPO || HPW.HPW_REPO, '.git'),
    '--json', '-o', `${out}.last.md`, '-'];
  const t0 = Date.now();
  const r = await run('codex', args, { cwd, env: accountEnv(env), input: task,
    outputFile: `${out}.jsonl`, timeoutMs: timeoutMin * 60000, maxBytes: 256 * 1024 * 1024, signal, onSpawn });
  fs.writeFileSync(`${out}.stderr.log`, r.stderr, { mode: 0o600 });
  let completed = false, failed = false, usage = null;
  for (const line of fs.readFileSync(`${out}.jsonl`, 'utf8').split('\n')) {
    try { const j = JSON.parse(line); if (j.type === 'turn.completed') { completed = true; usage = j.usage || null; } if (j.type === 'turn.failed') failed = true; } catch {}
  }
  const last = fs.existsSync(`${out}.last.md`) ? fs.readFileSync(`${out}.last.md`, 'utf8') : '';
  const ok = r.code === 0 && !r.timedOut && !r.aborted && !r.overflow && completed && !failed && !!last.trim();
  const summary = { ok, code: r.code, timedOut: r.timedOut, ms: Date.now()-t0, usage, out };
  fs.appendFileSync(path.join(work, 'macq', 'codex_spend.jsonl'), JSON.stringify({ ...summary, model, at: new Date().toISOString() }) + '\n', { mode: 0o600 });
  return summary;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const get = (name, fallback) => { const i = process.argv.indexOf('--'+name); return i < 0 ? fallback : process.argv[i+1]; };
  const result = await executeCodex({ cwd: get('cwd'), taskFile: get('task-file'), out: get('out'), model: get('model','gpt-6.1-sol'), timeoutMin: Number(get('timeout-min','180')) });
  console.log(JSON.stringify(result)); process.exitCode = result.ok ? 0 : 1;
}
