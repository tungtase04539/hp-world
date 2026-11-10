import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,lstatSync,realpathSync,readdirSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve,relative,sep,posix} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

export const MODULES=['js/shared/kite_spots.js','js/hobby/kite_obst.js'];
export const GENERATOR='tools/gen_kite_spots.mjs';
const owned=new Set();
export function temporary(){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'nx38-')));owned.add(root);return root;
}
export function removeTemporary(root){
  const target=resolve(root);
  assert.ok(owned.has(target),'cleanup requires this exact mkdtemp root');
  assert.equal(lstatSync(target).isSymbolicLink(),false);
  assert.equal(realpathSync(target),target);
  // Never traverse links, including any link a failed child may have left behind.
  function check(dir){for(const name of readdirSync(dir)){
    const file=resolve(dir,name),rel=relative(target,file);
    assert.ok(rel&&!rel.startsWith('..'+sep)&&rel!=='..');
    const st=lstatSync(file);assert.equal(st.isSymbolicLink(),false,'cleanup refuses links');
    if(st.isDirectory())check(file);
  }}
  check(target);rmSync(target,{recursive:true});owned.delete(target);
}
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function snapshot(root,files){return Object.fromEntries(files.map(file=>{
  const p=join(root,file),st=statSync(p,{bigint:true});
  return [file,{sha256:sha(readFileSync(p)),mtimeNs:String(st.mtimeNs),bytes:Number(st.size)}];
}));}
export function observe(root,files){
  const before=snapshot(root,files),changes=[];let samples=0;
  const sample=()=>{samples++;try{assert.deepEqual(snapshot(root,files),before);}catch(e){changes.push(e.message);}};
  const timer=setInterval(sample,5);sample();
  return {before,changes,get samples(){return samples;},stop(){clearInterval(timer);sample();}};
}
export function assertIsolated(source,out,reader){
  assert.deepEqual({missing:MODULES.filter(f=>!existsSync(join(out,f))),sourceChanges:reader.changes,after:snapshot(source,MODULES)},
    {missing:[],sourceChanges:[],after:reader.before},'private output routing and source isolation');
}
export function outputHashes(root){
  const url=root instanceof URL?root:pathToFileURL(resolve(root)+sep);
  return MODULES.map(file=>sha(readFileSync(new URL(file,url),'utf8').replace(/\r\n/g,'\n')));
}
function dependencies(file,code){
  return [...code.matchAll(/^\s*(?:import\s+(?:[^'"\n]*?\s+from\s+)?|export\s+[^\n]*?\s+from\s+)['"](\.[^'"]+)['"]/gm),
    ...code.matchAll(/\bimport\s*\(\s*['"](\.[^'"]+)['"]/g)]
    .map(m=>posix.normalize(posix.join(posix.dirname(file),m[1])));
}
export function inputFiles(root){
  const seen=new Set(),pending=[GENERATOR];
  while(pending.length){const file=pending.pop();if(seen.has(file))continue;seen.add(file);
    pending.push(...dependencies(file,readFileSync(join(root,file),'utf8')));
  }
  seen.delete(GENERATOR);seen.add('tools/data/kite_spots_exclude.json');
  return [...seen].sort();
}
// Only the generator's tracked literal dependency closure, its survey JSON, and canonical modules.
// ref selects immutable blobs; no production generation ever runs in the caller's source tree.
export function sourceFixture(root,temp,{ref=null,extra=[]}={}){
  const dest=join(temp,'source');mkdirSync(dest);
  const read=file=>{
    if(!ref)return readFileSync(join(root,file));
    const r=spawnSync('git',['show',ref+':'+file],{cwd:root,timeout:15_000,maxBuffer:32*1024*1024});
    assert.equal(r.status,0,String(r.stderr));return r.stdout;
  };
  const seen=new Set(),pending=[GENERATOR,...MODULES,'tools/data/kite_spots_exclude.json',...extra];
  while(pending.length){const file=pending.pop();if(seen.has(file))continue;seen.add(file);
    assert.ok(!file.startsWith('../')&&!file.startsWith('/'));
    const bytes=read(file),target=join(dest,file);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,bytes);
    if(/\.[cm]?js$/.test(file))pending.push(...dependencies(file,bytes.toString('utf8')));
  }
  return dest;
}
export function child(args,{cwd,timeout=180_000}={}){
  return new Promise((resolveResult,reject)=>{
    const env={...process.env};delete env.NODE_TEST_CONTEXT;
    const proc=spawn(process.execPath,args,{cwd,env,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='',expired=false;
    const timer=setTimeout(()=>{expired=true;proc.kill('SIGKILL');},timeout);
    proc.stdout.on('data',b=>stdout+=b);proc.stderr.on('data',b=>stderr+=b);
    proc.once('error',e=>{clearTimeout(timer);reject(e);});
    proc.once('close',(code,signal)=>{clearTimeout(timer);
      if(expired)reject(Error('child deadline exceeded: '+args[0]));else resolveResult({code,signal,stdout,stderr});
    });
  });
}
