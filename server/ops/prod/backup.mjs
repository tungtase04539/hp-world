import fs from 'node:fs';
import path from 'node:path';
import { assertFixtureMode, loadConfig, validateLocations, createRunner, stamp, VERSION, atomicJson, readJson, stateFile, journal, withOperation, cliArgs, isMain, main } from './lib.mjs';
import { walkFiles, hashFile, readKey, authenticateSet, verifySet } from './archive.mjs';
import { gameClient, storageClient } from './clients.mjs';
import { authBackup } from '../../scripts/supabase-auth-backup.mjs';
import { putDirectory, completeSets, retention, pruneSets } from './targets.mjs';
export async function backup(c,{run=createRunner(),dryRun=run.dryRun,now=Date.now(),locked,put=putDirectory,auth=authBackup}={}) {
 return withOperation(c,'backup',async()=>{
  const id=stamp(now),dir=path.join(c.stagingDir,'set-'+id),iso=new Date(now).toISOString();
  const old=readJson(stateFile(c,'backup-status'),{});
  try{
   validateLocations(c);
   if(!dryRun)fs.mkdirSync(dir,{recursive:true,mode:0o700});
   await gameClient(run,c,'dump',path.join(dir,`game-${id}.dump.enc`));
   await auth('dump',path.join(dir,`auth-${id}.dump.enc`),c,{run,dryRun});
   await storageClient(run,c,'dump',path.join(dir,'storage-'+id));
   await storageClient(run,c,'verify',path.join(dir,'storage-'+id));
   let manifestSha256;
   if(!dryRun){
    const release=readJson(c.releaseState,{});if(!/^[a-f0-9]{40}$/.test(release.releaseSha||''))throw new Error('Invalid release SHA');
    const manifest={version:1,tool:VERSION,set:id,createdUtc:iso,releaseSha:release.releaseSha,files:[]};
    for(const name of walkFiles(dir))manifest.files.push({name,bytes:fs.statSync(path.join(dir,name)).size,sha256:await hashFile(path.join(dir,name))});
    await authenticateSet(dir,manifest,readKey(c.keyFile));
    atomicJson(path.join(dir,`manifest-${id}.json`),manifest);manifestSha256=await hashFile(path.join(dir,`manifest-${id}.json`));
    fs.writeFileSync(path.join(dir,'manifest.sha256'),manifestSha256+'\n',{flag:'wx',mode:0o600});await verifySet(dir,manifestSha256);
   } else console.log(JSON.stringify({action:'authenticate-all-GCM-and-write-manifest',set:id,tool:VERSION}));
   const targets={};
   // Two phases: no retention at any target until ALL copies succeeded.
   for(const t of c.targets)await put(run,t,dir,'set-'+id,{dryRun});
   if(!dryRun){
    const drill=readJson(stateFile(c,'restore-drill-status'),{}),preserved=drill.lastSuccessfulSet||(!drill.degraded?drill.set:null);
    const inventories=[];for(const t of c.targets)inventories.push({t,sets:await completeSets(run,t)});
    for(const {t,sets}of inventories){if(!sets.includes(id))throw new Error('New set not complete at target');targets[t.id]={sets:sets.map(s=>({id:s,verified:true})),verifiedUtc:iso};}
    // Persist the successful copy receipt BEFORE any removal. A journal/state
    // failure at this point must leave all old complete sets intact.
    const status={lastSuccessUtc:iso,set:id,manifestSha256,authVerified:true,targets,retentionPending:true,retentionError:false,lastError:null};
    atomicJson(stateFile(c,'backup-status'),status);journal(c,'backup_ok',now);
    for(const {t,sets}of inventories){const removing=retention(sets,c.keep,preserved);try{await pruneSets(run,t,removing);targets[t.id].sets=targets[t.id].sets.filter(s=>!removing.includes(s.id));}catch{status.retentionError=true;}}
    status.retentionPending=false;
    try{atomicJson(stateFile(c,'backup-status'),status);if(status.retentionError)journal(c,'ops',now);}catch{status.retentionError=true;/* prior durable receipt remains; this is maintenance, not a failed backup */}
    return status;
   }
   console.log(JSON.stringify({action:'retention-after-all-targets-verified',keep:c.keep,preserve:'last successful restore set',match:'set-<UTC> only'}));return {state:'planned',set:id};
  }catch{
   if(!dryRun){atomicJson(stateFile(c,'backup-status'),{...old,lastAttemptUtc:iso,lastError:'Backup failed; previous success retained; no unverified set is eligible for retention.'});journal(c,'backup',now);}throw new Error('Backup failed (details suppressed)');
  }
 },{dryRun,locked});
}
if(isMain(import.meta.url))main(async()=>{const o=cliArgs();if(!['plan','run'].includes(o.action))throw new Error('Use plan|run');const dryRun=o.action==='plan'||!!o['dry-run'];assertFixtureMode(o,dryRun);const c=loadConfig(o.config,{fixture:!!o.fixture});console.log(JSON.stringify(await backup(c,{run:createRunner({dryRun}),dryRun})));});
