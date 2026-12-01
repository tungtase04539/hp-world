// INTEG2: queue after the individual matrix; never run test files concurrently.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out='/Users/macstudio/hp-world-work/jobs-out/INTEG2',root=process.cwd(),base=path.join(root,'E/integ2-base');
const files=fs.readFileSync(out+'/regression-files.txt','utf8').trim().split('\n');
const started=Date.now();
while(true){let rows=[];try{rows=JSON.parse(fs.readFileSync(out+'/matrix.json'));}catch{}if(rows.length>=files.length*2)break;if(Date.now()-started>10800000)throw Error('matrix deadline');await new Promise(r=>setTimeout(r,1000));}
const negatives=fs.readFileSync(out+'/new-test-files.txt','utf8').trim().split('\n');
for(const dir of ['tools/qa/nqfinal','tools/qa/nqfence','tools/qa/integ2'])fs.cpSync(dir,path.join(base,dir),{recursive:true});
for(const f of negatives){fs.mkdirSync(path.dirname(path.join(base,f)),{recursive:true});fs.copyFileSync(f,path.join(base,f));}
for(const f of ['tests/nqfence1_preserved_features.json','tests/nqfence1_tree_preservation.json'])fs.copyFileSync(f,path.join(base,f));
const rows=[];fs.mkdirSync(out+'/negative',{recursive:true});
for(const file of negatives)for(const mode of ['plain','preload']){
 const log='negative/'+file.replaceAll('/','_')+'.'+mode+'.log',fd=fs.openSync(out+'/'+log,'w');
 const r=spawnSync(process.execPath,[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test','--test-concurrency=1',file],{cwd:base,env:{...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/INTEG2'},stdio:['ignore',fd,fd],timeout:180000});fs.closeSync(fd);rows.push({file,mode,code:r.status,signal:r.signal,log});fs.writeFileSync(out+'/negative.json',JSON.stringify(rows,null,2)+'\n');console.log('BASE_CONTROL '+JSON.stringify(rows.at(-1)));
}
const log=out+'/selector-run.log',fd=fs.openSync(log,'w');
const r=spawnSync(process.execPath,['/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs','--base','74882c498dbdc5005706526fb12bd30f651561e1','--files-from',out+'/regression-files.txt','--run','--concurrency','1'],{cwd:root,env:{...process.env,TMPDIR:'/Users/macstudio/hp-world-work/tmp/INTEG2'},stdio:['ignore',fd,fd],timeout:5400000});fs.closeSync(fd);
const lines=fs.readFileSync(log,'utf8').split('\n').filter(l=>/^TEST_SELECT/.test(l));fs.writeFileSync(out+'/selector-result.json',JSON.stringify({code:r.status,signal:r.signal,lines},null,2)+'\n');console.log(lines.join('\n'));
