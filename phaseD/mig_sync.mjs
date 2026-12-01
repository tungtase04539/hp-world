import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {quote,sshArgs,remote} from './mig_common.mjs';

const OMIT_DIR=/^(?:node_modules|\.git|\.ssh|\.codex.*|\.claude.*|\.anthropic|\.aws|\.azure|\.config|archive.*|archived.*|superseded|orphan.*|wt|noibo|_mirror\.git|base(?:-.*)?|[^/]*\.lock|.*-basetar|.*-base)$/i;
const OMIT_FILE=/(?:\.bundle|\.tar(?:\..+)?|\.tgz|\.zip|\.7z|\.gz|\.xz|\.zst|\.bak(?:[-.].*)?|\.tmp|\.pid(?:\.json)?)$|^(?:\.env(?:\..*)?|\.npmrc|\.netrc|\.pypirc|\.yarnrc(?:\.yml)?|auth\.json|credentials.*|id_(?:rsa|ed25519).*|.*\.(?:pem|key|p12|pfx)|.*token.*|console_key|.*secret.*)$/i;
const SECRET=/(?:-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bAKIA[A-Z0-9]{16}\b|\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.|\bBearer[ \t]+[A-Za-z0-9_.-]{24,}|\b(?:(?:[A-Z][A-Z0-9]*_)*(?:access_token|refresh_token|api_key|oauth_token|auth_token)|apiKey|_authToken|npm_token|authorization)\b["']?\s*[:=]\s*["']?[A-Za-z0-9_./+-]{24,})/i;
const SCOPES=['phaseD','phaseD/jobs','phaseD/box','phaseD/vps','phaseD/logs','phaseD/review','phaseD/approach','phaseD/approaches','phaseD/jobs/draft','phaseD/jobs/staged','phaseD/jobs/phaseE','phaseD/jobs/unblock','phaseD/jobs/queue','phaseE','advreview','box-attach','claude-api/tasks','design','gfx/design','mac-kit/state','jobs-out','ci','box/BOXFIX_HOLD','astra-cmp/pin.mjs'];

export function excluded(rel, directory=false) {
  const parts=rel.replaceAll('\\','/').split('/');
  return parts.some(p=>OMIT_DIR.test(p)) || (!directory&&OMIT_FILE.test(parts.at(-1))) || /(?:^|\/)(?:auth|credentials|credential-evidence|keys)(?:\/|\.)/i.test(rel);
}
export function hasSecret(buffer) {
  if(SECRET.test(buffer.toString('utf8')))return true;
  const sample=buffer.subarray(0,128),zeros=[...sample].filter(b=>b===0).length;
  if(buffer[0]===0xff&&buffer[1]===0xfe||zeros>sample.length/4)return SECRET.test(buffer.toString('utf16le'));
  if(buffer[0]===0xfe&&buffer[1]===0xff){const copy=Buffer.from(buffer.subarray(2));if(copy.length%2)copy.subarray(0,copy.length-1).swap16();else copy.swap16();return SECRET.test(copy.toString('utf16le'));}
  return false;
}
export function collect(source,{recentDays=7,maxBytes=256*1024*1024,now=Date.now()}={}) {
  if(!fs.existsSync(source)||!fs.statSync(source).isDirectory()||path.dirname(path.resolve(source))===path.resolve(source))throw Error('source must be an existing workspace directory');
  const files=new Map(),skipped={excluded:0,symlink:0,large:0,depth:0,old:0};
  const visit=(rel,level,root)=>{
    const full=path.join(source,rel);let stat;
    try {stat=fs.lstatSync(full);}catch(e){if(e.code==='ENOENT')return;throw e;}
    if(excluded(rel,stat.isDirectory())){skipped.excluded++;return;}
    if(stat.isSymbolicLink()){skipped.symlink++;return;}
    if(stat.isDirectory()){
      // Directory scopes are explicit. No traversal of application worktrees.
      if(fs.existsSync(path.join(full,'.git'))){skipped.excluded++;return;}
      if(level>=4){skipped.depth++;return;}
      for(const item of fs.readdirSync(full,{withFileTypes:true})){
        if(['phaseD','ci'].includes(root)&&item.isDirectory())continue;
        if(root==='phaseD/jobs'&&item.isDirectory())continue;
        visit(`${rel}/${item.name}`,level+1,root);
      }
    }else if(stat.isFile()){
      if(stat.size>maxBytes){if(/^(?:phaseD|advreview)\//.test(rel))throw Error('essential state file exceeds copy size limit');skipped.large++;return;}
      if(rel.startsWith('jobs-out/')&&stat.mtimeMs<now-recentDays*86400000){skipped.old++;return;}
      // phaseD root is runtime state, specs, scripts and offsets, not old media.
      if(root==='phaseD'&&!/\.(?:md|mjs|js|sh|ps1|json|jsonl|log|out|err|txt|n|seen|off|enabled|done|go|state)$|\/\.[^/]+$/.test(rel)){skipped.excluded++;return;}
      files.set(rel,{path:rel,size:stat.size,mtimeMs:stat.mtimeMs,mode:stat.mode&0o777});
    }
  };
  for(const scope of SCOPES)visit(scope,0,scope);
  const api=path.join(source,'claude-api');
  if(fs.existsSync(api))for(const name of fs.readdirSync(api))if(/^spend[^/]*\.jsonl$/.test(name))visit(`claude-api/${name}`,0,'claude-api');
  return {files:[...files.values()].sort((a,b)=>a.path.localeCompare(b.path)),skipped};
}
export function delta(files, previous) {
  const old=new Map((previous.files??[]).map(f=>[f.path,f]));
  return files.filter(f=>{const p=old.get(f.path);return !p||p.size!==f.size||p.mtimeMs!==f.mtimeMs;});
}
export function commitManifest(root){
  const next=JSON.parse(fs.readFileSync(path.join(root,'.mig-manifest.next.json')));
  const old=fs.existsSync(path.join(root,'.mig-manifest.json'))?JSON.parse(fs.readFileSync(path.join(root,'.mig-manifest.json'))):{files:[]};
  const safe=relative=>{
    if(path.isAbsolute(relative)||relative.split(/[\\/]/).includes('..'))throw Error('unsafe manifest');
    const full=path.resolve(root,relative);if(!full.startsWith(path.resolve(root)+path.sep))throw Error('unsafe manifest');
    let current=root;if(fs.lstatSync(root,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('symlink manifest root');for(const part of relative.split(/[\\/]/)){current=path.join(current,part);if(fs.lstatSync(current,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('symlink in manifest path');}
    return full;
  };
  for(const f of [...old.files,...next.files])safe(f.path);
  const keep=new Set(next.files.map(f=>f.path));let deleted=0;
  for(const f of old.files){if(keep.has(f.path))continue;const p=safe(f.path);if(fs.existsSync(p)){fs.unlinkSync(p);deleted++;}}
  fs.renameSync(path.join(root,'.mig-manifest.next.json'),path.join(root,'.mig-manifest.json'));
  return {deleted};
}
export async function sync({source,host='hp-mac',destination,evidence,plan=false,recentDays=7}={}) {
  source=path.resolve(source??'C:/Users/Admin/hp-world-work');
  if(!['phaseD/deps.json','phaseD/final_gate.log','phaseD/jobs/queue'].every(rel=>fs.existsSync(path.join(source,rel))))throw Error('source lacks required phaseD checkpoint inputs');
  const started=Date.now(),inventory=collect(source,{recentDays});
  if(plan)return {mode:'plan',files:inventory.files.length,bytes:inventory.files.reduce((n,f)=>n+f.size,0),skipped:inventory.skipped};
  const homedir=(await remote(host,'printf "%s" "$HOME"\n')).trim();
  destination=path.posix.resolve(destination??`${homedir}/hp-world-work/.migration/MIG2/laptop`);
  // This destination is private preparation state, never the active runtime.
  if(!destination.startsWith(`${homedir}/hp-world-work/.migration/`)||/[\r\n]/.test(destination))throw new Error('destination must be under Mac hp-world-work/.migration/');
  const owner=crypto.randomUUID();
  const acquire=`import fs from 'node:fs';import path from 'node:path';const root=${JSON.stringify(destination)};let p='/';for(const part of root.split('/').filter(Boolean)){p=path.join(p,part);if(fs.lstatSync(p,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('symlink in staging path');}fs.mkdirSync(root,{recursive:true,mode:0o700});fs.chmodSync(root,0o700);fs.mkdirSync(path.join(root,'.mig-sync.lockdir'),{mode:0o700});fs.writeFileSync(path.join(root,'.mig-sync.lockdir/owner'),${JSON.stringify(owner)});`;
  await remote(host,`umask 077\nnode --input-type=module <<'MIG2_LOCK'\n${acquire}\nMIG2_LOCK\n`);
  try{
  const manifestPath=`${destination}/.mig-manifest.json`;
  const previous=JSON.parse((await remote(host,`if test -f ${quote(manifestPath)}; then cat ${quote(manifestPath)}; else printf '{"files":[]}'; fi\n`)).trim());
  const changed=delta(inventory.files,previous),changedSet=new Set(changed.map(f=>f.path)),verifyAll=previous.policyVersion!==4;
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'MIG2-sync-'));
  let secretFiles=0,raced=0;
  const accepted=[];
  try{
    // Snapshot changed files before archiving. Never stream an unscanned live log.
    for(const f of inventory.files){
      if(!changedSet.has(f.path)&&!verifyAll){accepted.push(f);continue;}
      let data;
      try{data=fs.readFileSync(path.join(source,f.path));}catch(e){if(e.code==='ENOENT'){raced++;continue;}throw e;}
      if(hasSecret(data)){if(/^phaseD\/(?:final_gate\.log|deps\.json|waker\.seen|jobs\/queue\/|box\/queue[^/]*\/)|^advreview\/(?:state\/|args\/|twins\.json)/.test(f.path))throw Error('essential state contains credential-like material; synchronization refused');secretFiles++;continue;}
      if(!changedSet.has(f.path)){accepted.push(f);continue;}
      const dest=path.join(temp,'payload',f.path);
      fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data,{mode:f.mode});
      fs.utimesSync(dest,new Date(f.mtimeMs),new Date(f.mtimeMs));
      accepted.push({...f,size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')});
    }
    const sent=accepted.filter(f=>changedSet.has(f.path));
    const manifest={version:1,policyVersion:4,created:new Date().toISOString(),source,files:accepted};
    fs.mkdirSync(path.join(temp,'payload'),{recursive:true});
    fs.writeFileSync(path.join(temp,'payload','.mig-manifest.next.json'),JSON.stringify(manifest));
    const list=path.join(temp,'files.list');fs.writeFileSync(list,Buffer.from([...sent.map(f=>f.path),'.mig-manifest.next.json'].join('\0')+'\0'));
    await remote(host,`set -eu\numask 077\nmkdir -p ${quote(destination)}\n`);
    const tar=process.platform==='win32'?'C:/Program Files/Git/usr/bin/tar.exe':'tar';
    // tar -> SSH, no archive or auth material retained on the laptop.
    await new Promise((resolve,reject)=>{
      const t=spawn(tar,['--force-local','--null','--no-recursion','-C',path.join(temp,'payload'),'-T',list,'-czf','-'],{stdio:['ignore','pipe','pipe']});
      const s=spawn('ssh',[...sshArgs(host),`export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; umask 077; exec timeout 900 gtar -xzpf - --no-same-owner -C ${quote(destination)}`],{stdio:['pipe','ignore','pipe']});
      let errors='',tc,sc,timed=false;
      const timer=setTimeout(()=>{timed=true;t.kill();s.kill();},920000);
      t.stderr.on('data',b=>{errors+=b;});s.stderr.on('data',b=>{errors+=b;});s.stdin.on('error',()=>{});
      t.stdout.pipe(s.stdin);
      const done=()=>{if(tc===undefined||sc===undefined)return;clearTimeout(timer);if(tc!==0||sc!==0||timed)reject(new Error(`tar/ssh failed ${tc}/${sc}: ${errors.slice(-1000)}`));else resolve();};
      for(const p of [t,s])p.on('error',e=>{clearTimeout(timer);t.kill();s.kill();reject(e);});
      t.on('close',c=>{tc=c;done();});s.on('close',c=>{sc=c;done();});
    });
    const apply=`import fs from 'node:fs';import path from 'node:path';\n${commitManifest.toString()}\nconsole.log(JSON.stringify(commitManifest(${JSON.stringify(destination)})));`;
    const removal=JSON.parse(await remote(host,`node --input-type=module <<'MIG2_NODE'\n${apply}\nMIG2_NODE\n`));
    const result={mode:'sync',destination,files:accepted.length,totalBytes:accepted.reduce((n,f)=>n+f.size,0),transferredFiles:sent.length,transferredBytes:sent.reduce((n,f)=>n+f.size,0),deleted:removal.deleted,secretFiles,raced,skipped:inventory.skipped,ms:Date.now()-started};
    if(evidence){fs.mkdirSync(path.dirname(path.resolve(evidence)),{recursive:true});fs.writeFileSync(evidence,JSON.stringify(result,null,2)+'\n');}
    return result;
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
  }finally{
    await remote(host,`node --input-type=module <<'MIG2_UNLOCK'\nimport fs from 'node:fs';const p=${JSON.stringify(destination+'/.mig-sync.lockdir')};if(fs.existsSync(p+'/owner')&&fs.readFileSync(p+'/owner','utf8')===${JSON.stringify(owner)}){fs.unlinkSync(p+'/owner');fs.rmdirSync(p);}\nMIG2_UNLOCK\n`).catch(()=>{});
  }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),opts={};
  for(let i=0;i<args.length;i++){const a=args[i];if(a==='--plan')opts.plan=true;else if(['--source','--host','--destination','--evidence','--recent-days'].includes(a)){if(!args[i+1])throw Error(`missing ${a}`);opts[a==='--recent-days'?'recentDays':a.slice(2)]=args[++i];}else throw Error(`unknown option ${a}`);}
  sync(opts).then(r=>console.log('MIG_SYNC '+JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
