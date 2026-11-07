import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {sha} from './canonical.mjs';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(opt('root',process.cwd())),payload=opt('payload','content/cityx'),tiers=opt('tiers','1,3').split(',').map(Number),seeds=opt('seeds','1,2,3').split(',').map(Number),seconds=+opt('seconds',600),dt=+opt('dt',.05),routes=opt('routes','all'),out=path.resolve(opt('out','/work/evidence/e5b/sim-legacy.json'));
const dir=out.replace(/\.json$/,'-raw');fs.mkdirSync(dir,{recursive:true});
const report={root,payload,tiers,seeds,seconds,dt,routes,sourceSha:sha(fs.readFileSync(path.join(root,'js/traffic.js'))),runtimeSha:sha(fs.readFileSync(path.join(root,'js/cityx_traffic.js'))),runs:[],pass:false};
for(const tier of tiers)for(const seed of seeds){
 const file=path.join(dir,`t${tier}-s${seed}.json`),command=['--import',path.join(root,'tests/net/register.mjs'),'--import',path.join(root,'tools/qa/cityx_traffic/observe.mjs'),path.join(root,'tools/qa/cityx_traffic/sim_worker.mjs'),root,payload,String(seconds),String(dt),routes,file];
 const p=spawnSync(process.execPath,command,{cwd:root,env:{...process.env,HP_TIER:String(tier),E5_SEED:String(seed),E5_TRACE_STEPS:'1'},timeout:2300000,encoding:'utf8',maxBuffer:4*1024*1024});fs.writeFileSync(file+'.log',(p.stdout||'')+(p.stderr||''));
 const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):null;report.runs.push({tier,seed,command,exit:p.status,error:p.error?.message,evidence:file,data});fs.writeFileSync(out,JSON.stringify(report,null,2));
}
report.pass=report.runs.length===tiers.length*seeds.length&&report.runs.every(r=>r.exit===0&&r.data?.pass);fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({pass:report.pass,runs:report.runs.map(r=>({tier:r.tier,seed:r.seed,exit:r.exit,first:r.data?.firstFailure,coverage:r.data?.coverage}))}));if(!report.pass)process.exitCode=1;
