// Offline acceptance evidence. CLI dry-run must never spawn even with trap bins.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath}from'node:url';
import {assertSafeDocker}from'../../../ops/prod/lib.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../../../..'),out=process.argv[2];if(!out||!path.isAbsolute(out))throw new Error('Absolute evidence output required');fs.mkdirSync(out,{recursive:true});
const bin=path.join(out,'trap-bin');fs.mkdirSync(bin,{recursive:true});for(const n of ['docker','ssh','scp','pg_dump','pg_restore'])fs.writeFileSync(path.join(bin,n),'#!/bin/sh\nexit 99\n',{mode:0o700});
const config=path.join(here,'dryrun/config.json');const tasks=[['backup-plan','backup.mjs',['plan']],['restore-plan','restore-drill.mjs',['plan']],...['plan','capture','verify','pin'].map(a=>['rollback-'+a,'rollback-image.mjs',[a,'--dry-run']]),['watchdog-off','watchdog.mjs',['once','--dry-run']],['schedule','schedule.mjs',['xml','--out',path.join(out,'xml'),'--task-config','C:/Users/Admin/.hp-prod/ops1.json']]];
let commands=0;
for(const [name,script,args]of tasks){
 const r=spawnSync(process.execPath,['--max-old-space-size=512',path.join(root,'server/ops/prod',script),...args,'--config',config,'--fixture'],{cwd:root,env:{...process.env,PATH:bin},encoding:'utf8',timeout:30000});
 const text=r.stdout+r.stderr;fs.writeFileSync(path.join(out,name+'.txt'),text);if(r.status!==0)throw new Error('Dry-run failed: '+name);
 for(const line of text.split(/\r?\n/)){let v;try{v=JSON.parse(line);}catch{continue;}
  const a=v.cmd==='docker'?v.args:v.delegatedDockerArgs;if(!a)continue;commands++;
  assertSafeDocker(a,a[0]==='rm'&&a.includes('-v')?{cleanupName:a.at(-1)}:{});
  const read=['ps','inspect','version','port'].includes(a[0])||a[0]==='image'&&['ls','inspect'].includes(a[1]);
  if(!read&&/phocang-prod|supabase_(studio|pg_meta|rest|kong|db)_bot-ai-demo|gosu-testdb|hp-box-/.test(a.join(' ')))throw new Error('Protected resource in mutation transcript');
 }
 for(const secret of ['OPS1_PASSWORD_SENTINEL','OPS1_TOKEN_SENTINEL','K'.repeat(32)])if(text.includes(secret))throw new Error('Sentinel disclosure');
}
console.log(JSON.stringify({transcripts:tasks.length,dockerCommandsChecked:commands,protectedMutationLines:0,secretSentinels:0,allExitZero:true}));
