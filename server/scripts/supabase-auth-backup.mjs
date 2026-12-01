import path from 'node:path';
// Auth data has password hashes and personal information: ciphertext only on disk.
import { checkBackupLocation } from './backup-location.mjs';
import { authenticate, readKey, encryptedOutput } from '../ops/prod/archive.mjs';
import { postgresArgs } from '../ops/prod/clients.mjs';
import { createRunner, isMain, main } from '../ops/prod/lib.mjs';
export const AUTH_DUMP_TAIL=['--no-owner','--no-privileges','-n','auth','-t','auth.users','-t','auth.identities','--format=custom'];
export async function authBackup(mode,file,c,{run=createRunner(),dryRun=run.dryRun}={}) {
 if(!['dump','verify'].includes(mode))throw new Error('Auth supports dump/verify only');
 checkBackupLocation(c.keyFile,c.stagingDir);
 if(dryRun){await run('docker',['run','--rm','--name','hp-ops1-auth-plan','--label','hp.ops1=client','--pull','never','-i','-e','PGPASSWORD','--mount',`type=bind,source=${c.caFile},target=/ca.crt,readonly`,'-e','PGSSLMODE=verify-full','-e','PGSSLROOTCERT=/ca.crt','postgres:17','pg_dump','-h','<DB host from secret file>','-p','5432','-U','<DB user from secret file>','-d','postgres',...AUTH_DUMP_TAIL]);return;}
 const key=readKey(c.keyFile);
 if(mode==='dump') {const p=postgresArgs(c,'pg_dump',{tail:AUTH_DUMP_TAIL});await encryptedOutput(file,key,output=>run(p.cmd,p.args,{env:p.env,secretArgs:p.secretArgs,output,timeoutMs:900000}));}
 await authenticate(file,key);
}
if(isMain(import.meta.url))main(async()=>{
 const [mode,file]=process.argv.slice(2);const c={keyFile:process.env.BACKUP_KEY_FILE,dbUrlFile:process.env.BACKUP_DB_URL_FILE,caFile:process.env.DB_CA_FILE,stagingDir:process.env.BACKUP_OFFSITE_DIR||path.dirname(file||'.')};
 await authBackup(mode,file,c);console.log('Encrypted Auth '+mode+' succeeded');
});
