// Supplemental native stationary/cycle log. The ten frozen headline files are
// untouched. This sampler is checked against the supplied CD8 native logs.
import {writeGzip} from './traffic_cd8_stream.mjs';
const all=[];
process.once('beforeExit',async()=>{if(process.env.CD9_DIAG)await writeGzip(process.env.CD9_DIAG,all);});
export function observe(t){
  const update=t.update,open=new Map(),cycleMap=new Map();
  const row={center:null,maxStationary:0,episodes:[],openEpisodes:[],cycles:[],recovered:0};all.push(row);
  t.update=function(...args){
    const result=update(...args),now=args[1];row.center??=[args[2].x,args[2].z];
    const present=new Set(t.agents);
    for(const [a,e] of open)if(!present.has(a)){e.end=now;e.ended=a.kill?'removed':'left bubble';row.episodes.push(e);open.delete(a);}
    for(const a of t.agents){if(a.type==='walk')continue;const st=a.stationary||0;row.maxStationary=Math.max(row.maxStationary,st);
      let e=open.get(a);
      if(e&&st<e.lastStationary){e.end=now;e.ended='made >=1 m progress';row.episodes.push(e);open.delete(a);e=null;}
      if(st>60&&!e){e={id:a.audioId,type:a.type,start:now-st,firstObserved:now,location:[a.x,a.z],edge:a.e,dir:a.dir,max:st,lastStationary:st};open.set(a,e);}
      if(e){e.max=Math.max(e.max,st);e.lastStationary=st;e.end=now;}
    }
    for(const c of t.junctionControl.findWaitCycles?.(t.agents)||[]){
      const ids=c.map(a=>a.audioId),key=[...ids].sort((a,b)=>a-b).join(',');let r=cycleMap.get(key);
      if(!r){r={ids,start:now,end:now,samples:0,location:c.map(a=>[a.x,a.z]),edges:c.map(a=>a.e)};cycleMap.set(key,r);row.cycles.push(r);}
      r.end=now;r.samples++;
    }
    row.openEpisodes=[...open.values()];row.recovered=t.stats().recovered;
    return result;
  };
  return t;
}
