import fs from 'node:fs';
import path from 'node:path';
import {options,json,identity,cgroup,delta,memory,signalState,Burners,runChild} from './burner.mjs';

const opts=options({root:'.',file:'tests/j13b_ai.test.mjs',runs:20,burners:4,'per-run-timeout-s':300,'block-timeout-s':3300,out:''});
if(!opts.out) throw Error('--out is required (outside the read-only source root)');
const root=fs.realpathSync(opts.root), out=path.resolve(opts.out);
if(out===root||out.startsWith(root+path.sep)) throw Error('Evidence must be outside source root');
fs.mkdirSync(out,{recursive:true});
if(fs.existsSync(path.join(out,'summary.json'))) throw Error('Refusing to overwrite a block');
const state=signalState(), burners=new Burners(opts.burners), began=performance.now();
const summary={kind:'E9b stress',options:opts,identity:identity(root,opts.file),runs:[],status:'PARTIAL',cleanup:null};
const save=()=>json(path.join(out,'summary.json'),summary);
save();
try {
  summary.burnerStart=await burners.start(state);save();
  const deadline=began+opts['block-timeout-s']*1000;
  for(let run=1;run<=opts.runs;run++) {
    if(state.signal||performance.now()>=deadline){summary.stopReason=state.signal||'block-timeout';break;}
    const id=String(run).padStart(2,'0'), before=cgroup(), shareBefore=burners.sample();
    const row=await runChild([process.execPath,'--test','--test-concurrency=1','--test-reporter=tap',opts.file],
      {root,tapFile:path.join(out,id+'.tap'),stderrFile:path.join(out,id+'.stderr.log'),
        timeoutMs:opts['per-run-timeout-s']*1000,deadline,state});
    row.run=run;row.cgroupBefore=before;row.cgroupAfter=cgroup();row.cgroupDelta=delta(before.stat,row.cgroupAfter.stat);
    row.burners=burners.share(shareBefore,burners.sample());row.memory=memory();
    row.sourceHashesAfter=identity(root,opts.file).hashes;
    row.sourceUnchanged=JSON.stringify(row.sourceHashesAfter)===JSON.stringify(summary.identity.hashes);
    summary.runs.push(row);save();
    console.log(JSON.stringify({run,exit:row.exit,durationMs:row.durationMs,failures:row.failures,complete:row.complete}));
    if(!row.pidGone || row.burners.pids.some(p=>!p.alive)) throw Error('Child cleanup/burner liveness failure');
    if(state.signal||row.stopReason==='block-timeout')break;
  }
} catch(error) {summary.error=error.stack||String(error);}
finally {
  summary.cleanup=await burners.stop();state.close();summary.signal=state.signal;
  summary.durationMs=performance.now()-began;summary.memory=memory();summary.cgroupAfter=cgroup();
  summary.failureCounts={};
  for(const row of summary.runs)for(const name of row.failures)summary.failureCounts[name]=(summary.failureCounts[name]||0)+1;
  const complete=summary.runs.length===opts.runs&&summary.runs.every(r=>r.complete&&r.pidGone&&r.sourceUnchanged&&!r.termination?.escalated);
  summary.status=complete&&!summary.error&&!state.signal&&summary.cleanup.allGone&&!summary.cleanup.escalated?'COMPLETE':'PARTIAL';
  summary.allGreen=summary.status==='COMPLETE'&&summary.runs.every(r=>r.exit===0);save();
  console.log(JSON.stringify({status:summary.status,completed:summary.runs.length,failureCounts:summary.failureCounts,cleanup:summary.cleanup}));
  process.exitCode=summary.status!=='COMPLETE'?2:summary.allGreen?0:1;
}
