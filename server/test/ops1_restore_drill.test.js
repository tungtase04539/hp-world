import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { backup } from '../ops/prod/backup.mjs';
import { restoreDrill, parsePort, cleanupDrill, extractAccountIds, unescapeCopy, insertCopies } from '../ops/prod/restore-drill.mjs';
import { guardedLegacyArgs } from '../ops/prod/delegate.mjs';
import { localConnection, QUERIES } from '../ops/prod/drill-db.mjs';
import { createRunner, readJson, stateFile, atomicJson } from '../ops/prod/lib.mjs';
import { hashFile } from '../ops/prod/archive.mjs';
import { setup, NOW, assertNoSentinels } from './fixtures/ops1/helpers.mjs';
const uid='00000000-0000-4000-8000-000000000001';
function fakeDb(){const queries=[];return {queries,async query(sql,params){queries.push({sql,params});if(sql===QUERIES.migrations)return {rows:[{version:1,checksum:'a'.repeat(64)}]};if(sql===QUERIES.tables)return {rows:[{tablename:'accounts'},{tablename:'schema_migrations'}]};if(sql===QUERIES.rls)return {rows:['accounts','schema_migrations'].map(name=>({name,enabled:true,forced:true}))};if(sql===QUERIES.accounts)return {rows:[{count:1}]};if(sql.startsWith('SELECT row_to_json'))return {rows:[{row:'{"id":"fixture"}'}]};return {rows:[]};},async end(){queries.push({sql:'CLOSE'});}};}
async function drillSetup(t){
 const x=setup(t);await backup(x.c,{run:x.run,auth:x.auth,now:NOW});const db=fakeDb(),calls=[];let name;const run=createRunner({print:s=>x.output.push(s),fake:async(cmd,args,opts)=>{
  calls.push({cmd,args,opts});if(cmd==='docker'){
   if(args[0]==='run'&&args.includes('-d')){name=args[args.indexOf('--name')+1];return {stdout:'fake-id'};}
   if(args[0]==='port')return {stdout:'127.0.0.1:15432\n'};
   if(args[0]==='inspect')return {stdout:JSON.stringify({Name:'/'+name,Config:{Labels:{'hp.ops1':'drill'}}})};
   if(args[0]==='rm')return {stdout:name};
   if(args.includes('pg_restore')){
    if(args.includes('--schema=game')&&!args.includes('--table=accounts'))return {stdout:`COPY game.schema_migrations (version, checksum) FROM stdin;\n1\t${'a'.repeat(64)}\n\\.\nCOPY game.accounts (id) FROM stdin;\n${uid}\n\\.\n`};
    if(args.includes('--table=accounts'))return {stdout:`COPY game.accounts (id) FROM stdin;\n${uid}\n\\.\n`};
    if(args.includes('--data-only'))return {stdout:`COPY auth.users (id) FROM stdin;\n${uid}\n\\.\nCOPY auth.identities (id, user_id) FROM stdin;\n${uid}\t${uid}\n\\.\n`};
    return {stdout:'CREATE TABLE auth.users(id uuid); CREATE TABLE auth.identities(id uuid,user_id uuid);'};
   }
  }
  return x.fake(cmd,args,opts);
 }});return {...x,db,calls,drillRun:run};
}
test('OPS1 restore fetches offsite, Auth precedes game, verifies data and cleans exact labeled container',async t=>{
 const x=await drillSetup(t);fs.rmSync(x.c.stagingDir,{recursive:true,force:true}); // proves no staging fallback
 const result=await restoreDrill(x.c,{run:x.drillRun,now:NOW,connect:async port=>{assert.equal(port,15432);return x.db;}});
 assert.equal(result.degraded,false);assert.equal(result.forceRls,true);assert.equal(result.migrations.length,1);assert.ok(result.tables.accounts.sha256);assert.equal(result.cleanup,'complete');
 const game=x.calls.findIndex(c=>c.args.includes('restore')),auth=x.calls.findIndex(c=>c.args.includes('--schema=auth'));assert.ok(auth<game);
 assert.deepEqual(x.calls.at(-1).args.slice(0,3),['rm','-f','-v']);assert.equal(fs.readdirSync(x.c.scratchDir).length,0);assert.equal(x.calls.at(-2).args[0],'inspect');
 for(const c of x.calls){const h=c.args.indexOf('-h');if(h>=0)assert.ok(['localhost','127.0.0.1'].includes(c.args[h+1]));assert.ok(!c.args.join(' ').includes('host.docker.internal'));}
 assertNoSentinels(assert,x.dir,x.output);
});
test('OPS1 restore failure still label-checks and cleans; old success is preserved',async t=>{
 const x=await drillSetup(t);const run=createRunner({print:()=>{},fake:async(cmd,args,opts)=>{if(args.includes('restore'))throw new Error('private failure');return x.drillRun(cmd,args,opts);}});
 await assert.rejects(restoreDrill(x.c,{run,now:NOW,connect:async()=>x.db}));assert.equal(x.calls.at(-2).args[0],'inspect');assert.equal(x.calls.at(-1).args[0],'rm');assert.equal(readJson(stateFile(x.c,'restore-drill-status')).cleanup,'complete');
});
test('OPS1 cleanup refuses wrong label and never removes another container',async()=>{
 const calls=[];const run=createRunner({print:()=>{},fake:async(cmd,args)=>{calls.push(args);return {stdout:JSON.stringify({Name:'/hp-ops1-drill-a',Config:{Labels:{'hp.ops1':'other'}}})};}});
 await assert.rejects(cleanupDrill(run,'hp-ops1-drill-a'),/mismatch/);assert.equal(calls.length,1);
});
test('OPS1 missing Auth uses archive UUIDs and records degraded result',async t=>{
 const x=await drillSetup(t),dir=path.join(x.c.targets[0].path,'set-'+x.id),mf=path.join(dir,`manifest-${x.id}.json`);fs.rmSync(path.join(dir,`auth-${x.id}.dump.enc`));const m=readJson(mf);m.files=m.files.filter(f=>!f.name.startsWith('auth-'));atomicJson(mf,m);fs.writeFileSync(path.join(dir,'manifest.sha256'),await hashFile(mf)+'\n');fs.rmSync(stateFile(x.c,'backup-status'));
 const r=await restoreDrill(x.c,{run:x.drillRun,set:x.id,now:NOW,connect:async()=>x.db});assert.equal(r.degraded,true);assert.ok(x.db.queries.some(q=>q.sql==='INSERT INTO auth.users(id) VALUES ($1)'&&q.params[0]===uid));
});
test('OPS1 own restore addresses loopback; only delegated win32 client accepts Docker host alias',()=>{
 assert.deepEqual(localConnection(1234).host,'127.0.0.1');assert.throws(()=>parsePort('0.0.0.0:15432'));assert.throws(()=>parsePort('127.0.0.1:99999'));
 for(const host of ['127.0.0.1','host.docker.internal'])assert.doesNotThrow(()=>guardedLegacyArgs(['run','--rm','-i','-e','PGPASSWORD','postgres:17','pg_restore','-h',host],{mode:'restore',name:'hp-ops1-client-fixture'}));
 assert.throws(()=>guardedLegacyArgs(['run','--rm','postgres:17','pg_restore','-h','production.invalid'],{mode:'restore',name:'hp-ops1-client-fixture'}));
});
test('OPS1 Auth COPY uses bound values and handles escapes without printing rows',async()=>{
 const db=fakeDb();assert.equal(unescapeCopy('\\N'),null);assert.equal(unescapeCopy('a\\tb\\\\c'),'a\tb\\c');
 await insertCopies(db,"COPY auth.users (id, email) FROM stdin;\nx\tquote'\\tline\n\\.\n",'auth',new Set(['users']));assert.equal(db.queries[0].sql.includes('quote'),false);assert.equal(db.queries[0].params[1],"quote'\tline");
 assert.throws(()=>extractAccountIds('COPY game.accounts (id) FROM stdin;\nnot-uuid\n\\.\n'));
});
test('OPS1 archive comparison detects changed data with equal table counts',async()=>{
 const {compareArchiveTables}=await import('../ops/prod/restore-drill.mjs');const db=fakeDb();await assert.rejects(compareArchiveTables(db,[{table:'accounts',columns:['id'],rows:[[uid]]}],{accounts:{count:1,sha256:'f'.repeat(64)}}),/hash mismatch/);assert.equal(db.queries.at(-1).sql,'DROP TABLE pg_temp.hp_ops1_expected');
});
test('OPS1 Windows dry-run delegates only host.docker.internal and preserves native local fallback',async t=>{
 const {gameClient}=await import('../ops/prod/clients.mjs');const x=setup(t);const lines=[],original=console.log;console.log=s=>lines.push(s);
 try{const run=createRunner({dryRun:true,print:s=>lines.push(s)});await gameClient(run,x.c,'restore','archive.enc',{urlFile:'local-url.txt',platform:'win32'});const d=lines.map(s=>JSON.parse(s)).find(v=>v.delegatedDockerArgs);assert.equal(d.delegatedDockerArgs[d.delegatedDockerArgs.indexOf('-h')+1],'host.docker.internal');assert.ok(!d.delegatedDockerArgs.includes('--network'));lines.length=0;x.c.pgBinDir='C:/PG17/bin';await gameClient(run,x.c,'restore','archive.enc',{urlFile:'local-url.txt',native:true,platform:'win32'});const n=lines.map(s=>JSON.parse(s)).find(v=>v.delegatedNativeClient);assert.ok(n);assert.equal(n.args[n.args.indexOf('-h')+1],'127.0.0.1');}
 finally{console.log=original;}
});
