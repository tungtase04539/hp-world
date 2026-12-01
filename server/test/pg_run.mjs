// npm run test:pg — run the DB tests (and a full boot) against a throw-away Docker Postgres 17, then remove it.
// Env: PG_TEST_PORT (default 0 = ephemeral), PG_TEST_PROJECT (default unique project), PG_TEST_KEEP=1 keeps it.
// Needs Docker. Windows-safe (no shell features).
import { spawnSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishedPort } from './helpers/published_port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const requestedPort = process.env.PG_TEST_PORT || '0';
const project = process.env.PG_TEST_PROJECT || `hpmp-pgtest-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
const password = crypto.randomBytes(18).toString('base64url');
const env = { ...process.env, PG_TEST_PORT: requestedPort, PG_TEST_PASSWORD: password };
const compose = ['compose', '-p', project, '-f', path.join(here, 'pg-compose.yml')];

function docker(args, opts = {}) {
  const r = spawnSync('docker', [...compose, ...args], { env, stdio: 'inherit', ...opts });
  if (r.error) throw r.error;
  return r.status;
}

let code = 1;
try {
  console.log(`[test:pg] starting postgres:17 on 127.0.0.1:${requestedPort} (compose project ${project})`);
  if (docker(['up', '-d', '--wait']) !== 0) throw new Error('docker compose up failed');
  const binding = spawnSync('docker', [...compose, 'port', 'pg', '5432'], { env, encoding: 'utf8', windowsHide: true });
  if (binding.error || binding.status !== 0) throw new Error('docker compose port failed');
  const port = publishedPort(binding.stdout);
  const url = `postgres://hp:${password}@127.0.0.1:${port}/hp_test`;
  if(process.env.PG_TEST_PREVIEW==='1'&&docker(['exec','-T','pg','psql','-U','hp','-d','postgres','-v','ON_ERROR_STOP=1','-c','CREATE DATABASE hp_prod_prep_test'])!==0)throw new Error('preview test database creation failed');
  code = await new Promise((resolve) => {
    // every suite that honours TEST_DB_URL (integration 15/10/2026: + S2 core, S3 safety, cross-module integ)
    const suites = ['db.test.js', 'pg_boot.test.js', 'g5_inv.test.js', 'core_auth.test.js', 'core_session.test.js', 'integ.test.js', 'safety_chat.test.js', 'safety_admin.test.js', 'fix1_regress.test.js'];
    if (process.env.PG_TEST_D14 === '1') suites.push('supabase_db.test.js');
    if (process.env.PG_TEST_PREVIEW === '1') suites.push('prod_migration_plan.test.js');
    const p = spawn(process.execPath, ['--test', '--test-concurrency=1', ...suites.map((f) => path.join(here, f))],
      { env: { ...process.env, TEST_DB_URL: url, ...(process.env.PG_TEST_D14 === '1' ? { D14_TEST_DB_URL: url } : {}), ...(process.env.PG_TEST_PREVIEW==='1'?{PROD_PREVIEW_TEST_DB_URL:`postgres://hp:${password}@127.0.0.1:${port}/hp_prod_prep_test`}:{}) }, stdio: 'inherit' });
    p.on('exit', (c) => resolve(c ?? 1));
  });
} catch (e) {
  console.error('[test:pg]', e.message);
  code = 1;
} finally {
  if (process.env.PG_TEST_KEEP === '1') console.log('[test:pg] PG_TEST_KEEP=1: leaving the container running');
  else docker(['down', '-v']);
}
process.exit(code);
