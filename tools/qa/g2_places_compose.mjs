import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {generateKeyPair,exportJWK,SignJWT} from '../../server/node_modules/jose/dist/webapi/index.js';
import {generateSecrets} from '../../server/src/config.js';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {post,sleep} from '../../server/test/core_util.mjs';
import {POLICY_VERSION} from '../../js/shared/policy.js';
const out=path.resolve('C:/Users/Admin/hp-world-work/phaseD/c2/g2-places'),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-g2-places-'));
const result={started:new Date().toISOString(),capacity:100,fixtureIdentity:true,checks:{}};
fs.mkdirSync(out,{recursive:true});
const compose=path.join(scratch,'compose.json');
const docker=(...args)=>{const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:120000});if(r.status!==0)throw new Error(r.error?.message||r.stderr);return r.stdout.trim();};
const cmd=(...args)=>docker('compose','-p','hp-g2-places','-f',compose,...args);
const s={game:'http://127.0.0.1:11641'};let db;
const key=await generateKeyPair('ES256'),jwk=await exportJWK(key.publicKey);jwk.kid='fixture';
fs.writeFileSync(path.join(scratch,'jwks.json'),JSON.stringify({keys:[jwk]}));
fs.writeFileSync(path.join(scratch,'supabase.json'),JSON.stringify({url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only'}));
fs.copyFileSync('tools/qa/online_verify_fixture.mjs',path.join(scratch,'entry.mjs'));
fs.appendFileSync(path.join(scratch,'entry.mjs'),`
// Browser relocation uses the real server CORRECT/ACK path. Protocol-only load
// clients hold an explicit accepted-position fixture, never a result/reward.
const moved=new WeakMap();
app.timers.every(200,'g2_position_fixture',()=>{let positions;try{positions=JSON.parse(fs.readFileSync('/fixture/positions.json'));}catch{return;}for(const [id,p]of Object.entries(positions)){const s=app.get('sessions').byAccount.get(id);if(s?.entity&&s.state==='active'){if(p.protocol){Object.assign(s.entity,{x:p.x,z:p.z,mode:0});s.lastAcceptT=app.nowMs();}else{const key=p.x+','+p.z;if(moved.get(s)!==key){app.get('platformTeleport').move(s,{entity:{x:p.x-1.5,z:p.z}});moved.set(s,key);}}}}});
`);
fs.writeFileSync(path.join(scratch,'runtime.env'),Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
const env={NODE_ENV:'production',GAME_HOST:'0.0.0.0',GAME_PORT:'9100',ADMIN_HOST:'127.0.0.1',ADMIN_PORT:'9101',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_URL:'postgres://hp_game@db:5432/hp',DB_POOL_MAX:'12',DATA_DIR:'/data',CAPACITY:'100',DEMO_PUBLIC:'true',INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000',WS_PER_IP:'200',TRUST_PROXY:'cloudflare',TURNSTILE_SITE_KEY:'1x00000000000000000000AA',TURNSTILE_SECRET:'1x0000000000000000000000000000000AA',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',TUNNEL_TOKEN:'',SUPABASE_CONFIG_FILE:'/fixture/supabase.json'};
const spec={services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:['127.0.0.1:11642:5432'],volumes:['dbdata:/var/lib/postgresql/data']},game:{image:'hp-g2-places:local',env_file:[path.join(scratch,'runtime.env')],environment:env,command:['node','/fixture/entry.mjs'],ports:['127.0.0.1:11641:9100'],volumes:['gamedata:/data',`${scratch.replaceAll('\\','/')}:/fixture:ro`],read_only:true,tmpfs:['/tmp:size=64m'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],init:true,restart:'unless-stopped',mem_limit:'2g',pids_limit:128}},volumes:{dbdata:{},gamedata:{}}};
fs.writeFileSync(compose,JSON.stringify(spec));
async function healthy(){for(let i=0;i<90;i++){try{const r=await fetch(s.game+'/healthz');if(r.ok)return await r.json();}catch{}await sleep(500);}throw new Error('Compose game readiness timeout');}
async function identity(i,linked=false){
 const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0');
 await db.query('INSERT INTO auth.users(id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
 const token=await new SignJWT({role:'authenticated',is_anonymous:!linked,app_metadata:{providers:linked?['google']:['anonymous']}}).setProtectedHeader({alg:'ES256',kid:'fixture'}).setSubject(id).setAudience('authenticated').setIssuer('https://jenbqabgxlnefxaoxeoc.supabase.co/auth/v1').setIssuedAt().setExpirationTime('2h').sign(key.privateKey);
 const r=await post(s,'/v1/auth/supabase/session',{supabaseToken:token,deviceId:'fixture_device_'+i,birthYear:2000,nickname:'Nguoi'+i,gender:0,acceptTerms:true,policyVersion:POLICY_VERSION});
 assert.equal(r.status,200,JSON.stringify(r.body));return {...r.body,fixtureIdentityToken:token};
}
try {
 cmd('up','-d','db');
 for(let i=0;i<60;i++){try{docker('exec',cmd('ps','-q','db'),'pg_isready','-U','postgres');break;}catch{}await sleep(500);}
 db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:11642/hp',schema:'game',backgroundOnly:true,poolMax:1});
 for(let i=0;i<60;i++){try{await db.one('SELECT 1');break;}catch{await sleep(500);}}
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
 result.migrations=await migrate(db);cmd('up','-d','--no-deps','game');result.health=await healthy();
 result.runtime={schema:'game',role:'hp_game',...env};delete result.runtime.TURNSTILE_SECRET;
 const tokens=[];
 for(let i=1;i<=17;i++)tokens.push(await identity(i));
 fs.writeFileSync(path.join(scratch,'browser.json'),JSON.stringify({tokens,game:s.game,scratch}));
 const r=spawnSync(process.execPath,['tools/qa/g2_places_browser.mjs',path.join(scratch,'browser.json')],{env:process.env,stdio:'inherit',windowsHide:true,timeout:3600000});assert.equal(r.status,0,'G2 browser verification failed');
 result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{
 try{fs.writeFileSync(path.join(out,'compose-game.log'),cmd('logs','--no-color','--tail','150','game'));}catch{}
 await db?.close();try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;process.exitCode=1;}
 assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});delete result.browserFixtureFile;
 fs.writeFileSync(path.join(out,'compose-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}
