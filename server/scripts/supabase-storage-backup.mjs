import {checkBackupLocation} from './backup-location.mjs';
﻿// Encrypted private-bucket snapshot, separate from pg_dump (Supabase DB backups exclude object bytes).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {privateStorage} from '../src/api/private_storage.js';
const [mode,dir]=process.argv.slice(2);
if(!['dump','verify','restore'].includes(mode)||!dir)throw new Error('Usage: supabase-storage-backup.mjs dump|verify|restore DIRECTORY');
checkBackupLocation(process.env.BACKUP_KEY_FILE,process.env.BACKUP_OFFSITE_DIR || dir);
const key=fs.readFileSync(process.env.BACKUP_KEY_FILE);if(key.length!==32)throw new Error('Expected 32-byte backup key');
const seal=bytes=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);return Buffer.concat([Buffer.from('HPIM1'),iv,c.update(bytes),c.final(),c.getAuthTag()]);};
const open=bytes=>{if(bytes.subarray(0,5).toString()!=='HPIM1')throw new Error('Invalid image archive');const d=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(5,17));d.setAuthTag(bytes.subarray(-16));return Buffer.concat([d.update(bytes.subarray(17,-16)),d.final()]);};
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const storage=mode==='verify'?null:privateStorage({disableS3:true,configFile:process.env.SUPABASE_CONFIG_FILE,keyFile:process.env.SUPABASE_SERVICE_ROLE_FILE,bucket:process.env.SUPABASE_PRIVATE_BUCKET||'game-private'});
try{
 if(mode==='dump'){
  fs.mkdirSync(dir,{mode:0o700});const entries=[];
  for(let offset=0;;offset+=1000){
   const objects=await storage.list(offset);if(!objects.length)break;
   for(const object of objects){
    if(!/^[a-f0-9]{32}\.png$/.test(object.name))throw new Error('Unexpected private object name');
    const r=await fetch(await storage.signed(object.name),{signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error('Object download failed');
    const bytes=Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(path.join(dir,object.name+'.enc'),seal(bytes),{flag:'wx',mode:0o600});
    entries.push({name:object.name,bytes:bytes.length,sha256:hash(bytes)});
   }
   if(objects.length<1000)break;
  }
  fs.writeFileSync(path.join(dir,'manifest.enc'),seal(Buffer.from(JSON.stringify(entries))),{flag:'wx',mode:0o600});
  console.log('Encrypted private object snapshot complete:',entries.length);
 }else{
  const entries=JSON.parse(open(fs.readFileSync(path.join(dir,'manifest.enc'))));
  const readEntry=entry=>{
   if(!/^[a-f0-9]{32}\.png$/.test(entry.name))throw new Error('Invalid manifest object name');
   const bytes=open(fs.readFileSync(path.join(dir,entry.name+'.enc')));
   if(bytes.length!==entry.bytes||hash(bytes)!==entry.sha256)throw new Error('Object hash mismatch');
   return bytes;
  };
  // Preflight the COMPLETE archive before creating a bucket or writing any object.
  // Read one object at a time so a full 10 GiB snapshot is never held in RAM.
  for(const entry of entries)readEntry(entry);
  if(mode==='restore'){
   if(process.env.RESTORE_STORAGE_TO_EMPTY!=='yes')throw new Error('Restore requires RESTORE_STORAGE_TO_EMPTY=yes');
   await storage.ensureBucket();if((await storage.list()).length)throw new Error('Restore destination must be empty');
  }
  for(const entry of entries){
   const bytes=readEntry(entry);
   if(mode==='restore')await storage.put(entry.name,bytes);
  }
  console.log('Private object archive '+mode+' succeeded:',entries.length);
 }
}catch{console.error('Private object archive failed');process.exitCode=1;}
