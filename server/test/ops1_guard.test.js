import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertSafeDocker, createRunner, loadConfig, operationLocked, atomicJson, readJson } from '../ops/prod/lib.mjs';
const tag='hpworld-game:rollback-known-good-aaaaaaaaaaaa';
test('OPS1 guard allows production read-only probes',()=>{
 for(const a of [['ps','--filter','label=com.docker.compose.project=phocang-prod'],['inspect','phocang-prod-game-1'],['version'],['port','hp-ops1-drill-one','5432/tcp'],['image','ls','hpworld-game'],['logs','--tail','20','phocang-prod-game-1']])assert.doesNotThrow(()=>assertSafeDocker(a));
});
test('OPS1 guard refuses protected resources, aliases, destructive verbs and unsafe ports',()=>{
 const bad=[['stop','phocang-prod-game-1'],['run','--name','hp-box-a','postgres:17'],['start','hp-ops1-a'],['kill','hp-ops1-a'],['container','rm','hp-ops1-a'],['compose','up'],['compose','--project-name','phocang-prod','down'],['system','prune'],['volume','prune'],['image','prune'],['container','prune'],['builder','prune'],['network','rm','foo'],['volume','ls'],['rm','--volumes','hp-ops1-a'],['rm','-f','-v','hp-ops1-a'],['load','-i','x.tar'],['tag','phocang-prod-game-1',tag],['stop','gosu-testdb'],['stop','supabase_db_bot-ai-demo'],['stop','hp-box-abc'],['run','--rm','--name','hp-ops1-a','--pull','never','-p','5432:5432','postgres:17'],['run','--rm','--name','hp-ops1-a','--pull','never','-v','C:/:/host','postgres:17'],['run','--name','hp-ops1-a','--privileged','postgres:17']];
 for(const a of bad)assert.throws(()=>assertSafeDocker(a),undefined,a.join(' '));
});
test('OPS1 guard accepts scoped drill and label-checked cleanup',()=>{
 assertSafeDocker(['run','-d','--pull','never','--name','hp-ops1-drill-a','--label','hp.ops1=drill','-p','127.0.0.1::5432','--memory','512m','--cpus','1','--tmpfs','/var/lib/postgresql/data:rw,noexec,nosuid,size=384m','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);
 assertSafeDocker(['rm','-f','-v','hp-ops1-drill-a'],{cleanupName:'hp-ops1-drill-a'});
 assert.throws(()=>assertSafeDocker(['rm','-f','-v','hp-ops1-drill-b'],{cleanupName:'hp-ops1-drill-a'}));
 assertSafeDocker(['image','tag','a'.repeat(64),tag]);
});
test('OPS1 dry-run never spawns even with a failing docker on PATH',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ops1-guard-'));const old=process.env.PATH;
 try{fs.writeFileSync(path.join(dir,'docker'),'#!/bin/sh\ntouch "'+dir+'/spawned"\nexit 99\n',{mode:0o700});process.env.PATH=dir;const r=createRunner({dryRun:true,print:()=>{}});await r('docker',['version']);assert.equal(fs.existsSync(path.join(dir,'spawned')),false);assert.equal(r.records.length,1);}finally{process.env.PATH=old;fs.rmSync(dir,{recursive:true,force:true});}
});
test('OPS1 lock detection and durable BOM JSON',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ops1-guard-'));try{
 assert.equal(operationLocked({operationLock:'missing'},()=>{throw Object.assign(new Error(),{code:'EPERM'});}),true);
 const file=path.join(dir,'s.json');atomicJson(file,{a:1},{bom:true});assert.equal(fs.readFileSync(file)[0],0xef);assert.deepEqual(readJson(file),{a:1});assert.deepEqual(fs.readdirSync(dir),['s.json']);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('OPS1 config rejects inline URLs/tokens and config inside repository',()=>{
 const file=new URL('./fixtures/ops1/host-2026-11-04/config.json',import.meta.url);assert.throws(()=>loadConfig(file.pathname));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ops1-config-'));try{const c=JSON.parse(fs.readFileSync(file));c.keyFile='postgres://name:SENTINEL@host/db';const f=path.join(dir,'c.json');fs.writeFileSync(f,JSON.stringify(c));assert.throws(()=>loadConfig(f));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('OPS1 Docker guard refuses remote restore and connection-string overrides',()=>{
 const base=['run','--rm','--name','hp-ops1-client-a','--pull','never','postgres:17','pg_restore'];
 for(const args of [['-h','db.invalid'],['-hdb.invalid'],['-dpostgres://user@db.invalid/game'],['--host=db.invalid'],['-d','host=db.invalid'],['-d','postgres://user@db.invalid/game']])assert.throws(()=>assertSafeDocker([...base,...args]));
});
test('OPS1 rechecks the production operation lock before each external command',async()=>{
 const {withOperation}=await import('../ops/prod/lib.mjs');let checks=0,called=0;const run=createRunner({fake:()=>{called++;return {stdout:''};},print:()=>{}});
 await assert.rejects(withOperation({operationLock:'unused'},'probe',()=>run('docker',['version']),{dryRun:true,locked:()=>++checks>1}),/lock appeared/);assert.equal(called,0);
});
