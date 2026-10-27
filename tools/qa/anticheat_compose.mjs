// Production image + restricted PG17 game schema, synthetic 100-player workload.
// Storage transport is explicitly network-free; actual delta/gzip bytes are measured.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawnSync, spawn } from 'node:child_process';
import { generateSecrets } from '../../server/src/config.js';
import { createDb } from '../../server/src/db/db.js';
import { migrate } from '../../server/src/db/migrate.js';
const out = process.env.ANTICHEAT_COMPOSE_OUT || 'C:/Users/Admin/hp-world-work/phaseD/qa/anticheat-compose';
fs.mkdirSync(out,{recursive:true});
const scratch = fs.mkdtempSync(path.join(os.tmpdir(),'hp-anticheat-compose-'));
const compose = path.join(scratch,'compose.json'), project = 'hp-anticheat-'+process.pid;
const docker = (...args) => { const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:240000,maxBuffer:16*1024*1024}); if(r.status!==0)throw Error(r.error?.message||r.stderr.slice(-3000));return r.stdout.trim(); };
const cmd=(...args)=>docker('compose','-p',project,'-f',compose,...args);
const result={started:new Date().toISOString(),scope:'Production image/PG17/FORCE RLS/hp_game, real gateway/tick/DB writes with fake sockets, no provider network. CPU includes bot driver. Storage fixture ACK only; compressed byte count is real.',port:12462};
let db;
const run = (args,log) => new Promise((resolve,reject)=>{
  const stream=fs.createWriteStream(path.join(out,log));
  const proc=spawn('docker',args,{windowsHide:true,stdio:['ignore','pipe','pipe']});proc.stdout.pipe(stream);proc.stderr.pipe(stream);
  proc.once('error',reject);proc.once('exit',code=>{stream.end();code===0?resolve():reject(Error(log+' failed: '+code));});
});
try {
  await run(['build','-f','server/Dockerfile','-t','hp-anticheat:local','.'],'build.log');
  result.imageId=docker('image','inspect','hp-anticheat:local','--format','{{.Id}}');
  fs.writeFileSync(path.join(scratch,'runtime.env'),Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
  fs.writeFileSync(path.join(scratch,'supabase.json'),JSON.stringify({url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'qa-public-fixture'}));
  fs.writeFileSync(path.join(scratch,'service-role.txt'),'qa-not-a-provider-key');
  const environment={NODE_ENV:'production',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_URL:'postgres://hp_game@db:5432/hp',DB_POOL_MAX:'12',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1',GAME_PORT:'9100',ADMIN_PORT:'9101',DATA_DIR:'/data',INVITE_REQUIRED:'false',TRUST_PROXY:'none',WS_PER_IP:'200',SUPABASE_CONFIG_FILE:'/fixture/supabase.json',SUPABASE_SERVICE_ROLE_FILE:'/fixture/service-role.txt',ANTICHEAT_STORAGE_BUCKET:'game-anticheat-private'};
  const spec={services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:['127.0.0.1:12462:5432'],volumes:['dbdata:/var/lib/postgresql/data']},game:{image:'hp-anticheat:local',env_file:[path.join(scratch,'runtime.env')],environment,volumes:['gamedata:/data',`${scratch.replaceAll('\\','/')}:/fixture:ro`],read_only:true,tmpfs:['/tmp:size=64m'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],init:true,mem_limit:'2g',cpus:4,pids_limit:256}},volumes:{dbdata:{},gamedata:{}}};
  fs.writeFileSync(compose,JSON.stringify(spec));
  fs.writeFileSync(path.join(out,'.active-compose.json'),JSON.stringify({project,compose}));
  cmd('up','-d','db');
  // The image briefly runs a socket-only bootstrap server. Wait for TCP, not
  // that temporary server which exits before accepting the host connection.
  let ready=false;
  for(let i=0;i<60;i++){try{docker('exec',cmd('ps','-q','db'),'pg_isready','-h','127.0.0.1','-U','postgres');ready=true;break;}catch{await new Promise(r=>setTimeout(r,500));}}
  assert.ok(ready,'PostgreSQL TCP readiness timeout');
  db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:12462/hp',schema:'game',poolMax:1});
  await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE hp_game LOGIN;CREATE SCHEMA game;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);');
  result.migrations=await migrate(db);
  const ids=Array.from({length:100},()=>crypto.randomUUID());
  await db.query('INSERT INTO auth.users(id) SELECT unnest($1::uuid[])',[ids]);
  await db.query("INSERT INTO accounts(id,kind,age_band,created_at) SELECT unnest($1::uuid[]),'guest','18+',now()-interval '30 days'",[ids]);
  await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name,appearance) SELECT id,'Bench'||n,1,'Bench'||n||'#0001',$2 FROM unnest($1::uuid[]) WITH ORDINALITY AS u(id,n)",[ids,crypto.randomBytes(8)]);
  fs.writeFileSync(path.join(scratch,'accounts.json'),JSON.stringify(ids));
  await db.exec('SET ROLE hp_game');
  assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_events')).n,0);
  await db.one("SELECT * FROM anticheat_purge(now()-interval '30 days',now()-interval '180 days')");
  await db.exec('RESET ROLE;SET ROLE anon');
  await assert.rejects(()=>db.query('SELECT * FROM game.anticheat_events'),/permission denied/);
  await db.exec('RESET ROLE');result.rls='PASS: hp_game read/purge, anon denied';
  const benchArgs=['node','src/game/bench.mjs','--compose-fixture','true','--n','100','--dur',process.env.ANTICHEAT_BENCH_SECONDS||'60','--action-ms','10000'];
  await run(['compose','-p',project,'-f',compose,'run','--rm','--no-deps','game',...benchArgs],'bench-off.log');
  // Same seeded accounts and production schema; clear test evidence and movement
  // persistence only between runs so the before/after world starts identically.
  await db.exec('DELETE FROM anticheat_events;DELETE FROM anticheat_features;DELETE FROM anticheat_traces;DELETE FROM anticheat_storage_deletions;');
  await run(['compose','-p',project,'-f',compose,'run','--rm','--no-deps','game',...benchArgs,'--anticheat','true'],'bench-on.log');
  for(const mode of ['off','on']){const raw=fs.readFileSync(path.join(out,`bench-${mode}.log`),'utf8');const start=raw.indexOf('{\n  "n"');assert.ok(start>=0,raw.slice(-2000));result[mode]=JSON.parse(raw.slice(start,raw.lastIndexOf('}')+1));}
  for (const mode of ['off','on']) { assert.equal(result[mode].ccu,100); assert.equal(result[mode].degradeLevel,0); }
  assert.ok(result.on.anticheat.events>=500,'real gateway action workload was recorded');
  assert.ok(result.on.anticheat.samples>=2000,'2-second position samples were recorded');
  assert.ok(result.on.anticheat.compressedTraceBytes>0);
  result.status='PASS';
} catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally {
  await db?.close();
  try{cmd('down','--volumes','--remove-orphans');result.cleaned=true;}catch(e){result.cleanupError=e.message;process.exitCode=1;}
  assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});
  fs.rmSync(path.join(out,'.active-compose.json'),{force:true});fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
}
