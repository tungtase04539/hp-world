// Disposable, loopback-only production API/PG17 acceptance harness.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync,spawn} from 'node:child_process';
import {generateKeyPair,exportJWK,SignJWT} from '../../server/node_modules/jose/dist/webapi/index.js';
import {generateSecrets} from '../../server/src/config.js';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {post,sleep} from '../../server/test/core_util.mjs';
import {POLICY_VERSION} from '../../js/shared/policy.js';
const relay=process.env.FIN_BRACKET_MODE==='relay';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/fin-bracket'+(relay?'/relay':''),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-fin-bracket-'));
const result={started:new Date().toISOString(),nodeEnv:'production',capacity:100,ports:{static:12340,game:12341,db:12342},method:'Production image, PG17 restricted role; signed local identity, age/trust/onboarding and saved-spawn fixtures. Source unit tests use explicit rank/position/clock fixtures; browser commands never inject results, club rewards or receipts. Tournament dates are shortened. Local identity is not live Google acceptance.'};
const compose=path.join(scratch,'compose.json'),project='hp-fin-bracket-'+process.pid;
const docker=(...args)=>{const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:180000});if(r.status!==0)throw Error(r.error?.message||r.stderr);return r.stdout.trim();};
const cmd=(...args)=>docker('compose','-p',project,'-f',compose,...args);
const game='http://127.0.0.1:12341';let db;
const key=await generateKeyPair('ES256'),jwk=await exportJWK(key.publicKey);jwk.kid='fixture';
fs.writeFileSync(path.join(scratch,'jwks.json'),JSON.stringify({keys:[jwk]}));
fs.writeFileSync(path.join(scratch,'supabase.json'),JSON.stringify({url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only'}));
fs.copyFileSync('tools/qa/online_verify_fixture.mjs',path.join(scratch,'entry.mjs'));
fs.writeFileSync(path.join(scratch,'runtime.env'),Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
const env={NODE_ENV:'production',GAME_HOST:'0.0.0.0',GAME_PORT:'9100',ADMIN_HOST:'127.0.0.1',ADMIN_PORT:'9101',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_URL:'postgres://hp_game@db:5432/hp',DB_POOL_MAX:'12',DATA_DIR:'/data',CAPACITY:'100',DEMO_PUBLIC:'true',INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000',WS_PER_IP:'200',TRUST_PROXY:'none',TURNSTILE_SITE_KEY:'1x00000000000000000000AA',TURNSTILE_SECRET:'1x0000000000000000000000000000000AA',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',TUNNEL_TOKEN:'',SUPABASE_CONFIG_FILE:'/fixture/supabase.json'};
const spec={services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:['127.0.0.1:12342:5432'],volumes:['dbdata:/var/lib/postgresql/data']},game:{image:'hp-fin-bracket:local',env_file:[path.join(scratch,'runtime.env')],environment:env,command:['node','/fixture/entry.mjs'],ports:['127.0.0.1:12341:9100'],volumes:['gamedata:/data',`${scratch.replaceAll('\\','/')}:/fixture:ro`],read_only:true,tmpfs:['/tmp:size=64m'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],init:true,restart:'unless-stopped',mem_limit:'2g',pids_limit:256}},volumes:{dbdata:{},gamedata:{}}};
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(compose,JSON.stringify(spec));
fs.writeFileSync(path.join(out,'.active-compose.json'),JSON.stringify({project,compose}));
async function healthy(){for(let i=0;i<120;i++){try{const r=await fetch(game+'/healthz');if(r.ok)return await r.json();}catch{}await sleep(500);}throw Error('Game readiness timeout');}
try{
 result.imageId=docker('image','inspect','hp-fin-bracket:local','--format','{{.Id}}');
 result.sourceHashes=Object.fromEntries(['server/src/game/clubs.js','server/src/game/club_tournaments.js','server/src/game/life.js','server/src/api/clubs.js','server/src/api/life.js','server/src/game/talent/group/clubs.js','server/src/db/migrations/206_club_tournaments.sql','js/shared/club_tournament.js','js/club_tournament_ui.js','js/club_app.js','js/club_pending.js','css/club.css'].map(f=>[f,createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));
 cmd('up','-d','db');for(let i=0;i<60;i++){try{docker('exec',cmd('ps','-q','db'),'pg_isready','-h','127.0.0.1','-U','postgres');break;}catch{}await sleep(500);}
 db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:12342/hp',schema:'game',backgroundOnly:true,poolMax:1});
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
 result.migrations=await migrate(db);
 const pgtest=spawnSync(process.execPath,['--test','--test-concurrency=1','server/test/club_tournaments.test.js'],{env:{...process.env,BRACKET_TEST_DB_URL:'postgres://postgres@127.0.0.1:12342/hp'},encoding:'utf8',windowsHide:true,timeout:180000});fs.writeFileSync(path.join(out,'pg-integration.log'),pgtest.stdout+pgtest.stderr);assert.equal(pgtest.status,0,'PG tournament integration');
 cmd('up','-d','--no-deps','game');result.health=await healthy();
 const tokens=[];for(let i=1;i<=4;i++){
  const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0');await db.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
  const token=await new SignJWT({role:'authenticated',is_anonymous:false,app_metadata:{providers:['google']}}).setProtectedHeader({alg:'ES256',kid:'fixture'}).setSubject(id).setAudience('authenticated').setIssuer('https://jenbqabgxlnefxaoxeoc.supabase.co/auth/v1').setIssuedAt().setExpirationTime('2h').sign(key.privateKey);
  const r=await post({game},'/v1/auth/supabase/session',{supabaseToken:token,deviceId:'hoi_fixture_'+i,birthYear:2000,nickname:'HoiQA'+i,gender:0,acceptTerms:true,policyVersion:POLICY_VERSION});assert.equal(r.status,200,JSON.stringify(r.body));tokens.push({...r.body,fixtureIdentityToken:token});
  const spawnPoint={x:-16.245,z:104.75};await db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1',[r.body.account.id,spawnPoint.x,spawnPoint.z]);
  await db.query("UPDATE accounts SET created_at=now()-interval '30 days',trust_since=now()-interval '30 days',play_seconds=10800,last_play_at=now() WHERE id=$1",[r.body.account.id]);
 }
 fs.writeFileSync(path.join(scratch,'browser.json'),JSON.stringify({tokens,game,scratch,out}));
 const browser=spawn(process.execPath,[relay?'tools/qa/fin_bracket_relay_browser.mjs':'tools/qa/fin_bracket_browser.mjs',path.join(scratch,'browser.json')],{stdio:'inherit',windowsHide:true});
 const watch=setInterval(()=>{if(fs.existsSync(path.join(scratch,'restart.request'))){fs.unlinkSync(path.join(scratch,'restart.request'));try{cmd('restart','game');healthy().then(()=>fs.writeFileSync(path.join(scratch,'restart.done'),'ok'));}catch(e){fs.writeFileSync(path.join(scratch,'restart.done'),e.message);}}},500);
 const code=await new Promise((resolve,reject)=>{browser.once('error',reject);browser.once('exit',resolve);});clearInterval(watch);assert.equal(code,0,'Browser acceptance failed');result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{
 try{fs.writeFileSync(path.join(out,'compose-game.log'),cmd('logs','--no-color','--tail','200','game'));}catch{}
 await db?.close();try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;process.exitCode=1;}
 assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});fs.rmSync(path.join(out,'.active-compose.json'),{force:true});fs.writeFileSync(path.join(out,'compose-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}
