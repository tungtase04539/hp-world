import { googleSubject, verifiedGoogleSubject, syncGoogleIdentity } from './linked-identity.js';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { httpError } from '../http/router.js';
import { ageFromYear, parseTurnstileFile } from './operations.js';
import { entryName } from '../../../js/shared/entry-name.js';
import { POLICY_VERSION } from '../../../js/shared/policy.js';

export function loadSupabase(env = process.env, files = fs) {
  let u, anonKey;
  try {
    let c = { url: env.SUPABASE_URL, anonKey: env.SUPABASE_ANON_KEY };
    const configPath = env.SUPABASE_CONFIG_FILE || 'C:/Users/Admin/.supabase/phocang.json';
    if (c.url !== undefined && typeof c.url !== 'string') throw new Error();
    if (!c.url) {
      if (!files.existsSync(configPath)) return null;
      c = JSON.parse(files.readFileSync(configPath, 'utf8'));
    }
    if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.url !== 'string' ||
        typeof c.anonKey !== 'string' || !c.anonKey.trim()) throw new Error();
    anonKey = c.anonKey;
    u = new URL(c.url);
    // Check the spelling too: URL parsing can erase empty credentials, suffixes and dot paths.
    const roots = [u.origin, u.origin + '/', u.origin + ':443', u.origin + ':443/'];
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.pathname !== '/' ||
        u.search || u.hash || !roots.includes(c.url)) throw new Error();
  } catch {
    throw new Error('Invalid Supabase identity configuration');
  }
  if (u.hostname !== 'jenbqabgxlnefxaoxeoc.supabase.co') throw new Error('Unexpected Phocang identity project');
  return { url: u.origin, anonKey };
}

export function createSupabaseVerifier({ url, keySet } = {}) {
  const keys = keySet || createRemoteJWKSet(new URL(url + '/auth/v1/.well-known/jwks.json'), { timeoutDuration: 5000 });
  return async token => {
    try {
      if (typeof token !== 'string' || token.length > 8192) throw new Error();
      const { payload } = await jwtVerify(token, keys, { issuer: url + '/auth/v1', audience: 'authenticated', algorithms: ['ES256', 'RS256'], requiredClaims: ['exp', 'sub', 'iat'] });
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.sub) || payload.role !== 'authenticated' || typeof payload.is_anonymous !== 'boolean') throw new Error();
      return payload;
    } catch { throw httpError(401, 'supabase_bad_token'); }
  };
}

export function registerSupabase(app, { deleteUser } = {}) {
  // Tests never read the owner's configuration or secrets.
  const c = app.has('supabaseConfig') ? app.get('supabaseConfig') : app.config.env === 'test' ? null : loadSupabase();
  if (!c && app.config.env === 'production' && app.config.db?.schema === 'game')
    throw new Error('Supabase identity configuration required for production game schema');
  const verify = c && (app.has('supabaseVerify') ? app.get('supabaseVerify') : createSupabaseVerifier(c));
  let siteKey = c?.siteKey || process.env.TURNSTILE_SITE_KEY || '';
  if (c && app.config.env !== 'test' && fs.existsSync('C:/Users/Admin/.cloudflare/turnstile.json')) siteKey = parseTurnstileFile(fs.readFileSync('C:/Users/Admin/.cloudflare/turnstile.json', 'utf8')).siteKey;
  app.http.get('/v1/auth/supabase/options', () => ({ enabled: !!c, ...(c ? {url:c.url,anonKey:c.anonKey} : {}), siteKey, policyVersion: POLICY_VERSION }));
  const { db } = app, auth = app.get('auth');
  const subjectHash = subject => crypto.createHmac('sha256', app.config.secrets.recoveryPepper).update('supabase:' + subject).digest('hex');
  app.http.post('/v1/auth/supabase/session', async req => {
    if (!c) throw httpError(404, 'supabase_disabled');
    const b = req.json || {};
    const lim = app.get('ratelimit').checkHttp('authVerifyIp', req.ip, { ip: true });
    if (lim) throw httpError(429, 'rate_limited', { retryAfterS: lim.retryAfterS });
    const p = await verify(b.supabaseToken);
    const subjectLimit = app.get('ratelimit').checkHttp('authLoginSubject', 'supabase:'+p.sub);
    if (subjectLimit) throw httpError(429, 'rate_limited', { retryAfterS: subjectLimit.retryAfterS });
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(b.deviceId || '')) throw httpError(400, 'device_invalid');
    // An existing game token may only be updated by its own Supabase identity.
    const current = b.accessToken ? await auth.verifyAccess(b.accessToken) : null;
    if (b.accessToken && !current) throw httpError(401, 'unauthorized');
    const google = p.is_anonymous === false && Array.isArray(p.app_metadata?.providers) && p.app_metadata.providers.includes('google');
    const providerSub = google ? await verifiedGoogleSubject(c, b.supabaseToken, p.sub, app.has('supabaseUserFetch') ? app.get('supabaseUserFetch') : fetch) : null;
    const out = await db.tx(async q => {
      await q.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['supabase:' + p.sub]);
      if (await q.one('SELECT 1 FROM revoked_supabase_subjects WHERE subject_hash=$1', [subjectHash(p.sub)])) throw httpError(401, 'unauthorized');
      let row = await q.one(`SELECT a.*, c.nickname, c.discriminator, c.display_name,c.n1_gender FROM supabase_accounts s JOIN accounts a ON a.id=s.account_id LEFT JOIN characters c ON c.account_id=a.id WHERE s.subject=$1`, [p.sub]);
      // D14 may already have a character with this Auth UUID before D9's mapping table was installed.
      // Only the signed sub can adopt that exact id; never move an unrelated character or its economy.
      if (!row) {
        const legacy = await q.one(`SELECT a.*,c.nickname,c.discriminator,c.display_name,c.n1_gender FROM accounts a LEFT JOIN characters c ON c.account_id=a.id WHERE a.id=$1`,[p.sub]);
        if (legacy) {
          if (current && legacy.id !== current.sub) throw httpError(409,'identity_conflict');
          if (legacy.status !== 'active') throw httpError(403,'banned');
          if (!['16-17','18+'].includes(legacy.age_band)) throw httpError(403,'age_blocked');
          if (b.policyVersion !== POLICY_VERSION || b.acceptTerms !== true) throw httpError(400,'terms_required');
          await q.query('INSERT INTO supabase_accounts(subject,account_id) VALUES($1,$1)',[p.sub]);
          await q.query('INSERT INTO account_terms(account_id,version,accepted_at) VALUES($1,$2,now()) ON CONFLICT DO NOTHING',[p.sub,POLICY_VERSION]);
          row = legacy;
        }
      }
      if (current && (!row || row.id !== current.sub)) throw httpError(409, 'identity_conflict');
      if (!row) {
        const band = ageFromYear(b.birthYear);
        if (b.policyVersion !== POLICY_VERSION || b.acceptTerms !== true) throw httpError(400, 'terms_required');
        const nickname = typeof b.nickname === 'string' ? b.nickname.normalize('NFC').trim() : '';
        const nc = entryName(nickname);
        if (app.has('chat') && !app.get('chat').nicknameCheck(nickname)?.ok) throw httpError(400, 'nick_invalid');
        if (!nc?.ok) throw httpError(400, 'nick_invalid');
        if (![0, 1].includes(b.gender)) throw httpError(400, 'bad_appearance');
        if (app.has('operations')) {
          const ops = app.get('operations');
          if (!ops.settings().registrationOpen || ops.active()) throw httpError(503, 'registration_closed');
          await ops.quota(q, req.ip);
        }
        // Serialize name reservation; no duplicate nickname even across concurrent registrations.
        await q.query('SELECT pg_advisory_xact_lock(hashtext(lower($1)))', ['nickname:' + nickname]);
        if (await q.one('SELECT 1 FROM characters WHERE lower(nickname)=lower($1)', [nickname])) throw httpError(409, 'nick_taken');
        // D14 game.accounts.id references auth.users(id). Keep the verified Supabase UUID from creation onward.
        row = await q.one(`INSERT INTO accounts(id,kind,age_band,age_set_at,last_seen) VALUES($1,'guest',$2,now(),now()) RETURNING *`, [p.sub,band]);
        await q.query('INSERT INTO supabase_accounts(subject,account_id) VALUES($1,$2)', [p.sub, row.id]);
        const appearance = crypto.randomBytes(8); appearance[6] = 0xa0 | (b.gender << 2); appearance[7] = 0;
        const ch = await q.one(`INSERT INTO characters(account_id,nickname,discriminator,display_name,appearance,n1_gender) VALUES($1,$2,0,$2,$3,$4) RETURNING nickname,discriminator,display_name,n1_gender`, [row.id, nickname, appearance, b.gender]);
        Object.assign(row, ch);
        await q.query('INSERT INTO account_terms(account_id,version,accepted_at) VALUES($1,$2,now())', [row.id, POLICY_VERSION]);
      }
      if (row.status !== 'active') throw httpError(403, 'banned');
      if (!['16-17','18+'].includes(row.age_band)) throw httpError(403,'age_blocked');
      await syncGoogleIdentity(q, row.id, providerSub ? googleSubject(app.config.secrets.recoveryPepper, providerSub) : null);
      await q.query('UPDATE supabase_accounts SET google_linked=$2 WHERE subject=$1', [p.sub, google]);
      await q.query('UPDATE accounts SET google_linked_at=CASE WHEN $2 THEN COALESCE(google_linked_at,now()) ELSE NULL END WHERE id=$1', [row.id, google]);
      return { row, google, refresh: await auth.newRefresh(q, row.id, b.deviceId) };
    });
    const live = app.has('sessions') ? app.get('sessions').get(out.row.id) : null;
    if (live && app.has('trust')) await app.get('trust').reload(live);
    const result = await auth.session(out.row,out.refresh);
    result.account.gender = out.row.n1_gender === 1 ? 'female' : 'male';
    return { ...result, googleLinked: out.google };
  });
  app.provide('supabaseIdentity', {
    enabled: !!c,
    async prepareErase(q,accountId) {
      const s=await q.one('SELECT subject FROM supabase_accounts WHERE account_id=$1',[accountId]);
      if(!s)return;
      await q.query('SELECT pg_advisory_xact_lock(hashtext($1))',['supabase:'+s.subject]);
      await q.query('INSERT INTO revoked_supabase_subjects(subject_hash) VALUES($1) ON CONFLICT DO NOTHING',[subjectHash(s.subject)]);
      await q.query('DELETE FROM supabase_accounts WHERE account_id=$1',[accountId]);
      await q.query('DELETE FROM account_terms WHERE account_id=$1',[accountId]);
    },
    async canMic(accountId) {
      const r = await db.one(`SELECT s.google_linked,a.status,a.age_band FROM supabase_accounts s JOIN accounts a ON a.id=s.account_id WHERE s.account_id=$1`, [accountId]);
      return r?.google_linked === true && r.status === 'active' && ['16-17', '18+'].includes(r.age_band);
    },
    async erase(accountId) {
      const s = await db.one('SELECT subject FROM supabase_accounts WHERE account_id=$1', [accountId]);
      if (!s) return;
      if (deleteUser) await deleteUser(s.subject);
      else {
        const key = process.env.SUPABASE_SERVICE_ROLE_KEY || fs.readFileSync(process.env.SUPABASE_SERVICE_ROLE_FILE || 'C:/Users/Admin/.supabase/phocang_service_role.txt', 'utf8').trim();
        const r = await fetch(c.url + '/auth/v1/admin/users/' + encodeURIComponent(s.subject), { method: 'DELETE', headers: { apikey: key, authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(10000) });
        if (!r.ok && r.status !== 404) throw new Error('Identity deletion failed; retry required');
      }
      await db.tx(async q => {
        await q.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['supabase:' + s.subject]);
        await q.query('INSERT INTO revoked_supabase_subjects(subject_hash) VALUES($1) ON CONFLICT DO NOTHING', [subjectHash(s.subject)]);
        await q.query('DELETE FROM supabase_accounts WHERE account_id=$1', [accountId]);
        await q.query('DELETE FROM account_terms WHERE account_id=$1', [accountId]);
      });
    },
  });
}
