import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {checkLoadTest,supabaseUser} from '../src/api/supabase_user.js';
import {registerImage} from '../src/api/feedback_image.js';
import {privateImages} from '../src/api/private_images.js';
import {scramVerifier} from '../scripts/scram.mjs';
import {checkBackupLocation} from '../scripts/backup-location.mjs';
import {s3Storage} from '../src/api/storage_s3.js';
import {loadConfig} from '../src/config.js';
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'d14b-'));
test('D14b production rejects load bot; staging still requires standard Auth',async()=>{
 assert.throws(()=>checkLoadTest({loadTest:true},'production'),e=>e.status===403);
 checkLoadTest({loadTest:true},'test');
 await assert.rejects(supabaseUser({},undefined),e=>e.status===401);
});
test('D14b Auth cache hashes tokens and fresh refresh verification bypasses cache',async()=>{
 const dir=tmp(),file=path.join(dir,'config.json'),original=globalThis.fetch;let calls=0;
 fs.writeFileSync(file,JSON.stringify({url:'https://example.invalid',anonKey:'test'}));
 try{
 globalThis.fetch=async()=>{calls++;return {ok:calls<3,json:async()=>({id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'})};};
 const c={storage:{configFile:file}},token=crypto.randomUUID();
 await supabaseUser(c,token);await supabaseUser(c,token);assert.equal(calls,1);
 await supabaseUser(c,token,{fresh:true});assert.equal(calls,2);
 await assert.rejects(supabaseUser(c,token,{fresh:true}),e=>e.status===401);
 }finally{globalThis.fetch=original;fs.rmSync(dir,{recursive:true,force:true});}
});
test('D14b public DB plus Supabase config never constructs Storage',()=>{
 const routes=new Map();registerImage({config:{db:{schema:'public'},storage:{configFile:'missing-secret'}},paths:{dataDir:os.tmpdir()},http:{post:(p,h)=>routes.set(p,h)},admin:{get(){}}});
 assert.ok(routes.has('/v1/feedback/image'));
});
test('D14b global Storage quota rejects before upload',async()=>{
 let uploads=0;const db={tx:async f=>f({query:async()=>({}),one:async()=>({n:10000,bytes:0})})};
 const svc=privateImages({db,timers:{every(){}}},{put:async()=>uploads++});
 await assert.rejects(svc.put('a','b',Buffer.from('x')),e=>e.status===507);assert.equal(uploads,0);
});
test('D14b SCRAM verifier authenticates password without SQL cleartext',()=>{
 const password='test-'+crypto.randomUUID(),v=scramVerifier(password);assert.ok(!v.includes(password));
 const [,first,keys]=v.split('$'),[iterations,salt]=first.split(':'),[stored,server]=keys.split(':');
 const salted=crypto.pbkdf2Sync(password,Buffer.from(salt,'base64'),+iterations,32,'sha256');
 assert.equal(crypto.createHash('sha256').update(crypto.createHmac('sha256',salted).update('Client Key').digest()).digest('base64'),stored);
 assert.equal(crypto.createHmac('sha256',salted).update('Server Key').digest('base64'),server);
});
test('D14b backup refuses key inside offsite target',()=>{
 const dir=tmp();try{const key=path.join(dir,'key');fs.writeFileSync(key,'test');assert.throws(()=>checkBackupLocation(key,dir),/outside/);checkBackupLocation(key,path.join(dir,'backups'));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('D14b VPS compose overrides unsafe env-file proxy/token and enables init',t=>{
 if(spawnSync('docker',['compose','version'],{stdio:'ignore'}).status!==0){t.skip('Docker Compose unavailable');return;}
 const dir=tmp(),file=path.join(dir,'runtime.env');
 try{
 fs.writeFileSync(file,'TRUST_PROXY=none\nTUNNEL_TOKEN=fixture-only\n');
 const env={...process.env,DB_POOL_MAX:'12',HP_RUNTIME_ENV:file,HP_GAME_DB_FILE:file,HP_DB_CA_FILE:file,HP_SUPABASE_CONFIG_FILE:file,HP_STORAGE_KEY_FILE:file,HP_TUNNEL_TOKEN_FILE:file,HP_VAPID_KEY_FILE:file,HP_VOICE_KEY_FILE:file};
 const compose=JSON.parse(execFileSync('docker',['compose','-f',fileURLToPath(new URL('../docker-compose.supabase.yml',import.meta.url)),'config','--format','json'],{env,encoding:'utf8',windowsHide:true}));
 assert.equal(compose.services.game.environment.TRUST_PROXY,'cloudflare');
 assert.equal(compose.services.game.environment.TUNNEL_TOKEN,'');
 assert.equal(compose.services.game.init,true);assert.equal(compose.services.tunnel.init,true);
 assert.equal(Number(compose.services.game.environment.DB_POOL_MAX),12);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('D14b S3 signed private URL uses separate storage credential and 60s expiry',async()=>{
 const dir=tmp(),file=path.join(dir,'s3.json');try{
 fs.writeFileSync(file,JSON.stringify({endpoint:'https://example.invalid/storage/v1/s3',accessKeyId:'storage-only',secretAccessKey:'test-secret',region:'ap-south-1'}));
 const url=new URL(await s3Storage({s3File:file,bucket:'private'}).signed('a'.repeat(32)+'.png'));
 assert.equal(url.searchParams.get('X-Amz-Expires'),'60');assert.match(url.searchParams.get('X-Amz-Credential'),/^storage-only\//);assert.equal(url.searchParams.get('X-Amz-Signature').length,64);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('D14b pool default and config ceiling reserve space under 60 connections',()=>{
 const config=loadConfig({envFile:null,env:{DB_SCHEMA:'game'}});assert.equal(config.db.poolMax,12);
 assert.throws(()=>loadConfig({envFile:null,env:{DB_SCHEMA:'game',DB_POOL_MAX:'99'}}),/in \[1, 24\]/);
});
test('D14b Auth routes enforce deletion, refresh revocation and separate creation quota',async()=>{
 const {createDb}=await import('../src/db/db.js'),{migrate}=await import('../src/db/migrate.js'),{register}=await import('../src/api/auth.js'),{eraseAccount}=await import('../src/admin/erase.js'),{register:registerDemo}=await import('../src/api/demo_feedback.js');
 const dir=tmp(),file=path.join(dir,'config.json'),db=await createDb({driver:'pglite',pgliteDir:'memory'}),original=globalThis.fetch;
 let revoked=false,blocked=false,creationCalls=0;const id=crypto.randomUUID(),routes=new Map(),services=new Map();
 fs.writeFileSync(file,JSON.stringify({url:'https://example.invalid',anonKey:'test'}));
 try{
 await migrate(db);
 const base=loadConfig({envFile:null,env:{NODE_ENV:'test',INVITE_REQUIRED:'false',SUPABASE_CONFIG_FILE:file}}),config={...base,db:{...base.db,schema:'game'}};
 const logger={info(){},warn(){},child(){return this;}};
 const app={config,db,log:logger,metrics:{counter:()=>({inc(){}})},timers:{every(){}},bus:{on(){},emit(){}},http:{get(){},delete(){},post:(name,handler,options)=>routes.set(name,{handler,options})},provide:(k,v)=>services.set(k,v),get:k=>services.get(k),has:k=>services.has(k)};
 services.set('ratelimit',{checkHttp(name){if(name==='guestIp'){creationCalls++;if(blocked)return {retryAfterS:60};}return null;}});
 globalThis.fetch=async()=>({ok:!revoked,json:async()=>({id})});
 register(app);registerDemo(app);const login=routes.get('/v1/auth/guest'),refresh=routes.get('/v1/auth/refresh');
 const body={nickname:'Minh',deviceId:'d14b-device-1234',ageBand:'18+',supabaseAccessToken:crypto.randomUUID()};
 const player=await login.handler({json:body,ip:'198.51.100.1'});assert.equal(creationCalls,1);
 assert.ok(new Date(player.refreshExpiresAt).getTime()-Date.now()<=86400000);
 blocked=true;assert.equal((await login.handler({json:body,ip:'198.51.100.1'})).account.id,id);assert.equal(creationCalls,1);
 revoked=true;await assert.rejects(refresh.handler({json:{refreshToken:player.refreshToken,supabaseAccessToken:body.supabaseAccessToken}}),e=>e.status===401);
 assert.equal((await db.one('SELECT revoked_at FROM refresh_tokens ORDER BY id LIMIT 1')).revoked_at,null);
 config.env='production';await assert.rejects(login.handler({json:{...body,loadTest:true}}),e=>e.status===403);await assert.rejects(refresh.handler({json:{loadTest:true,refreshToken:player.refreshToken}}),e=>e.status===403);config.env='test';
 revoked=false;await eraseAccount(app,id);assert.equal((await db.one('SELECT account_id FROM auth_deletions WHERE account_id=$1',[id])).account_id,id);
 await assert.rejects(login.handler({json:{...body,supabaseAccessToken:crypto.randomUUID()}}),e=>e.status===403);
 await db.query('DELETE FROM accounts WHERE id=$1',[id]);
 await eraseAccount(app,id); // A repeat after Auth cascade must not recreate consent or fail its FK.
 assert.equal((await db.one('SELECT count(*) AS n FROM demo_consent WHERE account_id=$1',[id])).n,0);
 }finally{globalThis.fetch=original;await db.close();fs.rmSync(dir,{recursive:true,force:true});}
});
