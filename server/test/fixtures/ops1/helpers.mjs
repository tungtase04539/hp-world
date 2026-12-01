import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sealBytes } from '../../../ops/prod/archive.mjs';
import { createRunner, atomicJson, stamp, sha256 } from '../../../ops/prod/lib.mjs';
export const NOW=Date.parse('2026-11-04T11:00:00Z');
export const SENTINELS=['OPS1_PASSWORD_SENTINEL','OPS1_TOKEN_SENTINEL','KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK'];
// Git checkout line endings are not source changes. Preserve every other byte,
// including the UTF-8 BOM used by the release-state fixtures.
export const textFixtureHash=file=>sha256(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'));
export function copyTextFixtures(t,source){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hp-ops1-fixtures-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.cpSync(source,dir,{recursive:true});
 const normalize=folder=>{
  for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
   const file=path.join(folder,entry.name);
   if(entry.isDirectory()){normalize(file);continue;}
   const bytes=fs.readFileSync(file),text=bytes.toString('utf8');
   // These snapshots include plain-text stand-ins for ciphertext and image
   // archives. Normalize text only in this disposable fixture copy; real binary
   // data and production archive/hash verification remain byte-exact.
   if(!bytes.includes(0)&&Buffer.from(text,'utf8').equals(bytes)&&text.includes('\r\n'))fs.writeFileSync(file,text.replace(/\r\n/g,'\n'));
  }
 };
 normalize(dir);return dir;
}
export function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hp-ops1-test-'));t?.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const c={version:1,prodRoot:path.join(dir,'prod'),repo:dir,opsExport:path.join(dir,'ops','a'.repeat(40)),nodePath:process.execPath,stagingDir:path.join(dir,'staging'),scratchDir:path.join(dir,'scratch'),stateDir:path.join(dir,'state'),releaseState:path.join(dir,'release-state.json'),operationLock:path.join(dir,'operation.lock'),serving:path.join(dir,'serving'),journal:path.join(dir,'events.jsonl'),dbUrlFile:path.join(dir,'secrets','db-url'),keyFile:path.join(dir,'secrets','key'),caFile:path.join(dir,'secrets','ca'),storageConfigFile:path.join(dir,'secrets','storage-config'),storageKeyFile:path.join(dir,'secrets','storage-key'),healthUrlFile:path.join(dir,'secrets','health-url'),targets:[{id:'drive',kind:'dir',path:path.join(dir,'offsite'),offMachine:'onedrive'}],keep:2,loopSeconds:60,cooldownSeconds:1800,hourlyCap:4};
 fs.mkdirSync(path.dirname(c.keyFile),{recursive:true});fs.writeFileSync(c.keyFile,SENTINELS[2]);fs.writeFileSync(c.dbUrlFile,'postgres://ops:'+SENTINELS[0]+'@db.invalid/postgres');fs.writeFileSync(c.caFile,'fixture CA');fs.writeFileSync(c.storageKeyFile,SENTINELS[1]);fs.writeFileSync(c.storageConfigFile,'{}');fs.writeFileSync(c.healthUrlFile,'https://health.invalid/healthz');
 atomicJson(c.releaseState,{image:'hpworld-game:prod-'+'b'.repeat(40),releaseSha:'b'.repeat(40),previousImage:null,previousBuild:null,completed:true},{bom:true});
 const key=fs.readFileSync(c.keyFile);const output=[];
 const fake=async(cmd,args,opts)=>{
  if(args.includes('supabase-backup.mjs')||args.some(a=>a.endsWith('/supabase-backup.mjs'))){const i=args.findIndex(a=>a.endsWith('supabase-backup.mjs'));if(args[i+1]==='dump')fs.writeFileSync(args[i+2],sealBytes(Buffer.from('fake custom-format pg dump'),key));return {stdout:'',code:0};}
  if(args.some(a=>a.endsWith('supabase-storage-backup.mjs'))){const i=args.findIndex(a=>a.endsWith('supabase-storage-backup.mjs'));if(args[i+1]==='dump'){fs.mkdirSync(args[i+2]);fs.writeFileSync(path.join(args[i+2],'manifest.enc'),sealBytes(Buffer.from('[]'),key,'HPIM1'));}return {stdout:'',code:0};}
  throw new Error('Unexpected fake command');
 };
 const auth=async(mode,file)=>fs.writeFileSync(file,sealBytes(Buffer.from('fake Auth pg dump'),key));
 const run=createRunner({fake,print:s=>output.push(s)});
 return {dir,c,key,run,auth,output,fake,id:stamp(NOW)};
}
export function sshTarget(dir){return {id:'vps',kind:'ssh',host:'example.invalid',user:'backup',port:26266,path:'/srv/ops1',keyPath:path.join(dir,'ssh-key'),knownHostsFile:path.join(dir,'known_hosts')};}
export function assertNoSentinels(assert,dir,output=[]){
 for(const s of SENTINELS)assert.equal(output.join('\n').includes(s),false);
 const walk=p=>{if(!fs.existsSync(p))return;for(const e of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,e.name);if(e.name==='secrets')continue;if(e.isDirectory())walk(f);else if(!e.name.endsWith('.enc'))for(const s of SENTINELS)assert.equal(fs.readFileSync(f,'utf8').includes(s),false,f);}};walk(dir);
}
