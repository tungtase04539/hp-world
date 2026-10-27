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
const port=Number(process.env.ONLINE_VERIFY_PORT_BASE||14080),project='hp-fx-note';
assert.ok(Number.isInteger(port)&&port>=14080&&port<=14097,'FX-NOTE assigned ports');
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
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
 result.migrations=await migrate(db);cmd('up','-d','--no-deps','game');await healthy();
 const auth=await identity(1);
 const file=path.join(scratch,'browser.json');fs.writeFileSync(file,JSON.stringify({tokens:[auth],game:s.game,compose}));
 const browserEnv={...process.env,ONLINE_VERIFY_ONLY_TOUR:'1',ONLINE_VERIFY_TOUR:'1',ONLINE_VERIFY_TOUR_DEVICE:process.env.ONLINE_VERIFY_TOUR_DEVICE||'pc',ONLINE_VERIFY_PORT_BASE:String(port),ONLINE_VERIFY_OUT:out};
 const r=spawnSync(process.execPath,['tools/qa/online_verify_browser.mjs',file],{env:browserEnv,stdio:'inherit',windowsHide:true,timeout:3000000});
 result.progress=await observeTourProgress(auth.account.id);
 fs.writeFileSync(path.join(out,'progress-db.json'),JSON.stringify(result.progress,null,2));
 assert.equal(r.status,0,'FX-NOTE browser regression');result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{
 try{fs.writeFileSync(path.join(out,'compose-game.log'),cmd('logs','--no-color','--tail','100','game'));}catch{}
 await db?.close();try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;process.exitCode=1;}
 assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});
 fs.writeFileSync(path.join(out,'compose-result.json'),JSON.stringify(result,null,2));console.log(result.status,'cleaned',result.cleaned);
}
