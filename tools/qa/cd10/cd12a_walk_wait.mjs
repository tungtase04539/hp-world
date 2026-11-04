// Read-only hooks, injected into a disposable sealed QA source, never product code.
import {createHash} from 'node:crypto';
import {writeGzip} from '../traffic_cd8_stream.mjs';

const attempts=new WeakMap(),replans=new WeakMap(),all=[],finishers=[];
process.once('beforeExit',async()=>{
  for(const finish of finishers)finish();
  if(process.env.CD12A_WALK_OUT)await writeGzip(process.env.CD12A_WALK_OUT,all);
});
const mod=(v,C)=>(v%C+C)%C;
export function walkAttempt(a,c,mouth,need,phase,arm,jc,now){
  const C=phase.plan.C||60,w=phase.plan.walk?.[arm?.ph??c.phase??0];
  const W=w?mod(w[1]-w[0],C):0;
  attempts.set(a,{now,junction:[c.j.x,c.j.z],signal:!!c.j.signal,mouth,need,W,C,
    walk:phase.walk,walkRemaining:phase.walkRemaining,owners:c.j.signal?jc.ownersTowards(c,arm):false,
    court:jc.walkTurnbackBoxes.has(c.j),roundWaitAt:a.roundWaitAt??null});
}
export function walkReplan(a,now){if(a.type==='walk')replans.set(a,now);}

// Same physical projection and SHA-256 as pose_motion.mjs (the motion.py runner).
const keys=['audioId','type','e','dir','s','x','z','y','h','v','lim','latCur','prevLat','rb','prevRb','pk','avoid','avT','stationary','holdReason','progressAt','progressS','progressEdge','progressDir','replanAt','routeLane','lane','crossDone'];
const route=n=>n&&[n.e,n.dir,n.lane,n.cos,n.turn,n.side,n.offset,n.lateral,n.radius,route(n.follow)];
const physical=a=>keys.map(k=>a[k]).concat([route(a.next),a.prev,a.crossing,
  a.mouthCross&&[a.mouthCross.e,a.mouthCross.margin],a.movement&&[a.movement.approach,a.movement.next,a.movement.active,a.movement.grantAt,a.movement.grantOrder]]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const decision=a=>[a.e,a.dir,a.s,a.x,a.z,a.v,a.latCur,a.side,a.crossDone,route(a.next),
  a.crossing&&[a.crossing.t,a.crossing.duration],a.mouthCross&&[a.mouthCross.e,a.mouthCross.margin]];
const observers=new WeakMap();
export function traceCrossing(a,dt,step,jc,now){
  const before=decision(a),result=step(a,dt),after=decision(a),row=observers.get(jc);
  // Store admission, give-up and first stop decisions; ordinary crossing progress
  // remains in the all-agent state hashes. No writes to agents/controllers.
  const event=before[0]!==after[0]||before[1]!==after[1]||before[8]!==after[8]||
    JSON.stringify(before[9])!==JSON.stringify(after[9])||!!before[10]!==!!after[10]||
    !!before[11]!==!!after[11]||before[5]>.05&&after[5]<=.05;
  if(row&&event)row.decisions.push({now,id:a.audioId,type:a.type,position:[a.x,a.z],
    before,after,attempt:attempts.get(a)||null});
  return result;
}
export function observeWalk(t){
  const row={center:null,seconds:0,samples:0,crossings:{},episodes:[],decisions:[],
    maxReplanWait:0,maxReplanEpisode:0,replanEvents:0,hashes:[],motionHashes:[],overlap:{samples:0,hits:0,examples:[]}};
  all.push(row);observers.set(t.junctionControl,row);
  const tracked=new Map(),update=t.update;let frame=0;
  const control=a=>t.junctionControl.walkControls.get(a.e*2+a.dir)||t.junctionControl.controls.get(a.e*2+a.dir);
  const finish=(a,s,end)=>{if(s?.duration>0)row.episodes.push({...s,id:a.audioId,end});};
  t.update=function(...args){
    const result=update.apply(t,args),now=args[1];row.center??=[args[2].x,args[2].z];row.seconds=now;row.samples++;
    const live=new Set(t.agents);
    for(const [a,s] of tracked)if(!live.has(a)){finish(a,s,'removed');tracked.delete(a);}
    for(const a of t.agents){
      if(a.type!=='walk')continue;
      const c=control(a),last=attempts.get(a),attempt=last&&now-last.now<=.21?last:null;
      const near=c&&Math.hypot(a.x-c.j.x,a.z-c.j.z)<=40;
      const junction=near?[c.j.x,c.j.z]:attempt?.junction;
      const stopped=a.v<=.05&&!a.crossing&&!a.mouthCross;
      let s=tracked.get(a);
      if(!stopped){if(s){finish(a,s,'moving');tracked.delete(a);}continue;}
      if(!s){s={start:now,duration:0,position:[a.x,a.z],junction:junction||null,causes:{},attempts:[],edges:[],replanSeconds:0,replanAt:null,hadReplan:false};tracked.set(a,s);}
      const dt=now-(s.last??now);s.last=now;s.duration=now-s.start;
      if(junction&&!s.junction)s.junction=junction;
      const cause=attempt?(attempt.signal?(attempt.need>attempt.W?'window infeasible':attempt.owners?'ownersTowards':'red/late window'):
        attempt.court?'court clock':'other unsignalised'):'other';
      s.causes[cause]=(s.causes[cause]||0)+dt;
      const edge=t.graph.edges[a.e],edgeKey=[edge.osmId,a.dir];
      if(JSON.stringify(s.edges.at(-1)?.edge)!==JSON.stringify(edgeKey))s.edges.push({now,edge:edgeKey,roundWaitAt:a.roundWaitAt??null});
      if(attempt){
        const old=s.attempts.at(-1),key=JSON.stringify([cause,attempt.roundWaitAt,attempt.owners,attempt.need]);
        if(old?.key!==key)s.attempts.push({key,...attempt});
      }
      if(replans.get(a)===now){row.replanEvents++;s.hadReplan=true;s.replanAt??=now;}
      const due=(a.replanRequest||a.stationary>(a.holdReason==='exitFull'||a.holdReason==='noExit'?20:90))&&a.next&&!a.controlPassed;
      if(s.hadReplan&&due){s.replanSeconds+=dt;row.maxReplanWait=Math.max(row.maxReplanWait,s.replanSeconds);}
      if(s.hadReplan)row.maxReplanEpisode=Math.max(row.maxReplanEpisode,s.duration);
      if(s.junction){
        const k=s.junction.map(v=>v.toFixed(3)).join(','),r=row.crossings[k]??={junction:s.junction,max:0,walker:null};
        if(s.duration>=r.max){r.max=s.duration;r.walker={id:a.audioId,start:s.start,position:s.position,causes:{...s.causes}};}
      }
    }
    if(process.env.CD12A_HASHES==='1'){
      const states=t.agents.map(physical),owners=[...t.junctionControl.state.values()].map(s=>[
        [...s.owners].map(a=>a.audioId),[...s.pedestrians].map(([a,arm])=>[a.audioId,arm?.O,arm?.d])]);
      const value=hash([states,owners]);row.hashes.push(value);
      if(frame%2===0&&row.motionHashes.length<1200)row.motionHashes.push(value);
    }
    if(frame%2===0)for(const a of t.agents){
      if(a.type!=='walk'||!a.crossing&&!a.mouthCross)continue;
      row.overlap.samples++;
      for(const b of t.agents){if(b.type==='walk'||b.kill)continue;
        const dx=a.x-b.x,dz=a.z-b.z,forward=dx*Math.sin(b.h)+dz*Math.cos(b.h),side=dx*Math.cos(b.h)-dz*Math.sin(b.h);
        const length=b.type==='car'?(b.kind==='van'||b.kind==='truck'?2.9:2.25):1.05,width=b.type==='car'?1:.48;
        if(Math.abs(forward)<length+.2&&Math.abs(side)<width+.2){row.overlap.hits++;if(row.overlap.examples.length<20)row.overlap.examples.push({now,walker:a.audioId,vehicle:b.audioId,position:[a.x,a.z]});}
      }
    }
    frame++;return result;
  };
  finishers.push(()=>{for(const [a,s]of tracked)finish(a,s,'end of run');});
  return t;
}
