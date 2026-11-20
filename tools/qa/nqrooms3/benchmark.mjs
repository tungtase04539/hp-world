import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const arg=(key,fallback)=>process.argv.includes('--'+key)?process.argv[process.argv.indexOf('--'+key)+1]:fallback;
const out=path.resolve(arg('out','E/gpu')),logs=path.resolve(arg('logs','E/gpu-logs')),prefix=arg('prefix','rooms3_final_'),reports=[];
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(logs,{recursive:true});
for(let run=1;run<=3;run++)for(const [kind,build]of [['base',arg('base','E/dist-base')],['candidate',arg('candidate','E/dist')]]){
  const label=prefix+kind+'_r'+run,saved=path.join(out,label+'_capture.json');
  const cameras=run===1?'yard_west,D7_veranda_0,D8_veranda_0,D6_veranda_0,D6_veranda_1,P12_window_1,P12_window_2,P2_window_1,P2_window_2,P2_window_3':'yard_west,D7_veranda_0';
  const args=['tools/qa/nqrooms3/capture.mjs','--build',build,'--out',out,'--label',label,'--cameras',cameras];
  const deadline=Date.now()+20*60*1000;
  for(let attempt=0;;attempt++){
    const file=path.join(logs,label+(attempt?'.wait'+attempt:'')+'.log'),log=fs.openSync(file,'w');
    // Keep the shared Mac lease heartbeat alive while a capture is running.
    const result=await new Promise(resolve=>{
      const child=spawn(process.execPath,['tools/qa/gpulock.mjs','run','--',process.execPath,...args],{cwd:process.cwd(),stdio:['ignore',log,log],timeout:1800000});
      child.once('error',error=>resolve({status:null,error}));child.once('exit',status=>resolve({status}));
    });fs.closeSync(log);
    console.log('NQROOMS3_CAPTURE',label,result.status,result.error?.message||'');
    if(result.status===0)break;
    const output=fs.readFileSync(file,'utf8');
    if(/GPU lock timeout:/.test(output)&&!output.includes('NQROOMS3_CAPTURE_STAGE')&&Date.now()<deadline){console.log('NQROOMS3_GPU_WAIT',label,'rejoining shared queue before any browser boot');continue;}
    throw Error('Unclean capture: '+label);
  }
  reports.push(JSON.parse(fs.readFileSync(saved)));
  fs.writeFileSync(path.join(out,prefix+'benchmark_progress.json'),JSON.stringify(reports,null,2)+'\n');
}
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)],table=[];
for(const tier of [3,1])for(const time of ['day','night'])for(const camera of ['yard_west','D7_veranda_0']){
  const runs=kind=>reports.filter(r=>r.label.startsWith(prefix+kind)).map(r=>r.runs.find(x=>x.tier===tier&&x.time===time).perfs[camera]);
  const base=runs('base').map(r=>r.frameGpu?.medianMs),candidate=runs('candidate').map(r=>r.frameGpu?.medianMs);
  if([...base,...candidate].some(x=>!Number.isFinite(x)))throw Error('Missing GPU timer query');
  table.push({tier,time,camera,base,candidate,baseMedian:median(base),candidateMedian:median(candidate),delta:median(candidate)-median(base),
    baseFrameCalls:runs('base').map(r=>r.frameCalls),candidateFrameCalls:runs('candidate').map(r=>r.frameCalls)});
}
fs.writeFileSync(path.join(out,prefix+'timing.json'),JSON.stringify({method:'Native EXT_disjoint_timer_query_webgl2; one query encloses the complete frame; 30 warmup + 150 measured frames; three paired fresh boots; traffic off',limitMs:.1,table},null,2)+'\n');
console.log('NQROOMS3_TIMING',JSON.stringify(table));
if(table.some(r=>r.delta>.1))process.exitCode=2;
