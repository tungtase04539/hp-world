// Isolated hp-testlink entry point. Not used by the production image CMD.
// Mirrors online_verify_fixture's local JWT verification and non-TLS local PG.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createLocalJWKSet, importJWK, SignJWT } from '../node_modules/jose/dist/webapi/index.js';
import { loadConfig } from '../src/config.js';
import { startServer, FEATURES } from '../src/main.js';
import { createSupabaseVerifier } from '../src/api/supabase.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { httpError } from '../src/http/router.js';
import { POLICY_VERSION } from '../../js/shared/policy.js';

if (process.env.HP_TESTLINK !== 'local-only') throw new Error('Dedicated testlink Compose required');
if (process.argv.includes('--migrate')) {
  const db = await createDb({ driver: 'pg', url: process.env.TESTLINK_MIGRATION_URL, schema: 'game', backgroundOnly: true, poolMax: 1 });
  try {
    for (const role of ['anon', 'authenticated', 'hp_game']) {
      if (!await db.one('SELECT 1 FROM pg_roles WHERE rolname=$1', [role])) await db.exec(`CREATE ROLE ${role}${role === 'hp_game' ? ' LOGIN' : ''}`);
    }
    // Password is generated locally and restricted to base64url; never log SQL.
    if (!/^[A-Za-z0-9_-]{24,}$/.test(process.env.DB_PASSWORD || '')) throw new Error('Invalid local DB password');
    await db.exec(`ALTER ROLE hp_game PASSWORD '${process.env.DB_PASSWORD}'`);
    await db.exec('CREATE SCHEMA IF NOT EXISTS game; CREATE SCHEMA IF NOT EXISTS auth; CREATE TABLE IF NOT EXISTS auth.users(id uuid PRIMARY KEY);');
    const migrations = await migrate(db);
    console.log(JSON.stringify({ localTest: true, migrations }));
  } finally { await db.close(); }
} else {
  const loaded = loadConfig({ envFile: null });
  if (!loaded.db.url.includes('@db:5432/hp_testlink')) throw new Error('Only the Compose test database is allowed');
  const config = { ...loaded, db: { ...loaded.db, requireSsl: false } };
  const identity = JSON.parse(fs.readFileSync('/run/secrets/testlink_identity.json', 'utf8'));
  const privateKey = await importJWK(identity.privateKey, 'ES256');
  const supabaseConfig = { url: 'https://hp-testlink.invalid', anonKey: 'local-fixture-only' };
  const verify = createSupabaseVerifier({ url: supabaseConfig.url, keySet: createLocalJWKSet({ keys: [identity.publicKey] }) });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const u = new URL(String(url));
    if (u.origin === supabaseConfig.url) {
      if (u.pathname !== '/auth/v1/user') throw new Error('Unsupported local identity operation');
      try {
        const p = await verify(String(options?.headers?.Authorization || '').replace(/^Bearer /, ''));
        return Response.json({ id: p.sub, is_anonymous: true, identities: [] });
      } catch { return Response.json({ error: 'unauthorized' }, { status: 401 }); }
    }
    if (u.hostname.endsWith('.supabase.co')) throw new Error('Production Supabase is forbidden in testlink');
    return realFetch(url, options);
  };
  const fixture = { async register(app) {
    app.http.get('/v1/auth/supabase/options', req => ({ enabled: true, testlinkGuest: true, url: req.headers.origin?.startsWith('http://') ? config.publicHttpUrl : 'https://play.phocang.app', anonKey: 'local-fixture-only', siteKey: '', policyVersion: POLICY_VERSION }));
    app.http.post('/v1/testlink/anonymous', async () => {
      const id = crypto.randomUUID();
      // Auth is owned by postgres; hp_game intentionally has no Auth write grant.
      const db = await createDb({ driver: 'pg', url: process.env.TESTLINK_MIGRATION_URL, schema: 'game', backgroundOnly: true, poolMax: 1 });
      try { await db.query('INSERT INTO auth.users(id) VALUES($1)', [id]); } finally { await db.close(); }
      const expiresIn = 7 * 86400;
      const token = await new SignJWT({ role: 'authenticated', is_anonymous: true, app_metadata: { providers: ['anonymous'] } })
        .setProtectedHeader({ alg: 'ES256', kid: identity.publicKey.kid }).setSubject(id).setAudience('authenticated')
        .setIssuer(supabaseConfig.url + '/auth/v1').setIssuedAt().setExpirationTime(expiresIn + 's').sign(privateKey);
      return { access_token: token, token_type: 'bearer', expires_in: expiresIn, expires_at: Math.floor(Date.now() / 1000) + expiresIn, user: { id, is_anonymous: true } };
    }, { rateLimit: req => app.get('ratelimit').checkHttp('authVerifyIp', req.ip, { ip: true }) });
  } };
  const app = await startServer({ config, supabaseConfig, supabaseVerify: verify, features: [['testlink-identity', fixture], ...FEATURES] });
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await app.stop(sig); process.exit(0); });
}
