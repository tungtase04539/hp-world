// One file at a time, both loader modes, bounded processes and private scratch.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/HVTTURN2',temp='/Users/macstudio/hp-world-work/tmp/HVTTURN2';
const direct=fs.readFileSync(path.join(out,'direct-tests.txt'),'utf8').trim().split('\n').filter(f=>f.endsWith('.test.mjs'));
const files=[...new Set(['tests/hvt1_bridge_clearance.test.mjs','tests/hvt1_gate_clearance.test.mjs','tests/hvt1_turnaround.test.mjs','tests/hvtturn2_geometry.test.mjs',...direct])];
const results=[];
for(const file of files)for(const mode of ['plain','preload']){
 const args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file],log=path.join(out,'gate-'+file.replaceAll('/','_')+'-'+mode+'.log'),fd=fs.openSync(log,'w');
 const r=spawnSync(process.execPath,args,{stdio:['ignore',fd,fd],timeout:600000,env:{...process.env,TMPDIR:temp,HPW_DEBUG_DIR:temp}});fs.closeSync(fd);
 const row={file,mode,code:r.status,signal:r.signal,error:r.error?.message,log};results.push(row);fs.writeFileSync(path.join(out,'gates.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(row));
}
