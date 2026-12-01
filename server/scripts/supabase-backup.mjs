import path from 'node:path';
import {checkBackupLocation} from './backup-location.mjs';
// Encrypted pg_dump (Postgres 17 client via Docker). Key file: 32 random bytes, outside repo and backup directory.
// Restore only into a DISPOSABLE database; never point restore at Supabase or the running game.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
const [mode,file]=process.argv.slice(2);
if(!['dump','restore'].includes(mode)||!file)throw new Error('Usage: node supabase-backup.mjs dump|restore FILE');
if(mode==='dump' && fs.existsSync(file))throw new Error('Backup destination already exists');
const url=new URL(fs.readFileSync(process.env.BACKUP_DB_URL_FILE,'utf8').trim());
const local=['127.0.0.1','localhost'].includes(url.hostname);
if(mode==='restore'&&(!local||process.env.RESTORE_DISPOSABLE!=='yes'))throw new Error('Restore requires local disposable DB and RESTORE_DISPOSABLE=yes');
checkBackupLocation(process.env.BACKUP_KEY_FILE,process.env.BACKUP_OFFSITE_DIR || path.dirname(file));
const key=fs.readFileSync(process.env.BACKUP_KEY_FILE);if(key.length!==32)throw new Error('Backup key must contain exactly 32 bytes');
const env={...process.env,PGPASSWORD:decodeURIComponent(url.password)};
const args=['run','--rm','-i','-e','PGPASSWORD'];
if(process.platform!=='win32')args.push('--network','host');
if(!local){if(!process.env.DB_CA_FILE)throw new Error('CA required');args.push('--mount',`type=bind,source=${process.env.DB_CA_FILE},target=/ca.crt,readonly`,'-e','PGSSLMODE=verify-full','-e','PGSSLROOTCERT=/ca.crt');}
args.push('postgres:17',mode==='dump'?'pg_dump':'pg_restore','-h',local&&process.platform==='win32'?'host.docker.internal':url.hostname,'-p',url.port||'5432','-U',decodeURIComponent(url.username),'-d',url.pathname.slice(1),'--no-owner','--no-privileges');
if(mode==='dump')args.push('--schema=game','--format=custom','--enable-row-security');else args.push('--exit-on-error','--single-transaction');
// Portable PG17 fallback is deliberately limited to a local disposable database.
// An absolute directory avoids PATH substitution; remote production still uses Docker + verified TLS.
let command='docker', clientArgs=args;
if(process.env.PG_BIN_DIR){
 if(!local||process.env.RESTORE_DISPOSABLE!=='yes'||!path.isAbsolute(process.env.PG_BIN_DIR))throw new Error('Native client requires absolute PG_BIN_DIR and local disposable DB');
 command=path.join(process.env.PG_BIN_DIR,(mode==='dump'?'pg_dump':'pg_restore')+(process.platform==='win32'?'.exe':''));
 const version=await new Promise((resolve,reject)=>{const p=spawn(command,['--version'],{windowsHide:true});let out='';p.stdout.on('data',b=>out+=b);p.on('error',reject);p.on('close',c=>c===0?resolve(out):reject(new Error('Native client version failed')));});
 if(!/\(PostgreSQL\) 17\./.test(version))throw new Error('PostgreSQL 17 client required');
 clientArgs=args.slice(args.indexOf('postgres:17')+2);
 clientArgs[clientArgs.indexOf('-h')+1]=url.hostname;
}
const child=spawn(command,clientArgs,{env,windowsHide:true,stdio:['pipe','pipe','pipe']});
child.stderr.resume();
child.stdin.on('error',()=>{});
const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error('Postgres backup client failed')));});
done.catch(()=>{}); // child can exit before the stream pipeline settles
try{
 if(mode==='dump'){
  child.stdin.end();const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
  const output=fs.createWriteStream(file+'.partial',{flags:'wx',mode:0o600});output.write(Buffer.concat([Buffer.from('HPDB1'),iv]));
  await pipeline(child.stdout,cipher,output);await done;fs.appendFileSync(file+'.partial',cipher.getAuthTag());fs.renameSync(file+'.partial',file);
 }else{
  // Authenticate the complete encrypted artifact BEFORE sending any SQL to pg_restore.
  const bytes=fs.readFileSync(file);if(bytes.subarray(0,5).toString()!=='HPDB1')throw new Error('Invalid backup header');
  const decipher=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(5,17));decipher.setAuthTag(bytes.subarray(-16));
  const clear=Buffer.concat([decipher.update(bytes.subarray(17,-16)),decipher.final()]);
  child.stdout.resume();child.stdin.end(clear);await done;
 }
 console.log('Encrypted backup '+mode+' succeeded');
}catch(e){child.kill();await done.catch(()=>{});console.error('Encrypted backup failed');process.exitCode=1;}
