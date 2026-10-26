import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const out=process.env.PERF_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/perf-next';
const read=name=>fs.existsSync(path.join(out,name))?JSON.parse(fs.readFileSync(path.join(out,name))):null;
const phases=['before','igpu-before','final-igpu','final-dgpu'],runs=Object.fromEntries(phases.map(p=>[p,read(p+'.json')]));
const key=r=>`${r.tier}/${r.spot}/${r.tod}`,fmt=n=>n==null?'—':Number(n).toFixed(2);
const tables=[],paired=[];
for(const [gpu,before,after]of [['890M','igpu-before','final-igpu'],['RTX4060','before','final-dgpu']]){
  tables.push(`### ${gpu}\n\n|TIER|Cảnh|Giờ|rAF p50 ms A→B|CPU submit p50 ms A→B|GPU p50 ms A→B|Calls A→B|\n|---|---|---|---:|---:|---:|---:|`);
  for(const a of runs[before]?.rows??[]){
    const b=runs[after]?.rows.find(r=>key(r)===key(a));
    tables.push(`|${a.tier}|${a.spot}|${a.tod}|${fmt(a.rafMs.p50)}→${fmt(b?.rafMs.p50)}|${fmt(a.render.cpuSubmitMs.p50)}→${fmt(b?.render.cpuSubmitMs.p50)}|${fmt(a.render.gpuMs.p50)}→${fmt(b?.render.gpuMs.p50)}|${a.render.calls.p50}→${b?.render.calls.p50??'—'}|`);
    if(b)paired.push({gpu,key:key(a),before:a,after:b});
  }
  tables.push('');
}
const probes=[];
for(const p of ['final-igpu','final-dgpu'])for(const r of runs[p]?.rows??[]){
  if(r.emptyBatchProbe)probes.push({phase:p,tier:r.tier,spot:r.spot,tod:r.tod,...r.emptyBatchProbe});
}
const median=a=>a.length?a.sort((a,b)=>a-b)[Math.floor(a.length/2)]:null;
const summary={
  runs:Object.fromEntries(phases.map(p=>[p,{rows:runs[p]?.rows.length??0,errors:(runs[p]?.rows??[]).reduce((s,r)=>s+r.errors.length+r.failedResponses.length,0),
    hashesMatch:runs[p]?.sourceHashes?Object.entries(runs[p].sourceHashes).every(([file,hash])=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')===hash):null}])),
  probes,
  uploadReductionPctMedian:median(probes.map(p=>100*(1-p.prefixBytes/p.fullBytes))),
  prefixCpuBeforeMsMedian:median(probes.map(p=>p.beforeCpuMs)),prefixCpuAfterMsMedian:median(probes.map(p=>p.afterCpuMs)),
  maxPixelDelta:probes.length?Math.max(...probes.map(p=>p.maxDelta)):null,
  maxChangedChannels:probes.length?Math.max(...probes.map(p=>p.changedChannels)):null,
  pairedRows:paired.length,
};
fs.writeFileSync(path.join(out,'final-summary.json'),JSON.stringify(summary,null,2));
fs.writeFileSync(path.join(out,'final-matrix.md'),tables.join('\n'));
console.log(JSON.stringify(summary,null,2));
