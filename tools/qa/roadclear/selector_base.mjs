// Replay only selected failures against the immutable detached base, serially.
// Keep test names/errors, not just exit codes, for honest base/env classification.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
const root=process.cwd(),base=path.resolve('E/roadclear-base'),out=path.resolve('E/selector-base');
const pin='32ef7417e4f04e4e05337fb98557b674cb937056';
if(execFileSync('git',['rev-parse','HEAD'],{cwd:base,encoding:'utf8',timeout:10000}).trim()!==pin)throw Error('Wrong base checkout');
// This is the sole test transplanted by base_regression.mjs; its red proof is saved.
fs.rmSync(path.join(base,'tests/roadclear1_surfaces.test.mjs'),{force:true});
fs.mkdirSync(out,{recursive:true});
const resultFile=path.resolve('E/selector-base-results.json');
const rows=fs.existsSync(resultFile)?JSON.parse(fs.readFileSync(resultFile,'utf8')):[];
const reporter='export default async function*(s){const fail=[];let pass=0;for await(const e of s){if(e.type==="test:pass")pass++;if(e.type==="test:fail")fail.push({name:e.data.name,file:e.data.file,line:e.data.line,error:e.data.details?.error?.message,cause:e.data.details?.error?.cause?.message});}yield JSON.stringify({pass,fail});}';
const reporterUrl='data:text/javascript;base64,'+Buffer.from(reporter).toString('base64');
const files=process.argv.slice(2);
if(!files.length)throw Error('Pass explicit selected test files');
for(const file of files){
 if(!/^(?:tests\/[a-zA-Z0-9_./-]+\.test\.mjs|server\/test\/[a-zA-Z0-9_./-]+\.test\.js)$/.test(file)||file.includes('..'))throw Error('Invalid test path');
 if(rows.some(r=>r.file===file))continue;
 const name=file.replaceAll('/','__'),log=path.join(out,name+'.log'),report=path.join(out,name+'.json');
 const fd=fs.openSync(log,'w'),start=Date.now();
 const pre=/^tests\/[^/]+$|^tests\/(net|v2)\//.test(file)?['--import','./tests/net/register.mjs']:[];
 const server=file.startsWith('server/'),cwd=server?path.join(base,'server'):base;
 const args=[...pre,'--test','--test-concurrency=1','--test-reporter=spec','--test-reporter-destination=stdout','--test-reporter='+reporterUrl,'--test-reporter-destination='+report,server?file.slice(7):file];
 const r=spawnSync(process.execPath,args,{cwd,env:{...process.env},stdio:['ignore',fd,fd],timeout:900000});
 fs.closeSync(fd);
 const result=fs.existsSync(report)?JSON.parse(fs.readFileSync(report,'utf8')):null;
 const row={file,cwd,status:r.status,signal:r.signal,error:r.error?.code,ms:Date.now()-start,log,result};
 rows.push(row);fs.writeFileSync(resultFile,JSON.stringify(rows,null,2));console.log('ROADCLEAR1_BASE_REPLAY '+JSON.stringify({file,status:row.status,ms:row.ms,failed:result?.fail.map(f=>f.name),log}));
}
