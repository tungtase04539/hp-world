import fs from 'node:fs';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync,spawn} from 'node:child_process';
import {generateKeyPair,exportJWK,SignJWT} from '../../../server/node_modules/jose/dist/webapi/index.js';
import {generateSecrets} from '../../../server/src/config.js';
import {createDb} from '../../../server/src/db/db.js';
import {migrate} from '../../../server/src/db/migrate.js';
import {Client,post,joinTicket,sleep} from '../../../server/test/core_util.mjs';
import {S2C} from '../../../js/shared/protocol.js';
import {landRoute} from './route.mjs';
import {POLICY_VERSION} from '../../../js/shared/policy.js';

const portBase=Number(process.env.GROUP_E2E_PORT_BASE||12000);
assert.ok(Number.isInteger(portBase)&&portBase>=1024&&portBase<=65531,'GROUP_E2E_PORT_BASE must leave room for five unprivileged ports');
const ports={game:portBase,static:portBase+2,db:portBase+4};
const root=path.resolve('.'),out=path.resolve(process.env.GROUP_E2E_OUT||'C:/Users/Admin/hp-world-work/phaseD/c2/g5-int-evidence'),control=path.join(out,'movement-control.json'),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-g5-e2e-')),project=`hp-g5-e2e-${process.pid}`,image=process.env.GROUP_E2E_IMAGE||'hp-g5-e2e:local';
fs.mkdirSync(out,{recursive:true});fs.rmSync(control,{force:true});const compose=path.join(scratch,'compose.json'),clients=[],heartbeat=[],result={started:new Date().toISOString(),project,capacity:100,ports,checks:{}};let db;
const docker=(...args)=>{const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:600000});if(r.status!==0)throw new Error(r.error?.message||r.stderr||`docker ${args.join(' ')} failed`);return r.stdout.trim();};
const cmd=(...args)=>docker('compose','-p',project,'-f',compose,...args);
const game=`http://127.0.0.1:${ports.game}`;
async function healthy(){for(let i=0;i<120;i++){try{const r=await fetch(game+'/healthz');if(r.ok)return await r.json();}catch{}await sleep(500);}throw Error('Compose game readiness timeout');}
const key=await generateKeyPair('ES256'),jwk=await exportJWK(key.publicKey);jwk.kid='fixture';
fs.writeFileSync(path.join(scratch,'jwks.json'),JSON.stringify({keys:[jwk]}));fs.writeFileSync(path.join(scratch,'runtime.env'),Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
const fixtureEntry=`/fixture/entry.mjs`;
fs.writeFileSync(path.join(scratch,'entry.mjs'),`import fs from 'node:fs';
import assert from 'node:assert/strict';import {createLocalJWKSet} from '/app/server/node_modules/jose/dist/webapi/index.js';import {loadConfig} from '/app/server/src/config.js';import {startServer} from '/app/server/src/main.js';import {createSupabaseVerifier} from '/app/server/src/api/supabase.js';const cfg=loadConfig({envFile:null});const sc={url:'https://fixture.supabase.invalid',anonKey:'fixture'};const real=globalThis.fetch;globalThis.fetch=async(u,o)=>String(u).startsWith(sc.url)?Response.json({id:JSON.parse(Buffer.from(String(o.headers.authorization||o.headers.Authorization).split('.')[1],'base64url')).sub,is_anonymous:false,identities:[{provider:'google',identity_data:{sub:JSON.parse(Buffer.from(String(o.headers.authorization||o.headers.Authorization).split('.')[1],'base64url')).sub}}]}):real(u,o);const app=await startServer({config:{...cfg,db:{...cfg.db,requireSsl:false}},supabaseConfig:sc,supabaseVerify:createSupabaseVerifier({url:sc.url,keySet:createLocalJWKSet(JSON.parse(fs.readFileSync('/fixture/jwks.json')))} )});for(const s of ['SIGINT','SIGTERM'])process.on(s,async()=>{await app.stop(s);process.exit(0);});`);
const env={NODE_ENV:'production',GAME_HOST:'0.0.0.0',GAME_PORT:'9100',ADMIN_HOST:'127.0.0.1',ADMIN_PORT:'9101',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_URL:'postgres://hp_game@db:5432/hp',DB_POOL_MAX:'12',DATA_DIR:'/data',CAPACITY:'100',DEMO_PUBLIC:'true',INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000',WS_PER_IP:'200',TRUST_PROXY:'none',TURNSTILE_SITE_KEY:'1x00000000000000000000AA',TURNSTILE_SECRET:'1x0000000000000000000000000000000AA',QUEST3_ENABLED:'true',LIFE_ENABLED:'true',TUNNEL_TOKEN:'',SUPABASE_CONFIG_FILE:'/fixture/supabase.json'};
// Read-only diagnostic wrapper for rejected route proofs on busy QA hosts.
// Calls the original observer and verifier unchanged; logs no auth material.
if(process.env.GROUP_E2E_DIAGNOSTICS==='1')fs.appendFileSync(path.join(scratch,'entry.mjs'),`
const qaWorld=app.get('talentGroupWorld'),qaSamples=new Map();
const qaObserve=qaWorld.observeState;
qaWorld.observeState=s=>{const result=qaObserve(s),p=qaWorld.current(s.accountId);if(p){const a=qaSamples.get(s.accountId)||[];a.push(p);while(a.length>12000)a.shift();qaSamples.set(s.accountId,a);}return result;};
const qaContinuous=qaWorld.continuous;
qaWorld.continuous=(id,from,to,options)=>{const result=qaContinuous(id,from,to,options),a=(qaSamples.get(id)||[]).filter(p=>p.at>=from&&p.at<=to);let maxGap=0,maxSpeed=0;for(let i=1;i<a.length;i++){const dt=a[i].at-a[i-1].at;maxGap=Math.max(maxGap,dt);if(dt>0)maxSpeed=Math.max(maxSpeed,Math.hypot(a[i].x-a[i-1].x,a[i].z-a[i-1].z)*1000/dt);}console.log(JSON.stringify({qaGroupWorld:{accountId:id,from,to,options,result:result&&{travelled:result.travelled,maxSpeed:result.maxSpeed,count:result.list.length},observed:{count:a.length,maxGap,maxSpeed,modes:[...new Set(a.map(p=>p.mode))],first:a[0],last:a.at(-1)}}}));return result;};
`);
fs.writeFileSync(path.join(scratch,'supabase.json'),JSON.stringify({url:'https://fixture.supabase.invalid',anonKey:'fixture'}));
const spec={services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:[`127.0.0.1:${ports.db}:5432`],volumes:['dbdata:/var/lib/postgresql/data']},game:{image,env_file:[path.join(scratch,'runtime.env')],environment:env,command:['node',fixtureEntry],ports:[`127.0.0.1:${ports.game}:9100`],volumes:['gamedata:/data',`${scratch.replaceAll('\\','/')}:/fixture:ro`],read_only:true,tmpfs:['/tmp:size=64m'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],init:true,restart:'unless-stopped',mem_limit:'2g',pids_limit:256}},volumes:{dbdata:{},gamedata:{}}};
if(process.env.GROUP_E2E_VOICE_MOUNT==='1'){
  const voiceFile='C:/Users/Admin/.cloudflare/realtime.json';fs.accessSync(voiceFile,fs.constants.R_OK);
  Object.assign(env,{HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'false',HP_VOICE_CREDENTIALS:'/run/secrets/hp_voice_realtime.json'});
  spec.services.game.volumes.push(voiceFile+':/run/secrets/hp_voice_realtime.json:ro');result.voiceCredentialsReadOnlyMount=true;
}
fs.writeFileSync(compose,JSON.stringify(spec));
fs.writeFileSync(path.join(out,'.active-compose.json'),JSON.stringify({project,compose}));
async function settlementSnapshot(){return {
  groups:(await db.query("SELECT id,state,config->'moduleState' AS state_data FROM game.talent_instances WHERE kind='group' ORDER BY id")).rows,
  accounts:(await db.query("SELECT a.account_id,a.xp,m.balance AS merit FROM game.talent_accounts a LEFT JOIN game.club_merit m USING(account_id) ORDER BY a.account_id")).rows,
  awards:(await db.query("SELECT account_id,currency,amount,event_key FROM game.club_ledger WHERE source='talent_group' ORDER BY event_key")).rows,
  intervals:(await db.query("SELECT account_id,source_id,category,base_xp,group_bonus_xp FROM game.talent_activity_intervals WHERE category in ('group','group_bonus') ORDER BY account_id,source_id")).rows,
  reservations:(await db.query("SELECT account_id,reservation_id,items,state FROM game.talent_group_inventory_reservations ORDER BY account_id,reservation_id")).rows
};}
async function identity(i){const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0');await db.query('INSERT INTO auth.users(id) VALUES($1) ON CONFLICT DO NOTHING',[id]);const token=await new SignJWT({role:'authenticated',is_anonymous:false,app_metadata:{providers:['google']}}).setProtectedHeader({alg:'ES256',kid:'fixture'}).setSubject(id).setAudience('authenticated').setIssuer('https://fixture.supabase.invalid/auth/v1').setIssuedAt().setExpirationTime('2h').sign(key.privateKey);const r=await post({game},'/v1/auth/supabase/session',{supabaseToken:token,deviceId:'fixture_device_'+i,birthYear:2000,nickname:'NhomBac'+i,gender:0,acceptTerms:true,policyVersion:POLICY_VERSION});if(r.status!==200)throw Error(`identity ${i}: ${r.status} ${JSON.stringify(r.body)}`);return {...r.body,fixtureIdentityToken:token};}
try{
  if(process.env.GROUP_E2E_SKIP_BUILD!=='1')docker('build','-f','server/Dockerfile','-t',image,'.');cmd('up','-d','db');for(let i=0;i<60;i++){try{docker('exec',cmd('ps','-q','db'),'pg_isready','-h','127.0.0.1','-U','postgres');break;}catch{}await sleep(500);}
  db=await createDb({driver:'pg',url:`postgres://postgres@127.0.0.1:${ports.db}/hp`,schema:'game',backgroundOnly:true,poolMax:1});for(let i=0;i<60;i++){try{await db.one('SELECT 1');break;}catch{await sleep(500);}}
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');result.migrations=await migrate(db);cmd('up','-d','--no-deps','game');result.health=await healthy();
  const tokens=[];for(let i=1;i<=4;i++)tokens.push(await identity(i));result.accounts=tokens.map(t=>t.account.id);
  const club=crypto.randomUUID();await db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'E2E Hội','{}')",[club]);
  const roles=['trade','drive','craft','social'];for(let i=0;i<4;i++){const id=tokens[i].account.id;await db.query("UPDATE game.accounts SET created_at=now()-interval '30 days',trust_since=now()-interval '30 days',play_seconds=10800,last_play_at=now() WHERE id=$1",[id]);await db.query("INSERT INTO game.talent_accounts(account_id) VALUES($1) ON CONFLICT DO NOTHING",[id]);for(const role of [roles[i]])for(let n=1;n<=3;n++)await db.query('INSERT INTO game.talent_nodes(account_id,node_id,learned_at) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,`${role}.t${n}`,Date.now()]);await db.query("INSERT INTO player_quan(account_id,name,zone,x,z,dish_id,ingredients) VALUES($1,$2,'e2e',-1060,210,'banh_da_cua',80) ON CONFLICT(account_id) DO UPDATE SET ingredients=80",[id,`E2E${i}`]);await db.query('INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,\'member\',now()-interval \'30 days\') ON CONFLICT DO NOTHING',[id,club]);}
  await db.query("UPDATE player_quan SET open=true,mode='cart' WHERE account_id=ANY($1::uuid[])",[tokens.map(t=>t.account.id)]);
  result.checks.fixtureAccounts={count:tokens.length,roles};
  for(const t of tokens)await db.query('UPDATE characters SET pos_x=635,pos_z=172 WHERE account_id=$1',[t.account.id]);
  const positions=Array.from({length:4},()=>({x:635,z:172,mode:0}));let desired=positions.map(p=>({...p}));
  for(let i=0;i<4;i++){const j=await joinTicket({game},tokens[i].accessToken);if(j.status!==200)throw Error(`join ${i}: ${JSON.stringify(j.body)}`);const c=await Client.open(game.replace('http:','ws:')+'/play');clients.push(c);c.hello(j.body.ticket);await c.op(S2C.WELCOME);await c.op(S2C.WORLD);c.ready();c.state({clientMs:Date.now()&0xffff,x:635,z:172,epoch:0,state:0,vx:0,vz:0});}
  const paths=positions.map(()=>[]),corrections=[];
  for(let i=0;i<4;i++)clients[i].ws.on('message',()=>{const m=clients[i].all.at(-1);if(m?.op===S2C.CORRECT)corrections.push({client:i,...m});});
  let lastTick=Date.now();
  const driveTimer=setInterval(()=>{try{
    if(fs.existsSync(control)){const ctl=JSON.parse(fs.readFileSync(control,'utf8'));if(Array.isArray(ctl.targets)&&ctl.targets.length===4)for(let i=0;i<4;i++){const d=ctl.targets[i];if(d.x!==desired[i].x||d.z!==desired[i].z){paths[i]=landRoute(positions[i],d);}desired[i]={...d};}}
    const tick=Date.now(),dt=Math.min(.35,(tick-lastTick)/1000);lastTick=tick;
    for(let i=0;i<4;i++){const p=positions[i],d=desired[i],speed=d.mode===4?12:d.mode===1?5:2,max=speed*dt;
      let budget=max;while(paths[i].length&&budget>0){const target=paths[i][0],dx=target.x-p.x,dz=target.z-p.z,len=Math.hypot(dx,dz),step=Math.min(len,budget);if(len){p.x+=dx/len*step;p.z+=dz/len*step;}budget-=step;if(len<=step+.001)paths[i].shift();else break;}
      p.mode=d.mode;clients[i].state({clientMs:tick&0xffff,x:p.x,z:p.z,corrEpoch:0,state:p.mode,vx:0,vz:0});
    }
    fs.writeFileSync(control,JSON.stringify({targets:desired,positions,corrections}));
  }catch(e){fs.writeFileSync(path.join(out,'movement-error.txt'),e.stack);}},250);heartbeat.push(driveTimer);result.checks.fourSessions=true;
  const fixture={started:result.started,game,page:`http://127.0.0.1:${ports.static}`,tokens,out};fs.writeFileSync(path.join(scratch,'browser.json'),JSON.stringify(fixture));
  const r=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['tools/qa/group_e2e/browser.mjs',path.join(scratch,'browser.json')],{env:{...process.env,HPW_FUNCTIONAL_ONLY:'1'},stdio:'inherit',windowsHide:true});const timer=setTimeout(()=>child.kill(),1800000);child.once('error',reject);child.once('exit',(status,signal)=>{clearTimeout(timer);resolve({status,signal});});});result.browserExit=r.status;result.browserSignal=r.signal;try{result.browser=JSON.parse(fs.readFileSync(path.join(out,'browser-summary.json'),'utf8'));}catch{}
  if(r.status!==0)result.checks.browserError=true;
  if(process.env.GROUP_E2E_DIAGNOSTICS==='1')fs.writeFileSync(path.join(out,'group-world.jsonl'),cmd('logs','--no-color','game').split('\n').filter(line=>line.includes('"qaGroupWorld":')).join('\n'));
  result.beforeRestart=await settlementSnapshot();
  try{cmd('restart','game');result.restartHealth=await healthy();
    // Restart drops WS sessions; re-enter through ordinary join tickets before
    // reading groups so persistence is measured with live authority.
    for(let i=0;i<4;i++){try{clients[i]?.ws.terminate();}catch{};const j=await joinTicket({game},tokens[i].accessToken);if(j.status!==200)throw Error(`rejoin ${i}: ${JSON.stringify(j.body)}`);const c=await Client.open(game.replace('http:','ws:')+'/play');clients[i]=c;c.hello(j.body.ticket);await c.op(S2C.WELCOME);await c.op(S2C.WORLD);c.ready();c.state({clientMs:Date.now()&0xffff,x:positions[i].x,z:positions[i].z,epoch:0,state:positions[i].mode,vx:0,vz:0});}
    await sleep(1000);
  }catch(e){result.restartError=e.message;}
  const resumed=[];for(const t of tokens){const rr=await fetch(game+'/v1/talents/groups',{headers:{authorization:'Bearer '+t.accessToken}});resumed.push({accountId:t.account.id,status:rr.status,body:await rr.json()});}result.checks.restartRead=resumed;result.movementCorrections=corrections;result.dbAfterRestart={instances:(await db.one("SELECT count(*)::int AS n FROM game.talent_instances WHERE kind='group'")).n,clubLedger:(await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE source='talent_group'")).n,activity:(await db.one("SELECT count(*)::int AS n FROM game.talent_activity_intervals WHERE category in ('group','group_bonus')")).n};
  if(result.browser?.status==='PASS'){
    const finish=result.browser.results[0].commands.find(c=>c.kind==='group_action'&&c.request.actionId==='finish');
    const replay=await post({game},'/v1/talents/command',finish.request,{authorization:'Bearer '+tokens[0].accessToken});
    assert.equal(replay.status,200);assert.deepEqual(replay.body,finish.response.body);result.checks.postRestartReplay={status:replay.status,sameReceipt:true};
    const state=await fetch(game+'/v1/talents',{headers:{authorization:'Bearer '+tokens[0].accessToken}}).then(r=>r.json());
    const duplicate=await post({game},'/v1/talents/command',{...finish.request,reqId:crypto.randomUUID(),expectedRevision:state.revision},{authorization:'Bearer '+tokens[0].accessToken});
    assert.equal(duplicate.status,409);assert.equal(duplicate.body.code,'active_session');result.checks.newFinishRejected=duplicate;
  }
  result.afterRestart=await settlementSnapshot();
  assert.equal(result.browser?.status,'PASS','browser mission must complete');
  assert.equal(result.browserExit,0);assert.equal(corrections.length,0,'no rejected movement');
  assert.equal(result.beforeRestart.groups.length,1);assert.equal(result.beforeRestart.groups[0].state,'completed');
  assert.deepEqual(result.afterRestart,result.beforeRestart,'restart preserves exact settlement');
  assert.equal(resumed.length,4);assert.ok(resumed.every(r=>r.status===200&&r.body.groups.some(g=>g.state==='completed')));
  for(const id of result.accounts){const a=result.afterRestart.accounts.find(a=>a.account_id===id);assert.ok(a.xp>0);const rows=result.afterRestart.intervals.filter(r=>r.account_id===id);assert.ok(rows.some(r=>r.category==='group')&&rows.some(r=>r.category==='group_bonus'));assert.equal(a.xp,rows.reduce((n,r)=>n+Number(r.base_xp)+Number(r.group_bonus_xp),0));assert.equal(a.merit,12);for(const [currency,amount] of [['merit',12],['points',6]]){const rows=result.afterRestart.awards.filter(r=>r.account_id===id&&r.currency===currency);assert.equal(rows.length,1);assert.equal(rows[0].amount,amount);}}
  assert.ok(result.afterRestart.reservations.every(r=>r.state==='consumed'));assert.equal(result.afterRestart.reservations.length,1);
  result.checks.singleSettlement=true;result.checks.restartExact=true;result.status='PASS';

}catch(e){result.status='ERROR';result.error=e.stack;process.exitCode=1;}finally{for(const h of heartbeat)clearInterval(h);for(const x of clients)try{x.ws.terminate();}catch{};try{await db?.close();}catch{};try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;}try{fs.writeFileSync(path.join(out,'compose-result.json'),JSON.stringify(result,null,2));}catch{};try{fs.rmSync(path.join(out,'.active-compose.json'),{force:true});}catch{};fs.rmSync(scratch,{recursive:true,force:true});console.log(JSON.stringify({status:result.status,error:result.error,cleaned:result.cleaned,out}));if(result.status!=='PASS')process.exitCode=1;}
