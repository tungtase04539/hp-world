// Single source for host paths. Importing performs no account or credential IO.
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const userHome = process.env.HPW_USER_HOME || os.homedir();
const setting = (name, fallback) => process.env[name] || fallback;
export const HPW_WORK = setting('HPW_WORK', path.join(userHome, 'hp-world-work'));
export const HPW_REPO = setting('HPW_REPO', path.join(userHome, 'hp-world'));
export const HPW_PD = setting('HPW_PD', path.join(HPW_WORK, 'phaseD'));
export const HPW_SCRIPT_PD = path.dirname(fileURLToPath(import.meta.url));
export const HPW_KIT = setting('HPW_KIT', path.resolve(HPW_SCRIPT_PD, '../mac-kit'));
export const HPW_SSH_KEY = setting('HPW_SSH_KEY', path.join(userHome, '.ssh/hp_vps_ed25519'));
export const HPW_CODEX_HOME = setting('HPW_CODEX_HOME', path.join(userHome, process.platform === 'win32' ? '.codex-hp' : '.codex-mac'));
export const HPW_CODEX_X20 = setting('HPW_CODEX_X20', path.join(userHome, '.codex-x20'));
export const HPW_CODEX_CX = setting('HPW_CODEX_CX', path.join(userHome, '.codex-hp'));
export const HPW_CLAUDE_HOME = setting('HPW_CLAUDE_HOME', path.join(userHome, '.claude'));
export const HPW_CLAUDE_REVIEW = setting('HPW_CLAUDE_REVIEW', path.join(userHome, '.claude-mac-review'));
export const HPW_CLAUDE_KEY_FILE = setting('HPW_CLAUDE_KEY_FILE', path.join(userHome, '.anthropic/console_key'));
export const HPW_TMP = setting('HPW_TMP', path.join(HPW_WORK, 'tmp'));
export const HPW_BREW_PREFIX = setting('HPW_BREW_PREFIX', '/opt/homebrew');
export const HPW_BASH = setting('HPW_BASH', path.join(HPW_BREW_PREFIX, 'bin/bash'));
export const HPW_CLAUDE_BIN = setting('HPW_CLAUDE_BIN', 'claude');
// Windows keeps the npm 0.162.1 installation, separate from the older app on PATH.
export const HPW_CODEX_BIN = setting('HPW_CODEX_BIN', process.platform === 'win32'
  ? path.join(userHome, 'AppData/Roaming/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe')
  : 'codex');
export const HPW_CHROME = setting('CHROME_PATH', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
export const HPW_LOCAL_MAC = setting('HPW_LOCAL_MAC', process.platform === 'darwin' ? '1' : '0');
export const HPW_MAC_LOCK_ROOT = setting('HPW_MAC_LOCK_ROOT', path.join(HPW_WORK, '.locks'));
export const HPW_MAC_GPU_SLOTS = setting('HPW_MAC_GPU_SLOTS', '3');
export const HPW_DRY_RUN = process.env.HPW_DRY_RUN === '1' || process.argv.includes('--dry');
export const MAC_HOST_RULES = 'MAC HOST RULES (binding): work only inside your -C worktree and the paths the task names; NEVER git push, NEVER deploy (no wrangler/pages/server restarts), NEVER read, print or copy credentials, keys, tokens, auth homes (~/.codex*, ~/.claude*, ~/.ssh); no sudo; commit only on your own branch. PRODUCTION BAN (MIG3 17/11): the live Phố Cảng game server runs on the Mac Studio in OrbStack Docker (compose project phocang-prod, data and secrets in ~/.hp-prod) and shares that Docker VM with review/job containers. NEVER touch any container, volume, network or image named phocang-prod* (no exec, logs, inspect, stop, rm, restart), NEVER read, list or copy ~/.hp-prod, NEVER run docker compose / docker-compose, orb / orbctl, docker system|volume|network prune or docker container stop|rm|kill; remove only your own rev-* containers by literal name. Any docker run you need must use --memory 3g --cpus 4 (or lower), one container at a time, removed when done.\n\n';
export const HPW_ONCE = HPW_DRY_RUN || process.env.HPW_ONCE === '1' || process.argv.includes('--once');
export function resolveAccount(lane = 'mac', { exists = fs.existsSync, log = console.error } = {}) {
  const requested = lane === 'x20' ? HPW_CODEX_X20 : ['cx', 'hp', '9Router'].includes(lane) ? HPW_CODEX_CX : HPW_CODEX_HOME;
  if (requested !== HPW_CODEX_HOME && !exists(requested)) {
    log(`CODEX_ACCOUNT_FALLBACK lane=${lane} account=mac (requested home absent)`);
    return { home: HPW_CODEX_HOME, lane: 'mac', fallback: true };
  }
  return { home: requested, lane: requested === HPW_CODEX_HOME ? 'mac' : lane, fallback: false };
}
export const hostEnv = {
 HPW_WORK, HPW_REPO, HPW_PD, HPW_SCRIPT_PD, HPW_KIT, HPW_SSH_KEY, HPW_CODEX_HOME, HPW_CODEX_X20, HPW_CODEX_CX,
 HPW_CLAUDE_HOME, HPW_CLAUDE_REVIEW, HPW_CLAUDE_KEY_FILE, HPW_TMP, HPW_BREW_PREFIX, HPW_BASH, HPW_CODEX_BIN, HPW_CLAUDE_BIN,
 HPW_CHROME, HPW_LOCAL_MAC, HPW_MAC_LOCK_ROOT, HPW_MAC_GPU_SLOTS,
 HPW_MAC_WORK: HPW_WORK, HPW_MAC_REPO: HPW_REPO,
 CODEX_HOME: HPW_CODEX_HOME, HP_CODEX_HOME: HPW_CODEX_HOME, CLAUDE_CONFIG_DIR: HPW_CLAUDE_REVIEW,
 TMPDIR: HPW_TMP + '/', TEMP: HPW_TMP, TMP: HPW_TMP, HPW_NO_PUSH: '1', HPW_NO_DEPLOY: '1',
};
const shellQuote = value => "'" + String(value).replaceAll("'", "'\\''") + "'";
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 if (process.argv.includes('--shell')) console.log(Object.entries(hostEnv).map(([k,v]) => `export ${k}=${shellQuote(v)}`).join('\n'));
 else if (process.argv.includes('--account')) console.log(resolveAccount(process.argv[process.argv.indexOf('--account') + 1]).home);
 else throw new Error('Use env.mjs --shell or --account mac|x20|cx');
}
