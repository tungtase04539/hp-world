// Read-only ownership sidecar. It never calls the runtime conflict cache:
// those calls consume the production geometry work budget.
export function bodyInBox(j,a,half,margin=0) {
  const tx=Math.sin(a.h),tz=Math.cos(a.h),width=a.type==='car'?1:.48;
  return (j.members||[j]).some(m=>{
    const dx=m.x-a.x,dz=m.z-a.z;
    const along=Math.max(0,Math.abs(dx*tx+dz*tz)-half);
    const across=Math.max(0,Math.abs(-dx*tz+dz*tx)-width);
    return along*along+across*across<=(m.rad+margin)**2;
  });
}
export function observeOwners(t,{rules}) {
  const jc=t.junctionControl,G=t.graph,half=rules.vehicleHalfLength;
  const open=new Map(),episodes=[];
  const result={metric:'longest uninterrupted membership of one agent in one junction owners Set; sampled after every prepare and update, movement identity detects re-admission',max:0,maxUnsignalled:0,prepareSamples:0,updateSamples:0,episodes};
  let now=0;
  const pose=a=>({id:a.audioId,type:a.type,kind:a.kind,e:a.e,dir:a.dir,s:a.s,x:a.x,z:a.z,h:a.h,lat:a.latCur,v:a.v,controlPassed:!!a.controlPassed,controlPassedRef:a.controlPassed?[...jc.controls].find(([,c])=>c===a.controlPassed)?.[0]:null,kill:!!a.kill});
  const edge=ref=>{const e=G.edges[ref>>1];return e&&{ref,osmId:e.osmId,L:e.L,start:[e.xs[ref&1?e.xs.length-1:0],e.zs[ref&1?e.zs.length-1:0]],end:[e.xs[ref&1?0:e.xs.length-1],e.zs[ref&1?0:e.zs.length-1]]};};
  const room=a=>{const r=jc.exitRoom(a);return {ok:r.ok,free:r.free,need:r.need,ref:r.ref,lane:r.lane,lat:r.lat,tail:r.tail?pose(r.tail):null};};
  function snapshot(j,s,a,m){
    const ref=a.e*2+a.dir,last=m.chain?.at(-1)?.ref??m.next,c=jc.controls.get(ref),threshold=Math.min(Math.max(10,(a.prevRb||6)+half(a)+1),.8*G.edges[a.e].L);
    const uncommitted=c?.j===j&&a.controlPassed!==c;
    const conditions={kill:!!a.kill,differentFromApproach:ref!==m.approach,onLastLink:ref===last,edgeNotInternal:jc.internal(ref)!==j,pastThreshold:a.s>threshold,threshold,uncommitted,stopped:a.v<.1};
    const failure=[];
    if(ref===m.approach)failure.push('still on approach');if(ref!==last)failure.push('not last chain link');if(jc.internal(ref)===j)failure.push('edge internal at margin 2');if(a.s<=threshold)failure.push('before s threshold');
    if(!a.kill)failure.push('alive');if(!uncommitted||a.v>=.1)failure.push('not an uncommitted stopped approach');
    const held=[];
    for(const b of t.agents){if(b===a||b.type==='walk'||b.kill)continue;
      const elected=s.electionBlockers?.get(b)===a,blocked=b.conflictBlocker===a;
      const bc=jc.controls.get(b.e*2+b.dir);
      if(!bc||bc.j!==j||b.controlPassed||bc.stop-b.s<0||bc.stop-b.s>20||!elected&&!blocked)continue;
      held.push({...pose(b),via:[elected?'election':null,blocked?'conflict':null].filter(Boolean),exit:room(b),next:b.next&&edge(b.next.e*2+b.next.dir)});
    }
    const actualAhead=t.agents.filter(b=>b!==a&&b.type!=='walk'&&!b.kill&&b.e===a.e&&b.dir===a.dir&&b.s>=a.s&&Math.abs(b.latCur-a.latCur)<(a.type==='car'?1:.48)+(b.type==='car'?1:.48)+.3).map(b=>({id:b.audioId,free:b.s-half(b)-a.s-half(a),...pose(b)})).sort((x,y)=>x.free-y.free);
    return {time:now,owner:pose(a),movement:{approach:m.approach,next:m.next,chain:(m.chain||[]).map(l=>l.ref),edges:[m.approach,...(m.chain||[{ref:m.next}]).map(l=>l.ref)].map(edge),position:jc.movementPosition(a,m)},body:{margin0:bodyInBox(j,a,half(a),0),margin2:bodyInBox(j,a,half(a),2),halfLength:half(a)},conditions,failures:failure,ownerExit:room(a),actualAhead,held};
  }
  function finish(rec,ended){
    rec.end=now;rec.duration=now-rec.start;rec.ended=ended;
    if(rec.duration>result.max){result.max=rec.duration;result.longest={id:rec.id,junction:rec.junction,start:rec.start,end:now};}
    if(!rec.junction.signal)result.maxUnsignalled=Math.max(result.maxUnsignalled,rec.duration);
    if(rec.duration>120){delete rec.m;delete rec.a;episodes.push(rec);}
  }
  function sample(){
    const live=new Set();
    for(const [j,s] of jc.state)for(const a of s.owners){
      const m=s.movements.get(a);if(!m)continue;
      let byAgent=open.get(j);if(!byAgent)open.set(j,byAgent=new Map());
      let rec=byAgent.get(a);if(rec&&rec.m!==m){finish(rec,'released and re-admitted');byAgent.delete(a);rec=null;}
      if(!rec){rec={id:a.audioId,type:a.type,junction:{x:j.x,z:j.z,rad:j.rad,signal:!!j.signal,members:(j.members||[j]).map(x=>({x:x.x,z:x.z,rad:x.rad})),memberCount:(j.members||[j]).length},start:Math.min(now,m.grantAt??now),end:now,duration:0,samples:[],m,a};byAgent.set(a,rec);}
      live.add(rec);rec.end=now;rec.duration=now-rec.start;
      if(rec.duration>result.max){result.max=rec.duration;result.longest={id:rec.id,junction:rec.junction,start:rec.start,end:now};}
      if(!j.signal)result.maxUnsignalled=Math.max(result.maxUnsignalled,rec.duration);
      if(rec.duration>120&&(!rec.samples.length||now-rec.samples.at(-1).time>=5-1e-7))rec.samples.push(snapshot(j,s,a,m));
    }
    for(const [j,byAgent] of open)for(const [a,rec]of byAgent)if(!live.has(rec)){finish(rec,'left owners Set');byAgent.delete(a);}
  }
  const prepare=jc.prepare;
  jc.prepare=function(...args){const r=prepare.apply(jc,args);result.prepareSamples++;sample();return r;};
  const update=t.update;
  t.update=function(...args){now=args[1];const r=update.apply(t,args);result.updateSamples++;sample();return r;};
  function output(){return {...result,episodes:[...episodes,...[...open.values()].flatMap(m=>[...m.values()].filter(r=>r.duration>120).map(({a,m,...r})=>({...r,ended:'still held at end'})))]};}
  return {output};
}
