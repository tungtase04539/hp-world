// Re-run each relevant file in both modes, then replay every red on the pinned
// detached base. Logs retain complete assertions for comparison by subtest.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=process.cwd(),base=path.resolve(arg('base-dir','E/roadclear4-base')),out=path.resolve(arg('out','E/roadclear4-references'));
const files=arg('files',null)?.split(',')||fs.readFileSync(arg('file-list'),'utf8').trim().split('\n');
const pattern=arg('pattern',null);
fs.mkdirSync(out,{recursive:true});
const rows=[];
function run(file,mode,phase){
 const tree=phase==='base'?base:root,server=file.startsWith('server/'),cwd=server?path.join(tree,'server'):tree;
 const name=[file.replaceAll('/','_'),mode,phase].join('.')+'.log',fd=fs.openSync(path.join(out,name),'w'),start=Date.now();
 const r=spawnSync(process.execPath,[...(mode==='preload'?['--import',server?'../tests/net/register.mjs':'./tests/net/register.mjs']:[]),'--test','--test-reporter=tap',...(pattern?['--test-name-pattern',pattern]:[]),server?file.slice(7):file],{cwd,env:process.env,stdio:['ignore',fd,fd],timeout:900000});fs.closeSync(fd);
 const text=fs.readFileSync(path.join(out,name),'utf8'),lines=text.split('\n');
 const failures=lines.filter(s=>/^\s*not ok |^\s*(error|code|expected|actual):/.test(s)).map(s=>s.replaceAll(tree,'<TREE>').replaceAll(root,'<TREE>'));
 return {status:r.status,signal:r.signal,error:r.error?.message,ms:Date.now()-start,log:name,...(pattern?{pattern}:{}),failures};
}
for(const file of files)for(const mode of ['plain','preload']){
 const head=run(file,mode,'head'),row={file,mode,head};if(head.status!==0){row.base=run(file,mode,'base');row.sameFailureLabels=JSON.stringify(head.failures)===JSON.stringify(row.base.failures);}
 rows.push(row);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));
 console.log('ROADCLEAR4_REFERENCE '+JSON.stringify({file,mode,status:head.status,baseStatus:row.base?.status,sameFailureLabels:row.sameFailureLabels}));
}
// Matching labels still require inspection of the retained full assertions.
// A new failure, timeout, or missing baseline must never produce a green gate.
process.exitCode=rows.some(r=>r.head.status!==0&&(r.head.status===null||r.head.error||r.head.signal||!r.head.failures.length||r.base?.status!==r.head.status||r.base?.error||r.base?.signal||r.sameFailureLabels!==true))?1:0;
