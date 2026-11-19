// NQWIN2: predeclared baseline boots plus three boots of one immutable package.
// Invoke through gpulock; this never builds, deploys, or changes either package.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const out='/Users/macstudio/hp-world-work/jobs-out/WIN_SHARED',logs='/Users/macstudio/hp-world-work/jobs-out/NQWIN2';
const baseLabels=['win2_final_base_r1','win2_final_base_r2','win2_release_base_r1'];
const read=label=>JSON.parse(fs.readFileSync(path.join(out,label+'_capture.json')));
const base=baseLabels.map(read),candidate=[];
for(const r of base){assert.ok(r.version.sha.startsWith('d5c6fe756'));assert.equal(r.runs.length,4);assert.ok(r.runs.every(x=>x.ok&&x.pageErrors.length===0&&x.traffic==='off'));}
const build=path.resolve(process.argv[2]||'E/dist-next'),sha=JSON.parse(fs.readFileSync(path.join(build,'version.json'))).sha;
fs.writeFileSync(path.join(out,'win2_accept_protocol.json'),JSON.stringify({candidateSha:sha,baseLabels,baseSha:base[0].version.sha,chosenBeforeCandidateRuns:true,build},null,2)+'\n');
for(let run=1;run<=3;run++){
  const label='win2_accept_candidate_r'+run,fd=fs.openSync(path.join(logs,label+'.log'),'w');
  const cameras=run===1?'N124,N039,N037,N047,N083,N085,N146,yard_north,yard_east,yard_south,yard_west,D7_veranda_0,D8_veranda_1,D7_inside,D8_inside':'yard_west';
  const r=spawnSync(process.execPath,['tools/qa/nqwin/capture.mjs','--build',build,'--expect-commit',sha,'--label',label,'--out',out,'--cameras',cameras],{stdio:['ignore',fd,fd],timeout:1800000});fs.closeSync(fd);
  console.log('NQWIN2_CERTIFY_CAPTURE',label,r.status,r.error?.message||'');assert.equal(r.status,0,label);
  candidate.push(read(label));
}
const median=a=>a.slice().sort((a,b)=>a-b)[1],table=[];
for(const tier of [3,1])for(const time of ['day','night']){
  const rows=reports=>reports.map(r=>r.runs.find(x=>x.tier===tier&&x.time===time));
  const a=rows(base),b=rows(candidate),aa=a.map(r=>r.perf.renderGpu.medianMs),bb=b.map(r=>r.perf.renderGpu.medianMs);
  assert.ok([...aa,...bb].every(Number.isFinite));
  table.push({tier,time,base:aa,candidate:bb,baseMedian:median(aa),candidateMedian:median(bb),delta:median(bb)-median(aa),baseSpread:[Math.min(...aa),Math.max(...aa)],candidateSpread:[Math.min(...bb),Math.max(...bb)],baseFrameCalls:a.map(r=>r.perf.frameCalls),candidateFrameCalls:b.map(r=>r.perf.frameCalls)});
}
const report={candidateSha:sha,baseLabels,candidateLabels:candidate.map(r=>r.label),method:'Three predeclared NQFINAL boots and three final candidate boots; EXT_disjoint_timer_query_webgl2 summed across every render pass per frame; 30 warmup + 150 samples; traffic off',table};
fs.writeFileSync(path.join(out,'win2_accept_timing.json'),JSON.stringify(report,null,2)+'\n');console.log('NQWIN2_ACCEPT_TIMING',JSON.stringify(table));
if(table.some(r=>r.delta>.5))process.exitCode=2;
