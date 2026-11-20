// NQROOMS2: paired packaged boots; invoke this driver through gpulock.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/ROOMS2_SHARED'));
const logs=path.resolve(arg('logs','/Users/macstudio/hp-world-work/jobs-out/NQROOMS2'));
const prefix=arg('prefix','rooms2_accept_'),reports=[];
for(let run=1;run<=3;run++)for(const [kind,build]of [['base',arg('base','E/dist-base')],['candidate',arg('candidate','E/dist')]]){
  const label=prefix+kind+'_r'+run,log=fs.openSync(path.join(logs,label+'.log'),'w');
  const args=['tools/qa/nqrooms2/capture.mjs','--build',build,'--out',out,'--label',label];
  if(run!==1)args.push('--cameras','yard_west,D7_veranda_0');
  if(kind==='candidate')args.push('--closure-test','1');
  const result=spawnSync(process.execPath,args,{stdio:['ignore',log,log],timeout:1200000});fs.closeSync(log);
  console.log('NQROOMS2_CAPTURE',label,result.status,result.error?.message||'');
  if(result.status!==0)throw Error('Unclean capture: '+label);
  const report=JSON.parse(fs.readFileSync(path.join(out,label+'_capture.json')));reports.push(report);
  fs.writeFileSync(path.join(out,prefix+'benchmark_progress.json'),JSON.stringify(reports,null,2)+'\n');
}
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)],table=[];
for(const tier of [3,1])for(const time of ['day','night'])for(const camera of ['yard_west','D7_veranda_0']){
  const runs=kind=>reports.filter(r=>r.label.startsWith(prefix+kind)).map(r=>r.runs.find(x=>x.tier===tier&&x.time===time).perfs[camera]);
  const base=runs('base').map(r=>r.renderGpu?.medianMs),candidate=runs('candidate').map(r=>r.renderGpu?.medianMs);
  if([...base,...candidate].some(x=>!Number.isFinite(x)))throw Error('Missing GPU timer query');
  table.push({tier,time,camera,base,candidate,baseMedian:median(base),candidateMedian:median(candidate),delta:median(candidate)-median(base),baseSpread:[Math.min(...base),Math.max(...base)],candidateSpread:[Math.min(...candidate),Math.max(...candidate)],baseFrameCalls:runs('base').map(r=>r.frameCalls),candidateFrameCalls:runs('candidate').map(r=>r.frameCalls)});
}
fs.writeFileSync(path.join(out,prefix+'timing.json'),JSON.stringify({method:'EXT_disjoint_timer_query_webgl2; sum every render pass per frame; 30 warmup + 150 measured frames; three paired boots; traffic off',table},null,2)+'\n');
console.log('NQROOMS2_TIMING',JSON.stringify(table));
if(table.some(r=>r.delta>.4))process.exitCode=2;
