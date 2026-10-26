import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {generateKeyPair,exportJWK,SignJWT} from '../../../server/node_modules/jose/dist/webapi/index.js';
import {generateSecrets} from '../../../server/src/config.js';
import {createDb} from '../../../server/src/db/db.js';
import {migrate} from '../../../server/src/db/migrate.js';
import {Client,post,joinTicket,sleep} from '../../../server/test/core_util.mjs';
import {S2C} from '../../../js/shared/protocol.js';
import {POLICY_VERSION} from '../../../js/shared/policy.js';

const root=path.resolve('.'),out=path.resolve('phaseD/c2/g5-e2e-evidence'),control=path.join(out,'movement-control.json'),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-g5-e2e-')),project=`hp-g5-e2e-${process.pid}`,image=process.env.GROUP_E2E_IMAGE||'hp-g5-e2e:local';
fs.mkdirSync(out,{recursive:true});const compose=path.join(scratch,'compose.json'),clients=[],heartbeat=[],result={started:new Date().toISOString(),project,capacity:100,ports:{game:11980,static:11982,db:11984},checks:{}};let db;
const docker=(...args)=>{const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:600000});if(r.status!==0)throw new Error(r.error?.message||r.stderr||`docker ${args.join(' ')} failed`);return r.stdout.trim();};
const cmd=(...args)=>docker('compose','-p',project,'-f',compose,...args);
const game='http://127.0.0.1:11980';
async function healthy(){for(let i=0;i<120;i++){try{const r=await fetch(game+'/healthz');if(r.ok)return await r.json();}catch{}await sleep(500);}throw Error('Compose game readiness timeout');}
const key=await generateKeyPair('ES256'),jwk=await exportJWK(key.publicKey);jwk.kid='fixture';
fs.writeFileSync(path.join(scratch,'jwks.json'),JSON.stringify({keys:[jwk]}));fs.writeFileSync(path.join(scratch,'runtime.env'),Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
const fixtureEntry=`/fixture/entry.mjs`;
fs.writeFileSync(path.join(scratch,'entry.mjs'),`import fs from 'node:fs';import {createLocalJWKSet} from '/app/server/node_modules/jose/dist/webapi/index.js';import {loadConfig} from '/app/server/src/config.js';import {startServer} from '/app/server/src/main.js';import {createSupabaseVerifier} from '/app/server/src/api/supabase.js';const cfg=loadConfig({envFile:null});const sc={url:'https://fixture.supabase.invalid',anonKey:'fixture'};const real=globalThis.fetch;globalThis.fetch=async(u,o)=>String(u).startsWith(sc.url)?Response.json({id:JSON.parse(Buffer.from(String(o.headers.authorization||o.headers.Authorization).split('.')[1],'base64url')).sub,is_anonymous:false,identities:[{provider:'google',identity_data:{sub:'fixture'}}]}):real(u,o);const app=await startServer({config:{...cfg,db:{...cfg.db,requireSsl:false}},supabaseConfig:sc,supabaseVerify:createSupabaseVerifier({url:sc.url,keySet:createLocalJWKSet(JSON.parse(fs.readFileSync('/fixture/jwks.json')))} )});for(const s of ['SIGINT','SIGTERM'])process.on(s,async()=>{await app.stop(s);process.exit(0);});`);
const env={NODE_ENV:'production',GAME_HOST:'0.0.0.0',GAME_PORT:'9100',ADMIN_HOST:'127.0.0.1',ADMIN_PORT:'9101',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_URL:'postgres://hp_game@db:5432/hp',DB_POOL_MAX:'12',DATA_DIR:'/data',CAPACITY:'100',DEMO_PUBLIC:'true',INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000',WS_PER_IP:'200',TRUST_PROXY:'none',TURNSTILE_SITE_KEY:'1x00000000000000000000AA',TURNSTILE_SECRET:'1x0000000000000000000000000000000AA',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',TUNNEL_TOKEN:'',SUPABASE_CONFIG_FILE:'/fixture/supabase.json'};
fs.writeFileSync(path.join(scratch,'supabase.json'),JSON.stringify({url:'https://fixture.supabase.invalid',anonKey:'fixture'}));
const spec={services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:['127.0.0.1:11984:5432'],volumes:['dbdata:/var/lib/postgresql/data']},game:{image,env_file:[path.join(scratch,'runtime.env')],environment:env,command:['node',fixtureEntry],ports:['127.0.0.1:11980:9100'],volumes:['gamedata:/data',`${scratch.replaceAll('\\','/')}:/fixture:ro`],read_only:true,tmpfs:['/tmp:size=64m'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],init:true,restart:'no',mem_limit:'2g',pids_limit:256}},volumes:{dbdata:{},gamedata:{}}};
fs.writeFileSync(compose,JSON.stringify(spec));
fs.writeFileSync(path.join(out,'.active-compose.json'),JSON.stringify({project,compose}));
async function identity(i){const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0');await db.query('INSERT INTO auth.users(id) VALUES($1) ON CONFLICT DO NOTHING',[id]);const token=await new SignJWT({role:'authenticated',is_anonymous:false,app_metadata:{providers:[]}}).setProtectedHeader({alg:'ES256',kid:'fixture'}).setSubject(id).setAudience('authenticated').setIssuer('https://fixture.supabase.invalid/auth/v1').setIssuedAt().setExpirationTime('2h').sign(key.privateKey);const r=await post({game},'/v1/auth/supabase/session',{supabaseToken:token,deviceId:'fixture_device_'+i,birthYear:2000,nickname:'NhomBac'+i,gender:0,acceptTerms:true,policyVersion:POLICY_VERSION});if(r.status!==200)throw Error(`identity ${i}: ${r.status} ${JSON.stringify(r.body)}`);return {...r.body,fixtureIdentityToken:token};}
try{
  if(process.env.GROUP_E2E_SKIP_BUILD!=='1')docker('build','-f','server/Dockerfile','-t',image,'.');cmd('up','-d','db');for(let i=0;i<60;i++){try{docker('exec',cmd('ps','-q','db'),'pg_isready','-U','postgres');break;}catch{}await sleep(500);}
  db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:11984/hp',schema:'game',backgroundOnly:true,poolMax:1});for(let i=0;i<60;i++){try{await db.one('SELECT 1');break;}catch{await sleep(500);}}
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');result.migrations=await migrate(db);cmd('up','-d','--no-deps','game');result.health=await healthy();
  const tokens=[];for(let i=1;i<=4;i++)tokens.push(await identity(i));result.accounts=tokens.map(t=>t.account.id);
  const club=crypto.randomUUID();await db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'E2E Hội','{}')",[club]);
  const roles=['trade','drive','craft','social'];for(let i=0;i<4;i++){const id=tokens[i].account.id;await db.query("UPDATE game.accounts SET created_at=now()-interval '30 days',trust_since=now()-interval '30 days',play_seconds=10800,last_play_at=now() WHERE id=$1",[id]);await db.query("INSERT INTO game.talent_accounts(account_id) VALUES($1) ON CONFLICT DO NOTHING",[id]);for(const role of [roles[i]])for(let n=1;n<=3;n++)await db.query('INSERT INTO game.talent_nodes(account_id,node_id,learned_at) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,`${role}.t${n}`,Date.now()]);await db.query("INSERT INTO player_quan(account_id,name,zone,x,z,dish_id,ingredients) VALUES($1,$2,'e2e',0,0,'dish_e2e',80) ON CONFLICT(account_id) DO UPDATE SET ingredients=80",[id,`E2E${i}`]);await db.query('INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,\'member\',now()-interval \'30 days\') ON CONFLICT DO NOTHING',[id,club]);}
  result.checks.fixtureAccounts={count:tokens.length,roles};
  const positions=Array.from({length:4},()=>({x:0,z:0,mode:0}));let desired=positions.map(p=>({...p}));
  for(let i=0;i<4;i++){const j=await joinTicket({game},tokens[i].accessToken);if(j.status!==200)throw Error(`join ${i}: ${JSON.stringify(j.body)}`);const c=await Client.open(game.replace('http:','ws:')+'/play');clients.push(c);c.hello(j.body.ticket);await c.op(S2C.WELCOME);await c.op(S2C.WORLD);c.ready();c.state({x:0,z:0,epoch:0,mode:0});}
  const driveTimer=setInterval(()=>{try{if(fs.existsSync(control)){const ctl=JSON.parse(fs.readFileSync(control,'utf8'));if(Array.isArray(ctl.targets)&&ctl.targets.length===4)desired=ctl.targets.map(p=>({x:Number(p.x),z:Number(p.z),mode:Number(p.mode)||0}));}
    for(let i=0;i<4;i++){const p=positions[i],d=desired[i],dt=.25,max=(d.mode===4?16.7:7)*dt,dx=d.x-p.x,dz=d.z-p.z,len=Math.hypot(dx,dz);if(len>0){const k=Math.min(1,max/len);p.x+=dx*k;p.z+=dz*k;}p.mode=d.mode;clients[i].state({x:p.x,z:p.z,epoch:0,mode:p.mode});}
    fs.writeFileSync(control,JSON.stringify({targets:desired,positions}));}catch{}}
  ,250);heartbeat.push(driveTimer);result.checks.fourSessions=true;
  const fixture={started:result.started,game,page:'http://127.0.0.1:11982',tokens,out};fs.writeFileSync(path.join(scratch,'browser.json'),JSON.stringify(fixture));
  const r=spawnSync(process.execPath,['tools/qa/group_e2e/browser.mjs',path.join(scratch,'browser.json')],{env:{...process.env,HPW_FUNCTIONAL_ONLY:'1'},stdio:'inherit',windowsHide:true,timeout:900000});result.browserExit=r.status;result.browserSignal=r.signal;try{result.browser=JSON.parse(fs.readFileSync(path.join(out,'browser-summary.json'),'utf8'));}catch{}
  if(r.status!==0)result.checks.browserError=true;
  try{cmd('restart','game');result.restartHealth=await healthy();
    // Restart drops WS sessions; re-enter through ordinary join tickets before
    // reading groups so persistence is measured with live authority.
    for(let i=0;i<4;i++){try{clients[i]?.ws.terminate();}catch{};const j=await joinTicket({game},tokens[i].accessToken);if(j.status!==200)throw Error(`rejoin ${i}: ${JSON.stringify(j.body)}`);const c=await Client.open(game.replace('http:','ws:')+'/play');clients[i]=c;c.hello(j.body.ticket);await c.op(S2C.WELCOME);await c.op(S2C.WORLD);c.ready();c.state({x:positions[i].x,z:positions[i].z,epoch:0,mode:positions[i].mode});}
    await sleep(1000);
  }catch(e){result.restartError=e.message;}
  const resumed=[];for(const t of tokens){const rr=await fetch(game+'/v1/talents/groups',{headers:{authorization:'Bearer '+t.accessToken}});resumed.push({accountId:t.account.id,status:rr.status,body:await rr.json()});}result.checks.restartRead=resumed;result.dbAfterRestart={instances:(await db.one("SELECT count(*)::int AS n FROM game.talent_instances WHERE kind='group'")).n,clubLedger:(await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE source='talent_group'")).n,activity:(await db.one("SELECT count(*)::int AS n FROM game.talent_activity_intervals WHERE category in ('group','group_bonus')")).n};
  result.status=result.browserExit!==0?'FAIL':(result.browser?.status==='PASS'?'PASS':'BLOCKED');
}catch(e){result.status='ERROR';result.error=e.stack;process.exitCode=1;}finally{for(const h of heartbeat)clearInterval(h);for(const x of clients)try{x.ws.terminate();}catch{};try{await db?.close();}catch{};try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;}try{fs.writeFileSync(path.join(out,'compose-result.json'),JSON.stringify(result,null,2));}catch{};try{fs.rmSync(path.join(out,'.active-compose.json'),{force:true});}catch{};fs.rmSync(scratch,{recursive:true,force:true});console.log(JSON.stringify(result));}
