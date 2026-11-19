// NQWIN2: serial paired packaged-GPU runs. Invoke through gpulock.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/WIN_SHARED'));
const logs=path.resolve(arg('logs','/Users/macstudio/hp-world-work/jobs-out/NQWIN2'));
const cameras='N124,N039,N037,N047,N085,N146,yard_north,yard_east,yard_south,yard_west,D7_veranda_0,D8_veranda_1,D7_inside,D8_inside';
const prefix=arg('prefix','win2_'),reports=[];
for(let run=1;run<=3;run++)for(const [kind,build] of [['base',arg('base','E/dist-base')],['candidate',arg('candidate','E/dist')]]){
  const label=prefix+kind+'_r'+run,log=fs.openSync(path.join(logs,label+'.log'),'w');
  const r=spawnSync(process.execPath,['tools/qa/nqwin/capture.mjs','--build',build,'--out',out,'--label',label,'--cameras',run===1?cameras:'yard_west'],{stdio:['ignore',log,log],timeout:900000});fs.closeSync(log);
  console.log('NQWIN2_CAPTURE',label,r.status,r.error?.message||'');
  if(r.status!==0)throw Error('Unclean capture: '+label);
  const report=JSON.parse(fs.readFileSync(path.join(out,label+'_capture.json')));reports.push(report);
  fs.writeFileSync(path.join(out,prefix+'benchmark_progress.json'),JSON.stringify(reports,null,2)+'\n');
}
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
const table=[];
for(const tier of [3,1])for(const time of ['day','night']){
  const samples=kind=>reports.filter(r=>r.label.startsWith(prefix+kind)).map(r=>r.runs.find(x=>x.tier===tier&&x.time===time).perf.renderGpu?.medianMs);
  const base=samples('base'),candidate=samples('candidate');if([...base,...candidate].some(x=>!Number.isFinite(x)))throw Error('Missing GPU timer query');
  const calls=kind=>reports.filter(r=>r.label.startsWith(prefix+kind)).map(r=>r.runs.find(x=>x.tier===tier&&x.time===time).perf.frameCalls);
  table.push({tier,time,base,candidate,baseFrameCalls:calls('base'),candidateFrameCalls:calls('candidate'),baseMedian:median(base),candidateMedian:median(candidate),delta:median(candidate)-median(base),baseSpread:[Math.min(...base),Math.max(...base)],candidateSpread:[Math.min(...candidate),Math.max(...candidate)]});
}
fs.writeFileSync(path.join(out,prefix+'timing.json'),JSON.stringify({method:'EXT_disjoint_timer_query_webgl2; sum every render pass per frame; 30 warmup + 150 frames; three paired boots; traffic off',table},null,2)+'\n');
console.log('NQWIN2_TIMING',JSON.stringify(table));
if(table.some(r=>r.delta>.5))process.exitCode=2;
