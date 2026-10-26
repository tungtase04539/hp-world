// Real PostgreSQL17 isolated dump/encrypt/corruption/restore rehearsal. Never accepts remote DB URLs.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createDb} from '../src/db/db.js';
import {migrate,verifyMigrations} from '../src/db/migrate.js';

const bin=process.env.PG_BIN_DIR;
if(!bin||!path.isAbsolute(bin))throw new Error('Set absolute PG_BIN_DIR (PG17)');
const evidence=path.resolve(process.argv[2]||'phaseD/rel/ops-evidence');
fs.mkdirSync(evidence,{recursive:true});
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-opsdrill-db-'));
const data=path.join(scratch,'data');
const suffix=process.platform==='win32'?'.exe':'';
const dockerMode=process.env.OPS_DB_DOCKER==='yes', container='hp-opsdrill-db';
const docker=args=>{const r=spawnSync('docker',args,{windowsHide:true,encoding:'utf8',timeout:90000});if(r.error||r.status!==0)throw new Error(r.error?.message||r.stderr);return r.stdout.trim();};
const run=(name,args,options={})=>{
 const r=spawnSync(path.join(bin,name+suffix),args,{windowsHide:true,encoding:'utf8',timeout:60000,...options});
 if(r.error||r.status!==0)throw new Error(`${name} failed: ${r.error?.message||r.stderr||r.stdout}`);
 return (r.stdout||'').trim();
};
const url=name=>`postgres://postgres@127.0.0.1:10640/${name}`;
const open=name=>createDb({driver:'pg',url:url(name),schema:'game',backgroundOnly:true,poolMax:1});
const authSql='CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);';
const report={started:new Date().toISOString(),backend:'native portable PostgreSQL17',port:10640,timings:{}};
let source,target,admin,started=false;
async function snapshot(db){
 const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='game' ORDER BY tablename")).rows;
 const out={};
 for(const {tablename:t} of tables){
  const rows=(await db.query(`SELECT row_to_json(t)::text AS row FROM game."${t.replaceAll('"','""')}" t`)).rows.map(r=>r.row).sort();
  out[t]={count:rows.length,sha256:crypto.createHash('sha256').update(rows.join('\n')).digest('hex')};
 }
 return out;
}
const time=async(name,fn)=>{const t=performance.now();const value=await fn();report.timings[name]=Math.round(performance.now()-t);return value;};
try{
 report.version=run('postgres',['--version']);
 assert.match(report.version,/17\./);
 if(dockerMode){
  report.backend='PostgreSQL17 Docker server and Docker backup client';
  docker(['run','-d','--name',container,'-p','127.0.0.1:10640:5432','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);started=true;
  for(let i=0;i<40;i++){try{docker(['exec',container,'pg_isready','-U','postgres']);break;}catch{await new Promise(r=>setTimeout(r,500));}}
 }else{
  run('initdb',['-D',data,'-U','postgres','-A','trust','--encoding=UTF8','--locale=C']);
  started=true;
  run('pg_ctl',['-D',data,'-l',path.join(scratch,'postgres.log'),'-o','-h 127.0.0.1 -p 10640','-w','start'],{stdio:'ignore'});
 }
 run('createdb',['-h','127.0.0.1','-p','10640','-U','postgres','ops_source']);
 run('createdb',['-h','127.0.0.1','-p','10640','-U','postgres','ops_restore']);
 source=await open('ops_source');target=await open('ops_restore');
 report.serverVersion=(await source.one('SHOW server_version')).server_version;
 await source.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; CREATE SCHEMA game;'+authSql);
 await target.exec(authSql);
 report.migrations=await time('migrateMs',()=>migrate(source));
 await verifyMigrations(source);
 await time('seedMs',async()=>{
  await source.exec(`INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid FROM generate_series(1,100) i;
   INSERT INTO game.accounts(id) SELECT id FROM auth.users;
   INSERT INTO game.characters(account_id,nickname,discriminator,display_name) SELECT id,'Drill',row_number() OVER(), 'Drill#'||row_number() OVER() FROM auth.users;
   INSERT INTO game.wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) SELECT id,'ops-seed-'||id,'test',100,100,1 FROM auth.users;
   INSERT INTO game.account_terms(account_id,version) SELECT id,'ops-synthetic' FROM auth.users;`);
 });
 const before=await snapshot(source);
 const ids=(await source.query('SELECT id FROM auth.users ORDER BY id')).rows;
 for(const r of ids)await target.query('INSERT INTO auth.users(id) VALUES($1)',[r.id]);
 const keyFile=path.join(scratch,'key.bin'),urlFile=path.join(scratch,'url.txt');
 fs.writeFileSync(keyFile,crypto.randomBytes(32));
 const artifact=path.join(evidence,'synthetic.dump.enc');
 const env={...process.env,PG_BIN_DIR:bin,BACKUP_KEY_FILE:keyFile,BACKUP_DB_URL_FILE:urlFile,RESTORE_DISPOSABLE:'yes'};
 if(dockerMode)delete env.PG_BIN_DIR;
 const script=path.resolve('server/scripts/supabase-backup.mjs');
 const backup=(mode,file)=>spawnSync(process.execPath,[script,mode,file],{env,encoding:'utf8',windowsHide:true,timeout:120000});
 fs.writeFileSync(urlFile,url('ops_source'));
 if(fs.existsSync(artifact))throw new Error('Use a fresh evidence directory');
 await time('dumpEncryptMs',async()=>{const r=backup('dump',artifact);assert.equal(r.status,0,r.stderr);});
 const bytes=fs.readFileSync(artifact),digest=crypto.createHash('sha256').update(bytes).digest('hex');
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(artifact)).digest('hex'),digest);
 report.artifact={bytes:bytes.length,sha256:digest};
 const corrupted=Buffer.from(bytes);corrupted[corrupted.length-1]^=1;
 const bad=path.join(scratch,'corrupt.enc');fs.writeFileSync(bad,corrupted);
 fs.writeFileSync(urlFile,url('ops_restore'));
 const empty=await snapshot(target);
 await time('rejectCorruptionMs',async()=>{const r=backup('restore',bad);assert.notEqual(r.status,0);assert.deepEqual(await snapshot(target),empty);});
 const key=fs.readFileSync(keyFile);fs.writeFileSync(keyFile,crypto.randomBytes(32));
 const wrongKey=backup('restore',artifact);assert.notEqual(wrongKey.status,0);assert.deepEqual(await snapshot(target),empty);
 fs.writeFileSync(keyFile,key);report.wrongKeyRejectedBeforeWrite=true;
 await time('restoreMs',async()=>{const r=backup('restore',artifact);assert.equal(r.status,0,r.stderr);});
 await verifyMigrations(target);
 const after=await snapshot(target);assert.deepEqual(after,before);
 report.tables=Object.keys(before).length;report.nonemptyTables=Object.values(before).filter(t=>t.count>0).length;
 report.rows=Object.values(before).reduce((n,t)=>n+t.count,0);
 report.corruptionRejectedBeforeWrite=true;report.allCountsAndChecksumsMatch=true;report.status='PASS';
 fs.writeFileSync(path.join(evidence,'table-checksums.json'),JSON.stringify({source:before,restored:after},null,2));
}catch(e){report.status='FAIL';report.error=e.message;process.exitCode=1;
}finally{
 await source?.close();await target?.close();await admin?.close();
 if(started){try{if(dockerMode)docker(['rm','-f','-v',container]);else run('pg_ctl',['-D',data,'-m','fast','-w','stop'],{stdio:'ignore'});report.stopped=true;}catch(e){report.cleanupError=e.message;process.exitCode=1;}}
 // Only delete our verified mkdtemp child, after the server has stopped.
 if(!started||report.stopped){assert.equal(path.dirname(scratch),os.tmpdir());try{fs.rmSync(scratch,{recursive:true,force:true,maxRetries:5,retryDelay:200});report.scratchRemoved=true;}catch(e){report.cleanupError=e.message;process.exitCode=1;}}
 fs.writeFileSync(path.join(evidence,'db-result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
