// Read-only companion to the byte-frozen headline observer. No decision calls.
import fs from 'node:fs';
import zlib from 'node:zlib';
const all=[];
process.on('exit',()=>{
  if(process.env.CD7_DIAG)fs.writeFileSync(process.env.CD7_DIAG,zlib.gzipSync(JSON.stringify(all)));
});
const pointers=['leader','rollbackBlocker','slotBlocker','kinematicBlocker','mergeBlocker','conflictBlocker','pathBlocker','yieldBlocker'];
const detail=a=>({id:a.audioId,type:a.type,kind:a.kind,edge:a.e,dir:a.dir,s:a.s,x:a.x,z:a.z,v:a.v,h:a.h,
  hold:a.holdReason,branch:a.__heldBranch,next:a.next&&[a.next.e,a.next.dir,!!a.next.blocked],
  movement:a.movement&&{approach:a.movement.approach,next:a.movement.next,active:a.movement.active,chain:a.movement.chain},
  waits:pointers.flatMap(k=>a[k]&&!a[k].kill?[{reason:k,to:a[k].audioId,edge:a[k].e}]:[])});
export function observe(t,rules){
  const row={maxStationary:0,cycles:[],cycleSamples:0,episodes:[],d4:[]};all.push(row);
  const active=new Map(),cycles=new Map(),held=new Map(),ap=new Map();let frame=0;
  const jc=t.junctionControl,base=t.update,limit=jc.limit;
  jc.limit=(a,seconds)=>{
    const result=limit(a,seconds),c=jc.controls.get(a.e*2+a.dir);
    if(a.type!=='walk'){
      if(!c||!a.signalWaiting)held.delete(a);
      else held.set(a,{flags:(a.holdReason||'legacy').split('+'),branch:a.__heldBranch});
    }return result;
  };
  t.update=(...args)=>{
    const result=base(...args),now=args[1],present=new Set(t.agents);row.center=[args[2].x,args[2].z];
    for(const [a,e] of active)if(!present.has(a)){e.end=now;e.ended='removed';row.episodes.push(e);active.delete(a);held.delete(a);}
    for(const a of t.agents){if(a.type==='walk')continue;const st=a.stationary||0;row.maxStationary=Math.max(row.maxStationary,st);
      let e=active.get(a);if(e&&st<e.last-.5){e.end=now;e.ended='made >=1 m progress';row.episodes.push(e);active.delete(a);e=null;}
      if(st>60&&!e){e={...detail(a),start:now-st,max:st,last:st,end:now,ended:'still stopped at end',causes:{}};active.set(a,e);}
      if(e){e.max=Math.max(e.max,st);e.last=st;e.end=now;const reason=a.holdReason==='conflict'?a.__heldBranch||'conflict':a.holdReason||pointers.find(k=>a[k])||'other';e.causes[reason]=(e.causes[reason]||0)+args[0];}
    }
    for(const c of jc.findWaitCycles?.(t.agents)||[]){const key=c.map(a=>a.audioId).sort((a,b)=>a-b).join(',');let e=cycles.get(key);
      if(!e){e={key,start:now,end:now,samples:0,vehicles:c.map(detail)};cycles.set(key,e);row.cycles.push(e);}e.end=now;e.samples++;row.cycleSamples++;
    }
    row.openEpisodes=[...active.values()];
    if(frame++%5===0){
      const fronts=new Map();
      for(const a of t.agents){if(a.type==='walk')continue;const ref=a.e*2+a.dir,c=jc.controls.get(ref);
        if(c?.j.signal&&a.controlPassed!==c&&c.stop-a.s>-1&&(!fronts.has(ref)||a.s>fronts.get(ref).s))fronts.set(ref,a);
      }
      for(const [ref,c]of jc.controls){if(!c.j.signal||Math.hypot(c.j.x-args[2].x,c.j.z-args[2].z)>=200)continue;
        let r=ap.get(ref);if(!r){r={ref,green:0,held:0,still:0,flags:{},branches:{}};ap.set(ref,r);row.d4.push(r);}
        if(rules.signalPhase(c,now).vehicle!==2)continue;r.green+=.25;const a=fronts.get(ref);
        if(!a||c.stop-rules.vehicleHalfLength(a)-.7-a.s>3||a.v>.5)continue;
        const h=held.get(a);if(!h){r.still+=.25;continue;}r.held+=.25;
        const flags=h.flags.slice();if(flags.includes('conflict')&&h.branch==='collides')flags.splice(flags.indexOf('conflict'),1,'collides');
        const key=flags.join('+');r.flags[key]=(r.flags[key]||0)+.25;
        const branch=h.flags.includes('conflict')?h.branch||'conflict':h.flags.join('+');r.branches[branch]=(r.branches[branch]||0)+.25;
      }
    }return result;
  };return t;
}
