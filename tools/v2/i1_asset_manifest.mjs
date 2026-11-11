import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {compileRules} from '../build_pages.mjs';
import {parseAssetsSha,releaseGlbUrls,liteOf} from '../asset_urls.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const verifiedResults=new WeakMap();
const CAP=50;
const git=(repo,args)=>execFileSync('git',['-C',repo,...args],{
  timeout:60000,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe'],
  env:{...process.env,GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'',GIT_TERMINAL_PROMPT:'0'}
});
const inside=(dir,file)=>{const rel=path.relative(dir,file);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));};
const fail=(code,file)=>{throw Error(code+(file?':'+file:''));};
function safePath(file){
  return typeof file==='string'&&/^(?:assets|assets_lite)\/[\w/.-]+\.glb$/.test(file)&&
    !path.posix.isAbsolute(file)&&!path.win32.isAbsolute(file)&&
    file.split('/').every(p=>p&&p!=='.'&&p!=='..');
}
function checkPaths(files){
  const folded=new Set();
  for(const file of files){
    if(!safePath(file))fail('i1_manifest_path_invalid');
    const key=file.toLowerCase();
    if(folded.has(key))fail('i1_manifest_case_collision',file);
    folded.add(key);
  }
}
const sameNode=(a,b)=>a.dev===b.dev&&a.ino===b.ino;
function components(root,file){
  const result=[];let current=root;
  const parts=file.split('/');
  for(let i=0;i<parts.length;i++){
    current=path.join(current,parts[i]);
    const stat=fs.lstatSync(current,{bigint:true});
    if(stat.isSymbolicLink())fail('i1_manifest_symlink',file);
    if(i<parts.length-1?!stat.isDirectory():!stat.isFile())fail('i1_manifest_nonregular',file);
    result.push({file:current,stat});
  }
  if(!inside(root,fs.realpathSync(current)))fail('i1_manifest_outside_asset_root',file);
  return result;
}
function unchangedComponents(before,after,file){
  if(before.length!==after.length||before.some((row,i)=>!sameNode(row.stat,after[i].stat)))fail('i1_manifest_asset_changed',file);
}

// Only the fixed GLB/chunk headers are retained. Chunk payloads are opaque:
// JSON semantics and optional BIN semantics belong to other validators.
function glbValidator(size,file){
  const header=Buffer.alloc(12),chunk=Buffer.alloc(8);
  let headerBytes=0,chunkBytes=0,pending=0,offset=0,chunks=0;
  return {
    push(bytes){
      let at=0;
      while(at<bytes.length){
        if(headerBytes<12){
          const n=Math.min(12-headerBytes,bytes.length-at);
          bytes.copy(header,headerBytes,at,at+n);headerBytes+=n;at+=n;offset+=n;
          if(headerBytes===12&&(header.readUInt32LE(0)!==0x46546c67||header.readUInt32LE(4)!==2||header.readUInt32LE(8)!==size))fail('i1_manifest_glb_header_invalid',file);
        }else if(pending){
          const n=Math.min(pending,bytes.length-at);pending-=n;at+=n;offset+=n;
        }else{
          const n=Math.min(8-chunkBytes,bytes.length-at);
          bytes.copy(chunk,chunkBytes,at,at+n);chunkBytes+=n;at+=n;offset+=n;
          if(chunkBytes===8){
            const length=chunk.readUInt32LE(0),type=chunk.readUInt32LE(4);
            if(length%4||offset+length>size||(!chunks&&type!==0x4e4f534a))fail('i1_manifest_glb_chunk_invalid',file);
            chunks++;pending=length;chunkBytes=0;
          }
        }
      }
    },
    finish(){if(headerBytes!==12||!chunks||pending||chunkBytes||offset!==size||size%4)fail('i1_manifest_glb_truncated',file);}
  };
}
function readAsset(root,file,entry,format,limit){
  if(!entry)fail('i1_manifest_pinned_file_missing',file);
  if(entry.type!=='blob'||!['100644','100755'].includes(entry.mode))fail('i1_manifest_pinned_nonregular',file);
  if(!Number.isSafeInteger(entry.bytes)||entry.bytes<0)fail('i1_manifest_size_invalid',file);
  if(entry.bytes>limit)fail('i1_manifest_asset_oversize',file);
  const before=components(root,file),last=before.at(-1),stat=last.stat;
  if(stat.size>BigInt(Number.MAX_SAFE_INTEGER))fail('i1_manifest_size_invalid',file);
  if(stat.size!==BigInt(entry.bytes))fail('i1_manifest_size_mismatch',file);
  const fd=fs.openSync(last.file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0));
  try{
    const opened=fs.fstatSync(fd,{bigint:true});
    if(!opened.isFile()||!sameNode(opened,stat)||opened.size!==stat.size)fail('i1_manifest_asset_changed',file);
    unchangedComponents(before,components(root,file),file);
    const oid=createHash(format).update(Buffer.from('blob '+entry.bytes+'\0'));
    const sha=createHash('sha256'),validator=glbValidator(entry.bytes,file),buffer=Buffer.alloc(64*1024);
    let count=0;
    while(count<entry.bytes){
      const n=fs.readSync(fd,buffer,0,Math.min(buffer.length,entry.bytes-count),null);
      if(!n)fail('i1_manifest_asset_changed',file);
      const bytes=buffer.subarray(0,n);oid.update(bytes);sha.update(bytes);validator.push(bytes);count+=n;
    }
    if(fs.readSync(fd,buffer,0,1,null))fail('i1_manifest_asset_changed',file);
    const after=fs.fstatSync(fd,{bigint:true});
    if(!sameNode(opened,after)||after.size!==opened.size||after.mtimeNs!==opened.mtimeNs||after.ctimeNs!==opened.ctimeNs)fail('i1_manifest_asset_changed',file);
    unchangedComponents(before,components(root,file),file);
    validator.finish();
    if(oid.digest('hex')!==entry.oid)fail('i1_manifest_oid_mismatch',file);
    return {path:file,bytes:count,sha256:sha.digest('hex')};
  }finally{fs.closeSync(fd);}
}

/** Read-only producer. Git supplies metadata, never a substitute payload. */
export function createI1AssetManifest({repo,commit='HEAD',assetRoot,quality}={}){
  const inventory={totalFiles:0,totalBytes:0,verifiedFiles:0,verifiedBytes:0,failedFiles:0,paths:[],errors:[],truncated:false};
  const recordError=error=>{if(inventory.errors.length<CAP)inventory.errors.push(error);else inventory.truncated=true;};
  try{
    if(typeof repo!=='string'||!repo||typeof commit!=='string'||!commit||typeof assetRoot!=='string'||!assetRoot||!['lite','full'].includes(quality))fail('i1_manifest_arguments_invalid');
    repo=path.resolve(repo);
    let code;
    try{code=git(repo,['rev-parse','--verify','--end-of-options',commit+'^{commit}']).toString().trim();}
    catch{fail('i1_manifest_commit_unavailable');}
    const read=p=>git(repo,['show',code+':'+p]).toString('utf8');
    const pin=parseAssetsSha(read('js/assets.js'));
    const format=git(repo,['rev-parse','--show-object-format']).toString().trim();
    if(!['sha1','sha256'].includes(format))fail('i1_manifest_object_format_unsupported');
    if(typeof pin!=='string'||!new RegExp('^[a-f0-9]{'+(format==='sha1'?40:64)+'}$').test(pin))fail('i1_manifest_pin_invalid');
    try{git(repo,['rev-parse','--verify','--end-of-options',pin+'^{commit}']);}
    catch{fail('i1_manifest_pin_unavailable');}
    const expected=[...new Set(releaseGlbUrls(read).flatMap(u=>quality==='lite'?[liteOf(u)]:[u,liteOf(u)]))].sort();
    checkPaths(expected);inventory.totalFiles=expected.length;
    const limit=compileRules(JSON.parse(read('tools/pages_manifest.json'))).limits.maxFileBytes;
    if(!Number.isSafeInteger(limit)||limit<0)fail('i1_manifest_limit_invalid');
    const wanted=new Set(expected),tree=new Map();
    for(const row of git(repo,['ls-tree','-r','-l','-z','--full-tree',pin]).toString('utf8').split('\0')){
      if(!row)continue;
      const tab=row.indexOf('\t'),file=row.slice(tab+1);
      if(!wanted.has(file))continue;
      const match=row.slice(0,tab).match(/^(\d{6}) (\w+) ([a-f0-9]+)\s+(\d+|-)$/);
      if(!match)fail('i1_manifest_tree_invalid',file);
      tree.set(file,{mode:match[1],type:match[2],oid:match[3],bytes:match[4]==='-'?NaN:Number(match[4])});
    }
    const local=fs.realpathSync(assetRoot);
    if(!fs.lstatSync(local).isDirectory())fail('i1_manifest_asset_root_invalid');
    const rows=[];
    for(const file of expected){
      const entry=tree.get(file);
      if(Number.isSafeInteger(entry?.bytes)){
        inventory.totalBytes+=entry.bytes;
        if(!Number.isSafeInteger(inventory.totalBytes))fail('i1_manifest_size_invalid');
      }
      let diagnostic;
      try{
        const row=readAsset(local,file,entry,format,limit);rows.push(row);
        inventory.verifiedFiles++;inventory.verifiedBytes+=row.bytes;
        diagnostic={path:file,bytes:row.bytes,ok:true};
      }catch(error){
        const message=error.message.startsWith('i1_manifest_')?error.message:
          (error.code==='ENOENT'?'i1_manifest_asset_missing:':'i1_manifest_asset_io:')+file;
        inventory.failedFiles++;recordError(message);diagnostic={path:file,ok:false,error:message};
      }
      if(inventory.paths.length<CAP)inventory.paths.push(diagnostic);else inventory.truncated=true;
    }
    if(inventory.failedFiles)return {ok:false,manifestBytes:null,manifestSha256:null,inventory};
    const manifest={version:1,assetsSha:pin,quality,files:rows};
    const manifestBytes=Buffer.from(JSON.stringify(manifest,null,2)+'\n','utf8'),manifestSha256=hash(manifestBytes);
    const result={ok:true,manifestBytes,manifestSha256,inventory};
    verifiedResults.set(result,{manifestSha256,manifest});
    return result;
  }catch(error){
    recordError(error.message.startsWith('i1_manifest_')?error.message:'i1_manifest_input_invalid');
    return {ok:false,manifestBytes:null,manifestSha256:null,inventory};
  }
}

function outputParents(parent){
  const missing=[];let current=parent;
  while(true){
    try{
      const stat=fs.lstatSync(current,{bigint:true});
      if(stat.isSymbolicLink()||!stat.isDirectory())fail('i1_manifest_output_parent_invalid');
    }catch(error){if(error.code==='ENOENT')missing.push(current);else throw error;}
    const next=path.dirname(current);if(next===current)break;current=next;
  }
  return missing.reverse();
}
function removeStage(dir,stat,files){
  if(!dir||!stat)return;
  try{
    if(!sameNode(fs.lstatSync(dir,{bigint:true}),stat))return;
    for(const row of files){
      const file=path.join(dir,row.name);
      try{if(sameNode(fs.lstatSync(file,{bigint:true}),row.stat))fs.unlinkSync(file);}catch(error){if(error.code!=='ENOENT')throw error;}
    }
    try{fs.rmdirSync(dir);}catch(error){if(!['ENOENT','ENOTEMPTY'].includes(error.code))throw error;}
  }
  catch(error){if(error.code!=='ENOENT')throw error;}
}

/** The injected evidence guard is mandatory; no import of the build module. */
export function writeI1AssetManifest(result,{out,assertOut}={}){
  if(typeof assertOut!=='function')fail('i1_manifest_output_guard_required');
  const verified=result&&verifiedResults.get(result);
  if(!verified||result.ok!==true||!Buffer.isBuffer(result.manifestBytes)||
    result.manifestSha256!==verified.manifestSha256||hash(result.manifestBytes)!==verified.manifestSha256)fail('i1_manifest_result_invalid');
  const manifestBytes=Buffer.from(result.manifestBytes);
  if(typeof out!=='string'||!path.isAbsolute(out))fail('i1_manifest_absolute_output_required');
  out=path.resolve(out);assertOut(out);
  const parent=path.dirname(out),missing=outputParents(parent);
  const summary={manifestOnly:true,assetsSha:verified.manifest.assetsSha,quality:verified.manifest.quality,
    files:verified.manifest.files.length,manifestFile:path.join(out,'manifest.json'),manifestSha256File:path.join(out,'manifest.sha256'),
    manifestSha256:verified.manifestSha256,storageIdentity:'pinned-object-verified'};
  let stage,stageStat,reservationStat;
  const created=[],ownedFiles=[];
  try{
    for(const dir of missing){fs.mkdirSync(dir,{mode:0o700});created.push({file:dir,stat:fs.lstatSync(dir,{bigint:true})});}
    outputParents(parent);
    const parentStat=fs.lstatSync(parent,{bigint:true});
    stage=fs.mkdtempSync(path.join(parent,'.i1-manifest-'));stageStat=fs.lstatSync(stage,{bigint:true});
    for(const [name,bytes]of [['manifest.json',manifestBytes],['manifest.sha256',verified.manifestSha256+'\n']]){
      const fd=fs.openSync(path.join(stage,name),'wx',0o600);
      try{ownedFiles.push({name,stat:fs.fstatSync(fd,{bigint:true})});fs.writeFileSync(fd,bytes);}finally{fs.closeSync(fd);}
    }
    // Revalidate after staging, then reserve the destination exclusively.
    // Rename publishes both files together over only our own empty reservation.
    assertOut(out);outputParents(parent);
    if(!sameNode(parentStat,fs.lstatSync(parent,{bigint:true})))fail('i1_manifest_output_parent_changed');
    if(!sameNode(stageStat,fs.lstatSync(stage,{bigint:true})))fail('i1_manifest_output_changed');
    // Windows directory rename itself refuses an existing destination. POSIX
    // replaces an empty directory, so reserve and check our own directory there.
    if(process.platform!=='win32'){
      fs.mkdirSync(out,{mode:0o700});reservationStat=fs.lstatSync(out,{bigint:true});
      if(!sameNode(reservationStat,fs.lstatSync(out,{bigint:true}))||fs.readdirSync(out).length)fail('i1_manifest_output_changed');
    }
    fs.renameSync(stage,out);
    return summary;
  }catch(error){
    removeStage(stage,stageStat,ownedFiles);
    if(reservationStat){
      try{if(sameNode(fs.lstatSync(out,{bigint:true}),reservationStat))fs.rmdirSync(out);}catch(e){if(!['ENOENT','ENOTEMPTY'].includes(e.code))throw e;}
    }
    for(const row of created.reverse()){
      try{if(sameNode(fs.lstatSync(row.file,{bigint:true}),row.stat))fs.rmdirSync(row.file);}catch(e){if(!['ENOENT','ENOTEMPTY'].includes(e.code))throw e;}
    }
    throw error;
  }
}

export function parseI1AssetManifestArgs(args,{repo,commit='HEAD'}={}){
  const boolean=new Set(['--manifest-only','--json']),values=new Set(['--repo','--commit','--asset-root','--quality','--out']),seen=new Map();
  for(let i=0;i<args.length;i++){
    const key=args[i];
    if(!boolean.has(key)&&!values.has(key))fail('i1_manifest_argument_unknown');
    if(seen.has(key))fail('i1_manifest_argument_duplicate');
    if(boolean.has(key))seen.set(key,true);
    else{
      const value=args[++i];
      if(typeof value!=='string'||!value||value.startsWith('--'))fail('i1_manifest_argument_value_required');
      seen.set(key,value);
    }
  }
  if(!seen.get('--manifest-only')||['--asset-root','--quality','--out'].some(key=>!seen.has(key)))fail('i1_manifest_argument_required');
  if(!['lite','full'].includes(seen.get('--quality')))fail('i1_manifest_quality_invalid');
  return {repo:path.resolve(seen.get('--repo')??repo),commit:seen.get('--commit')??commit,
    assetRoot:path.resolve(seen.get('--asset-root')),quality:seen.get('--quality'),out:seen.get('--out'),json:seen.has('--json')};
}
