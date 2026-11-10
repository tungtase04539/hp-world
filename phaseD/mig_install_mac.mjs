// Run on the Mac. Installs only the MIG1 declared payload plus owned synced state.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
export const contained=(root,relative)=>{
  if(path.isAbsolute(relative)||relative.split(/[\\/]/).includes('..'))throw Error('unsafe relative path');
  const result=path.resolve(root,relative);if(!result.startsWith(path.resolve(root)+path.sep))throw Error('unsafe relative path');
  // Reject destination/source symlink ancestors rather than follow them.
  let current=root;if(fs.lstatSync(root,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('symlink install root');for(const part of relative.split(/[\\/]/)){current=path.join(current,part);if(fs.lstatSync(current,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('symlink in install path');}
  return result;
};
export function install({work,port,stage,final=false,codeOnly=false}={}){
  work=path.resolve(work??path.join(os.homedir(),'hp-world-work'));
  port=path.resolve(port??path.join(os.homedir(),'hp-port-mac'));
  stage=path.resolve(stage??path.join(work,'.migration/MIG2/laptop'));
  const state=path.join(work,'.migration/MIG2/install-state.json');
  const previous=fs.existsSync(state)?JSON.parse(fs.readFileSync(state)):{files:[]};
  const ownedPreserved={...(previous.ownedPreserved??{})};
  const runtime=fs.readFileSync(path.join(port,'phaseD/runtime-files.list'),'utf8').trim().split(/\r?\n/).filter(Boolean);
  const runtimeSet=new Set(runtime),backup=path.join(work,'.migration/MIG2/pre-install');
  let copiedCode=0,copiedState=0,keptMac=0,removedState=0;
  const preserve=rel=>rel.startsWith('jobs-out/')||rel.startsWith('mac-kit/state/')||rel.startsWith('macq/');
  const copy=(root,rel,{keep=false,code=false}={})=>{
    const from=contained(root,rel),to=contained(work,rel);
    if(!fs.statSync(from).isFile())throw Error('install payload is not a regular file');
    if(fs.existsSync(to)){
      if(keep&&(!ownedPreserved[rel]||hash(to)!==ownedPreserved[rel])){delete ownedPreserved[rel];keptMac++;return;}
      if(hash(from)===hash(to)){const stat=fs.statSync(from);fs.chmodSync(to,stat.mode&0o777);fs.utimesSync(to,stat.atime,stat.mtime);if(keep)ownedPreserved[rel]=hash(to);return;}
      const before=contained(backup,rel);fs.mkdirSync(path.dirname(before),{recursive:true});if(!fs.existsSync(before))fs.copyFileSync(to,before);
    }
    fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to,fs.constants.COPYFILE_FICLONE);fs.chmodSync(to,fs.statSync(from).mode&0o777);
    const stat=fs.statSync(from);fs.utimesSync(to,stat.atime,stat.mtime);
    if(keep)ownedPreserved[rel]=hash(to);
    if(code)copiedCode++;else copiedState++;
  };
  for(const rel of runtime){if(rel.startsWith('macq/')||rel.startsWith('jobs-out/'))throw Error('runtime payload may not overwrite Mac lane data');copy(port,rel,{code:true});}
  if(codeOnly)return {copiedCode,copiedState,keptMac,removedState,codeOnly};
  const manifest=JSON.parse(fs.readFileSync(path.join(stage,'.mig-manifest.json')));
  const managed=[];
  const holdsFile=path.join(work,'.migration/MIG2/holds.json');
  const holds=new Set(fs.existsSync(holdsFile)?JSON.parse(fs.readFileSync(holdsFile)):[]);
  for(const file of manifest.files){
    const rel=file.path;
    if(rel.endsWith('/PAUSE'))holds.delete(rel);
    if(runtimeSet.has(rel)||/\.(?:mjs|cjs|js|sh|ps1)$/.test(rel)&&/^(?:phaseD|advreview|mac-kit)\//.test(rel))continue;
    if(rel==='phaseD/lanes_capacity.json'||rel==='mac-kit/macq.config.json')continue;
    copy(stage,rel,{keep:preserve(rel)});if(!preserve(rel))managed.push(rel);
  }
  // On final quiescent handoff only, remove vanished entries owned by MIG2.
  if(final){const keep=new Set(managed);for(const rel of previous.files){if(keep.has(rel)||preserve(rel)||runtimeSet.has(rel))continue;const target=contained(work,rel);if(fs.existsSync(target)){fs.unlinkSync(target);removedState++;}}}
  fs.mkdirSync(path.dirname(state),{recursive:true});fs.writeFileSync(state,JSON.stringify({files:final?managed:[...new Set([...previous.files,...managed])],ownedPreserved,at:new Date().toISOString()},null,2));
  // Hold flags affect only the Mac copy. No consumer is started by this script.
  for(const q of ['phaseD/jobs/queue','phaseD/box/queue','phaseD/box/queue2','phaseD/box/queue-vps','phaseD/box/queue-vps2']){
    const dir=contained(work,q);fs.mkdirSync(dir,{recursive:true});if(!fs.existsSync(path.join(dir,'PAUSE'))){fs.writeFileSync(path.join(dir,'PAUSE'),'MIG2 preparation\n',{flag:'wx'});holds.add(q+'/PAUSE');}
  }
  fs.writeFileSync(holdsFile,JSON.stringify([...holds]));
  return {copiedCode,copiedState,keptMac,removedState,final};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const opts={final:process.argv.includes('--final'),codeOnly:process.argv.includes('--code-only')};for(const key of ['work','port','stage']){const i=process.argv.indexOf(`--${key}`);if(i>=0)opts[key]=process.argv[i+1];}
 console.log('MIG_INSTALL '+JSON.stringify(install(opts)));
}
