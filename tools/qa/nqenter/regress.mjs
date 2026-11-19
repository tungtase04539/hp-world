// NQENTER1: explicit impacted files, one process at a time, both Node modes.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url)),out='/Users/macstudio/hp-world-work/jobs-out/NQENTER1';
const files=JSON.parse(fs.readFileSync(path.join(out,'direct-tests.json'))),base=path.join(root,'E/base-check'),rows=[];
const save=()=>fs.writeFileSync(path.join(out,'direct-results.json'),JSON.stringify(rows,null,2)+'\n');
for(const file of files)for(const mode of ['plain','preload']){
  const name=file.replaceAll('/','_')+'.'+mode,args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file];
  const run=(cwd,tag)=>{
    const log=path.join(out,name+'.'+tag+'.log'),fd=fs.openSync(log,'w');
    // This timeout can signal only this directly spawned child in our owned worktree.
    const result=spawnSync(process.execPath,args,{cwd,timeout:600000,stdio:['ignore',fd,fd],env:{...process.env,TMPDIR:path.join(root,'E/test-tmp')}});fs.closeSync(fd);
    const text=fs.readFileSync(log,'utf8');return {status:result.status,signal:result.signal,error:result.error?.message,log,failures:text.split('\n').filter(l=>/^✖|^not ok |^# (?:fail|pass|skip)|^ℹ (?:fail|pass|skip)/.test(l))};
  };
  fs.mkdirSync(path.join(root,'E/test-tmp'),{recursive:true});
  const branch=run(root,'branch'),row={file,mode,branch};rows.push(row);save();
  if(branch.status!==0&&fs.existsSync(path.join(base,file))){row.base=run(base,'base');row.classification=row.base.status===branch.status?'base-red (compare assertions)':'branch-red';save();}
  console.log(file+' '+mode+' '+(branch.status===0?'PASS':row.classification??'FAIL'));
}
