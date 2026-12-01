// NQFENCE1: finish the direct-reference matrix after the single selector run.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const OUT='/Users/macstudio/hp-world-work/jobs-out/NQFENCE1',ROOT=process.cwd(),BASE=path.join(ROOT,'E/base-worktree');
for(;;){let prior=[];try{prior=JSON.parse(fs.readFileSync(OUT+'/regressions.json'));}catch{}
 if(prior.at(-1)?.file==='tests/trong1_drum.test.mjs'&&prior.at(-1)?.mode==='plain')break;
 await new Promise(r=>setTimeout(r,2000));
}
const pattern='thptnq_campus|gate_clearance|lot_clearance|clearance\\.js|citygen\\.js|street_qa/plans\\.js|SENS1_preservation|qa/nqcampus/probe|nqfence';
const rg=spawnSync('rg',['-l','--maxdepth','4','-g','*.test.mjs',pattern,'tests'],{encoding:'utf8',timeout:30000});
const files=new Set([...fs.readFileSync(OUT+'/regression-files.txt','utf8').trim().split('\n'),...rg.stdout.trim().split('\n')]);
for(const f of fs.readdirSync('tests'))if(/^nqfence1_.*\.test\.mjs$/.test(f))files.add('tests/'+f);
files.add('tests/hf1811_repin_provenance.test.mjs');
const priority=f=>/nqfence1_|hff_nq_camera|nqcollide[23678]|nqcampus_geometry/.test(f)?0:1;
const list=[...files].filter(Boolean).sort((a,b)=>priority(a)-priority(b)||a.localeCompare(b)),rows=[];
fs.writeFileSync(OUT+'/final-test-files.txt',list.join('\n')+'\n');
const run=(file,mode,kind,cwd=ROOT,extra={})=>{
 const name=kind+'.'+file.replaceAll('/','_')+'.'+mode,log=OUT+'/tests/'+name+'.log',fd=fs.openSync(log,'w');console.log('START '+name);
 const args=[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file];
 const r=spawnSync(process.execPath,args,{cwd,env:{...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/NQFENCE1',...extra},stdio:['ignore',fd,fd],timeout:900000});fs.closeSync(fd);
 const text=fs.readFileSync(log,'utf8'),row={file,mode,kind,status:r.status,signal:r.signal,log,lines:text.split('\n').filter(l=>/^ℹ (pass|fail)|^not ok|^✖/.test(l))};
 rows.push(row);fs.writeFileSync(OUT+'/final-tests.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(row));return row;
};
for(const file of list)for(const mode of ['plain','preload'])run(file,mode,'branch');
for(const file of list.filter(f=>f.includes('/nqfence1_')))for(const mode of ['plain','preload'])run(file,mode,'fails-on-base',ROOT,{TEST_TARGET_ROOT:BASE});
const old=fs.readFileSync(OUT+'/selector-run.log','utf8'),reds=new Set([...old.matchAll(/(?:^|\n)\s*test at (tests\/\S+\.test\.mjs):/g)].map(m=>m[1]));
for(const r of rows)if(r.kind==='branch'&&r.status!==0)reds.add(r.file);
for(const file of [...reds].sort())if(fs.existsSync(path.join(BASE,file)))for(const mode of ['plain','preload'])run(file,mode,'base',BASE);
console.log('NQFENCE_FINAL_TESTS '+JSON.stringify({files:list.length,runs:rows.length,branchFailures:rows.filter(r=>r.kind==='branch'&&r.status!==0).map(r=>[r.file,r.mode])}));
