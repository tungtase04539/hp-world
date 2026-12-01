import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const STRICT = process.env.HP_TEST_STRICT === '1';

export function envSkip(id, { missing, owner, hint }) {
  if (!missing.length || STRICT) return false;
  return `ENV ${id}: missing ${missing.join(', ')} — ${hint} (owner ${owner}; HP_TEST_STRICT=1 runs it anyway)`;
}

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const gitCache = new Map();
export function gitHas(spec, cwd = repoRoot) {
  const key = `${cwd}\0${spec}`;
  if (!gitCache.has(key)) {
    try {
      gitCache.set(key, spawnSync('git', ['cat-file', '-e', spec], { cwd, stdio: 'ignore' }).status === 0);
    } catch { gitCache.set(key, false); }
  }
  return gitCache.get(key);
}

export const pathHas = file => Boolean(file) && existsSync(file);
export function cmdHas(command) {
  try { return spawnSync(command, ['--version'], { stdio: 'ignore' }).status === 0; }
  catch { return false; }
}
