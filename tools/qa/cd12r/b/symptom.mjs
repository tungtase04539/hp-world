// Observation only. Hooks are inserted into a sealed QA copy at the actual
// chooseNext/release call sites, never into the working runtime.
import {writeGzip} from '../../traffic_cd8_stream.mjs';
const pending=new WeakMap(), all=[];
const angle=d=>Math.atan2(Math.sin(d),Math.cos(d));
const pose=a=>({x:a.x,z:a.z,h:a.h,e:a.e,dir:a.dir,s:a.s,v:a.v,walkV:a.walkV,
  next:a.next?{e:a.next.e,dir:a.next.dir,blocked:!!a.next.blocked}:null,
  crossing:!!a.crossing,mouth:!!a.mouthCross,retired:!!a.retire?.anchor,
  stationary:a.stationary,progressAt:a.progressAt,replanAt:a.replanAt});

export function noteChoice(a,next,rng){
  if(a.type!=='walk')return;
  let q=pending.get(a);if(!q){q=[];pending.set(a,q);}
  q.push({kind:'chooseNext',id:a.audioId,before:pose(a),
    next:{e:next.e,dir:next.dir,blocked:!!next.blocked},rng:{...rng}});
}
export function noteRelease(a,next,rng){
  if(a.type!=='walk')return;
  let q=pending.get(a);if(!q){q=[];pending.set(a,q);}
  q.push({kind:'release',id:a.audioId,before:pose(a),
    next:{e:next.e,dir:next.dir,blocked:!!next.blocked},rng:{...rng}});
}

function zone(t,a){
  const e=t.graph.edges[a.e],ref=a.e*2+a.dir;
  const c=t.junctionControl.walkControls.get(ref)||t.junctionControl.controls.get(ref);
  const mouthMargin=c?Math.max(a.rb+2,c.a.spec.left+c.a.spec.right+4):a.rb+2;
  const mouth=!!c&&a.s>=e.L-mouthMargin;
  const zebra=!!c?.a.spec.zebra&&Math.abs(a.s-c.stop-2.6)<=.3;
  const curve=!!a.prev&&a.s<a.prevRb+2||!!a.next&&a.s>e.L-a.rb-2;
  return {mouth,zebra,curve,crossing:!!a.crossing||!!a.mouthCross,
    retired:!!a.retire?.anchor,junction:c?[c.j.x,c.j.z]:null,
    pavement:!mouth&&!zebra&&!curve&&!a.crossing&&!a.mouthCross&&!a.retire?.anchor};
}

export function observeSymptom(t,rng){
  const tier=Number(process.env.HP_TIER||2),draw=tier>=3?260:tier===2?230:170;
  const row={center:null,frames:0,seconds:0,rng:[],demand:[],calls:[],reversals:[],
    waits:[],retirements:[],pacing:[],sites:[],maxHeadingStep:0};all.push(row);
  const states=new Map(),update=t.update;
  const sites=(process.env.CD12RB_SITES||'67,142;-39.2,-4.24;-64.938,85.294').split(';').map(s=>s.split(',').map(Number));
  function close(a,s,now,reason){
    if(s.duration>=1)row.waits.push({id:a.audioId,start:s.start,end:now,duration:s.duration,
      x:s.x,z:s.z,zone:s.zone,allPavement:s.allPavement,reason,
      nearSites:sites.map((p,i)=>Math.hypot(s.x-p[0],s.z-p[1])<15?i:-1).filter(i=>i>=0)});
  }
  t.update=function(...args){
    const before=new Map(t.agents.filter(a=>a.type==='walk').map(a=>[a,pose(a)]));
    const result=update.apply(t,args),now=args[1],dt=args[0];
    row.center??=[args[2].x,args[2].z];row.frames++;row.seconds+=dt;
    row.rng.push([now,rng().count,rng().seed]);
    let total=0;const demand=[];
    for(const [j,s]of t.junctionControl.state){
      if(s.pedestrians.size){const ids=[...s.pedestrians].map(([a,arm])=>[a.audioId,arm.ref??arm.e??null]);
        demand.push([j.x,j.z,ids]);total+=ids.length;}
    }
    row.demand.push([now,total,demand]);
    const present=new Set();
    for(const a of t.agents){if(a.type!=='walk')continue;
      const old=before.get(a),z=zone(t,a),visible=!(a.retire?.end<0)&&Math.hypot(a.x-args[2].x,a.z-args[2].z)<=draw;
      let s=states.get(a);
      if(!s){s={x:a.x,z:a.z,start:now,duration:0,zone:z,allPavement:z.pavement,recent:[],route:null};states.set(a,s);}
      present.add(a);
      const calls=pending.get(a)||[];pending.delete(a);
      for(const event of calls){
        event.t=now;event.stationaryPresentedBefore=s.duration;event.zone=z;
        event.crossingDemand=total;row.calls.push(event);
      }
      if(old&&a.e===old.e&&a.dir===(old.dir^1)){
        const e=t.graph.edges[old.e],node=t.graph.nodes[old.dir?e.a:e.b];
        const event={t:now,id:a.audioId,node:[node.x,node.z],before:old,after:pose(a),
          source:s.route?'replan':'other',replan:s.route,stationaryPresentedBefore:s.duration,
          displacement:Math.hypot(a.x-old.x,a.z-old.z),headingStep:Math.abs(angle(a.h-old.h)),zone:z,
          rng:{...rng()},crossingDemand:total,
          nearSites:sites.map((p,i)=>Math.hypot(node.x-p[0],node.z-p[1])<2?i:-1).filter(i=>i>=0)};
        row.reversals.push(event);s.recent=s.recent.filter(v=>now-v.t<=120);s.recent.push(event);
        if(s.recent.filter(v=>v.source==='replan').length>=2&&!s.paced){row.pacing.push({id:a.audioId,t:now});s.paced=true;}
        s.route=null;
      }
      if(old?.next&&(a.e!==old.e||a.dir!==old.dir))s.route=null;
      if(calls.some(v=>v.kind==='release'))s.route=calls.filter(v=>v.kind==='release').at(-1);
      if(old)row.maxHeadingStep=Math.max(row.maxHeadingStep,Math.abs(angle(a.h-old.h)));
      if(old&&!old.retired&&a.retire?.anchor)row.retirements.push({t:now,id:a.audioId,anchor:{...a.retire.anchor},position:pose(a)});
      if(visible&&Math.hypot(a.x-s.x,a.z-s.z)<.2){s.duration=now-s.start;s.allPavement&&=z.pavement;}
      else {close(a,s,now,visible?'moved':'not drawn');s.x=a.x;s.z=a.z;s.start=now;s.duration=0;s.zone=z;s.allPavement=z.pavement;}
    }
    for(const [a,s]of states)if(!present.has(a)){close(a,s,now,'recycled');states.delete(a);}
    row.open=[...states].filter(([a])=>!(a.retire?.end<0)).map(([a,s])=>({id:a.audioId,start:s.start,end:now,duration:s.duration,
      x:s.x,z:s.z,zone:s.zone,allPavement:s.allPavement,reason:'censored',nearSites:sites.map((p,i)=>Math.hypot(s.x-p[0],s.z-p[1])<15?i:-1).filter(i=>i>=0)}));
    return result;
  };
  return t;
}

process.once('beforeExit',async()=>{
  if(!process.env.CD12RB_SYMPTOM)return;
  for(const r of all){r.waits.push(...(r.open||[]).filter(s=>s.duration>=1));delete r.open;
    const ds=r.waits.map(s=>s.duration).sort((a,b)=>a-b),p=r.waits.filter(s=>s.allPavement).map(s=>s.duration).sort((a,b)=>a-b);
    r.summary={max:ds.at(-1)||0,over90:ds.filter(v=>v>90).length,episodes:ds.length,
      quantiles:[.5,.9,.95,.99].map(q=>ds[Math.floor(q*(ds.length-1))]||0),
      pavementMax:p.at(-1)||0,pavementOver90:p.filter(v=>v>90).length,
      replanReversals:r.reversals.filter(e=>e.source==='replan').length,
      replanReversalsStationary:r.reversals.filter(e=>e.source==='replan'&&e.stationaryPresentedBefore>1).length,
      chooseCalls:r.calls.filter(e=>e.kind==='chooseNext').length,releaseCalls:r.calls.filter(e=>e.kind==='release').length,
      pacing:r.pacing.length};
  }
  await writeGzip(process.env.CD12RB_SYMPTOM,{definition:'Presented displacement <0.2 m from episode anchor; only non-dormant walkers in instance draw radius. All samples retained; calls taken from actual replan chooseNext and release sites. No controller cache API calls.',rows:all});
});
