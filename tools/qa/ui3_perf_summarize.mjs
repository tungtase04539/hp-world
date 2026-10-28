// Reads durable complete runs only. Missing/invalid samples remain NO-GO.
import fs from 'node:fs';
import path from 'node:path';
import {compareQuartets} from './ui3_perf_stats.mjs';
const out=path.resolve(process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/u3-perf');
const config=JSON.parse(fs.readFileSync(path.join(out,'config.json'),'utf8'));
const runs=fs.readdirSync(out).filter(f=>/^(igpu|dgpu)-t[13]-q\d+-[0-3]-(off|on)-(pc|touch)\.json$/.test(f)).map(f=>JSON.parse(fs.readFileSync(path.join(out,f),'utf8')));
const summary={base:config.base,head:config.head,method:'2000 paired bootstrap draws of independent complete quartets, seed314159; mean of two OFF and two ON runs per quartet; 95% percentile intervals. FPS lower is worse; time, heap and DOM counts higher are worse. A missing item cannot pass.',expectedRuns:96,validRuns:0,missing:[],invalid:[],sceneMismatches:[],comparisons:[],regressions:[]};
for(const gpu of ['igpu','dgpu'])for(const tier of [1,3])for(const mobile of [false,true]){
  const quartetRows=[];
  for(let q=0;q<3;q++){
    const quartet=[];
    for(let slot=0;slot<4;slot++){
      const name=`${gpu}-t${tier}-q${q}-${slot}-${slot%2?'on':'off'}-${mobile?'touch':'pc'}`;
      const run=runs.find(r=>r.name===name&&r.head===config.head&&r.sourceFingerprint===config.sourceFingerprint);
      if(!run){summary.missing.push(name);continue;}
      if(run.status!=='measured'||run.errors?.length||run.failedResponses?.length||run.networkFailures?.length||run.externalAfter?.length||run.tier!==tier||!(gpu==='igpu'?/Radeon.*890M/i:/RTX 4060/i).test(run.gpu||'')||!run.hostCpu?.length||Math.max(...run.hostCpu)>10){summary.invalid.push(name);continue;}
      quartet.push(run);summary.validRuns++;
    }
    if(quartet.length===4)quartetRows.push(quartet);
  }
  if(quartetRows.length<3)continue;
  const metric=(name,read,lowerWorse=false)=>{
    const values=quartetRows.map(q=>q.map(read));
    if(values.some(q=>q.some(v=>!Number.isFinite(v)))){summary.invalid.push(`${gpu}/tier${tier}/${mobile?'touch':'pc'}/${name}`);return;}
    const comparison={gpu,tier,mobile,metric:name,...compareQuartets(values)};
    comparison.regression=comparison.nonOverlapping&&(lowerWorse?comparison.current<comparison.baseline:comparison.current>comparison.baseline);
    summary.comparisons.push(comparison);if(comparison.regression)summary.regressions.push(comparison);
  };
  metric('hpReadyMs',r=>r.hpReadyMs);metric('startReadyMs',r=>r.startReadyMs);
  for(const [view]of config.views){
    for(let q=0;q<3;q++)for(const key of ['calls','tris'])if(new Set(quartetRows[q].map(r=>r.views[view]?.[key])).size!==1)summary.sceneMismatches.push({gpu,tier,mobile,q,view,key,values:quartetRows[q].map(r=>r.views[view]?.[key])});
    metric(view+'/fps',r=>r.views[view]?.fps,true);metric(view+'/p95',r=>r.views[view]?.p95);metric(view+'/cpuP95Ms',r=>r.views[view]?.cpuP95Ms);
  }
  const ids=['walk-hud','phone-home-day','phone-home-night','phone-map-day','phone-map-night','dialogue-day','dialogue-night','hud-day','hud-night','day-night-transition'];
  for(const id of ids){
    const state=r=>r.states.find(s=>s.id===id);
    metric(id+'/fps',r=>state(r)?.fps,true);metric(id+'/p95',r=>state(r)?.p95);
    for(const key of ['LayoutCountPerSecond','RecalcStyleCountPerSecond','LayoutDurationPerSecond','RecalcStyleDurationPerSecond','JSHeapUsedSize'])metric(id+'/'+key,r=>state(r)?.dom[key]);
  }
}
summary.status=summary.missing.length||summary.invalid.length||summary.sceneMismatches.length||summary.regressions.length?'NO-GO':'GO';
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify({status:summary.status,validRuns:summary.validRuns,expectedRuns:summary.expectedRuns,missing:summary.missing.length,invalid:summary.invalid.length,sceneMismatches:summary.sceneMismatches.length,regressions:summary.regressions.length}));
process.exitCode=summary.status==='GO'?0:2;
