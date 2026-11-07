// Supplemental runner only. The mandatory attachment runner is retained verbatim;
// its depth guard currently aborts on non-test design fixture directories.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const args=process.argv.slice(2),option=name=>args[args.indexOf(name)+1];
const root=path.resolve(option('--root')),out=path.resolve(option('--out')),suite=option('--suite');
if(!['client','server'].includes(suite))throw Error('--suite client|server is required');
fs.mkdirSync(out,{recursive:true});
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):e.isFile()&&e.name.endsWith('.test.mjs')?[path.join(dir,e.name)]:[]);
const files=suite==='client'?walk(path.join(root,'tests')).map(file=>path.relative(root,file)).sort():fs.readdirSync(path.join(root,'server/test')).filter(file=>file.endsWith('.test.js')).map(file=>'test/'+file).sort();
fs.writeFileSync(path.join(out,suite+'.inventory.json'),JSON.stringify(files,null,2)+'\n');
const cwd=suite==='client'?root:path.join(root,'server');
// The job's single browser lifetime is already consumed. Do not silently start
// another through an existing test, and do not omit those tests or mark them green.
const browserTests=files.filter(file=>/chromium\.launch|launchPersistentContext/.test(fs.readFileSync(path.join(cwd,file),'utf8')));
if(browserTests.length){
 const result={root,suite,files:files.length,status:1,blockedReason:'browser_tests_exceed_session_budget',browserTests};
 fs.writeFileSync(path.join(out,suite+'.blocked.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));process.exit(1);
}
const fd=fs.openSync(path.join(out,suite+'.tap'),'w'),at=Date.now();
const command=[...(suite==='client'?['--import','./tests/net/register.mjs']:[]),'--test','--test-reporter=tap','--test-concurrency=1',...files];
const child=spawn(process.execPath,command,{cwd,detached:true,stdio:['ignore',fd,fd]});
let timedOut=false;const kill=()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}};
const timer=setTimeout(()=>{timedOut=true;kill();},1200000);
process.once('SIGTERM',kill);process.once('SIGINT',kill);
const result=await new Promise(resolve=>{child.once('error',error=>resolve({error:error.message}));child.once('exit',(status,signal)=>resolve({status,signal}));});
clearTimeout(timer);fs.closeSync(fd);
Object.assign(result,{root,suite,files:files.length,timedOut,ms:Date.now()-at});
fs.writeFileSync(path.join(out,suite+'.status.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));process.exitCode=result.status===0?0:1;
