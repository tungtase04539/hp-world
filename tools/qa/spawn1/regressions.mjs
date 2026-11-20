import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=path.resolve(new URL('../../../',import.meta.url).pathname),out=path.join(root,'E/explicit-tests');fs.mkdirSync(out,{recursive:true});
// Direct references to the changed production files plus every tests/net test, recorded for this pinned base.
const files=JSON.parse(fs.readFileSync(new URL('./regression_files.json',import.meta.url)));
const initial=path.join(root,'E/spawn1-tests/results.json'),previous=path.join(out,'results.jsonl');
const rows=fs.existsSync(initial)?JSON.parse(fs.readFileSync(initial)):[];
if(fs.existsSync(previous))rows.push(...fs.readFileSync(previous,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)));
const done=new Set(rows.filter(r=>!r.base&&r.status===0).map(r=>r.file+' '+r.mode));
function run(file,mode,base){
  const env={...process.env};delete env.NODE_TEST_CONTEXT;delete env.SPAWN1_BASE;
  const start=Date.now(),r=spawnSync(process.execPath,[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file],{
    cwd:base?path.join(root,'E/base'):root,env,encoding:'utf8',timeout:235000,maxBuffer:20<<20});
  const name=(base?'base-':'branch-')+mode+'-'+file.replaceAll('/','_');fs.writeFileSync(path.join(out,name+'.tap'),r.stdout+'\n'+r.stderr);
  const row={file,mode,base,status:r.status,signal:r.signal,ms:Date.now()-start,log:name+'.tap'};
  fs.appendFileSync(path.join(out,'results.jsonl'),JSON.stringify(row)+'\n');console.log(JSON.stringify(row));return row;
}
for(const file of files)for(const mode of ['plain','preload']){
  if(done.has(file+' '+mode))continue;
  const r=run(file,mode,false);
  if(r.status!==0&&fs.existsSync(path.join(root,'E/base',file)))run(file,mode,true);
}
