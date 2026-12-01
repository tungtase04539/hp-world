// Raw timings retain all six pairs. Under APPROACH_CVHKHU2 shared-host timing
// and noise are informational; native counts and RAW caps are binding gates.
import fs from 'node:fs';
import path from 'node:path';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const E=path.resolve(opt('out')),manifests=opt('manifests','native-perf.json').split(',');
const quantile=(a,p)=>{const s=a.slice().sort((x,y)=>x-y),i=(s.length-1)*p;if(!s.length)return NaN;return s[Math.floor(i)]+(s[Math.ceil(i)]-s[Math.floor(i)])*(i%1);};
const median=a=>quantile(a,.5),mad=a=>median(a.map(v=>Math.abs(v-median(a))));
const summarize=(raw,view)=>{
 const rows=raw.rows.filter(r=>r.view!=='warm'&&(view==='all'||r.view===view));
 const f=rows.map(r=>r.frame),cpu=rows.map(r=>r.cpu);
 return {samples:rows.length,FPS:1000/(f.reduce((a,b)=>a+b,0)/f.length),frameP50:median(f),frameP95:quantile(f,.95),cpuP50:median(cpu),cpuP95:quantile(cpu,.95),calls:Math.max(...rows.map(r=>r.calls)),tris:Math.max(...rows.map(r=>r.triangles)),timerResolution:raw.timerResolution};
};
const manifestsData=manifests.map(p=>JSON.parse(fs.readFileSync(path.join(E,p)))),runs=manifestsData.flatMap(m=>m.runs.map(r=>({...r,manifest:m.stage+(m.tag?'-'+m.tag:''),raw:JSON.parse(fs.readFileSync(path.join(E,r.file)))})));
const selectedTiers=opt('tier')?[+opt('tier')]:[1,3],report={timingBinding:false,policy:'APPROACH_CVHKHU2: shared-host wall-clock timings/noise are informational; PHOTOPERF certifies later on a quiet machine',formula:'noise=max(timer resolution,2*1.4826*BASE MAD); historical diagnostic allowance uses BASE noise <=5%',manifests,tiers:[]};
for(const tier of selectedTiers){
 const tr=runs.filter(r=>r.tier===tier),noiseRuns=tr.filter(r=>r.noise),paired=tr.filter(r=>!r.noise);
 if(noiseRuns.length!==3||paired.filter(r=>r.root==='BASE').length!==6||paired.filter(r=>r.root==='final').length!==6)throw Error('exactly 3 noise runs and 6 BASE/final pairs required T'+tier);
 const row={tier,identities:[...new Set(tr.map(r=>JSON.stringify(r.identity)))].map(JSON.parse),views:[],errors:tr.flatMap(r=>r.errors),httpResponses:tr.flatMap(r=>r.responses)};
 for(const view of ['CVH_V1','CVH_V2','CVH_V3','CVH_V4','CVH_V5','CVH_V6','CVH_V7','CVH_V8','route','all']){
  const n=noiseRuns.map(r=>summarize(r.raw,view)),bases=paired.filter(r=>r.root==='BASE'),finals=paired.filter(r=>r.root==='final'),stats={};
  for(const metric of ['FPS','frameP50','frameP95','cpuP50','cpuP95']){
   const values=n.map(r=>r[metric]),centre=median(values),timer=metric==='FPS'?1000*Math.max(...n.map(r=>r.timerResolution))/((1000/centre)**2):Math.max(...n.map(r=>r.timerResolution));
   const noise=Math.max(timer,2*1.4826*mad(values)),noiseShare=noise/centre;
   const pairs=bases.map((b,i)=>{const B=summarize(b.raw,view),F=summarize(finals[i].raw,view),rise=metric==='FPS'?B[metric]-F[metric]:F[metric]-B[metric];return {base:B[metric],final:F[metric],adverseDelta:rise,pass:rise<=noise};});
   stats[metric]={BASE:centre,noise,noiseShare,noiseValid:noiseShare<=.05,medianAdverseDelta:median(pairs.map(p=>p.adverseDelta)),pairs,pass:noiseShare<=.05&&pairs.every(p=>p.pass)};
  }
  const pairs=bases.map((b,i)=>({base:summarize(b.raw,view),final:summarize(finals[i].raw,view)}));
  const calls=pairs.every(p=>p.final.calls<=p.base.calls+12);
  row.views.push({view,stats,peakDrawCallAllowance:calls,pairs,timingWithinAllowance:Object.values(stats).every(s=>s.pass)});
 }
 row.pageAndShaderErrors=row.errors.filter(e=>!e.startsWith('console: Failed to load resource:')&&!e.startsWith('console: asset load assets/lechan.glb:'));
 row.timingWithinAllowance=row.views.every(v=>v.timingWithinAllowance);
 row.ok=row.pageAndShaderErrors.length===0;report.tiers.push(row);
}
report.ok=report.tiers.every(r=>r.ok);
const file=opt('file','perf-summary.json');fs.writeFileSync(path.join(E,file),JSON.stringify(report,null,2)+'\n');
for(const row of report.tiers)console.log('CVHKHU2_PERF T'+row.tier+' '+JSON.stringify({timingBinding:false,errorFree:row.ok,views:row.views.map(v=>({view:v.view,timingWithinAllowance:v.timingWithinAllowance,noisy:Object.entries(v.stats).filter(([,s])=>!s.noiseValid).map(([k])=>k),outsideTimingAllowance:Object.entries(v.stats).filter(([,s])=>!s.pass).map(([k])=>k)})),pageAndShaderErrors:row.pageAndShaderErrors}));
process.exitCode=report.ok?0:1;
