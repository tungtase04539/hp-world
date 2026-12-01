// Disposable local PostgreSQL17 encrypted backup/restore drill. No production credentials.
import {spawn} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {publishedPort} from './helpers/published_port.mjs';
import {createDb} from '../src/db/db.js';import {migrate} from '../src/db/migrate.js';
const name='hpw-fix-server-drill-'+process.pid,dir=fs.mkdtempSync(path.join(os.tmpdir(),'hpw-fix-server-drill-'));
const password=crypto.randomBytes(24).toString('hex');
const env={...process.env,POSTGRES_PASSWORD:password};
const run=(cmd,args,extra={})=>new Promise((resolve,reject)=>{const child=spawn(cmd,args,{env:{...env,...extra},windowsHide:true,stdio:['ignore','pipe','pipe']});let output='';child.stdout.on('data',b=>output+=b);child.stderr.resume();child.on('error',reject);child.on('exit',code=>resolve({code,output}));});
let db,target;
try{
 assert.equal((await run('docker',['run','-d','--name',name,'-e','POSTGRES_PASSWORD','-e','POSTGRES_USER=hp','-e','POSTGRES_DB=hp_test','-p','127.0.0.1:0:5432','--tmpfs','/var/lib/postgresql/data','postgres:17'])).code,0,'disposable container start');
 const binding=await run('docker',['port',name,'5432/tcp']);assert.equal(binding.code,0,'read bound PostgreSQL port');
 const port=publishedPort(binding.output);
 const url=database=>`postgres://hp:${password}@127.0.0.1:${port}/${database}`;
 db=await createDb({driver:'pg',url:url('hp_test'),poolMax:1});
 for(let i=0;;i++){try{await db.one('SELECT 1');break;}catch(e){if(i>=60)throw e;await new Promise(r=>setTimeout(r,1000));}}
 await db.exec('CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE ROLE hp_game;CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA game;SET search_path=game,pg_catalog');db.schema='game';
 await migrate(db);const id=crypto.randomUUID();await db.query('INSERT INTO auth.users VALUES($1)',[id]);await db.query('INSERT INTO accounts(id) VALUES($1)',[id]);
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'drill','test',75,75,1)",[id]);
 await db.query("INSERT INTO economy_receipts(account_id,request_id,intent,result) VALUES($1,'drill-receipt','{}','{\"balance\":75}')",[id]);
 await db.exec('CREATE DATABASE hp_restore');
 target=await createDb({driver:'pg',url:url('hp_restore'),poolMax:1});await target.exec('CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY)');await target.query('INSERT INTO auth.users VALUES($1)',[id]);
 const archive=path.join(dir,'archive');fs.mkdirSync(archive);const key=path.join(dir,'key'),urlFile=path.join(dir,'db-url');fs.writeFileSync(key,crypto.randomBytes(32));fs.writeFileSync(urlFile,url('hp_test'));
 const options={BACKUP_DB_URL_FILE:urlFile,BACKUP_KEY_FILE:key,RESTORE_DISPOSABLE:'yes'},file=path.join(archive,'game.enc');
 assert.equal((await run(process.execPath,['server/scripts/supabase-backup.mjs','dump',file],options)).code,0,'encrypted pg_dump');
 fs.writeFileSync(urlFile,url('hp_restore'));const bad=path.join(archive,'bad.enc'),bytes=fs.readFileSync(file);bytes[bytes.length-1]^=1;fs.writeFileSync(bad,bytes);
 assert.notEqual((await run(process.execPath,['server/scripts/supabase-backup.mjs','restore',bad],options)).code,0,'damaged GCM tag rejected');
 assert.equal((await target.one("SELECT to_regclass('game.accounts') AS name")).name,null,'bad archive wrote no game schema');
 assert.equal((await run(process.execPath,['server/scripts/supabase-backup.mjs','restore',file],options)).code,0,'real pg_restore');
 assert.equal((await target.one('SELECT balance FROM game.wallet_ledger')).balance,75);
 assert.equal((await target.one('SELECT result FROM game.economy_receipts')).result.balance,75);
 assert.equal((await target.one("SELECT relrowsecurity AND relforcerowsecurity AS protected FROM pg_class WHERE oid='game.accounts'::regclass")).protected,true);
 assert.equal((await target.one('SELECT count(*)::int AS n FROM game.schema_migrations')).n,(await db.one('SELECT count(*)::int AS n FROM schema_migrations')).n);
 await db.exec("ALTER ROLE hp_game LOGIN PASSWORD 'test-only-runtime'" );
 const security=await run(process.execPath,['--test','server/test/supabase_db.test.js'],{D14_TEST_DB_URL:url('hp_test')});
 fs.writeFileSync(path.join(process.env.FIX_SERVER_PG_OUT||dir,'pg-security.log'),security.output);assert.equal(security.code,0,'PostgreSQL RLS/Auth/quota regression');
 console.log(JSON.stringify({postgresqlSecurity:true,postgres17:true,encryptedDump:true,corruptionRejectedBeforeWrites:true,restore:true,balance:75,receipt:true,forcedRls:true,authPrerequisite:'synthetic Auth UUIDs seeded before game restore'}));
}catch(e){console.error('Disposable PG drill failed:',e.code||e.message);process.exitCode=1;}
finally{await db?.close();await target?.close();await run('docker',['rm','-f',name]);assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});}
