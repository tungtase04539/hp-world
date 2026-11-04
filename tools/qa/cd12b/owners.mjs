// E2aB ownership lifecycle diagnosis. No RNG, admission, or runtime conflict queries.
import fs from 'node:fs';
import zlib from 'node:zlib';
const output=process.env.CD12B_OWNERS_OUT;
const result={schema:'E2aB-owners-v1',metric:'max continuous seconds of one agent in one junction owners Set',sampling:'after each prepare and update; interval starts at observed grantAt when present',cells:[]};
const rounded=x=>Number.isFinite(x)?Math.round(x*1e6)/1e6:x;
const coord=j=>({x:j.x,z:j.z,rad:j.rad,signal:!!j.signal,virtual:!!j.virtual,members:j.members?.length||1});
const id=a=>a?.audioId??null;
// Exact OBB/disc intersection: handles an edge crossing a disc with all corners outside.
export function bodyInBox(a,j,halfLength,margin=0){
  const tx=Math.sin(a.h),tz=Math.cos(a.h),hw=a.type==='car'?1:.48;
  const corners=[];for(const f of [-1,1])for(const l of [-1,1])corners.push([a.x+f*halfLength*tx-l*hw*tz,a.z+f*halfLength*tz+l*hw*tx]);
  const members=j.members||[j];let intersects=false;
  for(const m of members){const dx=m.x-a.x,dz=m.z-a.z,u=dx*tx+dz*tz,v=-dx*tz+dz*tx;
    const du=Math.max(0,Math.abs(u)-halfLength),dv=Math.max(0,Math.abs(v)-hw);
    if(du*du+dv*dv<=(m.rad+margin)**2)intersects=true;
  }
  return {intersects,cornersInside:corners.filter(([x,z])=>members.some(m=>(x-m.x)**2+(z-m.z)**2<=(m.rad+margin)**2)).length,corners};
}
function save(){if(output){fs.mkdirSync(new URL('.', 'file://'+output),{recursive:true});fs.writeFileSync(output,zlib.gzipSync(JSON.stringify(result)));}}
if(output)process.on('exit',save);
export function observeOwners(t,root,vehicleHalfLength){
  const jc=t.junctionControl,graph=t.graph;
  if(!jc)return t;
  const row={source:root,tier:Number(process.env.HP_TIER||3),center:null,index:Number(process.env.CD6_ONLY_INDEX??-1),prepares:0,maxHold:0,longOwners:[],ownerIntervals:0,releasesOutsideLegacyConditions:[]};
  result.cells.push(row);
  const holds=new Map();let now=0,lastSave=-Infinity;
  const actual=a=>({id:id(a),type:a.type,kind:a.kind,e:a.e,dir:a.dir,s:a.s,x:a.x,z:a.z,h:a.h,v:a.v,lim:a.lim,
    stationary:a.stationary,latCur:a.latCur,prev:a.prev?{e:a.prev.e,dir:a.prev.dir}:null,prevRb:a.prevRb,activeMovement:a.movement?{junction:coord(a.movement.junction),approach:a.movement.approach,next:a.movement.next,active:a.movement.active,grantAt:a.movement.grantAt}:null,controlPassed:a.controlPassed?{stop:a.controlPassed.stop,junction:coord(a.controlPassed.j)}:null,
    next:a.next?{e:a.next.e,dir:a.next.dir,blocked:!!a.next.blocked}:null,hold:a.holdReason,
    blockers:Object.fromEntries(['leader','kinematicBlocker','slotBlocker','rollbackBlocker','mergeBlocker','pathBlocker','conflictBlocker','yieldBlocker'].filter(k=>a[k]).map(k=>[k,id(a[k])]))});
  function room(r){return {ok:r.ok,free:r.free,need:r.need,tail:id(r.tail),ref:r.ref,lane:r.lane,lat:r.lat};}
  function snapshot(a,j,s,m){
    const ref=a.e*2+a.dir,e=graph.edges[a.e],approach=jc.controls.get(ref),last=m?.chain?.at(-1)?.ref??m?.next;
    const threshold=Math.min(Math.max(10,(a.prevRb||6)+vehicleHalfLength(a)+1),.8*(e?.L||0));
    const held=[];
    for(const b of s.approaching)if(s.electionBlockers?.get(b)===a||b.conflictBlocker===a||b.yieldBlocker===a){
      held.push({...actual(b),room:b.next?room(jc.exitRoom(b)):null});
    }
    const laneReservations=[...jc.pending].filter(([b,r])=>b===a).map(([b,r])=>({id:id(b),next:r.next,lane:r.lane,lat:r.lat}));
    return {at:rounded(now),...actual(a),junction:coord(j),movement:m?{approach:m.approach,next:m.next,chain:m.chain,profile:m.profile,grantAt:m.grantAt}:null,
      onChain:ref===m?.approach||!!m?.chain?.some(l=>l.ref===ref),lastRef:last,internal:jc.internal(ref)===j,
      release:{kill:!!a.kill,notApproach:ref!==m?.approach,onLast:ref===last,external:jc.internal(ref)!==j,pastThreshold:a.s>threshold,threshold,
        uncommitted:approach?.j===j&&a.controlPassed!==approach,stopped:a.v<.1},
      body0:bodyInBox(a,j,vehicleHalfLength(a),0),body2:bodyInBox(a,j,vehicleHalfLength(a),2),laneReservations,held};
  }
  function sample(){
    for(const [j,s] of jc.state){let map=holds.get(j);if(!map)holds.set(j,map=new Map());
      for(const [a,h]of map)if(!s.owners.has(a)){h.end=rounded(now);h.duration=rounded(now-h.start);h.open=false;row.maxHold=Math.max(row.maxHold,h.duration);if(h.duration>120&&!h.saved){row.longOwners.push(h);h.saved=true;}map.delete(a);}
      for(const a of s.owners){let h=map.get(a),m=s.movements.get(a);
        if(!h){h={id:id(a),type:a.type,junction:coord(j),start:Math.min(now,m?.grantAt??now),end:now,duration:0,open:true,snapshots:[]};map.set(a,h);row.ownerIntervals++;}
        h.end=rounded(now);h.duration=rounded(now-h.start);row.maxHold=Math.max(row.maxHold,h.duration);
        if(!h.firstOutside&&!bodyInBox(a,j,vehicleHalfLength(a),2).intersects&&a.e*2+a.dir!==m?.approach)h.firstOutside=snapshot(a,j,s,m);
        if(a.movement!==m&&!h.firstHandoff)h.firstHandoff=snapshot(a,j,s,m);
        if(h.duration>120){if(!h.saved){row.longOwners.push(h);h.saved=true;}
          // Inspect details once per simulated second; keep changes and 30 s checkpoints.
          if(now-(h.last?.at??-Infinity)<1)continue;
          const snap=snapshot(a,j,s,m),key=JSON.stringify([snap.e,snap.dir,snap.onChain,snap.release,snap.body0.intersects,snap.body2.intersects,snap.held.map(b=>[b.id,b.room?.ok,b.room?.tail])]);
          if(key!==h.lastKey||now-(h.snapshots.at(-1)?.at??0)>=30){h.snapshots.push(snap);h.lastKey=key;}h.last=snap;
        }
      }
    }
  }
  const prepare=jc.prepare;
  jc.prepare=function(...args){
    const before=[];for(const [j,s]of jc.state)for(const a of s.owners)before.push([j,a,s.movements.get(a)]);
    const r=prepare.apply(this,args);row.prepares++;
    for(const [j,a,m]of before)if(!jc.state.get(j).owners.has(a)){
      const ref=a.e*2+a.dir,c=jc.controls.get(ref),e=graph.edges[a.e];
      const exited=m&&ref!==m.approach&&ref===(m.chain?.at(-1)?.ref??m.next)&&jc.internal(ref)!==j&&a.s>Math.min(Math.max(10,(a.prevRb||6)+vehicleHalfLength(a)+1),.8*(e?.L||0));
      if(!a.kill&&!exited&&!(c?.j===j&&a.controlPassed!==c&&a.v<.1))row.releasesOutsideLegacyConditions.push(snapshot(a,j,jc.state.get(j),m));
    }
    sample();return r;
  };
  const update=t.update;
  t.update=function(dt,seconds,player,...rest){now=seconds;row.center??=[player.x,player.z];const r=update.call(this,dt,seconds,player,...rest);sample();
    if(now-lastSave>=300){save();lastSave=now;}return r;};
  return t;
}
