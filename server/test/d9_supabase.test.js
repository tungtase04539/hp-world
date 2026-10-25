import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from 'jose';
import { createSupabaseVerifier, registerSupabase, loadSupabase } from '../src/api/supabase.js';
import { bootCore, post, guest, deviceId } from './core_util.mjs';
import { googleSubject } from '../src/api/linked-identity.js';
import { POLICY_VERSION } from '../../js/demo_content.js';
const url = 'https://jenbqabgxlnefxaoxeoc.supabase.co', sub = '11111111-2222-4333-8444-555555555555';
test('D9 configuration: missing is disabled, D14 secret-file layout works, other projects refused',()=>{
  const files={existsSync:p=>p==='/run/secrets/supabase.json',readFileSync:()=>JSON.stringify({url,anonKey:'public-fixture'})};
  assert.equal(loadSupabase({},files),null);
  assert.equal(loadSupabase({SUPABASE_CONFIG_FILE:'/run/secrets/supabase.json'},files).url,url);
  assert.throws(()=>loadSupabase({SUPABASE_URL:'https://another-project.supabase.co',SUPABASE_ANON_KEY:'fixture'},files),/Unexpected/);
});
async function fixture() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...await exportJWK(publicKey), kid: 'd9', alg: 'ES256' };
  const verify = createSupabaseVerifier({ url, keySet: createLocalJWKSet({ keys: [jwk] }) });
  const sign = (claims = {}, key = privateKey) => new SignJWT({ role: 'authenticated', is_anonymous: true, ...claims }).setProtectedHeader({ alg: 'ES256', kid: 'd9' }).setSubject(claims.sub || sub).setIssuer(claims.iss || url+'/auth/v1').setAudience(claims.aud || 'authenticated').setIssuedAt().setExpirationTime(claims.exp || '5m').sign(key);
  return { verify, sign };
}
test('D9 JWKS: signature, expiry, issuer, audience, subject and role fail closed', async () => {
  const f = await fixture(); assert.equal((await f.verify(await f.sign())).sub, sub);
  for (const c of [{ exp: 1 }, { aud: 'anon' }, { iss: 'https://attacker.invalid' }, { sub: 'bad' }, { role: 'service_role' }, { is_anonymous: null }]) await assert.rejects(f.verify(await f.sign(c)), e => e.status === 401);
  const other = await generateKeyPair('ES256'); await assert.rejects(f.verify(await f.sign({}, other.privateKey)));
  await assert.rejects(f.verify('garbage'));
});
test('D9 identity transaction: consent, age, duplicate names, replay, linking, return on another device and takeover', async () => {
  const s = await bootCore(), f = await fixture();
  try {
    const b = await guest(s, 'Another');
    s.app.get('supabaseIdentity').enabled = true;
    assert.equal((await s.app.get('trust').inputs(b.account.id)).trustCap,0);
    // D14's actual FK contract, including Auth deletion cascading the game parent.
    await s.app.db.exec('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY)');
    await s.app.db.query('INSERT INTO auth.users(id) VALUES($1),($2),($3)',[sub,b.account.id,'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee']);
    await s.app.db.exec('ALTER TABLE accounts ADD CONSTRAINT d9_auth_fk FOREIGN KEY(id) REFERENCES auth.users(id) ON DELETE CASCADE');
    // Register isolated routes after boot with an injected real cryptographic verifier.
    s.app.provide('supabaseConfig', { url, anonKey: 'test-public' }); s.app.provide('supabaseVerify', f.verify);
    let verifiedUser = { id: sub, is_anonymous: false, identities: [{provider:'google',identity_data:{sub:'verified-google-fixture'}}] };
    s.app.provide('supabaseUserFetch', async () => ({ok:true,json:async()=>verifiedUser}));
    // Existing disabled routes are already registered: invoke handlers directly with a route collector.
    const routes = new Map(), services = new Map();
    let erased = 0, failDelete = false;
    registerSupabase({ ...s.app, http: { get: () => {}, post: (p, fn) => routes.set(p, fn) }, provide: (k,v) => services.set(k,v) }, { deleteUser: async subject => { assert.equal(subject,sub); if(failDelete)throw new Error('remote unavailable'); await s.app.db.query('DELETE FROM auth.users WHERE id=$1',[subject]); erased++; } });
    const call = b => routes.get('/v1/auth/supabase/session')({ json: b, ip: '127.0.0.1' });
    const token = await f.sign(), base = { supabaseToken: token, nickname: 'KhachBien', birthYear: 2000, gender: 1, acceptTerms: true, policyVersion: POLICY_VERSION, deviceId: deviceId() };
    await assert.rejects(call({ ...base, birthYear: 2020 }), e => e.code === 'age_blocked');
    assert.equal((await s.app.db.one('SELECT count(*) AS n FROM supabase_accounts')).n, 0);
    await assert.rejects(call({ ...base, acceptTerms: false }), e => e.code === 'terms_required');
    const a = await call(base), replay = await call({ ...base, nickname: 'Different' });
    assert.equal(a.account.id,sub);
    assert.equal(a.account.gender,'female');
    assert.equal(a.account.id, replay.account.id); assert.equal(replay.account.nickname, 'KhachBien');
    const race = await Promise.all([call(base),call(base)]);
    assert.ok(race.every(r=>r.account.id===a.account.id));
    assert.equal((await s.app.db.one('SELECT count(*) AS n FROM account_terms')).n, 1);
    assert.equal(await s.app.db.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[a.account.id]), null);
    assert.equal(await services.get('supabaseIdentity').canMic(a.account.id), false);
    assert.equal((await s.app.get('trust').inputs(a.account.id)).trustCap,0);
    await s.app.db.query('UPDATE accounts SET play_seconds=7200 WHERE id=$1',[a.account.id]);
    await s.app.db.query('UPDATE characters SET pos_x=123,pos_z=456 WHERE account_id=$1',[a.account.id]);
    const g = await f.sign({ is_anonymous: false, app_metadata: { providers: ['anonymous', 'google'] } });
    const googleHash=googleSubject(s.app.config.secrets.recoveryPepper,'verified-google-fixture');
    await s.app.db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)",[googleHash,b.account.id]);
    await assert.rejects(call({supabaseToken:g,deviceId:deviceId()}),e=>e.code==='identity_conflict');
    assert.equal(await services.get('supabaseIdentity').canMic(a.account.id),false);
    await s.app.db.query("DELETE FROM identities WHERE account_id=$1 AND provider='google'",[b.account.id]);
    const linked = await call({ supabaseToken: g, deviceId: deviceId(), accessToken: a.accessToken });
    assert.ok(await s.app.db.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[a.account.id]));
    assert.equal(linked.account.id, a.account.id); assert.equal(linked.googleLinked, true);
    assert.equal(await services.get('supabaseIdentity').canMic(a.account.id), true);
    // A verified Auth identity belongs to exactly one game account; metadata alone never supplies a subject.
    const realUser = verifiedUser;
    verifiedUser={id:b.account.id,is_anonymous:false,identities:[{provider:'google',identity_data:{sub:'stolen'}}]};
    await assert.rejects(call({supabaseToken:g,deviceId:deviceId()}), e=>e.code==='identity_conflict');
    verifiedUser={id:sub,is_anonymous:false,user_metadata:{sub:'untrusted-google-sub'},identities:[]};
    await assert.rejects(call({supabaseToken:g,deviceId:deviceId()}), e=>e.code==='identity_conflict');
    verifiedUser=realUser;
    await call({supabaseToken:token,deviceId:deviceId()});
    assert.equal(await s.app.db.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[a.account.id]),null);
    assert.equal(await services.get('supabaseIdentity').canMic(a.account.id),false);
    await call({supabaseToken:g,deviceId:deviceId()});
    const returned = await call({ supabaseToken: g, deviceId: deviceId() }); assert.equal(returned.account.id, a.account.id);
    assert.equal(returned.account.gender,'female');
    assert.equal((await s.app.db.one('SELECT play_seconds FROM accounts WHERE id=$1',[a.account.id])).play_seconds,7200);
    assert.equal((await s.app.db.one('SELECT pos_x FROM characters WHERE account_id=$1',[a.account.id])).pos_x,123);
    assert.equal((await s.app.get('trust').inputs(a.account.id)).trustCap,null);
    await assert.rejects(call({ supabaseToken: g, deviceId: deviceId(), accessToken: b.accessToken }), e => e.code === 'identity_conflict');
    const other = await f.sign({ sub: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee' });
    await assert.rejects(call({ ...base,supabaseToken:other,accessToken:a.accessToken }),e=>e.code==='identity_conflict');
    await assert.rejects(call({ ...base, supabaseToken: other }), e => e.code === 'nick_taken');
    await assert.rejects(s.app.db.tx(async q=>{
      await services.get('supabaseIdentity').prepareErase(q,a.account.id);
      assert.equal(erased,0,'D9 transaction must not delete Auth before D14 cleanup');
      assert.ok(await q.one('SELECT id FROM auth.users WHERE id=$1',[sub]));
      assert.equal((await q.one('SELECT count(*) AS n FROM supabase_accounts WHERE account_id=$1',[a.account.id])).n,0);
      throw Error('rollback prepare fixture');
    }),/rollback prepare fixture/);
    assert.equal((await s.app.db.one('SELECT count(*) AS n FROM account_terms')).n,1,'rollback keeps identity projection');
    failDelete=true;
    await assert.rejects(services.get('supabaseIdentity').erase(a.account.id),/remote unavailable/);
    assert.equal((await s.app.db.one('SELECT count(*) AS n FROM account_terms')).n,1);
    failDelete=false;
    await services.get('supabaseIdentity').erase(a.account.id);
    await services.get('supabaseIdentity').erase(a.account.id);
    assert.equal(erased,1);
    assert.equal((await s.app.db.one('SELECT count(*) AS n FROM account_terms')).n,0);
    await assert.rejects(call({ ...base, supabaseToken: g }), e => e.code === 'unauthorized');
    const legacyId='bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
    await s.app.db.query('INSERT INTO auth.users(id) VALUES($1)',[legacyId]);
    await s.app.db.query("INSERT INTO accounts(id,kind,age_band,play_seconds) VALUES($1,'guest','18+',9999)",[legacyId]);
    await s.app.db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name,pos_x) VALUES($1,'LegacyDock',1,'LegacyDock#0001',444)",[legacyId]);
    const legacyToken=await f.sign({sub:legacyId});
    await assert.rejects(call({supabaseToken:legacyToken,deviceId:deviceId()}),e=>e.code==='terms_required');
    const adopted=await call({supabaseToken:legacyToken,deviceId:deviceId(),acceptTerms:true,policyVersion:POLICY_VERSION});
    assert.equal(adopted.account.id,legacyId); assert.equal(adopted.account.nickname,'LegacyDock');
    assert.equal((await s.app.db.one('SELECT pos_x FROM characters WHERE account_id=$1',[legacyId])).pos_x,444);
    assert.equal((await s.app.db.one('SELECT play_seconds FROM accounts WHERE id=$1',[legacyId])).play_seconds,9999);
  } finally { await s.app.stop(); }
});
