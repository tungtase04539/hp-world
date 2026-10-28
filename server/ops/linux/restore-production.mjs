// Explicit schema-game recovery only; caller quiesces all game writers first.
// Supabase Auth and bucket metadata are outside the archive and must already exist.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
try{
  if(!process.argv.includes('--allow-production-game-restore')||process.env.HPW_NO_DEPLOY==='1'||process.env.HPW_NO_PROD==='1'||process.platform!=='linux')throw Error();
  const file=process.argv[2],bytes=fs.readFileSync(file),key=fs.readFileSync(process.env.BACKUP_KEY_FILE);
  if(bytes.subarray(0,5).toString()!=='HPDB1'||key.length!==32)throw Error();
  const d=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(5,17));d.setAuthTag(bytes.subarray(-16));
  // Authenticate before starting pg_restore. Never write plaintext to disk.
  const clear=Buffer.concat([d.update(bytes.subarray(17,-16)),d.final()]);
  const url=new URL(fs.readFileSync(process.env.BACKUP_DB_URL_FILE,'utf8').trim());
  const args=['run','--rm','-i','--network','host','-e','PGPASSWORD','-e','PGSSLMODE=verify-full','-e','PGSSLROOTCERT=/ca.crt',
    '--mount',`type=bind,source=${process.env.DB_CA_FILE},target=/ca.crt,readonly`,
    'postgres:17','pg_restore','-h',url.hostname,'-p',url.port||'5432','-U',decodeURIComponent(url.username),'-d',url.pathname.slice(1),
    '--schema=game','--clean','--if-exists','--exit-on-error','--single-transaction','--no-owner','--no-privileges'];
  const child=spawn('docker',args,{env:{...process.env,PGPASSWORD:decodeURIComponent(url.password)},stdio:['pipe','ignore','ignore']});
  child.stdin.on('error',()=>{});
  const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',c=>c===0?resolve():reject(Error()));});
  child.stdin.end(clear);await done;
}catch{console.error('Production game restore failed; credentials and child output suppressed');process.exitCode=1;}
