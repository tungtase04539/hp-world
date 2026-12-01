// Restore only our synthetic object into a new, uniquely named private test bucket.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createRequire} from 'node:module';
import {privateStorage} from '../../server/src/api/private_storage.js';
const exec=promisify(execFile),root='C:/Users/Admin/.supabase';
const options={disableS3:true,configFile:root+'/phocang.json',keyFile:root+'/phocang_service_role.txt'};
const suffix=crypto.randomBytes(6).toString('hex'),buckets=['pre-c2b-source-'+suffix,'pre-c2b-restore-'+suffix];
const source=privateStorage({...options,bucket:buckets[0]}),target=privateStorage({...options,bucket:buckets[1]});
const object=crypto.randomBytes(16).toString('hex')+'.png';
const sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp');
const bytes=await sharp({create:{width:2,height:2,channels:3,background:'blue'}}).png().toBuffer();
const work=fs.mkdtempSync(path.join(os.tmpdir(),'pre-c2b-storage-')),archive=path.join(work,'archive');
const result={kind:'synthetic private Storage encrypted backup/restore; no player objects'};
async function command(mode,bucket) {
  return exec(process.execPath,['server/scripts/supabase-storage-backup.mjs',mode,archive],{windowsHide:true,env:{...process.env,BACKUP_KEY_FILE:root+'/phocang_backup_key.bin',BACKUP_OFFSITE_DIR:archive,SUPABASE_CONFIG_FILE:options.configFile,SUPABASE_SERVICE_ROLE_FILE:options.keyFile,SUPABASE_PRIVATE_BUCKET:bucket,RESTORE_STORAGE_TO_EMPTY:'yes'}});
}
try {
  await source.ensureBucket();await source.put(object,bytes);
  await command('dump',buckets[0]);await command('verify',buckets[0]);
  assert.equal(fs.readFileSync(path.join(archive,object+'.enc')).includes(bytes),false);
  const encrypted=fs.readFileSync(path.join(archive,object+'.enc')),bad=Buffer.from(encrypted);bad[bad.length-1]^=1;
  fs.writeFileSync(path.join(archive,object+'.enc'),bad);
  await assert.rejects(command('restore',buckets[1]));
  // ensureBucket happens only after authentication: corrupt archive created no target.
  fs.writeFileSync(path.join(archive,object+'.enc'),encrypted);
  await command('restore',buckets[1]);
  const restored=Buffer.from(await (await fetch(await target.signed(object))).arrayBuffer());
  assert.deepEqual(restored,bytes);
  const cfg=JSON.parse(fs.readFileSync(options.configFile,'utf8'));
  assert.ok((await fetch(cfg.url+'/storage/v1/object/public/'+buckets[1]+'/'+object)).status>=400);
  result.ok=true;result.checks=['AES-GCM encrypted dump','complete archive verify','corrupted GCM tag rejected before restore','restore to separate private bucket','exact PNG bytes after signed fetch','public URL denied'];
} catch(e) {result.ok=false;result.errorType=e.name;process.exitCode=1;}
finally {
  for(const storage of [source,target]) {
    try {await storage.remove(object);}catch { /* target may not exist */ }
    try {await storage.dropEmptyBucket();}catch {result.bucketCleanupFailed=true;process.exitCode=1;}
  }
  // The task-owned temporary path is fixed beneath the OS temp directory.
  assert.equal(path.dirname(work),fs.realpathSync(os.tmpdir()));fs.rmSync(work,{recursive:true,force:true});
  fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2b-evidence/storage-drill.json',JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
}
