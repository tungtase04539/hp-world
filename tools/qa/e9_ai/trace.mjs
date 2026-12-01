// Wrap the injected real wall clock and scheduler; do not instrument production.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createGzip,createGunzip} from 'node:zlib';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {options,json,sha,identity,cgroup,delta,memory,signalState,Burners} from './burner.mjs';

const opts=options({root:'.',runs:5,burners:4,out:'',reclassify:''});
if(!opts.out)throw Error('--out is required');
const root=fs.realpathSync(opts.root),out=path.resolve(opts.out);
if(out===root||out.startsWith(root+path.sep))throw Error('Evidence must be outside source root');
fs.mkdirSync(out,{recursive:true});
if(fs.existsSync(path.join(out,'summary.json')))throw Error('Refusing to overwrite a trace');
// Reclassify existing diagnostics without running searches or starting burners.
// Inputs and their original labels remain byte-identical for provenance.
if(opts.reclassify) {
  const source=fs.realpathSync(opts.reclassify),prior=JSON.parse(fs.readFileSync(path.join(source,'summary.json'),'utf8'));
  if(out===source||out.startsWith(source+path.sep))throw Error('Replay output must be separate from the original trace');
  const replay={kind:'E9b trace reclassification',identity:identity(root,'tests/j13b_ai.test.mjs'),source,
    originalSummaryHash:sha(path.join(source,'summary.json')),originalClasses:prior.classes,
    classes:{P:0,S:0,C:0},unclassified:0,nearMisses:0,searches:0,rawFiles:[],classifications:[],captureStatus:prior.status};
  for(const run of prior.runs) {
    const raw=path.join(source,path.basename(run.rawFile));replay.rawFiles.push({file:raw,sha256:sha(raw)});
    for await(const line of createInterface({input:fs.createReadStream(raw).pipe(createGunzip()),crlfDelay:Infinity})) {
      if(!line)continue;
      const row=JSON.parse(line),classification=classify(row);replay.searches++;
      if(classification){
        if(classification.kind===null)replay.unclassified++;else replay.classes[classification.kind]++;
        if(classification.nearMiss)replay.nearMisses++;
        replay.classifications.push({run:row.run,level:row.level,ply:row.ply,elapsedMs:row.elapsedMs,timeCap:row.timeCap,
          original:row.classification,...classification});
      }
    }
  }
  replay.status=replay.captureStatus==='COMPLETE'&&replay.unclassified===0?'COMPLETE':'PARTIAL';
  json(path.join(out,'summary.json'),replay);
  console.log(JSON.stringify(replay));process.exitCode=replay.status==='COMPLETE'?0:2;
} else {
const c=await import(pathToFileURL(path.join(root,'js/shared/chess_rules.js')));
const {createAI,scheduleTask,LEVELS}=await import(pathToFileURL(path.join(root,'js/act3d/chess-ai.js')));
function random(seed){let s=seed;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return s>>>0;};}
const middles=[];
{const rng=random(13013),p=c.fromFEN();for(let i=0;i<60;i++){const moves=c.legalMoves(p);if(!moves.length)break;c.make(p,moves[rng()%moves.length]);if(i>=12&&i%2===0)middles.push(c.toFEN(p));}}
let cpuReason=typeof process.threadCpuUsage==='function'?null:'process.threadCpuUsage is missing';
function sample(){const wall=performance.now();let cpu=null;try{if(!cpuReason){const u=process.threadCpuUsage();cpu=(u.user+u.system)/1000;}}catch(error){cpuReason=String(error);}return {wall,cpu};}
const state=signalState(),burners=new Burners(opts.burners),began=performance.now();
const summary={kind:'E9b real-wall trace',options:opts,identity:identity(root,'tests/j13b_ai.test.mjs'),runs:[],classes:{P:0,S:0,C:0},unclassified:0,nearMisses:0,
  classifications:[],status:'PARTIAL',cpuReason,cleanup:null,workload:{levels:[1,2,3],seeds:[124,125,126],pliesPerLevel:200,middles}};
const save=()=>json(path.join(out,'summary.json'),summary);save();
try {
  summary.burnerStart=await burners.start(state);save();
  for(let run=1;run<=opts.runs;run++) {
    if(state.signal)break;
    const rawFile=path.join(out,String(run).padStart(2,'0')+'.jsonl.gz'),gzip=createGzip(),sink=fs.createWriteStream(rawFile);
    gzip.pipe(sink);const written=once(sink,'finish');
    const before=cgroup(),shareBefore=burners.sample(),runRow={run,rawFile,levels:[],searches:0};summary.runs.push(runRow);save();
    try {
      for(let level=1;level<=3;level++) {
        let current=null;
        const point=(p,position)=>{
          if(current.last){const wallMs=p.wall-current.last.wall;
            if(wallMs>4)current.gaps.push({position,pump:current.pumps,read:current.reads,from:current.last.wall,to:p.wall,wallMs,
              includedInElapsed:current.start!==null&&current.last.wall>=current.start,
              cpuMs:p.cpu===null||current.last.cpu===null?null:p.cpu-current.last.cpu});}
          current.last=p;
        };
        const now=()=>{const p=sample();current.reads++;if(current.start===null)current.start=p.wall;point(p,current.firstRead?'inter-pump':'in-slice');current.firstRead=false;return p.wall;};
        const schedule=fn=>{
          const enqueue=sample();
          if(current.last)point(enqueue,'in-slice');
          current.schedules.push({at:enqueue.wall,cpu:enqueue.cpu,remaining:current.start===null?null:current.timeCap-(enqueue.wall-current.start)});
          scheduleTask(()=>{
            current.pumps++;current.firstRead=true;current.last=enqueue;
            const pumpStart=sample();fn();const end=sample();
            // No injected clock calls here. Scheduler tags and envelope reads are external.
            current.pumpDurations.push({pump:current.pumps,wallMs:end.wall-pumpStart.wall,cpuMs:end.cpu===null||pumpStart.cpu===null?null:end.cpu-pumpStart.cpu});
          });
        };
        const ai=createAI({level,seed:123+level,now,schedule});let p=c.fromFEN(),games=1,depths={},nodes=0;
        for(let ply=0;ply<200;ply++) {
          if(state.signal)throw Error('Trace interrupted: '+state.signal);
          if(c.status(p).over){p=c.fromFEN(middles[games++%middles.length]);}
          const beforeFen=c.toFEN(p),key=c.zobrist(p),moves=c.legalMoves(p);
          current={run,level,ply,timeCap:LEVELS[level].timeMs,start:null,reads:0,pumps:0,last:null,firstRead:false,gaps:[],schedules:[],pumpDurations:[],cgroupBefore:cgroup()};
          const r=await ai.search(p).promise;
          assert.ok(moves.includes(r.move),'level '+level+' ply '+ply);assert.equal(c.toFEN(p),beforeFen);assert.equal(c.zobrist(p),key);assert.ok(r.nodes<=r.nodeCap);
          Object.assign(current,{elapsedMs:r.elapsedMs,timeCap:r.timeCap,nodes:r.nodes,nodeCap:r.nodeCap,depth:r.depth,slices:r.slices,cgroupAfter:cgroup()});
          current.cgroupDelta=delta(current.cgroupBefore.stat,current.cgroupAfter.stat);delete current.last;delete current.firstRead;
          current.classification=classify(current);
          if(current.classification){if(current.classification.kind===null)summary.unclassified++;else summary.classes[current.classification.kind]++;
            if(current.classification.nearMiss)summary.nearMisses++;
            summary.classifications.push({run,level,ply,elapsedMs:r.elapsedMs,timeCap:r.timeCap,...current.classification});}
          if(!gzip.write(JSON.stringify(current)+'\n'))await once(gzip,'drain');
          depths[r.depth]=(depths[r.depth]||0)+1;nodes+=r.nodes;c.make(p,r.move);runRow.searches++;
        }
        runRow.levels.push({selfplayLevel:level,plies:200,games,nodes,depths});save();
      }
    } finally {gzip.end();await written;runRow.cgroupBefore=before;runRow.cgroupAfter=cgroup();runRow.cgroupDelta=delta(before.stat,runRow.cgroupAfter.stat);
      runRow.burners=burners.share(shareBefore,burners.sample());runRow.memory=memory();save();}
    if(runRow.burners.pids.some(p=>!p.alive))throw Error('Burner died during trace');
    console.log(JSON.stringify({run,searches:runRow.searches,classes:summary.classes,unclassified:summary.unclassified,nearMisses:summary.nearMisses}));
  }
} catch(error){summary.error=error.stack||String(error);}
finally {
  summary.cleanup=await burners.stop();state.close();summary.signal=state.signal;summary.cpuReason=cpuReason;summary.durationMs=performance.now()-began;
  summary.memory=memory();summary.cgroupAfter=cgroup();summary.sourceHashesAfter=identity(root,'tests/j13b_ai.test.mjs').hashes;
  summary.sourceUnchanged=JSON.stringify(summary.sourceHashesAfter)===JSON.stringify(summary.identity.hashes);
  summary.captureStatus=summary.runs.length===opts.runs&&summary.runs.every(r=>r.searches===600)&&!summary.error&&!state.signal&&summary.sourceUnchanged&&summary.cleanup.allGone&&!summary.cleanup.escalated?'COMPLETE':'PARTIAL';
  summary.status=summary.captureStatus==='COMPLETE'&&summary.unclassified===0?'COMPLETE':'PARTIAL';
  save();console.log(JSON.stringify({status:summary.status,captureStatus:summary.captureStatus,classes:summary.classes,unclassified:summary.unclassified,nearMisses:summary.nearMisses,cleanup:summary.cleanup}));
  process.exitCode=summary.status==='COMPLETE'?0:2;
}
}
function classify(row) {
  if(row.elapsedMs<=row.timeCap+8)return null;
  const overshoot=row.elapsedMs-row.timeCap,deadline=row.start+row.timeCap,end=row.start+row.elapsedMs;
  // Only the part of a gap after the deadline can explain this overshoot.
  const dominant=row.gaps.filter(g=>g.includedInElapsed&&g.wallMs>4).map(g=>({...g,
    overshootOverlapMs:Math.max(0,Math.min(g.to,end)-Math.max(g.from,deadline))})).sort((a,b)=>b.overshootOverlapMs-a.overshootOverlapMs)[0]||null;
  const explained=!!dominant&&dominant.overshootOverlapMs>=overshoot*.75;
  let kind=null,reason;
  if(!explained){kind='C';reason='No >4 ms gap explains at least 75% of overshoot';}
  else if(dominant.position==='inter-pump'){kind='P';reason='Dominant overshoot gap is between enqueue and next pump read';}
  else if(dominant.cpuMs!==null&&Number.isFinite(dominant.cpuMs)&&dominant.cpuMs>=0&&dominant.cpuMs<2){kind='S';reason='Dominant in-slice gap advanced main-thread CPU by <2 ms';}
  else reason='Unclassified: explanatory in-slice gap has unavailable CPU or CPU >=2 ms; neither S nor C is proved';
  return {kind,overshoot,nearMiss:row.elapsedMs<=row.timeCap+16,dominant,explained,reason};
}
