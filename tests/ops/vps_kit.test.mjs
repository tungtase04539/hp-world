import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {verifySet,retain} from '../../server/ops/linux/backup-set.mjs';
import {paths as linuxPaths} from '../../server/ops/linux/config.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const kit=path.join(root,'server/ops/linux');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replaceAll('\r\n','\n');
const bash=process.env.VPS_KIT_BASH||(process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'bash');
const unix=p=>p.replaceAll('\\','/').replace(/^([A-Za-z]):/,(_,d)=>'/'+d.toLowerCase());
const scripts=['bootstrap-ubuntu.sh','prod-up.sh','prod-down.sh','prod-status.sh','backup.sh','restore.sh','install-timers.sh'];
function sandbox(fn){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'vps-kit-test-'));
  try{return fn(temp);}finally{fs.rmSync(temp,{recursive:true,force:true});}
}
function runScript(name,args,temp){
  const bin=path.join(temp,'bin');fs.mkdirSync(bin,{recursive:true});
  const log=path.join(temp,'calls.log');
  for(const command of ['docker','ufw','systemctl','sudo','apt-get','useradd','usermod','curl','swapon','mkswap','fallocate','timedatectl','node','npm','rm','mv','install','touch','mkdir','git','chown','chmod','sshd','ln','tar','python3','sysctl']){
    fs.writeFileSync(path.join(bin,command),'#!/usr/bin/env bash\nprintf "%s\\n" "'+command+'" >> "$STUB_LOG"\n'+(command==='git'?'printf "%040d\\n" 1\nexit 0\n':'exit 97\n'),{mode:0o755});
  }
  const result=spawnSync(bash,['-c','export PATH="$1:/usr/bin:/bin"; shift; exec /usr/bin/bash "$@"','vps-test',unix(bin),unix(path.join(kit,name)),...args],{cwd:root,encoding:'utf8',timeout:15000,
    env:{...process.env,PATH:unix(bin)+':'+(process.platform==='win32'?'/usr/bin:/bin':process.env.PATH),STUB_LOG:unix(log),HPW_NO_DEPLOY:'0',HPW_NO_PROD:'0'}});
  assert.ifError(result.error);
  return {...result,calls:fs.existsSync(log)?fs.readFileSync(log,'utf8'):''};
}
test('all Linux shell entrypoints parse under Bash',()=>{
  for(const name of fs.readdirSync(kit).filter(n=>n.endsWith('.sh'))){
    const r=spawnSync(bash,['-n',path.join(kit,name)],{encoding:'utf8'});
    assert.equal(r.status,0,name+': '+r.stderr);
  }
});
for(const name of scripts){
  test(name+': default and explicit dry-run execute no system commands',()=>sandbox(temp=>{
    for(const args of [[],['--dry-run'],['--dry-run','--release-sha','f'.repeat(40)]].filter((_,i)=>name!=='bootstrap-ubuntu.sh'||i<2)){
      const r=runScript(name,args,temp);
      assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/DRY RUN/);assert.equal(r.calls,'');
    }
  }));
  if(name!=='bootstrap-ubuntu.sh')test(name+': execute requires full explicit release SHA before invoking commands',()=>sandbox(temp=>{
    for(const args of [['--execute-production'],['--execute-production','--release-sha','9908efe9'],['--execute-production','--dry-run','--release-sha','f'.repeat(40)]]){
      const r=runScript(name,args,temp);assert.notEqual(r.status,0);assert.equal(r.calls,'');
    }
  }));
}
test('common.sh is inert when sourced; internal timer cannot execute accidentally',()=>sandbox(temp=>{
  const common=runScript('common.sh',[],temp);assert.equal(common.status,0);assert.equal(common.calls,'');
  const internal=runScript('scheduled-backup.sh',[],temp);assert.notEqual(internal.status,0);assert.equal(internal.calls,'');
  const control=runScript('scheduled-backup.sh',['--systemd-execute'],temp);assert.notEqual(control.status,0);assert.equal(control.calls,'node\n','negative control proves fake PATH intercepts execution');
}));
test('service, project, env and secret paths agree with production Compose and PowerShell',()=>{
  const compose=read('server/docker-compose.prod.yml'),common=read('server/ops/linux/common.sh');
  const ps=read('phaseD/rel/prod_common.ps1')+read('phaseD/rel/prod_up.ps1');
  const linux=fs.readdirSync(kit).filter(n=>/\.(sh|mjs|yml)$/.test(n)).map(n=>fs.readFileSync(path.join(kit,n),'utf8')).join('\n');
  const services=compose.split('\nservices:\n')[1].split('\nvolumes:')[0];
  const names=[...services.matchAll(/^  ([a-z][a-z-]+):$/gm)].map(m=>m[1]);
  assert.deepEqual(names,['game','auth-worker','storage-worker','cloudflared']);
  for(const name of names){assert.ok(ps.includes(name));assert.ok(linux.includes(name));}
  assert.match(common,/--project-name phocang-prod/);assert.match(ps,/'phocang-prod'/);
  const config=read('server/ops/prod-config.mjs'),linuxConfig=read('server/ops/linux/config.mjs');
  for(const [,name] of compose.matchAll(/\$\{([A-Z_]+):\?/g)){
    assert.ok(config.includes(name)||['HPMP_IMAGE','HPMP_BUILD'].includes(name),name);
    assert.ok(linuxConfig.includes(name)||common.includes(name),name);
  }
  const p=linuxPaths('/etc/phocang','/srv/phocang/repo');
  for(const [,variable,target] of compose.matchAll(/\$\{([A-Z_]+):\?\}:(\/run\/secrets\/[^:\r\n]+):ro/g)){
    assert.ok(p[variable]?.startsWith('/etc/phocang/'),variable+' must be private');
    assert.ok(config.includes(path.posix.basename(p[variable])),variable+' basename must match Windows source');
    assert.ok(target.startsWith('/run/secrets/'));
  }
  assert.match(common,/DB_URL_FILE/);assert.match(common,/DB_CA_FILE/);
  assert.match(linux,/prod-secrets-check\.mjs/);assert.match(linux,/prod-compose-check\.mjs/);
  assert.match(linux,/healthcheck\.mjs/);assert.match(linux,/verifyMigrations/);
  assert.match(compose,/restart: unless-stopped/);assert.match(compose,/DB_POOL_MAX: '8'/);
  assert.match(read('server/ops/linux/compose.linux.yml'),/user: '1000:1000'/);
  assert.ok(!/^\s+ports:/m.test(compose));
});
test('Docker policy checks share configurable paths and preserve Windows defaults',()=>{
  const paths=read('server/ops/prod-paths.mjs');
  assert.match(paths,/C:\/Users\/Admin\/\.hp-prod/);assert.match(paths,/HP_PROD_ROOT/);assert.match(paths,/HP_PROD_OVERRIDE/);
  for(const name of ['prod-secrets-check.mjs','prod-compose-check.mjs'])assert.match(read('server/ops/'+name),/\.\.\.prodComposeArgs/);
});
test('up refuses mismatched tonghop before any Docker invocation',()=>sandbox(temp=>{
  const r=runScript('prod-up.sh',['--execute-production','--release-sha','f'.repeat(40)],temp);
  assert.notEqual(r.status,0);assert.match(r.stderr,/must match local tonghop/);assert.equal(r.calls,'git\n');
}));
test('actual rollback functions restore the previous image and reopen only after health; failed recovery closes ingress',()=>sandbox(temp=>{
  const up=read('server/ops/linux/prod-up.sh');
  const functions=up.slice(up.indexOf('rollback() {'),up.indexOf('trap on_error ERR INT TERM'));
  const harness=path.join(temp,'rollback.sh'),log=path.join(temp,'rollback.log');
  fs.writeFileSync(harness,`#!/usr/bin/env bash
set -Eeuo pipefail
old_image=sha256:${'a'.repeat(64)}; old_build=${'1'.repeat(40)}; old_tunnel=true; touched=true; completed=false
compose=(compose-stub)
quiet() { printf 'command %s\\n' "$*" >> "$FLOW_LOG"; }
stop_service() { printf 'stop %s\\n' "$1" >> "$FLOW_LOG"; }
select_image() { export HPMP_BUILD=$1 HPMP_IMAGE=$2; printf 'selected %s\\n' "$HPMP_IMAGE" >> "$FLOW_LOG"; }
private_health() { printf 'private-health\\n' >> "$FLOW_LOG"; [[ $FLOW_CASE != bad ]]; }
public_health() { printf 'public-health\\n' >> "$FLOW_LOG"; }
save_state() { printf 'saved\\n' >> "$FLOW_LOG"; }
${functions}
on_error
`);
  for(const kind of ['good','bad']){
    fs.rmSync(log,{force:true});
    const r=spawnSync(bash,[unix(harness)],{encoding:'utf8',env:{...process.env,FLOW_LOG:unix(log),FLOW_CASE:kind}});
    assert.equal(r.status,1,'original failed release remains an error even after successful rollback');
    const flow=fs.readFileSync(log,'utf8');
    assert.ok(flow.indexOf('stop cloudflared')<flow.indexOf('selected sha256:'));
    assert.match(flow,/--force-recreate --wait --wait-timeout 180 game auth-worker storage-worker/);
    if(kind==='good'){
      assert.ok(flow.indexOf('private-health')<flow.indexOf('up --detach --no-build cloudflared'));
      assert.match(flow,/public-health\nsaved/);
    }else{
      assert.ok(!flow.includes('up --detach --no-build cloudflared'));
      assert.ok(flow.trimEnd().endsWith('stop cloudflared'));
      assert.ok(!flow.includes('saved'));
    }
  }
}));
function sealed(magic,bytes,key){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);return Buffer.concat([Buffer.from(magic),iv,c.update(bytes),c.final(),c.getAuthTag()]);}
test('backup verifier authenticates DB, volume and manifests; rejects damaged tag even after hash recomputation',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vps-kit-integrity-'));const previous=process.env.BACKUP_KEY_FILE;
  try{
    const key=crypto.randomBytes(32),keyFile=path.join(dir,'key.bin'),set=path.join(dir,'set');fs.writeFileSync(keyFile,key);process.env.BACKUP_KEY_FILE=keyFile;
    fs.mkdirSync(path.join(set,'storage'),{recursive:true});
    fs.writeFileSync(path.join(set,'game.dump.enc'),sealed('HPDB1',Buffer.from('synthetic PG archive'),key));
    fs.writeFileSync(path.join(set,'gamedata.tar.enc'),sealed('HPFS1',Buffer.from('synthetic tar archive'),key));
    fs.writeFileSync(path.join(set,'storage/manifest.enc'),sealed('HPIM1',Buffer.from('[]'),key));
    const manifest=()=>fs.writeFileSync(path.join(set,'manifest.json'),JSON.stringify(Object.fromEntries(['game.dump.enc','gamedata.tar.enc','storage/manifest.enc'].map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(set,n))).digest('hex')]))));
    manifest();await verifySet(set);
    const file=path.join(set,'game.dump.enc'),b=fs.readFileSync(file);b[b.length-1]^=1;fs.writeFileSync(file,b);
    await assert.rejects(verifySet(set));manifest();await assert.rejects(verifySet(set));
  }finally{if(previous===undefined)delete process.env.BACKUP_KEY_FILE;else process.env.BACKUP_KEY_FILE=previous;fs.rmSync(dir,{recursive:true,force:true});}
});
test('retention removes only old complete sets and preserves partial/unrelated files',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vps-kit-retain-'));
  try{
    const names=['set-20261027T031500000Z','set-20261028T031500000Z','set-20261029T031500000Z'];
    for(const n of names){fs.mkdirSync(path.join(dir,n));fs.writeFileSync(path.join(dir,n,'manifest.json'),'{}');}
    fs.mkdirSync(path.join(dir,names[0]+'.partial'));fs.writeFileSync(path.join(dir,'operator-note'),'keep');
    await retain(dir,2);assert.ok(!fs.existsSync(path.join(dir,names[0])));for(const n of names.slice(1))assert.ok(fs.existsSync(path.join(dir,n)));
    assert.ok(fs.existsSync(path.join(dir,names[0]+'.partial')));assert.ok(fs.existsSync(path.join(dir,'operator-note')));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('new kit and operational docs contain no credential-shaped literals',()=>{
  // Scan source bytes, never print matching values. Public tunnel UUID/image digests are not secrets.
  const files=execFileSync('git',['ls-files','-z'],{cwd:root}).toString().split('\0').filter(Boolean);
  const additions=fs.readdirSync(kit).map(n=>'server/ops/linux/'+n);
  const patterns=[/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]{30,}?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\b(?:ghp_|github_pat_|sk-proj-)[A-Za-z0-9_]{30,}/,/\bsk-[A-Za-z0-9]{40,}/,/\bAIza[A-Za-z0-9_-]{35}/,/\bAKIA[A-Z0-9]{16}\b/,/\bxox[baprs]-[A-Za-z0-9-]{30,}/,
    /\bMC4CAQAwBQYDK2VwBCIEI[A-Za-z0-9+/]{40,}/];
  for(const f of new Set([...files,...additions])){
    const full=path.join(root,f);if(!fs.existsSync(full)||!fs.statSync(full).isFile()||fs.statSync(full).size>4*1024*1024)continue;
    if(!/\.(?:[cm]?js|json|ya?ml|sh|ps1|md|env|txt|pem|key)$/.test(f))continue;
    const body=fs.readFileSync(full,'utf8');
    assert.ok(!patterns.some(p=>p.test(body)),'Potential credential pattern in '+f);
  }
});
