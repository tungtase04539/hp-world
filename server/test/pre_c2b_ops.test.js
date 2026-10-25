import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const repo=fileURLToPath(new URL('../../',import.meta.url));
function run(command,args,env) {
  return new Promise((resolve,reject)=>{
    const p=spawn(command,args,{cwd:repo,env:{...process.env,...env},windowsHide:true,stdio:'ignore'});
    p.on('error',reject);p.on('exit',code=>resolve(code));
  });
}
test('VPS dry-run validates compose without building or starting any service',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pre-c2b-dry-'));
  try {
    const runtime=path.join(dir,'runtime.env'),calls=path.join(dir,'calls');
    fs.writeFileSync(runtime,'# fixture only\n');
    fs.writeFileSync(path.join(dir,'docker'),'#!/bin/sh\nprintf "%s\\n" "$*" >> "$PRE_C2B_DOCKER_CALLS"\n',{mode:0o700});
    const env={PATH:dir+path.delimiter+process.env.PATH,PRE_C2B_DOCKER_CALLS:calls,HP_RUNTIME_ENV:runtime,HP_GAME_DB_FILE:runtime,HP_DB_CA_FILE:runtime,HP_SUPABASE_CONFIG_FILE:runtime,HP_STORAGE_KEY_FILE:runtime,HP_TUNNEL_TOKEN_FILE:runtime};
    assert.equal(await run('bash',['server/ops/vps-supabase.sh','--dry-run'],env),0);
    const invoked=fs.readFileSync(calls,'utf8').trim().split(/\r?\n/);
    assert.deepEqual(invoked,['compose -f server/docker-compose.supabase.yml config --quiet']);
    assert.notEqual(await run('bash',['server/ops/vps-supabase.sh','--typo'],env),0);
    assert.deepEqual(fs.readFileSync(calls,'utf8').trim().split(/\r?\n/),invoked);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
