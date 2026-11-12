import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import crypto from 'node:crypto';
import http from 'node:http';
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
    // Bash reads this fixture even when the OS temp directory is mounted noexec.
    // The function is private to this child shell; no real Docker command runs.
    const bashEnv=path.join(dir,'docker-fixture.sh');
    fs.writeFileSync(bashEnv,'docker() { printf "%s\\n" "$*" >> "$PRE_C2B_DOCKER_CALLS"; }\n');
    const env={BASH_ENV:bashEnv.replaceAll('\\','/'),PRE_C2B_DOCKER_CALLS:calls,HP_RUNTIME_ENV:runtime,HP_GAME_DB_FILE:runtime,HP_DB_CA_FILE:runtime,HP_SUPABASE_CONFIG_FILE:runtime,HP_STORAGE_KEY_FILE:runtime,HP_TUNNEL_TOKEN_FILE:runtime,HP_VAPID_KEY_FILE:runtime,HP_VOICE_KEY_FILE:runtime};
    assert.equal(await run('bash',['server/ops/vps-supabase.sh','--dry-run'],env),0);
    const invoked=fs.readFileSync(calls,'utf8').trim().split(/\r?\n/);
    assert.deepEqual(invoked,['compose -f server/docker-compose.supabase.yml config --quiet']);
    assert.notEqual(await run('bash',['server/ops/vps-supabase.sh','--typo'],env),0);
    assert.deepEqual(fs.readFileSync(calls,'utf8').trim().split(/\r?\n/),invoked);
    assert.notEqual(await run('bash',['server/ops/vps-supabase.sh','--dry-run'],{...env,HP_VAPID_KEY_FILE:path.join(dir,'missing-vapid.json')}),0);
    assert.notEqual(await run('bash',['server/ops/vps-supabase.sh','--dry-run'],{...env,HP_VOICE_KEY_FILE:path.join(dir,'missing-voice.json')}),0);
    assert.deepEqual(fs.readFileSync(calls,'utf8').trim().split(/\r?\n/),invoked);
    const compose=fs.readFileSync(path.join(repo,'server/docker-compose.supabase.yml'),'utf8');
    assert.match(compose,/HP_VOICE_CREDENTIALS: \/run\/secrets\/hp_voice_realtime\.json/);
    assert.match(compose,/HP_VOICE_KEY_FILE[^\n]+:\/run\/secrets\/hp_voice_realtime\.json:ro/);
    assert.match(compose,/HP_PLATFORM_VAPID_FILE: \/run\/secrets\/platform_vapid\.json/);
    assert.match(compose,/HP_VAPID_KEY_FILE[^\n]+:\/run\/secrets\/platform_vapid\.json:ro/);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('Storage restore authenticates every object before changing its destination',async()=>{
  const requestedPort=Number(process.env.PRE_C2B_STORAGE_PORT||0);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pre-c2b-archive-'));
  const writes=[],server=http.createServer((req,res)=>{
    req.resume();req.on('end',()=>{
      if(req.method!=='GET'&&!req.url.includes('/object/list/'))writes.push(req.url);
      res.setHeader('content-type','application/json');
      res.end(JSON.stringify(req.url==='/storage/v1/bucket'?[{id:'probe',public:false}]:req.url.includes('/object/list/')?[]:{}));
    });
  });
  try {
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(requestedPort,'127.0.0.1',resolve);});
    const port=server.address().port;
    const archive=path.join(dir,'archive');fs.mkdirSync(archive);
    const key=crypto.randomBytes(32),keyFile=path.join(dir,'key'),config=path.join(dir,'config.json'),service=path.join(dir,'service');
    fs.writeFileSync(keyFile,key);fs.writeFileSync(config,JSON.stringify({url:'https://storage.test'}));fs.writeFileSync(service,'fixture');
    const seal=bytes=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);return Buffer.concat([Buffer.from('HPIM1'),iv,c.update(bytes),c.final(),c.getAuthTag()]);};
    const entries=['a','b'].map(c=>{
      const name=c.repeat(32)+'.png',bytes=Buffer.from(c),encrypted=seal(bytes);
      if(c==='b')encrypted[encrypted.length-1]^=1;
      fs.writeFileSync(path.join(archive,name+'.enc'),encrypted);
      return {name,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
    });
    fs.writeFileSync(path.join(archive,'manifest.enc'),seal(Buffer.from(JSON.stringify(entries))));
    const env={BACKUP_KEY_FILE:keyFile,BACKUP_OFFSITE_DIR:archive,SUPABASE_CONFIG_FILE:config,SUPABASE_SERVICE_ROLE_FILE:service,SUPABASE_PRIVATE_BUCKET:'probe',RESTORE_STORAGE_TO_EMPTY:'yes',PRE_C2B_LOOPBACK_PORT:String(port),NODE_OPTIONS:'--import='+pathToFileURL(path.join(repo,'server/test/fixtures/pre_c2b_fetch_loopback.mjs')).href};
    assert.notEqual(await run(process.execPath,['server/scripts/supabase-storage-backup.mjs','restore',archive],env),0);
    assert.deepEqual(writes,[],'a corrupt later object must not leave an earlier object restored');
    fs.writeFileSync(path.join(archive,entries[1].name+'.enc'),seal(Buffer.from('b')));
    assert.equal(await run(process.execPath,['server/scripts/supabase-storage-backup.mjs','restore',archive],env),0);
    assert.equal(writes.length,2);
  } finally {
    await new Promise(resolve=>server.close(resolve));
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
