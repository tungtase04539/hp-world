import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const files = new Set(['js/net/session.js', 'js/net/net.js', 'js/entry.js', 'js/ui3/update_notice.js',
  'server/src/game/life2.js', 'server/src/operational-alerts.js', 'server/src/alert-journal.js', 'server/src/alerts.js', 'server/src/api/auth.js',
  'tests/net/account_ui.test.mjs', 'tests/net/join_error_title.test.mjs', 'tests/net/nx34a_session_lifecycle.test.mjs',
  'tests/net/session_stale_store_logout.test.mjs', 'tests/match4v4/a_client.test.mjs', 'server/test/alert_admin.test.js']);
const cache = new Map();
export function baseSource(input) {
  if (typeof input !== 'string' && !(input instanceof URL)) return null;
  const absolute = input instanceof URL ? fileURLToPath(input) : path.resolve(input);
  const file = path.relative(root, absolute);
  if (!files.has(file)) return null;
  if (!cache.has(file)) cache.set(file, execFileSync('git', ['show', '168f87c1f039cb636d25ac9610764a0e0a279aed:' + file], { cwd: root, timeout: 15000 }));
  return cache.get(file);
}
export async function load(url, context, next) {
  if (url.startsWith('file:')) {
    const source = baseSource(new URL(url));
    if (source) return { format: 'module', shortCircuit: true, source };
  }
  return next(url, context);
}
