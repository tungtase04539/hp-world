// OV5 local certification; no deployment or external database access.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const out=path.resolve(process.env.ONLINE_VERIFY_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov5/gates');
fs.mkdirSync(out,{recursive:true});
const list=dir=>fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.test.mjs')).map(f=>path.join(dir,f));
const root=fs.readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f);
const dom=['d13_tier','ld_queue_client'].map(f=>'tests/'+f+'.test.mjs');
const raw=['ld_queue_frontage','ld_queue_server'].map(f=>'tests/'+f+'.test.mjs');
const jobs=[
 ['server',['--import','./tools/qa/online_verify_ports.mjs','--test','--test-concurrency=1','server/test/*.test.js']],
 ['pages-wave7',['--test','--test-concurrency=1',...list('tests/pages'),...root.filter(f=>f.includes('/wave7'))]],
 ['client',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...root.filter(f=>!raw.includes(f)&&!dom.includes(f)&&!f.includes('/wave7'))]],
 ['client-dom',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...dom]],
 ['client-raw',['--import','./tools/qa/online_verify_ports.mjs','--test','--test-concurrency=1',...raw]],
 ['net',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...list('tests/net')]],
 ['talent',['--import','./tests/net/register.mjs','--test','--test-concurrency=1',...list('tests/talent')]],
 ['i18n',['tools/check_i18n.mjs']],['content',['tools/pre_c2c_content.mjs']],
 ['assets',['tools/check_assets.mjs']],['water',['tools/waterbfs.mjs']],
 ['economy',['tools/economy_sim.mjs']],
 ['pg',['server/test/pg_run.mjs']],
];
const results=[];
async function run([name,args]){
 const fd=fs.openSync(path.join(out,name+'.log'),'w'),row={name,args,started:new Date().toISOString()};
 const env={...process.env,PRE_C2B_STORAGE_PORT:'10948',...(name==='pg'?{PG_TEST_PORT:'10949',PG_TEST_PROJECT:'hp-ov5-pg',PG_TEST_D14:'1',NODE_OPTIONS:'--import='+new URL('./online_verify_ports.mjs',import.meta.url).href}:{})};
 try {row.exit=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,args,{env,stdio:['ignore',fd,fd],windowsHide:true});p.once('error',reject);p.once('exit',resolve);});}
 catch(e){row.error=e.message;row.exit=1;}
 finally{fs.closeSync(fd);row.finished=new Date().toISOString();results.push(row);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(name,row.exit);}
}
// Bound CPU/memory pressure while the four-context Chrome TOUR runs separately.
// All socket/DB suites share the reserved server-test ports. Serialize those;
// browser Compose owns 10920-10929 independently.
const networkJobs=new Set(['server','client-raw','pg']);
let index=0;
const independent=jobs.filter(([name])=>!networkJobs.has(name));
await Promise.all([
 (async()=>{for(const job of jobs.filter(([name])=>networkJobs.has(name)))await run(job);})(),
 (async()=>{while(index<independent.length)await run(independent[index++]);})(),
]);
process.exitCode=results.every(r=>r.exit===0)?0:1;
