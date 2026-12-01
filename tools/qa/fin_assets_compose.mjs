// Disposable production-like PG17/HTTP fixture. Identity/saved spawn are fixture
// data; browser uses actual server authority for online apps, home and mall.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync,spawn} from 'node:child_process';
import {generateKeyPair,exportJWK,SignJWT} from '../../server/node_modules/jose/dist/webapi/index.js';
import {generateSecrets} from '../../server/src/config.js';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {post,sleep} from '../../server/test/core_util.mjs';
import {interiorPlaces} from '../../js/shared/interior.js';
import {POLICY_VERSION} from '../../js/shared/policy.js';
const out=path.resolve(process.env.FIN_ASSETS_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/fin-assets');
const portBase=Number(process.env.FIN_ASSETS_PORT_BASE||12380),image=process.env.FIN_ASSETS_IMAGE||'hp-fin-assets:local';
assert.ok(Number.isInteger(portBase)&&((portBase>=12380&&portBase<=12396)||(portBase>=12560&&portBase<=12576)||portBase===13300||portBase===13780||portBase===14020||portBase===14410),'owned asset ports');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-fin-assets-')),project='hp-fin-assets-'+process.pid,compose=path.join(scratch,'compose.json');
const result={started:new Date().toISOString(),capacity:100,ports:{game:portBase+2,pg:portBase+3},method:'Production image, PG17 restricted role; local signed Google identity and mall-door saved-spawn fixtures. No live identity/media services, fixture tokens retained only in TEMP and removed.'};
result.savedSpawnFixture=process.env.FIN_ASSETS_SAVED_SPAWN!=='0';
if(!result.savedSpawnFixture)result.method='Production image, PG17 restricted role; local signed identity only. Default server spawn and real browser input, no saved-position fixture. Tokens retained only in TEMP and removed.';
const docker=(...args)=>{const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:180000});if(r.status!==0)throw Error(r.error?.message||r.stderr);return r.stdout.trim();};
const cmd=(...args)=>docker('compose','-p',project,'-f',compose,...args),game=`http://127.0.0.1:${portBase+2}`;let db;
const key=await generateKeyPair('ES256'),jwk=await exportJWK(key.publicKey);jwk.kid='fixture';
fs.writeFileSync(path.join(scratch,'jwks.json'),JSON.stringify({keys:[jwk]}));
fs.writeFileSync(path.join(scratch,'supabase.json'),JSON.stringify({url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only'}));
fs.copyFileSync('tools/qa/online_verify_fixture.mjs',path.join(scratch,'entry.mjs'));
fs.writeFileSync(path.join(scratch,'runtime.env'),Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
const env={NODE_ENV:'production',GAME_HOST:'0.0.0.0',GAME_PORT:'9100',ADMIN_HOST:'127.0.0.1',ADMIN_PORT:'9101',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_URL:'postgres://hp_game@db:5432/hp',DB_POOL_MAX:'12',DATA_DIR:'/data',CAPACITY:'100',DEMO_PUBLIC:'true',INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000',WS_PER_IP:'200',TRUST_PROXY:'none',TURNSTILE_SITE_KEY:'1x00000000000000000000AA',TURNSTILE_SECRET:'1x0000000000000000000000000000000AA',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',TUNNEL_TOKEN:'',SUPABASE_CONFIG_FILE:'/fixture/supabase.json'};
fs.writeFileSync(compose,JSON.stringify({services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:[`127.0.0.1:${portBase+3}:5432`],volumes:['dbdata:/var/lib/postgresql/data']},game:{image,env_file:[path.join(scratch,'runtime.env')],environment:env,command:['node','/fixture/entry.mjs'],ports:[`127.0.0.1:${portBase+2}:9100`],volumes:['gamedata:/data',`${scratch.replaceAll('\\','/')}:/fixture:ro`],read_only:true,tmpfs:['/tmp:size=64m'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],init:true,restart:'unless-stopped',mem_limit:'2g',pids_limit:256}},volumes:{dbdata:{},gamedata:{}}}));
fs.writeFileSync(path.join(out,'.active-compose.json'),JSON.stringify({project,compose}));
async function healthy(){for(let i=0;i<120;i++){try{const r=await fetch(game+'/healthz');if(r.ok)return await r.json();}catch{}await sleep(500);}throw Error('Game readiness timeout');}
try{
 result.image=docker('image','inspect',image,'--format','{{.Id}}');
 cmd('up','-d','db');for(let i=0;i<60;i++){try{docker('exec',cmd('ps','-q','db'),'pg_isready','-U','postgres');break;}catch{}await sleep(500);}
 db=await createDb({driver:'pg',url:`postgres://postgres@127.0.0.1:${portBase+3}/hp`,schema:'game',backgroundOnly:true,poolMax:1});
 for(let i=0;;i++){try{await db.one('SELECT 1');break;}catch(e){if(i>=60)throw e;await sleep(500);}}
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
 result.migrations=await migrate(db);cmd('up','-d','--no-deps','game');result.health=await healthy();result.runtime={nodeEnv:env.NODE_ENV,capacity:env.CAPACITY,role:'hp_game',pg:(await db.one('SHOW server_version')).server_version};
 const tokens=[],place=interiorPlaces().find(p=>p.kind==='mall');result.spawn=place.id;
 for(let i=1;i<=2;i++){
  const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0');await db.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
  const token=await new SignJWT({role:'authenticated',is_anonymous:false,app_metadata:{providers:['google']}}).setProtectedHeader({alg:'ES256',kid:'fixture'}).setSubject(id).setAudience('authenticated').setIssuer('https://jenbqabgxlnefxaoxeoc.supabase.co/auth/v1').setIssuedAt().setExpirationTime('2h').sign(key.privateKey);
  const r=await post({game},'/v1/auth/supabase/session',{supabaseToken:token,deviceId:'fin_assets_'+i,birthYear:2000,nickname:'AssetsQA'+i,gender:0,acceptTerms:true,policyVersion:POLICY_VERSION});assert.equal(r.status,200,JSON.stringify(r.body));tokens.push({...r.body,fixtureIdentityToken:token});
  if(process.env.FIN_ASSETS_SAVED_SPAWN!=='0')await db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1',[r.body.account.id,place.x,place.z]);
  await db.query("UPDATE accounts SET created_at=now()-interval '30 days',trust_since=now()-interval '30 days',play_seconds=10800,last_play_at=now() WHERE id=$1",[r.body.account.id]);
 }
 fs.writeFileSync(path.join(scratch,'browser.json'),JSON.stringify({tokens,game}));
 const browser=spawn(process.execPath,[process.env.FIN_ASSETS_BROWSER||'tools/qa/fin_assets_browser.mjs',path.join(scratch,'browser.json')],{stdio:'inherit',windowsHide:true});
 const code=await new Promise((resolve,reject)=>{browser.once('error',reject);browser.once('exit',resolve);});assert.equal(code,0,'Browser asset acceptance failed');result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{
 try{fs.writeFileSync(path.join(out,'compose-game.log'),cmd('logs','--no-color','--tail','150','game'));}catch{}
 await db?.close();try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;process.exitCode=1;}
 assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});fs.rmSync(path.join(out,'.active-compose.json'),{force:true});fs.writeFileSync(path.join(out,'compose-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}
