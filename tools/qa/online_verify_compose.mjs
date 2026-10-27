import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {generateKeyPair,exportJWK,SignJWT} from '../../server/node_modules/jose/dist/webapi/index.js';
import {generateSecrets} from '../../server/src/config.js';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {Client,post,joinTicket,sleep} from '../../server/test/core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {POLICY_VERSION} from '../../js/shared/policy.js';
import {readTourProgress} from './online_verify_progress.mjs';
const out=path.resolve(process.env.ONLINE_VERIFY_OUT||'phaseD/qa/online-verify'),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-online-verify-'));
fs.mkdirSync(out,{recursive:true});
const result={started:new Date().toISOString(),capacity:100,fixtureIdentity:true,checks:{}};
const port=Number(process.env.ONLINE_VERIFY_PORT_BASE||10920),project=process.env.ONLINE_VERIFY_PROJECT||'hp-online-verify';
assert.ok(Number.isInteger(port)&&((port>=10920&&port<=10947)||(port>=11730&&port<=11747)||(port>=12180&&port<=12197)||(port>=12520&&port<=12527)||(port>=12540&&port<=12557)||(port>=13240&&port<=13257)||(port>=13260&&port<=13265)||port===13300),'verification ports must stay in an assigned loopback verification range');
const compose=path.join(scratch,'compose.json'),clients=[];
const docker=(...args)=>{const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:120000});if(r.status!==0)throw new Error(r.error?.message||r.stderr);return r.stdout.trim();};
const cmd=(...args)=>docker('compose','-p',project,'-f',compose,...args);
const s={game:`http://127.0.0.1:${port+1}`};let db;
const key=await generateKeyPair('ES256'),jwk=await exportJWK(key.publicKey);jwk.kid='fixture';
fs.writeFileSync(path.join(scratch,'jwks.json'),JSON.stringify({keys:[jwk]}));
fs.writeFileSync(path.join(scratch,'supabase.json'),JSON.stringify({url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only'}));
fs.copyFileSync('tools/qa/online_verify_fixture.mjs',path.join(scratch,'entry.mjs'));
fs.writeFileSync(path.join(scratch,'runtime.env'),Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
const env={NODE_ENV:'production',GAME_HOST:'0.0.0.0',GAME_PORT:'9100',ADMIN_HOST:'127.0.0.1',ADMIN_PORT:'9101',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_URL:'postgres://hp_game@db:5432/hp',DB_POOL_MAX:'12',DATA_DIR:'/data',CAPACITY:'100',DEMO_PUBLIC:'true',INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000',WS_PER_IP:'200',TRUST_PROXY:'cloudflare',TURNSTILE_SITE_KEY:'1x00000000000000000000AA',TURNSTILE_SECRET:'1x0000000000000000000000000000000AA',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',TUNNEL_TOKEN:'',SUPABASE_CONFIG_FILE:'/fixture/supabase.json'};
const spec={services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:[`127.0.0.1:${port+2}:5432`],volumes:['dbdata:/var/lib/postgresql/data']},game:{image:process.env.ONLINE_VERIFY_IMAGE||'hp-online-verify:local',env_file:[path.join(scratch,'runtime.env')],environment:env,command:['node','/fixture/entry.mjs'],ports:[`127.0.0.1:${port+1}:9100`],volumes:['gamedata:/data',`${scratch.replaceAll('\\','/')}:/fixture:ro`],read_only:true,tmpfs:['/tmp:size=64m'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],init:true,restart:'unless-stopped',mem_limit:'2g',pids_limit:128}},volumes:{dbdata:{},gamedata:{}}};
if(process.env.ONLINE_VERIFY_VOICE_MOUNT==='1'){
 const voiceFile='C:/Users/Admin/.cloudflare/realtime.json';fs.accessSync(voiceFile,fs.constants.R_OK);
 Object.assign(env,{HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'false',HP_VOICE_CREDENTIALS:'/run/secrets/hp_voice_realtime.json'});
 spec.services.game.volumes.push(voiceFile+':/run/secrets/hp_voice_realtime.json:ro');result.voiceCredentialsReadOnlyMount=true;
}
fs.writeFileSync(compose,JSON.stringify(spec));
async function healthy(){for(let i=0;i<90;i++){try{const r=await fetch(s.game+'/healthz');if(r.ok)return await r.json();}catch{}await sleep(500);}throw new Error('Compose game readiness timeout');}
async function identity(i,linked=false){
 const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0');
 await db.query('INSERT INTO auth.users(id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
 const token=await new SignJWT({role:'authenticated',is_anonymous:!linked,app_metadata:{providers:linked?['google']:['anonymous']}}).setProtectedHeader({alg:'ES256',kid:'fixture'}).setSubject(id).setAudience('authenticated').setIssuer('https://jenbqabgxlnefxaoxeoc.supabase.co/auth/v1').setIssuedAt().setExpirationTime('2h').sign(key.privateKey);
 const r=await post(s,'/v1/auth/supabase/session',{supabaseToken:token,deviceId:'fixture_device_'+i,birthYear:2000,nickname:'Nguoi'+i,gender:0,acceptTerms:true,policyVersion:POLICY_VERSION});
 assert.equal(r.status,200,JSON.stringify(r.body));return {...r.body,fixtureIdentityToken:token};
}
async function observeTourProgress(account){
 return db.tx(async q=>{
  await q.exec('SET TRANSACTION READ ONLY');
  return readTourProgress(q,account);
 });
}
try {
 cmd('up','-d','db');
 for(let i=0;i<60;i++){try{docker('exec',cmd('ps','-q','db'),'pg_isready','-U','postgres');break;}catch{}await sleep(500);}
 db=await createDb({driver:'pg',url:`postgres://postgres@127.0.0.1:${port+2}/hp`,schema:'game',backgroundOnly:true,poolMax:1});
 for(let i=0;i<60;i++){try{await db.one('SELECT 1');break;}catch{await sleep(500);}}
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
 result.migrations=await migrate(db);cmd('up','-d','--no-deps','game');result.health=await healthy();
 result.runtime={schema:'game',role:'hp_game',...env};delete result.runtime.TURNSTILE_SECRET;
 const tokens=[];
 for(let i=1;i<=101;i++){
  const auth=await identity(i);tokens.push(auth);
  if(i<=100){const j=await joinTicket(s,auth.accessToken);assert.ok(j.body.ticket,JSON.stringify(j.body));const c=await Client.open(s.game.replace('http:','ws:')+'/play');clients.push(c);c.hello(j.body.ticket);await c.op(S2C.WELCOME);await c.op(S2C.WORLD);c.ready();}
  await sleep(130);
 }
 const waiting=await joinTicket(s,tokens[100].accessToken);assert.equal(waiting.body.queue?.position,1,JSON.stringify(waiting.body));result.checks.person101Queued=waiting.body;
 // A normal disconnect reserves a reconnect slot; wait for its real resume window to expire.
 result.checks.connected100=true;
 clients[0].ws.close();await sleep(32000);
 let admitted;for(let i=0;i<30;i++){admitted=await joinTicket(s,tokens[100].accessToken);if(admitted.body.ticket)break;await sleep(2100);}
 assert.ok(admitted.body.ticket,JSON.stringify(admitted.body));
 const last=await Client.open(s.game.replace('http:','ws:')+'/play');clients.push(last);last.hello(admitted.body.ticket);await last.op(S2C.WELCOME);await last.op(S2C.WORLD);last.ready();result.checks.person101Admitted=true;
 for(const c of clients)c.ws.close();await sleep(3000);
 for(const i of [2,3,4]){const linked=await identity(i,true);assert.equal(linked.account.id,tokens[i-1].account.id);assert.equal(linked.googleLinked,true);tokens[i-1]=linked;}result.checks.googleFixtureKeepsAccount=true;
 // Existing trusted-player cohort, separate from fresh guest1. Do not lower live policy thresholds.
 await db.exec("UPDATE game.accounts SET created_at=now()-interval '30 days',trust_since=now()-interval '30 days',play_seconds=10800,last_play_at=now() WHERE id IN ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003')");result.matureFixtureAccounts=[2,3];
 const before=await db.one('SELECT count(*) AS n FROM game.accounts');cmd('restart','game');await healthy();const after=await db.one('SELECT count(*) AS n FROM game.accounts');assert.equal(after.n,before.n);result.checks.accountsSurviveRestart=after.n;
 // Private fixture tokens remain in TEMP only, for the browser child process.
 fs.writeFileSync(path.join(scratch,'browser.json'),JSON.stringify({tokens:tokens.slice(0,4),game:s.game,compose}));
 result.browserFixtureFile=path.join(scratch,'browser.json');
 fs.writeFileSync(path.join(out,'compose-interim.json'),JSON.stringify(result,null,2));
 if(process.env.ONLINE_VERIFY_BROWSER==='1'){
  const r=spawnSync(process.execPath,['tools/qa/online_verify_browser.mjs',path.join(scratch,'browser.json')],{env:process.env,stdio:'inherit',windowsHide:true,timeout:process.env.ONLINE_VERIFY_TOUR==='1'?2700000:300000});
  if(process.env.ONLINE_VERIFY_TOUR==='1'){
   const account=tokens[Number(process.env.ONLINE_VERIFY_TOUR_CLIENT||0)].account.id;
   const readProgress=async()=>({
    quests:(await db.query("SELECT quest_id,status,step_id FROM quest_progress WHERE account_id=$1 AND quest_id LIKE 'story.%' ORDER BY quest_id",[account])).rows,
    stamps:(await db.query('SELECT stamp_id FROM tour_stamps WHERE account_id=$1 ORDER BY stamp_id',[account])).rows.map(row=>row.stamp_id)
   });
   const saved=await readProgress(),progress={readOnly:true,source:'Disposable Compose PostgreSQL on loopback',account,observedAt:new Date().toISOString(),...saved,complete:saved.quests.filter(q=>q.status==='claimed').length===18&&saved.stamps.length===7};
   // Preserve incomplete evidence too; never make a driver failure look complete.
   fs.writeFileSync(path.join(out,'progress-db.json'),JSON.stringify(progress,null,2));
   if(progress.complete){
    cmd('restart','game');await healthy();
    assert.deepEqual(await readProgress(),saved,'complete TOUR must survive another real game restart');
    progress.finalRestartPreserved=true;
    fs.writeFileSync(path.join(out,'progress-db.json'),JSON.stringify(progress,null,2));
   }
  }
  assert.equal(r.status,0,'browser verification failed');
 }
 if(process.env.ONLINE_VERIFY_TOUR==='1'){
  const account=tokens[process.env.ONLINE_VERIFY_ONLY_TOUR==='1'?0:Number(process.env.ONLINE_VERIFY_TOUR_CLIENT||0)].account.id;
  const before=await observeTourProgress(account);
  fs.writeFileSync(path.join(out,'progress-before-final-restart.json'),JSON.stringify(before,null,2));
  assert.equal(before.complete,true,'all 18 claimed scenes and 7 authored stamps must exist in PostgreSQL');
  cmd('restart','game');await healthy();
  const after=await observeTourProgress(account);
  assert.deepEqual(after.quests,before.quests);assert.deepEqual(after.stamps,before.stamps);
  after.finalRestartPreserved=true;
  fs.writeFileSync(path.join(out,'progress-db.json'),JSON.stringify(after,null,2));
  fs.writeFileSync(path.join(out,'progress-after-restart.json'),JSON.stringify(after,null,2));
  result.checks.tourProgressSurvivesFinalRestart=true;
  result.checks.finalTourProgressSurvivesRestart=true;
 }
 if(process.env.ONLINE_VERIFY_DEMO16==='1'){
  const {verifyDemo16}=await import('./demo16_verify.mjs');
  result.demo16=await verifyDemo16({db,s,auth:tokens[0],restart:async()=>{cmd('restart','game');await healthy();},out});
 }
 result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{
 for(const c of clients)c.ws.terminate();
 if(db&&process.env.ONLINE_VERIFY_TOUR==='1')try{
  const actor=process.env.ONLINE_VERIFY_ONLY_TOUR==='1'?1:Number(process.env.ONLINE_VERIFY_TOUR_CLIENT||0)+1;
  const account='00000000-0000-4000-8000-'+String(actor).padStart(12,'0');
  const progress=await observeTourProgress(account);
  if(!result.checks.tourProgressSurvivesFinalRestart)fs.writeFileSync(path.join(out,'progress-db.json'),JSON.stringify(progress,null,2));
  if(progress.complete&&!result.checks.finalTourProgressSurvivesRestart){
   cmd('restart','game');await healthy();const after=await observeTourProgress(account);
   assert.deepEqual(after.quests,progress.quests);assert.deepEqual(after.stamps,progress.stamps);
   fs.writeFileSync(path.join(out,'progress-after-restart.json'),JSON.stringify(after,null,2));
   result.checks.finalTourProgressSurvivesRestart=true;
  }
 }catch(e){result.progressError=e.stack;result.status='FAIL';process.exitCode=1;}
 try{fs.writeFileSync(path.join(out,'compose-game.log'),cmd('logs','--no-color','--tail','150','game'));}catch{}
 await db?.close();try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;process.exitCode=1;}
 assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});delete result.browserFixtureFile;
 fs.writeFileSync(path.join(out,'compose-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}
