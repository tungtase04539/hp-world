// Run the new behavioral regression in a real detached checkout of the pinned
// base, including its original loaders, source reads and child-process context.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
const root=process.cwd(),base=path.resolve('E/roadclear-base'),pin='32ef7417e4f04e4e05337fb98557b674cb937056';
if(execFileSync('git',['rev-parse','HEAD'],{cwd:base,encoding:'utf8',timeout:10000}).trim()!==pin)throw Error('wrong base checkout');
for(const p of ['server/node_modules','tools/qa/node_modules'])if(fs.existsSync(path.join(root,p))&&!fs.existsSync(path.join(base,p)))fs.symlinkSync(path.join(root,p),path.join(base,p),'dir');
const file='tests/roadclear1_surfaces.test.mjs';fs.copyFileSync(file,path.join(base,file));
const rows=[];
for(const tier of [3,1])for(const mode of ['plain','preload']){
 const log=path.resolve('E/base-checkout-regression-t'+tier+'-'+mode+'.log'),fd=fs.openSync(log,'w');
 const r=spawnSync(process.execPath,[...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file],{cwd:base,env:{...process.env,HP_TIER:String(tier)},stdio:['ignore',fd,fd],timeout:300000});fs.closeSync(fd);
 rows.push({tier,mode,status:r.status,error:r.error?.code,log});console.log(JSON.stringify(rows.at(-1)));
}
fs.writeFileSync('E/base-checkout-regressions.json',JSON.stringify(rows,null,2));
process.exitCode=rows.every(r=>r.status===1)?0:1;
