// Preload for the unchanged legacy backup CLI. Enforces the OPS1 boundary even
// for child_process.spawn calls inside that CLI. Never logs credentials/argv.
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';
import crypto from 'node:crypto';
import { assertSafeDocker } from './lib.mjs';
export function guardedLegacyArgs(args,{mode='dump',name='hp-ops1-client-'+crypto.randomBytes(6).toString('hex')}={}) {
 const a=[...args];if(a[0]!=='run')throw new Error('Only legacy postgres client supported');
 a.splice(1,0,'--name',name,'--label','hp.ops1=client','--pull','never');
 if(mode==='restore') {
  const h=a[a.indexOf('-h')+1];if(!['127.0.0.1','localhost','host.docker.internal'].includes(h))throw new Error('Restore host must be local');
  if(!a.includes('pg_restore'))throw new Error('Invalid restore client');
 }
 assertSafeDocker(a);return a;
}
if(process.env.OPS1_DELEGATE==='yes') {
 const spawn=childProcess.spawn;
 childProcess.spawn=function(cmd,args,opts){
  const base=path.basename(cmd).replace(/\.exe$/i,'');
  if(base==='docker')args=guardedLegacyArgs(args,{mode:process.env.OPS1_DELEGATE_MODE});
  else if(!['pg_restore','pg_dump'].includes(base)||!path.isAbsolute(cmd)||process.env.RESTORE_DISPOSABLE!=='yes'||!(args.length===1&&args[0]==='--version')&&!['127.0.0.1','localhost'].includes(args[args.indexOf('-h')+1]))throw new Error('Unapproved legacy subprocess');
  return spawn.call(this,cmd,args,opts);
 };
 syncBuiltinESMExports();
}
