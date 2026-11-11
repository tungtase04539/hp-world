import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { HPW_SCRIPT_PD } from '../../../phaseD/env.mjs';
import { shellEnv } from '../../../phaseD/ops2_test_support.mjs';

const probe = '[[ -n "${BASH_VERSION:-}" ]] || exit 41; printf "NX85_BASH\\t%s\\n" "$BASH_VERSION"';
export const settingKeys = ['HPW_BASH', 'HPW_USER_HOME', 'HPW_WORK', 'HPW_PD', 'HPW_REPO', 'HPW_TMP', 'HPW_MAC_LOCK_ROOT', 'HPW_ENV_SH', 'HPW_KIT'];

export function selectBash({ override = process.env.HPW_BASH, candidates } = {}) {
  const names = process.platform === 'win32' ? ['bash.exe', 'bash', 'sh.exe'] : ['bash'];
  const discovered = candidates ?? [
    ...(process.env.PATH || '').split(path.delimiter).filter(Boolean).flatMap(dir => names.map(name => path.resolve(dir, name))),
    '/usr/bin/bash', '/bin/bash', '/opt/homebrew/bin/bash', '/usr/local/bin/bash',
  ];
  assert.ok(Array.isArray(discovered) && discovered.every(p => typeof p === 'string' && path.isAbsolute(p)), 'NX85 discovery requires absolute candidate paths');
  const attempts = [];
  for (const executable of new Set([override, ...discovered].filter(Boolean))) {
    const attempt = { path: executable };
    attempts.push(attempt);
    try {
      assert.ok(path.isAbsolute(executable), 'absolute executable required');
      fs.accessSync(executable, fs.constants.X_OK);
      assert.ok(fs.statSync(executable).isFile(), 'regular executable required');
      const output = execFileSync(executable, ['--noprofile', '--norc', '-c', probe], {
        encoding: 'utf8', timeout: 1500, killSignal: 'SIGKILL', maxBuffer: 8192, windowsHide: true,
        env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, WINDIR: process.env.WINDIR },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const match = /^NX85_BASH\t(\d+)\.(\d+)[^\r\n]*\r?\n$/.exec(output);
      if (!match) { attempt.reason = 'not Bash'; continue; }
      attempt.version = output.trim().split('\t')[1];
      if (Number(match[1]) < 4) { attempt.reason = 'Bash version below 4'; continue; }
      attempt.reason = 'selected';
      return { bash: executable, version: attempt.version, attempts };
    } catch (error) {
      attempt.reason = error.code === 'ENOENT' ? 'absent' : error.code === 'ETIMEDOUT' ? 'probe deadline' : 'not executable Bash';
    }
  }
  const error = new Error(`NX85: no Bash >=4 available (${attempts.map(a => `${a.path}: ${a.reason}`).join('; ')})`);
  error.attempts = attempts;
  throw error;
}

export function createShellFixture(t, root, { pd = `${root}/phaseD` } = {}) {
  let selected;
  try {
    const candidates = process.env.NX85_BASH_CANDIDATES === undefined ? undefined : JSON.parse(process.env.NX85_BASH_CANDIDATES);
    selected = selectBash({ candidates });
  } catch (error) {
    t.diagnostic(`NX85_DISCOVERY ${JSON.stringify({ attempts: error.attempts || [], refused: true })}`);
    throw error;
  }
  const settings = {
    HPW_BASH: selected.bash, HPW_USER_HOME: `${root}/home`, HPW_WORK: root, HPW_PD: pd,
    HPW_REPO: `${root}/repo`, HPW_TMP: `${root}/tmp`, HPW_MAC_LOCK_ROOT: `${root}/locks`,
    HPW_ENV_SH: `${HPW_SCRIPT_PD}/env.sh`, HPW_KIT: path.resolve(HPW_SCRIPT_PD, '../mac-kit'),
  };
  for (const key of ['HPW_USER_HOME', 'HPW_WORK', 'HPW_PD', 'HPW_REPO', 'HPW_TMP', 'HPW_MAC_LOCK_ROOT']) fs.mkdirSync(settings[key], { recursive: true });
  const env = shellEnv({ ...settings, HPW_BREW_PREFIX: `${root}/brew` });
  // Exercise the real export round trip before either consumer script runs.
  const roundTrip = execFileSync(selected.bash, ['--noprofile', '--norc', '-c',
    'source "$HPW_ENV_SH" || exit; exec node --input-type=module -e \'console.log(JSON.stringify(Object.fromEntries(process.argv.slice(1).map(k=>[k,process.env[k]]))))\' "$@"',
    'nx85', ...settingKeys,
  ], { encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL', windowsHide: true, env, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.deepEqual(JSON.parse(roundTrip), settings, 'fixture paths and selected Bash must survive env.sh');
  t.diagnostic(`NX85_FIXTURE ${JSON.stringify({ ...selected, root, settings, roundTrip: true })}`);
  return { ...selected, env, settings };
}
