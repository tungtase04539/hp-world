// NQFENCE1 bounded regression runner: task-named + direct file references.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const OUT='/Users/macstudio/hp-world-work/jobs-out/NQFENCE1',BASE='32ef7417e4f04e4e05337fb98557b674cb937056';
const rg=spawnSync('rg',['-l','--maxdepth','4','-g','*.test.mjs','thptnq_campus|gate_clearance|lot_clearance|clearance\\.js|nqfence|qa/nqcampus/probe','tests'],{encoding:'utf8',timeout:30000});
const files=new Set(rg.stdout.trim().split('\n').filter(Boolean));
for(const f of fs.readdirSync('tests'))if(/^(nqcollide[23678].*|hff_nq_camera|nqcampus_geometry|nqfence1_.*|nx142_lm_budget|repo_hygiene_evidence)\.test\.mjs$/.test(f))files.add('tests/'+f);
for(const f of ['tests/lm/nhaken2g_caps.test.mjs','tests/nq/flaggame.test.mjs','tests/nq/nqflagfix.test.mjs'])files.add(f);
const list=[...files].sort();fs.writeFileSync(OUT+'/regression-files.txt',list.join('\n')+'\n');
const rows=[];fs.mkdirSync(OUT+'/tests',{recursive:true});
// One selector invocation: scanner tests are selected once, not once per file.
{
 const log=OUT+'/selector-run.log',fd=fs.openSync(log,'w');
 const result=spawnSync(process.execPath,['/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs','--base',BASE,'--files-from',OUT+'/regression-files.txt','--run','--concurrency','1'],{env:{...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/NQFENCE1'},stdio:['ignore',fd,fd],timeout:5400000});fs.closeSync(fd);
 rows.push({file:'task-scoped-selector',mode:'preload',status:result.status,signal:result.signal,lines:fs.readFileSync(log,'utf8').split('\n').filter(l=>/^TEST_SELECT/.test(l))});fs.writeFileSync(OUT+'/regressions.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows.at(-1)));
}
for(const f of list){
 const label=f.replaceAll('/','_')+'.plain',log=path.join(OUT,'tests',label+'.log'),fd=fs.openSync(log,'w');console.log('START '+label);
 const result=spawnSync(process.execPath,['--test',f],{env:{...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/NQFENCE1'},stdio:['ignore',fd,fd],timeout:900000});fs.closeSync(fd);
 const lines=fs.readFileSync(log,'utf8').split('\n').filter(l=>/^ℹ (pass|fail)|^not ok|^✖/.test(l));
 rows.push({file:f,mode:'plain',status:result.status,signal:result.signal,lines});fs.writeFileSync(OUT+'/regressions.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows.at(-1)));
}
console.log('NQFENCE_REGRESSIONS '+JSON.stringify({files:list.length,runs:rows.length,pass:rows.filter(r=>r.status===0).length,fail:rows.filter(r=>r.status!==0).length}));
