// Functional staging probe. No timing samples, bots, credential output or global Auth worker.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createDb} from '../../server/src/db/db.js';
import {migrate, verifyMigrations, listMigrations} from '../../server/src/db/migrate.js';
import {loadConfig} from '../../server/src/config.js';
import {startServer} from '../../server/src/main.js';
import {nullLogger} from '../../server/src/log.js';
import {privateStorage} from '../../server/src/api/private_storage.js';
import {privateImages} from '../../server/src/api/private_images.js';
import {eraseAccount} from '../../server/src/admin/erase.js';
import {createQuest3Store} from '../../server/src/game/quest3_store.js';
const root = process.env.PRE_C2B_SECRET_DIR || 'C:/Users/Admin/.supabase';
const file = name => path.join(root, name);
const configFile=file('phocang.json'), caFile=file('prod-ca-2021.crt');
const roleFile=file('phocang_game_role.txt'), serviceFile=file('phocang_service_role.txt');
const cfg=JSON.parse(fs.readFileSync(configFile,'utf8'));
assert.equal(new URL(cfg.url).hostname,'jenbqabgxlnefxaoxeoc.supabase.co');
const service=fs.readFileSync(serviceFile,'utf8').trim();
const out={commit:process.env.PRE_C2B_COMMIT || null, kind:'functional; no performance acceptance'};
const common={driver:'pg',schema:'game',caFile,poolMax:1};
let admin,db,app,uid,image,storage;
let stage='connect';
async function api(route,key=cfg.anonKey,options={}) {
  return fetch(cfg.url+route,{...options,signal:AbortSignal.timeout(20000),headers:{apikey:cfg.anonKey,Authorization:'Bearer '+key,'Content-Type':'application/json',...options.headers}});
}
async function removeAuth() {
  const r=await api('/auth/v1/admin/users/'+uid,service,{method:'DELETE'});
  assert.ok(r.ok||r.status===404,'test Auth cleanup failed');
}
try {
  admin=await createDb({...common,urlFile:file('phocang_db_url.txt'),backgroundOnly:true,statementTimeoutMs:0});
  stage='migrate';
  out.migrations=await migrate(admin);
  db=await createDb({...common,urlFile:roleFile});
  await verifyMigrations(db);
  out.migrationCount=listMigrations().length;
  stage='role/RLS/FK';
  const role=await db.one('SELECT current_user AS name,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=current_user');
  assert.equal(role.name,'hp_game');assert.ok(Object.entries(role).every(([k,v])=>k==='name'||v===false));out.role=role;
  assert.equal(Number((await db.one("SELECT count(*) AS n FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname='hp_game')")).n),0);
  const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='game'")).rows;
  out.tables=tables.length;
  assert.equal(Number((await db.one("SELECT count(*) AS n FROM pg_class WHERE relnamespace='game'::regnamespace AND relkind='r' AND (NOT relrowsecurity OR NOT relforcerowsecurity)")).n),0);
  assert.equal(Number((await db.one("SELECT count(*) AS n FROM pg_publication_tables WHERE schemaname='game'")).n),0);
  out.fks=(await db.query("SELECT conrelid::regclass::text AS table_name,conname,confdeltype FROM pg_constraint WHERE contype='f' AND confrelid='game.accounts'::regclass ORDER BY 1,2")).rows;
  assert.ok(out.fks.every(f=>['c','n'].includes(f.confdeltype)));
  assert.equal(Number((await db.one("SELECT count(*) AS n FROM pg_constraint c JOIN unnest(c.conkey) k(attnum) ON true JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum WHERE c.contype='f' AND c.confrelid='game.accounts'::regclass AND c.confdeltype='n' AND a.attnotnull")).n),0);
  assert.ok(await admin.one("SELECT 1 AS ok FROM pg_constraint WHERE conrelid='game.accounts'::regclass AND confrelid='auth.users'::regclass AND confdeltype='c'"));
  const columns=(await admin.query("SELECT c.relname,a.attname FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid WHERE c.relnamespace='game'::regnamespace AND c.relkind='r' AND a.attnum=(SELECT min(b.attnum) FROM pg_attribute b WHERE b.attrelid=c.oid AND b.attnum>0 AND NOT b.attisdropped)")).rows;
  const checks=[];
  for(const {tablename} of tables) {
    const identifier='game."'+tablename.replaceAll('"','""')+'"';
    const col='"'+columns.find(c=>c.relname===tablename).attname.replaceAll('"','""')+'"';
    checks.push(`SELECT * FROM ${identifier} LIMIT 0`,`INSERT INTO ${identifier} DEFAULT VALUES`,`UPDATE ${identifier} SET ${col}=DEFAULT WHERE false`,`DELETE FROM ${identifier} WHERE false`);
  }
  // Savepoint-style exception blocks keep every denial independent without hundreds
  // of network transactions. Unexpected access rolls back the whole role probe.
  const probe="DO $audit$ BEGIN "+checks.map(sql=>"BEGIN EXECUTE '"+sql.replaceAll("'","''")+"'; RAISE EXCEPTION 'Unexpected game access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;").join('\n')+' END $audit$;';
  out.sqlDenied=0;
  for(const roleName of ['anon','authenticated']) {
    await admin.tx(async q=>{await q.exec('SET LOCAL ROLE '+roleName);await q.exec(probe);});
    out.sqlDenied+=checks.length;
  }
  console.log('All SQL role denials verified');
  stage='Auth';
  const settings=await (await api('/auth/v1/settings')).json();
  out.authSettings={google:settings.external?.google,signupDisabled:settings.disable_signup,anonymous:settings.external?.anonymous_users,manualLinking:settings.security_manual_linking_enabled};
  const anon=await api('/auth/v1/signup',cfg.anonKey,{method:'POST',body:'{"data":{}}'});
  const anonBody=await anon.json();
  out.anonymous={status:anon.status,error:anonBody.error_code||null};
  let auth=anonBody;
  if(anon.ok&&auth.access_token) uid=auth.user.id;
  else {
    const email='pre-c2b-'+crypto.randomUUID()+'@example.invalid';
    const created=await api('/auth/v1/admin/users',service,{method:'POST',body:JSON.stringify({email,email_confirm:true})});
    assert.ok(created.ok,'test user creation failed');uid=(await created.json()).id;
    const generated=await api('/auth/v1/admin/generate_link',service,{method:'POST',body:JSON.stringify({type:'magiclink',email})});
    const link=await generated.json();const token_hash=link.properties?.hashed_token||link.hashed_token;
    assert.ok(token_hash,'test magiclink unavailable');
    const verified=await api('/auth/v1/verify',cfg.anonKey,{method:'POST',body:JSON.stringify({type:'magiclink',token_hash})});
    auth=await verified.json();assert.ok(verified.ok&&auth.access_token,'authenticated test JWT required');
  }
  out.authenticatedJWT=true;
  stage='REST/GraphQL';out.restDenied=0;
  for(const token of [cfg.anonKey,auth.access_token]) {
    for(const {tablename} of tables) for(const method of ['GET','POST','PATCH','DELETE']) {
      const r=await api('/rest/v1/'+tablename+'?limit=0',token,{method,headers:{'Accept-Profile':'game','Content-Profile':'game'},...(['POST','PATCH'].includes(method)?{body:'{}'}:{})});
      assert.ok([401,403,404,406].includes(r.status),'REST access unexpectedly available');out.restDenied++;
    }
    const r=await api('/graphql/v1',token,{method:'POST',body:'{"query":"{ accountsCollection { edges { node { id } } } }"}'});
    assert.ok(r.status>=400||(await r.json()).errors?.length);
  }
  stage='game lifecycle';
  // Avoid occupying the live production pool budget with an additional default pool.
  await db.close();db=null;await admin.close();admin=null;
  const config=loadConfig({envFile:null,env:{},overrides:{NODE_ENV:'test',DB_URL_FILE:roleFile,DB_CA_FILE:caFile,DB_SCHEMA:'game',DB_MIGRATE:'false',DB_POOL_MAX:'1',SUPABASE_CONFIG_FILE:configFile,SUPABASE_SERVICE_ROLE_FILE:serviceFile,INVITE_REQUIRED:'false',TRANSPORT:'ws',LOG_LEVEL:'silent',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1'}});
  app=await startServer({config,log:nullLogger,ports:{game:10238,admin:10239}});
  const origin='http://127.0.0.1:10238';
  const login=await fetch(origin+'/v1/auth/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nickname:'MinhKiem',deviceId:crypto.randomUUID(),ageBand:'18+',supabaseAccessToken:auth.access_token})});
  const player=await login.json();assert.equal(login.status,200,'game login failed');assert.equal(player.account.id,uid);
  assert.equal((await fetch(origin+'/admin/api/operations')).status,404);
  assert.equal((await fetch('http://127.0.0.1:10239/admin/api/operations')).status,401);
  const store=createQuest3Store(app.db);
  await store.walletEntry(uid,{key:'pre-c2b:'+uid+':grant',source:'pre_c2b_probe',amount:100});
  await store.walletEntry(uid,{key:'pre-c2b:'+uid+':debit',source:'pre_c2b_probe',amount:-25});
  await store.walletEntry(uid,{key:'pre-c2b:'+uid+':debit',source:'pre_c2b_probe',amount:-25});
  stage='private Storage';
  storage=privateStorage({disableS3:true,configFile,keyFile:serviceFile,bucket:'game-private'});
  await storage.ensureBucket();
  image=crypto.randomBytes(16).toString('hex')+'.png';
  const sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp');
  const bytes=await sharp({create:{width:2,height:2,channels:3,background:'white'}}).png().toBuffer();
  await app.get('privateImages').put(uid,image,bytes);
  const signed=await app.get('privateImages').signed(image);
  assert.deepEqual(Buffer.from(await (await fetch(signed)).arrayBuffer()),bytes);
  const publicR=await api('/storage/v1/object/public/game-private/'+image);assert.ok(publicR.status>=400);
  out.storage='private upload, ownership metadata, signed download bytes match; public URL denied';
  stage='restart';
  await app.stop('PRE-C2B restart');app=null;
  db=await createDb({...common,urlFile:roleFile});
  assert.equal(Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[uid])).balance),75);
  assert.equal(Number((await db.one('SELECT count(*) AS n FROM wallet_ledger WHERE account_id=$1',[uid])).n),2);
  out.wallet='committed balance 75 after restart; duplicate debit applied once';
  stage='erase/Auth last';
  await db.close();db=null;
  app=await startServer({config,log:nullLogger,ports:{game:10238,admin:10239}});
  const eraseDb=app.db;
  // Only the account generated by this probe is erased; never drain other users' outboxes.
  await eraseAccount(app,uid);
  assert.ok(await eraseDb.one('SELECT account_id FROM auth_deletions WHERE account_id=$1',[uid]));
  assert.equal((await eraseDb.one('SELECT status FROM accounts WHERE id=$1',[uid])).status,'deleted');
  assert.ok((await api('/auth/v1/admin/users/'+uid,service)).ok,'Auth must still exist before cleanup commit');
  await removeAuth();
  assert.equal(await eraseDb.one('SELECT id FROM accounts WHERE id=$1',[uid]),null);
  await eraseDb.query('DELETE FROM auth_deletions WHERE account_id=$1',[uid]);uid=null;
  await storage.remove(image);await eraseDb.query('DELETE FROM storage_deletions WHERE id=$1',[image]);image=null;
  out.erasure='game cleanup/tombstone/outbox committed first; Auth DELETE last; game account cascaded; probe outboxes acknowledged';
  out.ok=true;
} catch(e) {
  out.ok=false;out.failure={stage,type:e.name,code:e.code||null};process.exitCode=1;
} finally {
  try {await app?.stop('PRE-C2B cleanup');if(uid)await removeAuth();if(image&&storage)await storage.remove(image);}
  catch {out.cleanupFailed=true;process.exitCode=1;}
  await db?.close();await admin?.close();
  const output=process.env.PRE_C2B_RESULT || 'C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2b-evidence/live.json';
  fs.writeFileSync(output,JSON.stringify(out,null,2)+'\n');
  console.log(JSON.stringify({...out,fks:out.fks?.length},null,2));
}
