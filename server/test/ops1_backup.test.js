import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { backup } from '../ops/prod/backup.mjs';
import { authBackup, AUTH_DUMP_TAIL } from '../scripts/supabase-auth-backup.mjs';
import { readJson, stateFile, validateLocations, createRunner, stamp } from '../ops/prod/lib.mjs';
import { authenticate, openBytes, hashFile, verifySet } from '../ops/prod/archive.mjs';
import { putDirectory, retention } from '../ops/prod/targets.mjs';
import { guardedLegacyArgs } from '../ops/prod/delegate.mjs';
import { setup, sshTarget, NOW, SENTINELS, assertNoSentinels, textFixtureHash } from './fixtures/ops1/helpers.mjs';
test('OPS1 backup order, ciphertext manifest, GCM and read-back verified dir target',async t=>{
 const x=setup(t);const seen=[];const run=createRunner({print:s=>x.output.push(s),fake:async(cmd,args,opts)=>{seen.push(args);return x.fake(cmd,args,opts);}});
 const status=await backup(x.c,{run,auth:async(...a)=>{seen.push(['auth']);return x.auth(...a);},now:NOW});
 assert.deepEqual(seen.map(a=>a.includes('auth')?'auth':a[a.findLastIndex(v=>v.endsWith('.mjs'))+1]),['dump','auth','dump','verify']);
 const dir=path.join(x.c.targets[0].path,'set-'+x.id);const {manifest}=await verifySet(dir,status.manifestSha256);assert.equal(manifest.files.length,3);assert.equal(manifest.tool,'OPS1/1');assert.equal(manifest.releaseSha,'b'.repeat(40));
 assert.equal(status.targets.drive.sets[0].verified,true);assert.equal(status.authVerified,true);assertNoSentinels(assert,x.dir,x.output);
 const f=path.join(dir,`game-${x.id}.dump.enc`);const bad=fs.readFileSync(f);bad[bad.length-1]^=1;fs.writeFileSync(f,bad);await assert.rejects(authenticate(f,x.key));
});
test('OPS1 backup retention keeps newest complete sets and last successful drill',async t=>{
 const x=setup(t);x.c.keep=1;for(let i=0;i<3;i++){if(i===1){fs.mkdirSync(x.c.stateDir,{recursive:true});fs.writeFileSync(stateFile(x.c,'restore-drill-status'),JSON.stringify({set:x.id}));}await backup(x.c,{run:x.run,auth:x.auth,now:NOW+i*1000});}
 const names=fs.readdirSync(x.c.targets[0].path);assert.ok(names.includes('set-'+x.id));assert.ok(names.includes('set-'+stamp(NOW+2000)));assert.ok(!names.includes('set-'+stamp(NOW+1000)));
 assert.deepEqual(retention([x.id,'garbage',x.id,stamp(NOW+1000)],1,x.id),[]);
});
test('OPS1 backup failure on second target never prunes first; incomplete and foreign dirs survive',async t=>{
 const x=setup(t);x.c.keep=1;await backup(x.c,{run:x.run,auth:x.auth,now:NOW});
 fs.mkdirSync(path.join(x.c.targets[0].path,'set-20260101T000000000Z'));fs.mkdirSync(path.join(x.c.targets[0].path,'personal'));
 x.c.targets.push({...x.c.targets[0],id:'second',path:path.join(x.dir,'second')});
 await assert.rejects(backup(x.c,{run:x.run,auth:x.auth,now:NOW+1000,put:async(...a)=>{if(a[1].id==='second')throw new Error(SENTINELS[0]);return putDirectory(...a);}}));
 assert.ok(fs.existsSync(path.join(x.c.targets[0].path,'set-'+x.id)));assert.ok(fs.existsSync(path.join(x.c.targets[0].path,'personal')));assert.ok(readJson(stateFile(x.c,'backup-status')).lastError);assertNoSentinels(assert,x.dir,x.output);
});
test('OPS1 backup lock skips before any command and preserves previous success',async t=>{
 const x=setup(t);const r=await backup(x.c,{run:x.run,locked:()=>true});assert.equal(r.state,'skipped_operation_lock');assert.equal(x.run.records.length,0);assert.equal(readJson(stateFile(x.c,'backup-attempt')).state,r.state);
});
test('OPS1 backup refuses same volume and key in destination',t=>{
 const x=setup(t);delete x.c.targets[0].offMachine;assert.throws(()=>validateLocations(x.c),/volume/);x.c.targets[0].offMachine='onedrive';x.c.targets[0].path=path.dirname(x.c.keyFile);assert.throws(()=>validateLocations(x.c),/outside/);
});
test('OPS1 SSH uses pinned host key, incoming, hash read-back, then mv; mismatch never mv or prune',async t=>{
 const x=setup(t);await backup(x.c,{run:x.run,auth:x.auth,now:NOW});const src=path.join(x.c.stagingDir,'set-'+x.id),target=sshTarget(x.dir);const calls=[];
 const make=bad=>createRunner({print:()=>{},fake:async(cmd,args)=>{calls.push({cmd,args});if(cmd==='ssh'&&args.at(-1).startsWith('sha256sum')){const remote=args.at(-1).match(/'([^']+)'/)[1];const relative=remote.split('/payload/')[1];return {stdout:(bad?'0'.repeat(64):await hashFile(path.join(src,relative)))+'  file\n'};}return {stdout:''};}});
 await putDirectory(make(false),target,src,'set-'+x.id);const scp=calls.find(c=>c.cmd==='scp');assert.ok(scp.args.includes('-P'));assert.ok(scp.args.includes('26266'));assert.ok(scp.args.includes('StrictHostKeyChecking=yes'));assert.ok(calls.at(-1).args.at(-1).includes('mv --'));
 calls.length=0;await assert.rejects(putDirectory(make(true),target,src,'set-'+x.id),/mismatch/);assert.ok(!calls.some(c=>/mv --|rm -r/.test(c.args.at(-1))));
});
test('OPS1 Auth dump uses two tables, ciphertext format and suppressed secret argv',async t=>{
 const x=setup(t),file=path.join(x.dir,'auth.dump.enc');const run=createRunner({print:s=>x.output.push(s),fake:async(cmd,args,opts)=>{assert.deepEqual(args.slice(-AUTH_DUMP_TAIL.length),AUTH_DUMP_TAIL);assert.equal(opts.env.PGPASSWORD,SENTINELS[0]);opts.output.end(Buffer.from('AUTH PRIVATE ROWS'));return {stdout:''};}});
 await authBackup('dump',file,x.c,{run});await authBackup('verify',file,x.c,{run});assert.equal(openBytes(fs.readFileSync(file),x.key).toString(),'AUTH PRIVATE ROWS');assertNoSentinels(assert,x.dir,x.output);
});
test('OPS1 leaves legacy default dump argv source byte-identical and guards delegated Docker',()=>{
 const legacy=fs.readFileSync(new URL('../scripts/supabase-backup.mjs',import.meta.url),'utf8');assert.equal(legacy.includes("if(mode==='dump')args.push('--schema=game','--format=custom','--enable-row-security');"),true);
 const a=guardedLegacyArgs(['run','--rm','-i','-e','PGPASSWORD','postgres:17','pg_dump','-h','db.invalid','--schema=game','--format=custom','--enable-row-security'],{name:'hp-ops1-client-test'});assert.ok(a.includes('--pull'));assert.ok(a.includes('never'));
});
test('OPS1 legacy backup file is byte-identical to the supplied base',()=>{
 const expected=fs.readFileSync(new URL('./fixtures/ops1/legacy-backup.sha256',import.meta.url),'utf8').trim();assert.equal(textFixtureHash(new URL('../scripts/supabase-backup.mjs',import.meta.url)),expected);
});
test('OPS1 legacy backup hash accepts CRLF but rejects content changes',t=>{
 const x=setup(t),file=path.join(x.dir,'legacy-crlf.mjs');
 const source=fs.readFileSync(new URL('../scripts/supabase-backup.mjs',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const expected=fs.readFileSync(new URL('./fixtures/ops1/legacy-backup.sha256',import.meta.url),'utf8').trim();
 fs.writeFileSync(file,source.replace(/\n/g,'\r\n'));
 assert.equal(textFixtureHash(file),expected);
 fs.appendFileSync(file,'// changed source\r\n');assert.notEqual(textFixtureHash(file),expected);
});
test('OPS1 corrupted game ciphertext aborts before any offsite copy or prune',async t=>{
 const x=setup(t);let copied=false;const run=createRunner({print:()=>{},fake:async(cmd,args,opts)=>{const r=await x.fake(cmd,args,opts);if(args.includes('dump')&&args.some(a=>a.endsWith('supabase-backup.mjs'))){const f=args.at(-1),b=fs.readFileSync(f);b[b.length-1]^=1;fs.writeFileSync(f,b);}return r;}});
 await assert.rejects(backup(x.c,{run,auth:x.auth,now:NOW,put:()=>{copied=true;}}));assert.equal(copied,false);assert.equal(fs.existsSync(x.c.targets[0].path),false);
});
test('OPS1 dir read-back mismatch never publishes a completed set',async t=>{
 const x=setup(t);await backup(x.c,{run:x.run,auth:x.auth,now:NOW});const target={...x.c.targets[0],path:path.join(x.dir,'mismatch')};
 await assert.rejects(putDirectory(x.run,target,path.join(x.c.stagingDir,'set-'+x.id),'set-'+x.id,{verify:async(dir,digest)=>{const file=path.join(dir,`game-${x.id}.dump.enc`);fs.appendFileSync(file,'tampered');return verifySet(dir,digest);}}),/hash mismatch/);
 assert.equal(fs.existsSync(path.join(target.path,'set-'+x.id)),false);
});
test('OPS1 persists verified receipt before retention and exposes maintenance failure separately',async t=>{
 const x=setup(t);x.c.keep=1;await backup(x.c,{run:x.run,auth:x.auth,now:NOW});const original=fs.rmSync;let attempted=false;
 fs.rmSync=function(file,...options){if(file===path.join(x.c.targets[0].path,'set-'+x.id)){attempted=true;const receipt=readJson(stateFile(x.c,'backup-status'));assert.equal(receipt.set,stamp(NOW+1000));assert.equal(receipt.retentionPending,true);assert.equal(receipt.lastError,null);throw new Error('Simulated retention permission failure');}return original.call(this,file,...options);};
 try{const result=await backup(x.c,{run:x.run,auth:x.auth,now:NOW+1000});assert.equal(attempted,true);assert.equal(result.retentionError,true);assert.equal(result.lastError,null);assert.ok(fs.existsSync(path.join(x.c.targets[0].path,'set-'+x.id)));}finally{fs.rmSync=original;}
});
