// Independent M-3 observer: record due state separately from actual block entry.
import {writeGzip} from '../traffic_cd8_stream.mjs';
const rows=[],states=new WeakMap(),byController=new WeakMap();
process.once('beforeExit',async()=>{if(process.env.CD12A_M3_OUT)await writeGzip(process.env.CD12A_M3_OUT,rows);});
export function noteReplan(a,jc,now){
  if(a.type!=='walk')return;
  const row=byController.get(jc);if(row)row.entries++;
  states.set(a,now);
}
export function observeReplan(t){
  const row={center:null,entries:0,maxStationaryWhileDue:0,maxStationaryWithBlockEntry:0,maxContinuousDuringReplan:0,examples:[]};
  rows.push(row);byController.set(t.junctionControl,row);
  const track=new Map(),update=t.update;
  t.update=function(...args){
    const result=update.apply(t,args),now=args[1];row.center??=[args[2].x,args[2].z];
    const live=new Set(t.agents);for(const a of track.keys())if(!live.has(a))track.delete(a);
    for(const a of t.agents){
      if(a.type!=='walk')continue;
      if(a.v>.05||a.crossing||a.mouthCross){track.delete(a);continue;}
      let s=track.get(a);
      if(!s){s={at:now,last:now,replanSeconds:0,entered:false};track.set(a,s);}
      if((states.get(a)??-Infinity)>=s.at)s.entered=true;
      const due=(a.replanRequest||a.stationary>(a.holdReason==='exitFull'||a.holdReason==='noExit'?20:90))&&a.next&&!a.controlPassed;
      const duration=now-s.at;
      if(due){s.replanSeconds+=now-s.last;
        if(duration>row.maxStationaryWhileDue){row.maxStationaryWhileDue=duration;row.examples[0]={now,id:a.audioId,position:[a.x,a.z],duration,nativeStationary:a.stationary,entered:s.entered};}}
      if(s.entered)row.maxStationaryWithBlockEntry=Math.max(row.maxStationaryWithBlockEntry,duration);
      row.maxContinuousDuringReplan=Math.max(row.maxContinuousDuringReplan,s.replanSeconds);s.last=now;
    }
    return result;
  };return t;
}
