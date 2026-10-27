import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const out=path.resolve('phaseD/qa/ov7b/gates');fs.mkdirSync(out,{recursive:true});
const rows=[],list=dir=>fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.test.mjs')).map(f=>path.join(dir,f));
const root=fs.readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f);
const dom=['d13_tier','ld_queue_client'].map(f=>'tests/'+f+'.test.mjs'),raw=['ld_queue_frontage','ld_queue_server'].map(f=>'tests/'+f+'.test.mjs');
const jobs=[
 ['server',['--import','./tools/qa/ov7b_ports.mjs','--test','--test-concurrency=1','server/test/*.test.js']],
 ['client',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...root.filter(f=>!dom.includes(f)&&!raw.includes(f)&&!f.includes('/wave7'))]],
 ['client-dom',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...dom]],
 ['client-raw',['--import','./tools/qa/ov7b_ports.mjs','--test','--test-concurrency=1',...raw]],
 ['net',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...list('tests/net')]],
 ['talent',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...list('tests/talent')]],
 ['shared-grid-quant',['--test','tests/ds/shared_grid_quant.test.mjs']],
 ['wave7',['--test','--test-concurrency=1',...root.filter(f=>f.includes('/wave7'))]],
 ['i18n',['tools/check_i18n.mjs']],['content',['tools/pre_c2c_content.mjs']],['assets',['tools/check_assets.mjs']],['water',['tools/waterbfs.mjs']],['economy',['tools/economy_sim.mjs']]
];
async function run([name,args]){const row={name,args,started:new Date().toISOString()},fd=fs.openSync(path.join(out,name+'.log'),'w');try{row.exit=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,args,{env:{...process.env,NODE_OPTIONS:'--import='+new URL('./ov7b_ports.mjs',import.meta.url).href,PRE_C2B_STORAGE_PORT:'12548'},windowsHide:true,stdio:['ignore',fd,fd]});p.once('error',reject);p.once('exit',resolve);});}catch(e){row.exit=1;row.error=e.message;}finally{fs.closeSync(fd);row.finished=new Date().toISOString();rows.push(row);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(name,row.exit);}}
// Server socket tests remain serial; the pure client/content pipeline is independent.
await Promise.all([run(jobs[0]),(async()=>{for(const job of jobs.slice(1))await run(job);})()]);
process.exitCode=rows.every(r=>r.exit===0)?0:1;
