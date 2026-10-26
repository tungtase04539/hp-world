// Generates only local test credentials; never reads or creates a tunnel token.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { generateSecrets } from '../../server/src/config.js';
const privateDir = 'C:/Users/Admin/.hp-testlink';
fs.mkdirSync(privateDir, { recursive: true });
const runtime = path.join(privateDir, 'runtime.env');
if (!fs.existsSync(runtime)) {
  // Never regenerate passwords if persistent volume data might already exist.
  const volumes = execFileSync('docker', ['volume', 'ls', '--format', '{{.Name}}'], { encoding: 'utf8', windowsHide: true });
  if (volumes.split(/\r?\n/).includes('hp-testlink_pgdata')) throw new Error('Existing test DB volume without runtime secrets; recover the original secrets');
  const secrets = generateSecrets();
  fs.writeFileSync(runtime, Object.entries({ ...secrets,
    DB_URL: `postgres://hp_game:${secrets.DB_PASSWORD}@db:5432/hp_testlink`,
    TESTLINK_MIGRATION_URL: `postgres://postgres:${secrets.DB_PASSWORD}@db:5432/hp_testlink`,
  }).map(([k, v]) => `${k}=${v}`).join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  fs.writeFileSync(path.join(privateDir, 'db_password.txt'), secrets.DB_PASSWORD, { flag: 'wx', mode: 0o600 });
}
for (const file of ['db_password.txt', 'runtime.env']) if (!fs.existsSync(path.join(privateDir, file))) throw new Error('Incomplete local runtime credentials: ' + file);
if (!fs.existsSync(path.join(privateDir, 'identity.json'))) {
  const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const publicKey = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'testlink-local', alg: 'ES256' };
  fs.writeFileSync(path.join(privateDir, 'identity.json'), JSON.stringify({ publicKey, privateKey: { ...pair.privateKey.export({ format: 'jwk' }), kid: publicKey.kid } }), { flag: 'wx', mode: 0o600 });
}
fs.writeFileSync(path.join(privateDir, 'supabase.json'), JSON.stringify({ url: 'https://hp-testlink.invalid', anonKey: 'local-fixture-only' }));
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true }).trim();
fs.writeFileSync(path.join(privateDir, 'compose.env'), `HP_TESTLINK_PRIVATE_DIR=${privateDir}\nHP_TESTLINK_BUILD=${sha}\nHP_TESTLINK_DIST=C:/Users/Admin/hp-world-work/rel/dist-phocang\n`);
console.log('Local test runtime prepared; no credential values printed. Source ' + sha);
