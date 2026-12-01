import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SET_RE, assertOperationAvailable } from './lib.mjs';
import { hashFile, walkFiles, verifySet } from './archive.mjs';
const setName=/^set-\d{8}T\d{9}Z$/;
export const remoteQuote=s=>"'"+s.replaceAll("'","'\\''")+"'";
export function sshBase(t,scp=false){return [scp?'-P':'-p',String(t.port),'-i',t.keyPath,'-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','UserKnownHostsFile='+t.knownHostsFile,'-o','ConnectTimeout=10'];}
export async function remote(run,t,command){return run('ssh',[...sshBase(t),t.user+'@'+t.host,command],{timeoutMs:900000});}
function safeSet(s){if(!setName.test(s))throw new Error('Invalid set name');return s;}
export async function copyDurable(src,dst){if(fs.lstatSync(src).isSymbolicLink()||!fs.statSync(src).isFile())throw new Error('Only regular ciphertext files allowed');fs.mkdirSync(path.dirname(dst),{recursive:true,mode:0o700});fs.copyFileSync(src,dst,fs.constants.COPYFILE_EXCL);const fd=fs.openSync(dst,'r+');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}if(await hashFile(src)!==await hashFile(dst))throw new Error('Read-back hash mismatch');}
export async function putDirectory(run,t,src,name,{dryRun=run.dryRun,verify=verifySet}={}) {
 assertOperationAvailable();safeSet(name);const manifestName=`manifest-${name.slice(4)}.json`;
 const files=dryRun?[`game-${name.slice(4)}.dump.enc`,`auth-${name.slice(4)}.dump.enc`,`storage-${name.slice(4)}/manifest.enc`,manifestName,'manifest.sha256']:walkFiles(src);
 if(t.kind==='dir') {
  if(dryRun){console.log(JSON.stringify({action:'copy-fsync-readback-rename',source:src,destination:path.join(t.path,name),files}));return;}
  fs.mkdirSync(t.path,{recursive:true,mode:0o700});const incoming=path.join(t.path,'.incoming',name+'-'+crypto.randomUUID());fs.mkdirSync(incoming,{recursive:true,mode:0o700});
  try{for(const f of files)await copyDurable(path.join(src,f),path.join(incoming,f));
   // Verification needs the exact set basename.
   const checked=path.join(incoming,name);fs.mkdirSync(checked);for(const f of fs.readdirSync(incoming).filter(f=>f!==name))fs.renameSync(path.join(incoming,f),path.join(checked,f));
   await verify(checked,await hashFile(path.join(src,manifestName)));fs.renameSync(checked,path.join(t.path,name));
  }finally{fs.rmSync(incoming,{recursive:true,force:true});}
 }else{
  const incoming=t.path+'/.incoming/'+name,final=t.path+'/'+name;
  await remote(run,t,`umask 077; mkdir -p -- ${remoteQuote(t.path+'/.incoming')}; mkdir -- ${remoteQuote(incoming)}`);
  await run('scp',[...sshBase(t,true),'-r',src,t.user+'@'+t.host+':'+incoming+'/payload'],{timeoutMs:900000});
  for(const f of files){
   const r=await remote(run,t,`sha256sum -- ${remoteQuote(incoming+'/payload/'+f)}`);
   if(!dryRun&&r.stdout.trim().split(/\s+/)[0]!==await hashFile(path.join(src,f)))throw new Error('SSH read-back hash mismatch');
  }
  await remote(run,t,`test ! -e ${remoteQuote(final)} && mv -- ${remoteQuote(incoming+'/payload')} ${remoteQuote(final)} && rmdir -- ${remoteQuote(incoming)}`);
 }
}
export async function completeSets(run,t){
 if(t.kind==='dir'){
  if(!fs.existsSync(t.path))return [];
  const out=[];for(const name of fs.readdirSync(t.path).filter(n=>setName.test(n)).sort()){
   try{const dir=path.join(t.path,name);if(fs.lstatSync(dir).isSymbolicLink()||!fs.statSync(dir).isDirectory())continue;const sum=fs.readFileSync(path.join(dir,'manifest.sha256'),'utf8').trim();await verifySet(dir,sum);out.push(name.slice(4));}catch{/* incomplete sets are never pruned */}
  }return out;
 }
 const listing=await remote(run,t,`find ${remoteQuote(t.path)} -mindepth 1 -maxdepth 1 -type d -name 'set-*' -printf '%f\\n'`);
 const out=[];
 for(const name of listing.stdout.trim().split(/\r?\n/).filter(n=>setName.test(n)).sort()){
  // Verify every ciphertext from the manifest, not only the marker's presence.
  try{
   const r=await remote(run,t,`cat -- ${remoteQuote(t.path+'/'+name+'/manifest-'+name.slice(4)+'.json')}`);
   const m=JSON.parse(r.stdout);if(m.version!==1||m.set!==name.slice(4)||!Array.isArray(m.files)||new Set(m.files.map(f=>f.name)).size!==m.files.length)continue;
   const digest=(await remote(run,t,`cat -- ${remoteQuote(t.path+'/'+name+'/manifest.sha256')}`)).stdout.trim();
   if(digest!==crypto.createHash('sha256').update(r.stdout).digest('hex'))continue;
   const {validMember}=await import('./archive.mjs');if(!m.files.some(f=>f.name===`game-${m.set}.dump.enc`)||!m.files.some(f=>f.name===`auth-${m.set}.dump.enc`)||!m.files.some(f=>f.name===`storage-${m.set}/manifest.enc`))continue;
   let good=true;for(const f of m.files){if(!validMember(f.name,m.set)||!Number.isSafeInteger(f.bytes)||f.bytes<33||!/^[a-f0-9]{64}$/.test(f.sha256)){good=false;break;}const s=await remote(run,t,`sha256sum -- ${remoteQuote(t.path+'/'+name+'/'+f.name)}`);if(s.stdout.trim().split(/\s+/)[0]!==f.sha256){good=false;break;}}
   if(good)out.push(m.set);
  }catch{/* retain incomplete/corrupt sets for manual diagnosis */}
 }
 return out;
}
export function retention(sets,keep,preserved){return [...new Set(sets)].filter(s=>SET_RE.test(s)).sort().reverse().slice(keep).filter(s=>s!==preserved);}
export async function pruneSets(run,t,sets){for(const set of sets){assertOperationAvailable();safeSet('set-'+set);if(t.kind==='dir')fs.rmSync(path.join(t.path,'set-'+set),{recursive:true,force:true});else await remote(run,t,`rm -r -- ${remoteQuote(t.path+'/set-'+set)}`);}}
export async function fetchSet(run,t,set,destination,{dryRun=run.dryRun}={}){
 safeSet('set-'+set);const src=t.path+'/set-'+set;
 if(t.kind==='dir'){if(dryRun){console.log(JSON.stringify({action:'fetch-off-machine-copy',source:src,destination}));return;}fs.cpSync(src,destination,{recursive:true,errorOnExist:true,force:false,dereference:false});}
 else await run('scp',[...sshBase(t,true),'-r',t.user+'@'+t.host+':'+src,destination],{timeoutMs:900000});
}
export async function putFilePair(run,t,src,manifest,{dryRun=run.dryRun}={}){
 assertOperationAvailable();const name=path.basename(src),mf=path.basename(manifest);if(!/^rollback-[a-f0-9]{12}-\d{8}T\d{9}Z\.tar\.gz$/.test(name)||mf!==name+'.json')throw new Error('Invalid rollback artifact');
 if(t.kind==='dir'){
  if(dryRun){console.log(JSON.stringify({action:'copy-fsync-readback',files:[src,manifest],destination:t.path}));return;}
  fs.mkdirSync(t.path,{recursive:true,mode:0o700});await copyDurable(src,path.join(t.path,name));await copyDurable(manifest,path.join(t.path,mf));
 }else{
  const incoming=t.path+'/.incoming/'+name;
  await remote(run,t,`umask 077; mkdir -p -- ${remoteQuote(t.path+'/.incoming')}; mkdir -- ${remoteQuote(incoming)}`);
  for(const f of [src,manifest]){await run('scp',[...sshBase(t,true),f,t.user+'@'+t.host+':'+incoming+'/'+path.basename(f)]);const r=await remote(run,t,`sha256sum -- ${remoteQuote(incoming+'/'+path.basename(f))}`);if(!dryRun&&r.stdout.trim().split(/\s+/)[0]!==await hashFile(f))throw new Error('Rollback SSH hash mismatch');}
  await remote(run,t,`test ! -e ${remoteQuote(t.path+'/'+name)} && mv -- ${remoteQuote(incoming+'/'+name)} ${remoteQuote(incoming+'/'+mf)} ${remoteQuote(t.path+'/')} && rmdir -- ${remoteQuote(incoming)}`);
 }
}
