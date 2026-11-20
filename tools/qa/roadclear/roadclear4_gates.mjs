// Serial, bounded files in plain/preload modes; never runs the full suite.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const out=path.resolve(arg('out','E/roadclear4-gates'));fs.mkdirSync(out,{recursive:true});
const files=arg('files','tests/roadclear4_startup.test.mjs,tests/roadclear4_provenance.test.mjs,tests/roadclear3_provenance.test.mjs,tests/roadclear3_surfaces.test.mjs,tests/roadclear3_seams.test.mjs,tests/roadclear3_trees.test.mjs,tests/roadclear2_clipping.test.mjs').split(',');
const rows=[];
for(const file of files)for(const tier of arg('tiers','3').split(','))for(const mode of ['plain','preload']){
 for(const phase of args.includes('--negative')&&file.endsWith('roadclear4_startup.test.mjs')?['head','base']:['head']){
  const name=[phase,'t'+tier,mode,file.replaceAll('/','_')].join('-')+'.log',fd=fs.openSync(path.join(out,name),'w'),start=Date.now();
  const r=spawnSync(process.execPath,[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file],{
   cwd:process.cwd(),env:{...process.env,HP_TIER:tier,ROADCLEAR4_BASE:phase==='base'?'1':'0'},stdio:['ignore',fd,fd],timeout:240000});
  fs.closeSync(fd);const row={file,tier,mode,phase,status:r.status,signal:r.signal,error:r.error?.message,ms:Date.now()-start,log:name};rows.push(row);
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(row));
 }
}
console.log('ROADCLEAR4_GATES '+JSON.stringify({runs:rows.length,failures:rows.filter(r=>r.phase==='head'&&r.status!==0).length}));
process.exitCode=rows.some(r=>r.phase==='head'&&r.status!==0)?1:0;
