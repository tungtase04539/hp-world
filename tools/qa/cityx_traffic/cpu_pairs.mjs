// Unmodified traffic_cpu_ab.mjs, serial fresh processes, alternating AB/BA.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {sha} from './canonical.mjs';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const before=path.resolve(opt('before','/work/e5-base')),after=path.resolve(opt('after','/work/repo')),tier=+opt('tier',1),pairs=+opt('pairs',8),minutes=+opt('minutes',4),out=path.resolve(opt('out','/work/evidence/e5b/cpu-off'));
fs.mkdirSync(out,{recursive:true});
const report={before,after,tier,pairs,minutes,node:process.version,seeds:[1,2,3,1,2,3,1,2],runnerSha:sha(fs.readFileSync(path.join(before,'tools/qa/traffic_cpu_ab.mjs'))),rows:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));save();
try{
 assert.equal(sha(fs.readFileSync(path.join(after,'tools/qa/traffic_cpu_ab.mjs'))),report.runnerSha,'runner modified');assert.equal(tier,1);assert.equal(pairs,8);assert.equal(minutes,4);
 for(let pair=0;pair<pairs;pair++){
  const order=pair%2?['after','before']:['before','after'],seed=report.seeds[pair],row={pair,seed,order,sides:{},hostLoadStart:os.loadavg()};report.rows.push(row);save();
  for(const side of order){const root=side==='before'?before:after,raw=path.join(out,`${pair}-${side}.json`);
   const tierCheck=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',"import {TIER} from './js/device.js'; console.log(JSON.stringify({actual:TIER}));"],{cwd:root,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:10000});
   assert.equal(tierCheck.status,0);assert.equal(JSON.parse(tierCheck.stdout).actual,tier);
   const command=['--import','./tests/net/register.mjs','tools/qa/traffic_cpu_ab.mjs','--seed',String(seed),'--minutes',String(minutes),'--out',raw];
   const start=Date.now(),p=spawnSync(process.execPath,command,{cwd:root,env:{...process.env,ROOT:root,HP_TIER:String(tier)},encoding:'utf8',timeout:280000,maxBuffer:4*1024*1024});
   fs.writeFileSync(raw+'.log',(p.stdout||'')+(p.stderr||''));row.sides[side]={root,command,environment:{ROOT:root,HP_TIER:tier},actualTier:tier,exit:p.status,error:p.error?.message,wallMs:Date.now()-start,hostLoadEnd:os.loadavg()};save();assert.equal(p.status,0,`${side} pair${pair}`);
   const data=JSON.parse(fs.readFileSync(raw));assert.equal(data.tier,tier);assert.equal(data.results.length,3);for(const r of data.results){assert.equal(r.frames,minutes*3600);assert.ok(r.meanMs>0&&r.hostCpu.samples.length>0);}
   row.sides[side].data=data;fs.writeFileSync(raw+'.gz',gzipSync(fs.readFileSync(raw)));fs.unlinkSync(raw);save();
  }
  const a=row.sides.before.data.results,b=row.sides.after.data.results;row.ratio=b.reduce((s,r)=>s+r.meanMs,0)/a.reduce((s,r)=>s+r.meanMs,0);row.perArea=a.map((r,i)=>({center:r.center,ratio:b[i].meanMs/r.meanMs,before:r.meanMs,after:b[i].meanMs}));save();
 }
 const ratios=report.rows.map(r=>r.ratio),sorted=[...ratios].sort((a,b)=>a-b);report.pooledPercent=(ratios.reduce((a,b)=>a+b,0)/ratios.length-1)*100;report.medianPercent=((sorted[3]+sorted[4])/2-1)*100;
 report.perArea=report.rows[0].perArea.map((r,i)=>({center:r.center,meanPercent:(report.rows.reduce((s,row)=>s+row.perArea[i].ratio,0)/pairs-1)*100}));report.pass=Math.abs(report.pooledPercent)<=1;
}catch(error){report.error=error.stack;}finally{save();console.log(JSON.stringify({pass:report.pass,pooledPercent:report.pooledPercent,medianPercent:report.medianPercent,perArea:report.perArea,error:report.error}));if(!report.pass)process.exitCode=1;}
