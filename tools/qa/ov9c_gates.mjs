import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
await import('./ov9c_fixtures.mjs');
const out=process.env.FINAL_REG1_OUT?path.join(process.env.FINAL_REG1_OUT,'gates'):'C:/Users/Admin/hp-world-work/phaseD/qa/ov9c/gates';fs.mkdirSync(out,{recursive:true});
const list=dir=>fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.test.mjs')).map(f=>path.join(dir,f));
const root=fs.readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f);
const dom=['d13_tier','ld_queue_client'].map(f=>'tests/'+f+'.test.mjs'),raw=['ld_queue_frontage','ld_queue_server'].map(f=>'tests/'+f+'.test.mjs');
const loader=['--import','./tools/qa/ov9c_ports.mjs'],test=['--test','--test-concurrency=1'],client=['--import','./tests/net/register.mjs',...test];
const jobs=[
 ['server',[...loader,...test,...fs.readdirSync('server/test').filter(f=>f.endsWith('.test.js')).map(f=>'server/test/'+f)]],
 ['pages-wave7',[...test,...list('tests/pages'),...root.filter(f=>f.includes('/wave7'))]],
 ['client',[...client,...root.filter(f=>!raw.includes(f)&&!dom.includes(f)&&!f.includes('/wave7'))]],
 ['client-dom',[...client,...dom]],['client-raw',[...loader,...test,...raw]],
 ['net',[...client,...list('tests/net')]],['talent',[...client,...list('tests/talent')]],
 ['shared-grid-quant',[...test,...list('tests/ds')]],
 ['char',[...test,...list('tests/char')]],['ai',[...test,...list('tests/ai')]],
 ['i18n',['tools/check_i18n.mjs']],['content',['tools/pre_c2c_content.mjs']],
 ['assets',['tools/check_assets.mjs']],['water',['tools/waterbfs.mjs']],['economy',['tools/economy_sim.mjs']],
 ['pg',['server/test/pg_run.mjs']]
];
const selected=process.env.OV9C_GATE_JOBS?.split(',');
if(selected)for(const name of selected)if(!jobs.some(row=>row[0]===name))throw Error('Unknown gate '+name);
const resultFile=path.join(out,'results.json');
const results=selected&&fs.existsSync(resultFile)?JSON.parse(fs.readFileSync(resultFile,'utf8')).filter(row=>!selected.includes(row.name)):[];
if(selected){
 const attempt=path.join(out,'attempts',new Date().toISOString().replace(/[:.]/g,'-'));fs.mkdirSync(attempt,{recursive:true});
 if(fs.existsSync(resultFile))fs.copyFileSync(resultFile,path.join(attempt,'results.json'));
 for(const name of selected){const log=path.join(out,name+'.log');if(fs.existsSync(log))fs.copyFileSync(log,path.join(attempt,name+'.log'));}
}
async function run([name,args]){
 const row={name,args,sourceSha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),started:new Date().toISOString()},fd=fs.openSync(path.join(out,name+'.log'),'w');
 const env={...process.env,PRE_C2B_STORAGE_PORT:process.env.FINAL_REG1_OUT?'14438':'13798',PG_TEST_PORT:process.env.FINAL_REG1_OUT?'14439':'13799',PG_TEST_PROJECT:process.env.FINAL_REG1_OUT?'hp-final-reg1-pg':'hp-ov9c-pg',PG_TEST_D14:'1',ESBUILD_WORKER_THREADS:'0'};
 if(name==='pg')env.NODE_OPTIONS='--import='+new URL('./ov9c_ports.mjs',import.meta.url).href;
 try{row.exit=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,args,{env,stdio:['ignore',fd,fd],windowsHide:true});p.once('error',reject);p.once('exit',resolve);});}
 catch(e){row.exit=1;row.error=e.message;}
 finally{fs.closeSync(fd);row.finished=new Date().toISOString();results.push(row);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(name,row.exit);}
}
// Independent pure/client and serial server suites; PG follows server sockets.
const network=new Set(['server','client-raw','pg']);
const pending=jobs.filter(([name])=>!selected||selected.includes(name));
await Promise.all([(async()=>{for(const job of pending.filter(([name])=>network.has(name)))await run(job);})(),(async()=>{for(const job of pending.filter(([name])=>!network.has(name)))await run(job);})()]);
process.exitCode=results.every(r=>r.exit===0)?0:1;
