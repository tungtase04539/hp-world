import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {buildLegacyDb,openLegacyDb,dumpAll} from './fixtures/v2_migrate_legacy.mjs';

const script=fileURLToPath(new URL('../scripts/v2_migrate.mjs',import.meta.url));
fs.accessSync(script); // Red on base: the executable does not exist.
const root=fs.mkdtempSync(path.join(os.tmpdir(),'g21-cli-')),dir=path.join(root,'db');
before(async()=>{const f=await buildLegacyDb({dir});await f.db.close();});
after(()=>fs.rmSync(root,{recursive:true,force:true}));
function cli(args=[],env={}) {
  return new Promise((resolve,reject)=>{
    const clean={...process.env,PGLITE_DIR:dir,DB_SCHEMA:'public',DB_DRIVER:'pglite',...env};
    delete clean.DB_URL; delete clean.DB_URL_FILE;
    Object.assign(clean,env);
    const child=spawn(process.execPath,[script,...args],{env:clean,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);
    child.on('error',reject);child.on('close',code=>resolve({code,stdout,stderr}));
  });
}
async function dump(){const db=await openLegacyDb(dir);try{return await dumpAll(db);}finally{await db.close();}}
test('G21 CLI --help does not need a database',async()=>{
  const r=await cli(['--help'],{PGLITE_DIR:'/dev/null/no-db'});assert.equal(r.code,0);assert.match(r.stdout,/mặc định chạy thử/);assert.equal(r.stderr,'');
});
test('G21 CLI default is a dry plan and --out stores the same plan contract',async()=>{
  const before=await dump(),r=await cli();assert.equal(r.code,0,r.stderr);
  const plan=JSON.parse(r.stdout);assert.equal(plan.mode,'dry_run');assert.equal(plan.dataRows,87);
  assert.deepEqual(plan.disabled,{});assert.equal(plan.counts.so_legacy.candidates,1);
  assert.deepEqual(plan.counts.so_legacy.rows,{'public.v2_so_entry':63});
  assert.deepEqual(plan.verify.before['public.v2_so_reward'],plan.verify.after['public.v2_so_reward']);
  assert.deepEqual(await dump(),before);
  const out=path.join(root,'plan.json'),saved=await cli(['--out',out]);assert.equal(saved.code,0,saved.stderr);assert.equal(saved.stdout,'');
  assert.equal(JSON.parse(fs.readFileSync(out,'utf8')).digest,plan.digest);assert.deepEqual(await dump(),before);
});
test('G21 CLI unknown/invalid flags and apply without plan refuse with zero writes',async()=>{
  const before=await dump();
  for (const args of [['--unknown'],['--apply'],['--batch','0'],['--batch','1001'],['--steps','jobs_xp,jobs_xp'],['--rollback'],['--plan','missing']]) {
    const r=await cli(args);assert.equal(r.code,1,args.join(' '));assert.equal(r.stdout,'');assert.ok(r.stderr.length<300);
  }
  assert.deepEqual(await dump(),before);
});
test('G21 CLI configuration and database errors never print connection/error text',async()=>{
  const marker='G21_PRIVATE_CONNECTION_SENTINEL';
  for (const env of [{DB_DRIVER:'pg',DB_URL:marker},{PGLITE_DIR:'/dev/null/'+marker},{DB_SCHEMA:marker}]) {
    const r=await cli([],env);assert.equal(r.code,1);assert.doesNotMatch(r.stdout+r.stderr,new RegExp(marker+'|Error:|SQLSTATE|postgres://|at file:'));assert.ok(r.stderr.length<300);
  }
});
