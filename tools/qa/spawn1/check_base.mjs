import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=path.resolve(new URL('../../../',import.meta.url).pathname),out=path.join(root,'E/base-checks');fs.mkdirSync(out,{recursive:true});
const files=process.argv.slice(2),rows=[];
for(const file of files)for(const preload of [false,true]){
  const name=(preload?'preload-':'plain-')+file.replaceAll('/','_'),env={...process.env};delete env.NODE_TEST_CONTEXT;delete env.SPAWN1_BASE;
  const start=Date.now(),r=spawnSync(process.execPath,[...(preload?['--import','./tests/net/register.mjs']:[]),'--test',file],{cwd:path.join(root,'E/base'),env,encoding:'utf8',timeout:235000,maxBuffer:16<<20});
  fs.writeFileSync(path.join(out,name+'.tap'),r.stdout+'\n'+r.stderr);
  rows.push({file,mode:preload?'preload':'plain',status:r.status,signal:r.signal,ms:Date.now()-start});
  fs.appendFileSync(path.join(out,'results.jsonl'),JSON.stringify(rows.at(-1))+'\n');console.log(JSON.stringify(rows.at(-1)));
}
