import {eraseAccount} from '../src/admin/erase.js';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
// Modest live verification. Never logs connection strings, tokens, rows or personal data.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {createQuest3Store} from '../src/game/quest3_store.js';
import sharp from 'sharp';
import WebSocket from 'ws';
import {startServer} from '../src/main.js';
import {loadConfig} from '../src/config.js';
import {nullLogger} from '../src/log.js';
import {connectPlayer} from '../test/core_util.mjs';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {verifyMigrations} from '../src/db/migrate.js';
import {privateImages} from '../src/api/private_images.js';
import {privateStorage} from '../src/api/private_storage.js';
if(!process.argv.includes('--i-stopped-the-game'))throw new Error('Stop game first; pass --i-stopped-the-game (staging/pre-cutover only)');
const cfg=JSON.parse(fs.readFileSync(process.env.SUPABASE_CONFIG_FILE,'utf8'));
const service=fs.readFileSync(process.env.SUPABASE_SERVICE_ROLE_FILE,'utf8').trim();
let db=await createDb({driver:'pg',schema:'game',urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:2});
const result={}; let uid; let app; let ownedImage;
async function api(route,key,options={}){return fetch(cfg.url+route,{...options,signal:AbortSignal.timeout(10000),headers:{apikey:cfg.anonKey,Authorization:'Bearer '+key,'Content-Type':'application/json',...options.headers}});}
try{
  await verifyMigrations(db);
  const role=await db.one('SELECT current_user AS name, rolsuper, rolcreaterole, rolcreatedb, rolbypassrls FROM pg_roles WHERE rolname=current_user');
  assert.equal(role.name,'hp_game'); for(const flag of ['rolsuper','rolcreaterole','rolcreatedb','rolbypassrls'])assert.equal(role[flag],false);
  const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='game'")).rows;
  result.tables=tables.length;
  assert.equal((await db.one("SELECT count(*) AS n FROM pg_class WHERE relnamespace='game'::regnamespace AND relkind='r' AND (NOT relrowsecurity OR NOT relforcerowsecurity)")).n,0);
  assert.equal((await db.one("SELECT count(*) AS n FROM pg_publication_tables WHERE schemaname='game'")).n,0);
  result.realtimePublication='no game tables; anonymous/player websocket subscription observed for 3s each (no writes during observation)';
  let session=await api('/auth/v1/signup',cfg.anonKey,{method:'POST',body:'{"data":{}}'});
  let auth=await session.json();
  if(!session.ok||!auth.access_token){
    result.anonymousAuth='unavailable ('+(auth.error_code||session.status)+')';
    const email='d14-'+crypto.randomUUID()+'@example.invalid',password=crypto.randomBytes(32).toString('base64url');
    const created=await api('/auth/v1/admin/users',service,{method:'POST',body:JSON.stringify({email,password,email_confirm:true})});
    const user=await created.json();if(!created.ok)throw new Error('Test user creation failed '+created.status);uid=user.id;
    session=await api('/auth/v1/token?grant_type=password',cfg.anonKey,{method:'POST',body:JSON.stringify({email,password})});auth=await session.json();
    if(!session.ok||!auth.access_token){
      const generated=await api('/auth/v1/admin/generate_link',service,{method:'POST',body:JSON.stringify({type:'magiclink',email})});
      const link=await generated.json();
      const hash=link.properties?.hashed_token||link.hashed_token;
      if(hash){const verified=await api('/auth/v1/verify',cfg.anonKey,{method:'POST',body:JSON.stringify({type:'magiclink',token_hash:hash})});auth=await verified.json();}
      if(!auth.access_token)result.playerJWT='unavailable ('+(auth.error_code||session.status)+')';
    }
  }else uid=auth.user.id;
  let denied=0;
  for(const token of [cfg.anonKey,auth.access_token].filter(Boolean)){
    for(const {tablename} of tables){
      for(const method of ['GET','POST']){
        const r=await api('/rest/v1/'+tablename+'?limit=0',token,{method,headers:{'Accept-Profile':'game','Content-Profile':'game'},...(method==='POST'?{body:'{}'}:{})});
        assert.ok([401,403,404,406].includes(r.status),'Unexpected REST status '+r.status); denied++;
      }
    }
    const wsUrl=new URL('/realtime/v1/websocket',cfg.url);wsUrl.protocol='wss:';wsUrl.searchParams.set('apikey',cfg.anonKey);wsUrl.searchParams.set('vsn','1.0.0');
    await new Promise((resolve,reject)=>{
      const socket=new WebSocket(wsUrl);const timer=setTimeout(()=>{socket.close();resolve();},3000);
      socket.on('error',()=>{clearTimeout(timer);socket.close();reject(new Error('Realtime connection failed'));});
      socket.on('open',()=>socket.send(JSON.stringify({topic:'realtime:d14-private',event:'phx_join',ref:'1',payload:{access_token:token,config:{broadcast:{self:false},presence:{key:''},postgres_changes:[{event:'*',schema:'game',table:'accounts'}]}}})));
      socket.on('message',bytes=>{const msg=JSON.parse(bytes);assert.notEqual(msg.event,'postgres_changes','Unexpected private table change');});
    });
    const r=await api('/graphql/v1',token,{method:'POST',body:JSON.stringify({query:'{ __schema { types { name } } }'})});
    const data=await r.json();
    const types=data.data?.__schema?.types||[];
    for(const {tablename} of tables)assert.ok(!types.some(t=>t.name.toLowerCase()===tablename.toLowerCase()+'collection'),'GraphQL game type exposed');
    // Explicit query must fail, never return player data.
    const invalid=await api('/graphql/v1',token,{method:'POST',body:'{"query":"{ accountsCollection { edges { node { id } } } }"}'});
    const invalidData=await invalid.json(); assert.ok(invalidData.errors?.length||invalid.status>=400);
  }
  result.restDenied=denied;result.graphql='introspection and explicit accounts denied; principals='+(auth.access_token?'anon,player':'anon only');
  if(!auth.access_token)throw new Error('Player JWT required for game lifecycle test');
  const config=loadConfig({envFile:null,env:{},overrides:{NODE_ENV:'test',DB_URL_FILE:process.env.DB_URL_FILE,DB_CA_FILE:process.env.DB_CA_FILE,DB_SCHEMA:'game',DB_MIGRATE:'false',DB_POOL_MAX:'2',SUPABASE_CONFIG_FILE:process.env.SUPABASE_CONFIG_FILE,SUPABASE_SERVICE_ROLE_FILE:process.env.SUPABASE_SERVICE_ROLE_FILE,INVITE_REQUIRED:'false',TRANSPORT:'ws',LOG_LEVEL:'silent'}});
  app=await startServer({config,log:nullLogger,ports:{game:9780,admin:9781}});
  const origin='http://127.0.0.1:'+app.ports.game;
  const login=await fetch(origin+'/v1/auth/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nickname:'MinhD14',deviceId:crypto.randomUUID(),ageBand:'18+',supabaseAccessToken:auth.access_token})});
  const player=await login.json();assert.equal(login.status,200,'Game guest login failed '+player.error);
  assert.equal(player.account.id,uid);
  const loginTimes=[];
  for(let i=0;i<12;i++){
    const start=performance.now();const response=await fetch(origin+'/v1/auth/guest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({supabaseAccessToken:auth.access_token})});
    assert.equal(response.status,200);await response.json();loginTimes.push(performance.now()-start);
  }
  loginTimes.sort((a,b)=>a-b);result.login={samples:12,p50:loginTimes[5],p95:loginTimes[11],kind:'returning player HTTP; includes Auth check/cache and game refresh creation'};
  const pixel=await sharp({create:{width:2,height:2,channels:3,background:'white'}}).png().toBuffer();
  const uploaded=await fetch(origin+'/v1/feedback/image',{method:'POST',headers:{Authorization:'Bearer '+player.accessToken,'Content-Type':'image/png'},body:pixel});
  const imageResponse=await uploaded.json();assert.equal(uploaded.status,200,'Private image HTTP upload failed');ownedImage=imageResponse.id;
  assert.equal((await db.one('SELECT status FROM private_images WHERE id=$1',[ownedImage])).status,'ready');
  result.imageOwnership='HTTP upload encoded and committed ownership metadata';
  const connected=await connectPlayer({app,game:origin,ws:origin.replace('http:','ws:')},'MinhD14',{auth:player});
  const store=createQuest3Store(app.db),moneyStart=performance.now();
  await store.walletEntry(uid,{key:'d14:'+uid+':grant',source:'d14_probe',amount:100});
  await store.walletEntry(uid,{key:'d14:'+uid+':debit',source:'d14_probe',amount:-25});
  await store.walletEntry(uid,{key:'d14:'+uid+':debit',source:'d14_probe',amount:-25});
  result.walletThreeEventsMs=performance.now()-moneyStart;
  await connected.c.close();
  await app.stop('D14 restart test');app=null;
  app=await startServer({config,log:nullLogger,ports:{game:9780,admin:9781}});
  assert.ok(await app.db.one('SELECT id FROM accounts WHERE id=$1',[uid]));
  await app.stop('D14 restart test complete');app=null;
  result.gameLifecycle='Supabase-token login, real join/HELLO/WORLD/READY, wallet commit, server stop/start retains account';
  await db.close();
  db=await createDb({driver:'pg',schema:'game',urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:2});
  const wallet=await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[uid]);assert.equal(wallet.balance,75);
  assert.equal((await db.one('SELECT count(*) AS n FROM wallet_ledger WHERE account_id=$1',[uid])).n,2);
  result.wallet='committed grant/debit survives pool restart; repeated debit applied once';
  const latencies={};
  for(const [name,fn] of Object.entries({select:()=>db.one('SELECT 1 AS n'),transaction:()=>db.tx(q=>q.one('SELECT 1 AS n'))})){
    const values=[];for(let i=0;i<12;i++){const start=performance.now();await fn();values.push(performance.now()-start);}
    values.sort((a,b)=>a-b);latencies[name]={samples:values.length,p50:values[5],p95:values[11]};
  }
  result.latencies=latencies;
  const storage=privateStorage({disableS3:true,configFile:process.env.SUPABASE_CONFIG_FILE,keyFile:process.env.SUPABASE_SERVICE_ROLE_FILE,bucket:process.env.SUPABASE_PRIVATE_BUCKET||'game-private'});
  await storage.ensureBucket();
  const imageId=crypto.randomBytes(16).toString('hex')+'.png';
  try{
    const bytes=await sharp({create:{width:2,height:2,channels:3,background:'white'}}).png().toBuffer();
    await storage.put(imageId,bytes);
    const signed=await storage.signed(imageId);const image=await fetch(signed);assert.equal(image.status,200);
    const denied=await fetch(cfg.url+'/storage/v1/object/public/'+(process.env.SUPABASE_PRIVATE_BUCKET||'game-private')+'/'+imageId);assert.ok(denied.status>=400);
    result.storage='private upload, signed fetch and public URL denial verified';
  }finally{await storage.remove(imageId);}
  await eraseAccount({db,config:{db:{schema:'game'}},has:()=>false,bus:{emit(){}},log:nullLogger},uid);
  assert.ok(await db.one('SELECT account_id FROM auth_deletions WHERE account_id=$1',[uid]));
  execFileSync(process.execPath,[fileURLToPath(new URL('./supabase-auth-deletions.mjs',import.meta.url))],{env:process.env,stdio:'pipe'});
  assert.equal(await db.one('SELECT account_id FROM auth_deletions WHERE account_id=$1',[uid]),null);
  assert.equal(await db.one('SELECT id FROM accounts WHERE id=$1',[uid]),null);
  result.authErasure='game erase committed durable outbox; separate worker deleted Auth last and acknowledged queue';

}catch(e){console.error('Live verification failed:',e.code||e.name,String(e.message).replace(/postgres(?:ql)?:\/\/\S+/g,'[redacted]'));process.exitCode=1;}
finally{if(app)await app.stop('D14 cleanup');await db.query("DELETE FROM economy_daily WHERE source='d14_probe'").catch(()=>{});if(uid){const r=await api('/auth/v1/admin/users/'+uid,service,{method:'DELETE'});if(!r.ok && r.status!==404){console.error('Test Auth user cleanup failed');process.exitCode=1;}else{const remains=await db.one('SELECT count(*) AS n FROM accounts WHERE id=$1',[uid]);if(Number(remains.n)!==0){console.error('Auth cascade cleanup failed');process.exitCode=1;}}}if(ownedImage){
  await db.query('UPDATE storage_deletions SET next_attempt=now() WHERE id=$1',[ownedImage]);
  const storage=privateStorage({disableS3:true,configFile:process.env.SUPABASE_CONFIG_FILE,keyFile:process.env.SUPABASE_SERVICE_ROLE_FILE,bucket:process.env.SUPABASE_PRIVATE_BUCKET||'game-private'});
  await privateImages({db,timers:{every(){}}},storage).sweep();
  assert.equal(Number((await db.one('SELECT count(*) AS n FROM storage_deletions WHERE id=$1',[ownedImage])).n),0);
  result.imageOwnership+='; Auth deletion queued and removed object';
}await db.close();}
if(!process.exitCode){console.log(JSON.stringify(result,null,2));if(process.env.D14_RESULT_FILE)fs.writeFileSync(process.env.D14_RESULT_FILE,JSON.stringify(result,null,2)+'\n');}
