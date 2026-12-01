import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
const rows=[];
process.once('beforeExit',()=>{
  if(!process.env.TRJAM_LOG)return;
  fs.mkdirSync(path.dirname(process.env.TRJAM_LOG),{recursive:true});
  fs.writeFileSync(process.env.TRJAM_LOG,zlib.gzipSync(JSON.stringify(rows)));
});

// Copy evidence only. In particular, never run admission, path or ring-breaker
// methods while observing the physical blockers and pending recovery work.
export function recoverySnapshot(traffic){
  const grid=traffic.junctionControl.gridlock,live=new Set(traffic.agents.filter(a=>!a.kill));
  const sets=[];
  for(const set of grid?.active||[]){
    const members=[...set.members.keys()].filter(a=>live.has(a)),same=new Set(members);
    const physical=members.length>1&&members.every(a=>[a.kinematicBlocker,a.rollbackBlocker]
      .some(b=>b!==a&&same.has(b)));
    const pass=set.pass;
    sets.push({kind:set.kind,ids:members.map(a=>a.audioId).sort((a,b)=>a-b),
      attemptAt:set.attemptAt,acted:!!set.acted,retired:!!set.retired,noAlternate:!!set.noAlternate,
      physical,pass:!pass?'absent':!pass.evaluated?'pending':pass.ineffective?'ineffective':'effective',
      replanned:!!set.replanned,
      members:members.map(a=>({id:a.audioId,stationary:a.stationary||0,
        kinematic:a.kinematicBlocker?.audioId??null,rollback:a.rollbackBlocker?.audioId??null,
        retiring:!!a.gridlockRetire,fade:a.gridlockRetire?.progress??null}))});
  }
  return {stats:grid?{...grid.stats}:null,sets};
}

export function observeTrjam(traffic){
  const update=traffic.update;
  const row={center:null,samples:[],activations:[],gridlock:null,churn:[]};
  const cycles=new Map();
  let previous=new Set();
  let sampleAt=-Infinity,lastLog=0;
  rows.push(row);
  traffic.update=function(...args){
    const result=update(...args),now=args[1],jc=traffic.junctionControl;
    row.center??=[args[2].x,args[2].z];
    const currentIds=new Set(traffic.agents.filter(a=>a.type!=='walk'&&!a.kill).map(a=>a.audioId));
    const bin=Math.floor((now+1e-7)/600);
    const churn=row.churn[bin]??(row.churn[bin]={start:bin*600,end:bin*600+600,spawn:0,despawn:0});
    for(const id of currentIds)if(!previous.has(id))churn.spawn++;
    for(const id of previous)if(!currentIds.has(id))churn.despawn++;
    previous=currentIds;
    const log=jc.state.gridlockLog||[];
    for(const entry of log)if(entry.step>lastLog){row.activations.push(entry);lastLog=entry.step;}
    row.gridlock=jc.gridlock?.stats||null;
    if(now-sampleAt<5&&now>=sampleAt)return result;
    sampleAt=now;
    const road=traffic.agents.filter(a=>a.type!=='walk'&&!a.kill);
    const current=new Set(),mark=new Map(),stack=[];
    function visit(a){
      mark.set(a,1);stack.push(a);
      for(const b of jc.waitGraph.get(a)||[]){
        if(mark.get(b)===1){const key=stack.slice(stack.indexOf(b)).map(v=>v.audioId).sort((a,b)=>a-b).join(',');current.add(key);}
        else if(!mark.has(b))visit(b);
      }
      stack.pop();mark.set(a,2);
    }
    for(const a of road)if(!mark.has(a))visit(a);
    for(const key of cycles.keys())if(!current.has(key))cycles.delete(key);
    for(const key of current)if(!cycles.has(key))cycles.set(key,now);
    row.samples.push({t:now,vehicles:road.length,
      meanSpeed:road.length?road.reduce((sum,a)=>sum+(a.v||0),0)/road.length:0,
      stoppedShare:road.length?road.filter(a=>(a.stationary||0)>10).length/road.length:0,
      over120:road.filter(a=>(a.stationary||0)>120).length,
      cyclesOver60:[...cycles.values()].filter(t=>now-t>60).length,
      recovery:recoverySnapshot(traffic)});
    return result;
  };
  return traffic;
}
