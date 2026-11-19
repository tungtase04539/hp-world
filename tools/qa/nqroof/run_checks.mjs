// NQROOF1: one file and one mode at a time, with bounded owned children.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out=path.resolve(process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/NQROOF1');
const files=fs.readFileSync(path.join(out,'regression-files.txt'),'utf8').trim().split(/\r?\n/);
const rows=[],mode=process.argv[3]||'branch';
if(mode==='base')throw Error('Run baseline files from an archived base checkout; TEST_TARGET_ROOT only works for probe-aware tests');
for(const file of files)for(const preload of [false,true]){
  const name=mode+'-'+file.replaceAll('/','_')+'-'+(preload?'preload':'plain'),env={...process.env};delete env.NODE_TEST_CONTEXT;
  const result=spawnSync(process.execPath,[...(preload?['--import','./tests/net/register.mjs']:[]),'--test',file],{cwd:process.cwd(),env,encoding:'utf8',timeout:600000,maxBuffer:16<<20});
  fs.writeFileSync(path.join(out,name+'.log'),(result.stdout||'')+'\n'+(result.stderr||''));
  rows.push({file,mode:preload?'preload':'plain',status:result.status,signal:result.signal,error:result.error?.message,log:name+'.log'});
  fs.writeFileSync(path.join(out,'checks-'+mode+'.json'),JSON.stringify(rows,null,2)+'\n');
  console.log('NQROOF1_CHECK',JSON.stringify(rows.at(-1)));
}
