import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/fin-bracket';
const netOnly=process.argv.includes('--net-only');
const files=dir=>fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.test.mjs')).map(f=>path.join(dir,f));
const jobs=[
 ['server',process.platform==='win32'?'npm.cmd':'npm',['test','--prefix','server']],
 ['pages-wave7',process.execPath,['--test','--test-concurrency=1',...files('tests/pages'),...fs.readdirSync('tests').filter(f=>f.startsWith('wave7')&&f.endsWith('.test.mjs')).map(f=>'tests/'+f)]],
 ['net',process.execPath,['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...files('tests/net')]],
 ['club-client',process.execPath,['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...fs.readdirSync('tests').filter(f=>f.startsWith('club')&&f.endsWith('.test.mjs')).map(f=>'tests/'+f)]],
];
const results=[];
for(const [name,cmd,args]of jobs.filter(([name])=>!netOnly||name==='net')){
 const fd=fs.openSync(path.join(out,name+(netOnly?'-idle':'')+'.log'),'w'),row={name,started:new Date().toISOString()};
 try{row.exit=await new Promise((resolve,reject)=>{const p=spawn(cmd,args,{shell:cmd.endsWith('.cmd'),stdio:['ignore',fd,fd],windowsHide:true,env:{...process.env,NODE_OPTIONS:'--import='+new URL('./fin_bracket_ports.mjs',import.meta.url).href,PRE_C2B_STORAGE_PORT:'12358'}});p.once('error',reject);p.once('exit',resolve);});}
 catch(e){row.exit=1;row.error=e.message;}
 finally{fs.closeSync(fd);row.finished=new Date().toISOString();results.push(row);fs.writeFileSync(path.join(out,netOnly?'gates-net-retry.json':'gates.json'),JSON.stringify(results,null,2));console.log(name,row.exit);}
}
process.exitCode=results.every(r=>r.exit===0)?0:1;
