// Read-only observations injected only into a disposable, source-bound QA copy.
import {writeGzip} from '../traffic_cd8_stream.mjs';
const all=[], decisions=new WeakMap(), replans=new WeakMap();
export function recordWaitDecision(a,c,mouth,need,phase,arm,clear,now,owners){
  decisions.set(a,{c,mouth,need,window:windowLength(phase.plan,arm?.ph??c.phase),
    walk:phase.walk,remaining:phase.walkRemaining,clear,owners,now});
}
export function recordWalkReplan(a,now){if(a.type==='walk')replans.set(a,now);}
function windowLength(p,ph){const C=p?.C||60,w=p?.walk?.[ph??0];return w?((w[1]-w[0])%C+C)%C:0;}
const point=j=>[j.x,j.z],key=j=>point(j).map(x=>x.toFixed(3)).join(',');
function details(a,t,d){
  const e=t.graph.edges[a.e];return {id:a.audioId,type:a.type,position:[a.x,a.z],osmId:e.osmId,
    heading:a.h,s:a.s,dir:a.dir,walkV:a.walkV,latCur:a.latCur,lat01:a.lat01,roundWaitAt:a.roundWaitAt,
    next:a.next&&{osmId:t.graph.edges[a.next.e].osmId,dir:a.next.dir,cos:a.next.cos},
    decision:d&&{mouth:d.mouth,need:d.need,window:d.window,walk:d.walk,remaining:d.remaining,
      owners:d.owners,clear:d.clear,time:d.now},replanAt:a.replanAt,replanRequest:a.replanRequest};
}
export function observeWait(t){
  const update=t.update,open=new Map(),replanOpen=new Map(),stationary=new Map();
  const row={center:null,seconds:0,episodes:[],junctions:{},replanMax:0,replanStationaryMax:0,replanEpisodes:[],crossings:0,bodyOverlaps:0,bodyExamples:[]};all.push(row);
  const controls=[...new Set([...t.junctionControl.walkControls.values(),...t.junctionControl.controls.values()])];
  function close(a,reason){const r=open.get(a);if(!r)return;r.ended=reason;row.episodes.push(r);open.delete(a);}
  t.update=function(...args){
    const result=update.apply(t,args),now=args[1],dt=args[0];row.seconds=now;row.center??=[args[2].x,args[2].z];
    const live=new Set(t.agents);
    for(const a of open.keys())if(!live.has(a))close(a,'removed');
    for(const [a,r]of replanOpen)if(!live.has(a)){row.replanEpisodes.push(r);replanOpen.delete(a);}
    for(const a of stationary.keys())if(!live.has(a))stationary.delete(a);
    for(const a of t.agents){
      if(a.type!=='walk')continue;
      const stopped=a.v<=.05&&!a.crossing&&!a.mouthCross;
      const d=decisions.get(a),fresh=d&&now-d.now<.251;
      let c=fresh?d.c:(t.junctionControl.walkControls.get(a.e*2+a.dir)||t.junctionControl.controls.get(a.e*2+a.dir));
      if(!c||Math.hypot(a.x-c.j.x,a.z-c.j.z)>40)c=controls.find(c=>Math.hypot(a.x-c.j.x,a.z-c.j.z)<=40);
      if(c){const k=key(c.j),j=row.junctions[k]??={position:point(c.j),signal:!!c.j.signal,court:t.junctionControl.walkTurnbackBoxes.has(c.j),max:0,walkers:[],crossings:0};
        if(!j.walkers.includes(a.audioId))j.walkers.push(a.audioId);
        if(a.crossing||a.mouthCross){j.crossings++;row.crossings++;}
      }
      if(stopped&&c){
        const k=key(c.j);let r=open.get(a);
        if(r&&r.junction!==k){close(a,'different junction');r=null;}
        if(!r){r={...details(a,t,fresh?d:null),junction:k,start:now,end:now,seconds:0,causes:{},transitions:[]};open.set(a,r);}
        const cause=fresh&&!d.clear?(d.owners?'ownersTowards':c.j.signal&&d.need>d.window?'window infeasible':t.junctionControl.walkTurnbackBoxes.has(c.j)?'court clock':c.j.signal?'signal phase':'other'):'other';
        r.end=now;r.seconds=now-r.start+dt;r.causes[cause]=(r.causes[cause]||0)+dt;
        const signature=[a.e,a.dir,a.roundWaitAt,cause,a.next?.e,a.next?.dir].join('/');
        if(signature!==r.signature){r.signature=signature;r.transitions.push({time:now,cause,...details(a,t,fresh?d:null)});}
        row.junctions[k].max=Math.max(row.junctions[k].max,r.seconds);
      }else close(a,stopped?'outside 40m':'moving or crossing');
      // Replan state is observed from entry into the actual replan block, and
      // from its live retry deadline/request. It is not inferred from age alone.
      const replan=stopped&&(replans.get(a)===now||a.replanRequest||a.replanAt>now*1000);
      if(stopped){let r=stationary.get(a);if(!r){r={start:now,seen:false};stationary.set(a,r);}
        r.seen ||= replan;
        if(r.seen&&now-r.start+dt>row.replanStationaryMax){row.replanStationaryMax=now-r.start+dt;row.replanStationaryExample={...details(a,t,fresh?d:null),start:r.start,end:now,seconds:row.replanStationaryMax};}
      }else stationary.delete(a);
      const waitEpisode=open.get(a);if(waitEpisode)waitEpisode.replanSeen ||= replan;
      if(replan){let r=replanOpen.get(a);if(!r){r={...details(a,t,fresh?d:null),start:now,end:now,seconds:0};replanOpen.set(a,r);}
        r.end=now;r.seconds=now-r.start+dt;row.replanMax=Math.max(row.replanMax,r.seconds);
      }else if(replanOpen.has(a)){row.replanEpisodes.push(replanOpen.get(a));replanOpen.delete(a);}
      if(a.crossing||a.mouthCross)for(const b of t.agents){if(b.type==='walk'||b.kill)continue;
        const dx=a.x-b.x,dz=a.z-b.z,sh=Math.sin(b.h),ch=Math.cos(b.h),hl=b.type==='car'?(['van','truck'].includes(b.kind)?2.9:2.25):1.05,hw=b.type==='car'?1:.48;
        if(Math.abs(dx*sh+dz*ch)<hl+.22&&Math.abs(dx*ch-dz*sh)<hw+.22){row.bodyOverlaps++;if(row.bodyExamples.length<30)row.bodyExamples.push({time:now,walker:details(a,t,d),vehicle:{id:b.audioId,type:b.type,x:b.x,z:b.z,h:b.h}});}
      }
    }
    row.openEpisodes=[...open.values()];row.openReplans=[...replanOpen.values()];return result;
  };return t;
}
process.once('beforeExit',async()=>{if(process.env.CD12A_WALK_DIAG)await writeGzip(process.env.CD12A_WALK_DIAG,all);});
