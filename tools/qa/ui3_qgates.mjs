// Full functional gates, without the separately scheduled performance A/B.
// node tools/qa/ui3_qgates.mjs <external-evidence-dir> [job,job,...]
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parseAssetsSha} from '../asset_urls.mjs';

const out=path.resolve(process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/q-gates-r1/gates');
fs.mkdirSync(out,{recursive:true});
// Existing immutable sparse-fixture hydration; never changes test assertions.
process.env.FINAL_REG1_OUT=path.dirname(out);
await import('./ov9c_fixtures.mjs');
// N2 grip tests also load the base N1 rig; hydrate both full/lite from the
// pinned immutable assets revision instead of relying on another worktree.
const assetsSha=parseAssetsSha(fs.readFileSync('js/assets.js','utf8'));
const fixtures=[];
for(const dir of ['assets','assets_lite'])for(const name of ['N1_Nam.glb','N1_Nu.glb']){
  const file=dir+'/'+name;
  const bytes=execFileSync('git',['cat-file','blob',`${assetsSha}:${file}`],{maxBuffer:128*1024**2});
  if(fs.existsSync(file)&&!fs.readFileSync(file).equals(bytes))throw Error('Existing fixture differs: '+file);
  if(!fs.existsSync(file)){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,bytes);}
  fixtures.push({file,revision:assetsSha,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
fs.writeFileSync(path.join(out,'n1-fixtures.json'),JSON.stringify(fixtures,null,2));
const list=dir=>fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.test.mjs')).map(f=>path.join(dir,f));
const root=fs.readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f);
const dom=['d13_tier','ld_queue_client'].map(f=>'tests/'+f+'.test.mjs');
const raw=['ld_queue_frontage','ld_queue_server'].map(f=>'tests/'+f+'.test.mjs');
const loader=['--import','./tools/qa/ui3_qgates_ports.mjs'];
const test=['--test','--test-concurrency=1'];
const client=[...loader,'--import','./tests/net/register.mjs',...test];
const jobs=[
  ['server',[...loader,...test,...fs.readdirSync('server/test').filter(f=>f.endsWith('.test.js')).map(f=>'server/test/'+f)]],
  ['pages-wave7',[...test,...list('tests/pages'),...root.filter(f=>f.includes('/wave7'))]],
  ['client',[...client,...root.filter(f=>!raw.includes(f)&&!dom.includes(f)&&!f.includes('/wave7'))]],
  ['client-dom',[...client,...dom]],['client-raw',[...loader,...test,...raw]],
  ['net',[...client,...list('tests/net')]],['talent',[...client,...list('tests/talent')]],
  ['ds',[...test,...list('tests/ds')]],['char',[...test,...list('tests/char')]],['ai',[...test,...list('tests/ai')]],
  ['i18n',['tools/check_i18n.mjs']],['content',['tools/pre_c2c_content.mjs']],
  ['assets',['tools/check_assets.mjs']],['water',['tools/waterbfs.mjs']],['economy',['tools/economy_sim.mjs']],
  ['pg',['server/test/pg_run.mjs']],
];
const selected=process.argv[3]?.split(',');
for(const name of selected||[])if(!jobs.some(row=>row[0]===name))throw Error('Unknown gate '+name);
const sourceSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const results=[];
for(const [name,args]of jobs.filter(([name])=>!selected||selected.includes(name))){
  const row={name,args,sourceSha,started:new Date().toISOString()};
  const log=path.join(out,name+'.log');
  if(fs.existsSync(log))throw Error('Use a fresh evidence directory; preserving '+log);
  const fd=fs.openSync(log,'wx');
  const env={...process.env,PRE_C2B_STORAGE_PORT:'16638',PG_TEST_PORT:'16639',PG_TEST_PROJECT:'hp-ui3-qgates-r1',PG_TEST_D14:'1',PG_TEST_PREVIEW:'1',ESBUILD_WORKER_THREADS:'0'};
  if(name==='pg')env.NODE_OPTIONS='--import='+new URL('./ui3_qgates_ports.mjs',import.meta.url).href;
  try{row.exit=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,args,{env,stdio:['ignore',fd,fd],windowsHide:true});
    child.once('error',reject);child.once('exit',(code,signal)=>{row.signal=signal;resolve(code??1);});
  });}catch(error){row.exit=1;row.error=error.message;}
  finally{fs.closeSync(fd);row.finished=new Date().toISOString();results.push(row);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(name,row.exit);}
}
process.exitCode=results.every(row=>row.exit===0)?0:1;
