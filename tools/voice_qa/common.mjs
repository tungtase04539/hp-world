import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import thresholds from './thresholds.json' with {type:'json'};
export { thresholds };
export const INVARIANTS=Object.freeze({randomCount:100,maxRetakes:2,maxSttTasks:3,maxAllTasks:8,sampleRate:48000,requiredCodecs:['ogg','mp3'],wilsonZ:1.959963984540054});
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export const canonical=value=>JSON.stringify(sort(value));
function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;}
export const equal=(a,b)=>canonical(a)===canonical(b);
export const jsonBytes=v=>Buffer.from(JSON.stringify(v,null,2)+'\n');
export const readJson=async p=>JSON.parse(await fs.readFile(p,'utf8'));
export async function fileHash(p){const h=createHash('sha256');for await(const chunk of createReadStream(p))h.update(chunk);return h.digest('hex');}
export const exists=async p=>fs.lstat(p).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;});
export const thresholdHash=()=>sha256(canonical(thresholds));
export function relativePath(p){return typeof p==='string'&&p.length>0&&!p.includes('\0')&&!p.includes('\\')&&!path.posix.isAbsolute(p)&&!path.win32.isAbsolute(p)&&!/^\w:/.test(p)&&p.split('/').every(x=>x&&x!=='.'&&x!=='..');}
export async function contained(root,rel,{output=false}={}){
  if(!relativePath(rel))throw Error(`Unsafe relative path: ${rel}`);
  const base=await fs.realpath(root);let at=base;
  if(base!==path.resolve(root))throw Error('Root symlink or noncanonical alias refused');
  for(const part of rel.split('/')){
    at=path.join(at,part);if(Buffer.byteLength(part)>255)throw Error('Filesystem component too long');
    try{const s=await fs.lstat(at);if(s.isSymbolicLink())throw Error(`Symlink refused: ${rel}`);}catch(e){if(e.code!=='ENOENT'||!output)throw e;}
  }
  if(at!==base&&!at.startsWith(base+path.sep))throw Error('Containment failed');
  // Windows path support is checked on the actual host, without silently renaming IDs.
  if(process.platform==='win32'&&at.length>=260)throw Error(`Filesystem path too long: ${rel}`);
  return at;
}
export async function checkedFile(root,rel,hash){const p=await contained(root,rel);if(!/^[a-f0-9]{64}$/.test(hash||'')||await fileHash(p)!==hash)throw Error(`Hash mismatch: ${rel}`);return p;}
export function outputPartition(rel){return relativePath(rel)&&(/^(qa|listen)\//.test(rel)||/^retakes\/h2_[0-9a-f]+\/take[23]\//.test(rel));}
export async function writeNew(root,rel,bytes){if(!outputPartition(rel))throw Error(`Protected output: ${rel}`);const p=await contained(root,rel,{output:true});await fs.mkdir(path.dirname(p),{recursive:true});await contained(root,rel,{output:true});const h=await fs.open(p,'wx');try{await h.writeFile(bytes);await h.sync();}finally{await h.close();}return {path:rel,sha256:sha256(bytes)};}
export async function writeEvidence(dir,rel,value){if(!relativePath(rel))throw Error('Invalid evidence path');await fs.mkdir(dir,{recursive:true});const p=await contained(dir,rel,{output:true});await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,typeof value==='string'||Buffer.isBuffer(value)?value:jsonBytes(value));return p;}
export function checkDeadline(deadline,{reserve=true,now=Date.now()}={}){const cutoff=deadline-(reserve?thresholds.runtime.reserveMinutes*60000:0);if(!Number.isFinite(deadline)||now>=cutoff)throw Error('PARTIAL: deadline reserve');return cutoff-now;}
export async function subprocess(command,args,{timeoutMs,env,cwd,input,maxBytes=64*1024*1024}={}){
  if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw Error('Subprocess requires timeout');
  return new Promise((resolve,reject)=>{const child=spawn(command,args,{shell:false,env:env||process.env,cwd,stdio:['pipe','pipe','pipe'],detached:process.platform!=='win32'});let out=[],err=[],size=0,timed=false,failed;
    const kill=()=>{if(!child.pid)return;if(process.platform==='win32'){const killer=spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{shell:false,stdio:'ignore'});killer.on('error',()=>child.kill('SIGKILL'));}else{try{process.kill(-child.pid,'SIGKILL');}catch{child.kill('SIGKILL');}}};const timer=setTimeout(()=>{timed=true;kill();},timeoutMs);
    child.on('error',e=>{failed=e;});child.stdout.on('data',b=>{size+=b.length;if(size>maxBytes){failed=Error('Subprocess output limit');kill();}else out.push(b);});child.stderr.on('data',b=>{if(err.reduce((n,x)=>n+x.length,0)<1048576)err.push(b);});
    child.on('close',code=>{clearTimeout(timer);if(timed||failed||code!==0)reject(failed||Error(timed?'Subprocess timeout':`Subprocess exit ${code}: ${Buffer.concat(err).toString().slice(-1000)}`));else resolve({stdout:Buffer.concat(out),stderr:Buffer.concat(err).toString(),code,pid:child.pid});});
    child.stdin.on('error',()=>{});child.stdin.end(input);
  });
}
export async function mutex(root,fn,{deadline=Date.now()+30000,events=()=>{}}={}){
  const dir=await contained(root,'qa/generation.lock',{output:true});await fs.mkdir(path.dirname(dir),{recursive:true});const token=randomUUID();
  for(;;){checkDeadline(deadline,{reserve:false});try{await fs.mkdir(dir);await fs.writeFile(path.join(dir,'owner.json'),jsonBytes({pid:process.pid,token,utc:new Date().toISOString()}),{flag:'wx'});break;}catch(e){if(e.code!=='EEXIST')throw e;const owner=await readJson(path.join(dir,'owner.json')).catch(()=>null);if(owner){let dead=false;try{process.kill(owner.pid,0);}catch(x){dead=x.code==='ESRCH';}if(dead){const recovery=dir+'.recovery';let guard=false;try{await fs.mkdir(recovery);guard=true;const current=await readJson(path.join(dir,'owner.json')).catch(()=>null);let stillDead=false;if(current?.token===owner.token&&current?.pid===owner.pid)try{process.kill(current.pid,0);}catch(x){stillDead=x.code==='ESRCH';}if(stillDead){const stale=dir+'.dead-'+token;await fs.rename(dir,stale);await fs.rm(stale,{recursive:true});events({type:'mutex-dead-recovered',owner});continue;}}catch(x){if(!['ENOENT','EEXIST'].includes(x.code))throw x;}finally{if(guard)await fs.rm(recovery,{recursive:true});}}}await new Promise(r=>setTimeout(r,thresholds.runtime.mutexPollMs));}}
  events({type:'mutex-acquired',token});try{return await fn();}finally{const owner=await readJson(path.join(dir,'owner.json')).catch(()=>null);if(owner?.token===token)await fs.rm(dir,{recursive:true});events({type:'mutex-released',token});}
}
export async function readJsonl(file,{onTorn=()=>{}}={}){
  if(!await exists(file))return [];const s=await fs.readFile(file,'utf8'),parts=s.split('\n'),rows=[];
  for(let i=0;i<parts.length;i++){if(i===parts.length-1&&!parts[i])break;try{rows.push(JSON.parse(parts[i]));}catch(e){if(i===parts.length-1&&!s.endsWith('\n')){onTorn({file,bytes:Buffer.byteLength(parts[i])});break;}throw Error(`Corrupt JSONL record ${i+1}: ${file}`);}}return rows;
}
export function journalAt(root,rel){
  if(!/^qa\/.+\.jsonl$/.test(rel))throw Error('Journal partition');
  // A torn record is never rewritten. Its exact bytes name the next append-only
  // segment, so a crash while recording recovery is itself recoverable.
  async function locate(){
    let current=rel;const rows=[],torn=[];
    for(;;){
      const p=await contained(root,current,{output:true});
      let damaged=null;
      rows.push(...await readJsonl(p,{onTorn:e=>{damaged=e;}}));
      if(!damaged)return {current,p,rows,torn};
      const hash=await fileHash(p),next=current.replace(/\.jsonl$/,'.after-'+hash+'.jsonl');
      torn.push({type:'torn-final-record',segment:current,bytes:damaged.bytes,sha256:hash});current=next;
    }
  }
  return {
    async read(){const found=await locate();return found.rows;},
    async append(row){
      const found=await locate();await fs.mkdir(path.dirname(found.p),{recursive:true});
      const known=new Set(found.rows.filter(r=>r.type==='torn-final-record').map(r=>r.sha256));
      const recovery=found.torn.filter(r=>!known.has(r.sha256));
      const h=await fs.open(found.p,'a');
      try{await h.writeFile([...recovery,row].map(r=>JSON.stringify(r)+'\n').join(''));await h.sync();}finally{await h.close();}
    }
  };
}
