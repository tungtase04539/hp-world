import { edgePoint } from './roadgraph.js';
import { laneTurnPoint } from './traffic_path.js';
import { signalPhase, signalState, mustStop, trafficNow, yieldsTo, vehicleHalfLength, directionAllowed } from './traffic_rules.js';

// Index once at boot. Runtime is O(1) per approach, independent of the city size.
export function createJunctionControl(graph, roadNet = {}) {
  const controls = new Map(), junctions = (roadNet.junctions || []).map(j=>({
    ...j, nSt:j.nSt ?? j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length,
    arms:j.arms.map(a=>a.d ? a : ({...a,d:[a.dx,a.dz],O:[a.ox,a.oz],ang:Math.atan2(a.dz,a.dx),
      spec:{trim:a.trim ?? a.setback,zebra:a.zebra,stop:a.stop}}))
  }));
  const p = {}, q = {}, exitArm = new Map();
  class Pedestrians extends Map { add(v) { this.set(v, null); return this; } }
  const state = new Map(), queues = new Map(), tails = new Map(), loads = new Map();
  for (const j of junctions) {
    if (j.degenerate || j.nSt < 3) continue;
    state.set(j, { owner: null, owners: new Set(), movements: new Map(), pedestrians: new Pedestrians(), approaching: [], progressAt: trafficNow(), deadlocks: 0 });
  }
  for (let ei = 0; ei < graph.edges.length; ei++) for (let dir = 0; dir < 2; dir++) {
    const e = graph.edges[ei];
    const endY=e.ys?(dir?e.ys[0]:e.ys[e.ys.length-1]):null;
    edgePoint(e, dir, e.L, p);
    let best = null, score = Infinity;
    for (const j of state.keys()) {
      if(endY!=null && Math.abs(endY-(j.h??2)-.11)>1)continue;
      if (Math.hypot(j.x-p.x,j.z-p.z) > Math.max(16,j.rad+6)) continue;
      for (const a of j.arms) {
        if (a.inbound === false) continue;
        const cos = -p.tx*a.d[0]-p.tz*a.d[1]; if(cos < .85 || !a.spec) continue;
        // roadtex stop stripe is 4.5..4.9 m outward from the trimmed asphalt end.
        const x=a.O[0]+a.d[0]*((a.spec.trim ?? a.s ?? 0)+4.9);
        const z=a.O[1]+a.d[1]*((a.spec.trim ?? a.s ?? 0)+4.9);
        let stop=0, d=Infinity;
        for(let k=0;k<e.xs.length-1;k++) {
          const dx=e.xs[k+1]-e.xs[k],dz=e.zs[k+1]-e.zs[k],len=Math.hypot(dx,dz);
          const t=Math.max(0,Math.min(1,((x-e.xs[k])*dx+(z-e.zs[k])*dz)/(len*len)));
          const dist=Math.hypot(x-e.xs[k]-dx*t,z-e.zs[k]-dz*t);
          if(dist<d){d=dist;const u=e.cum[k]+t*len;stop=dir?e.L-u:u;}
        }
        if(d>Math.max(3,(a.hw??0)+1) || stop < .5 || d>=score) continue;
        score=d; best={j,stop,phase:a.ph ?? (Math.abs(a.d[0])>=Math.abs(a.d[1])?0:1),plan:j.plan,jx:j.x,jz:j.z, a};
      }
    }
    if(best) controls.set(ei*2+dir,best);
  }
  // Exit arm is measured at the START of each directed edge, including exit-only arms.
  for(let ei=0;ei<graph.edges.length;ei++)for(let dir=0;dir<2;dir++) {
    const e=graph.edges[ei];edgePoint(e,dir,0,p);
    let best=null,dist=Infinity;
    for(const j of state.keys()) {
      const d=Math.hypot(p.x-j.x,p.z-j.z);if(d>j.rad+6||d>=dist)continue;
      const a=j.arms.find(a=>p.tx*a.d[0]+p.tz*a.d[1]>.85);
      if(a){best=a;dist=d;}
    }
    if(best)exitArm.set(ei*2+dir,best);
  }
  function movementOf(a,c) {
    return {approach:a.e*2+a.dir,next:a.next?a.next.e*2+a.next.dir:-1,e:a.e,dir:a.dir,
      nextE:a.next?.e,nextDir:a.next?.dir,straight:(a.next?.cos??0)>.7,
      rank:(a.next?.cos??0)>.7||(a.next?.turn??0)>0?1:2,stop:c.stop};
  }
  const paths=new Map(),pairs=new Map();
  function path(m) {
    const key=`${m.approach}:${m.next}`;if(paths.has(key))return paths.get(key);
    const e=graph.edges[m.e],next=graph.edges[m.nextE],out=[],v={};
    if(!e||!next)return out;
    const lat=e.oneway?0:e.hw/2,lat2=next.oneway?0:next.hw/2;
    const rb=Math.max(1.5,Math.min(Math.max(6,lat+4,lat2+4),e.L*.4,next.L*.4));
    const end=Math.min(next.L,(controls.get(m.approach)?.j.rad||12)+3);
    for(let u=m.stop-e.L;u<=end+.01;u+=.75) {
      if(u>=-rb&&u<=rb)laneTurnPoint(e,m.dir,next,m.nextDir,u,rb,lat,lat2,v);
      else {const edge=u<0?e:next;edgePoint(edge,u<0?m.dir:m.nextDir,u<0?e.L+u:u,v);const l=u<0?lat:lat2;v.x-=v.tz*l;v.z+=v.tx*l;}
      out.push({x:v.x,z:v.z,s:u+e.L-m.stop});
    }
    paths.set(key,out);return out;
  }
  function conflictPoints(a,b) {
    if(!a||!b||a.approach===b.approach)return null;
    const key=`${a.approach}:${a.next}/${b.approach}:${b.next}`;
    if(pairs.has(key))return pairs.get(key);
    let result=null;
    for(const p of path(a))for(const q of path(b))if((p.x-q.x)**2+(p.z-q.z)**2<2**2) {
      if(!result)result={pA:p.s,pB:q.s};else {result.pA=Math.max(result.pA,p.s);result.pB=Math.max(result.pB,q.s);}
    }
    // Merge conflicts remain explicit even if a short connector had no samples.
    if(!result&&a.next>=0&&a.next===b.next)result={pA:graph.edges[a.e].L-a.stop,pB:graph.edges[b.e].L-b.stop};
    pairs.set(key,result);pairs.set(`${b.approach}:${b.next}/${a.approach}:${a.next}`,result&&{pA:result.pB,pB:result.pA});return result;
  }
  const movementConflict=(a,b)=>!!conflictPoints(a,b);
  function conflictTable(j){return j._conflicts||(j._conflicts={has:movementConflict,points:conflictPoints});}
  const releaseDistance=(a,ee)=>Math.min(10,(a.rb||6)+(a.type==='car'?3:2),.8*ee.L);
  function exitRoom(a,c) {
    if(!a.next||a.next.blocked)return !a.next;
    const ee=graph.edges[a.next.e];if(!ee)return false;
    const key=a.next.e*2+a.next.dir,tail=tails.get(key),s=state.get(c.j);
    let free=tail&&tail!==a?tail.s-vehicleHalfLength(tail):ee.L;
    for(const owner of s.owners) {
      const m=s.movements.get(owner);
      if(owner!==a&&m?.next===key&&owner.e===m.e&&(m.dir==null||owner.dir===m.dir))free-=2*vehicleHalfLength(owner)+1.5;
    }
    const far=graph.nodes[a.next.dir?ee.a:ee.b];
    const internal=far&&Math.hypot(far.x-c.jx,far.z-c.jz)<c.j.rad;
    const need=releaseDistance(a,ee)+2*vehicleHalfLength(a)+1.5;
    if(internal&&ee.L<need)return free>=ee.L-1&&(!tail||tail.stationary<1);
    return free>=need || !!(tail&&tail.v>3&&free+2*tail.v>=need);
  }
  function releaseOwners(c) {
    const s=state.get(c.j);
    for(const owner of s.owners) {
      const m=s.movements.get(owner);if(!m)continue;
      const ee=graph.edges[m.nextE],far=ee&&graph.nodes[m.nextDir?ee.a:ee.b];
      const internal=far&&Math.hypot(far.x-c.jx,far.z-c.jz)<c.j.rad;
      const exited=(owner.e!==m.e||owner.dir!==m.dir)&&(internal?Math.hypot(owner.x-c.jx,owner.z-c.jz)>c.j.rad:owner.e!==m.nextE||owner.s>releaseDistance(owner,ee));
      const uncommitted=owner.e===m.e&&owner.dir===m.dir&&owner.controlPassed!==controls.get(m.approach)&&owner.v<.1;
      if(owner.kill||exited||uncommitted){s.owners.delete(owner);s.movements.delete(owner);m.active=false;}
    }
    s.owner=s.owners.values().next().value||null;
  }
  function reserve(a,c,m) {
    const s=state.get(c.j);
    if(!s.owners.has(a)){a.movement={...m,active:true,junction:c.j};s.owners.add(a);s.movements.set(a,a.movement);}
    s.owner=a;if(s.forced===a)s.forced=null;
  }
  function limit(a,seconds=trafficNow()) {
    if(a.type==='walk')return Infinity;
    const c=controls.get(a.e*2+a.dir);a.holdReason=null;
    if(!c){a.stopAt=Infinity;return Infinity;}
    const front=vehicleHalfLength(a)+.2,distance=c.stop-front-.5-a.s,s=state.get(c.j),candidate=movementOf(a,c);
    releaseOwners(c);
    if(a.controlPassed===c){a.stopAt=Infinity;return Infinity;}
    if(distance<-.5&&!a.next?.blocked){reserve(a,c,candidate);a.controlPassed=c;a.stopAt=Infinity;return Infinity;}
    const phase=signalState(c,seconds);
    if(phase.vehicle!==1)a.amberStop=null;
    if(phase.vehicle===1&&a.amberStop==null)a.amberStop=mustStop(1,a.v,distance);
    let reason=c.j.signal&&(phase.vehicle===0?'red':phase.vehicle===1&&a.amberStop?'amber':null);
    if(a.next?.blocked)reason='noExit';
    else if(!exitRoom(a,c))reason='exitFull';
    const ea=a.next&&exitArm.get(a.next.e*2+a.next.dir);
    if([...s.pedestrians.values()].some(arm=>!arm||arm===c.a||arm===ea))reason='ped';
    if(!reason)for(const owner of s.owners) {
      if(owner===a)continue;const m=s.movements.get(owner),points=conflictPoints(m,candidate);
      const pos=owner.e===m.e&&owner.dir===m.dir?owner.s-m.stop:graph.edges[m.e].L-m.stop+owner.s;
      if(points&&pos<points.pA+vehicleHalfLength(owner)+1){reason='conflict';break;}
    }
    if(s.forced&&(s.forced.kill||signalState(controls.get(s.forced.e*2+s.forced.dir),seconds).vehicle!==2))s.forced=null;
    if(!reason&&s.forced&&s.forced!==a&&movementConflict(candidate,movementOf(s.forced,controls.get(s.forced.e*2+s.forced.dir))))reason='forcedGap';
    if(!reason&&c.j.signal&&candidate.rank===2&&s.forced!==a) {
      for(const b of s.approaching) {
        if(b===a||b.kill||b.e*2+b.dir===candidate.approach)continue;
        const bc=controls.get(b.e*2+b.dir);
        if(bc&&signalState(bc,seconds).vehicle===2&&b.controlPassed!==bc&&bc.stop-b.s<Math.max(8,b.v*4)&&
          (b.v>.5||bc.stop-b.s<vehicleHalfLength(b)+2&&!b.signalWaiting)&&movementConflict(candidate,movementOf(b,bc))){reason='yield';break;}
      }
    }
    const elapsed=a.permAt==null?0:Math.max(0,Math.min(.2,seconds-a.permAt));a.permAt=seconds;
    if(reason==='yield') {a.permWait=(a.permWait||0)+elapsed;if(a.permWait>=12){s.forced=a;reason=null;}}
    else if(phase.vehicle!==2)a.permWait=0;
    if(!reason&&!c.j.signal) {
      const fronts=s.approaching.filter(b=>queues.get(b.e*2+b.dir)===b&&!b.kill&&exitRoom(b,c)&&!b.next?.blocked);
      const oldest=fronts.filter(b=>b.stationary>=8&&(b.lim??Infinity)>.1).sort((a,b)=>b.stationary-a.stationary||a.audioId-b.audioId)[0];
      const yieldBlocked=oldest?oldest!==a&&oldest.e*2+oldest.dir!==candidate.approach:fronts.some(b=>b!==a&&b.e*2+b.dir!==candidate.approach&&yieldsTo(a,b,graph.edges[a.e],graph.edges[b.e]));
      if(yieldBlocked)reason='unsigYield';
    }
    if(distance<2&&!reason&&(a.lim??Infinity)>.1){reserve(a,c,candidate);if(distance<=.15)a.controlPassed=c;}
    a.signalWaiting=!!reason;a.holdReason=reason||null;
    a.stopDistance=reason?Math.max(0,distance):Infinity;a.stopAt=reason?c.stop-front-.5:Infinity;
    return reason?Math.sqrt(7*Math.max(0,distance)):Infinity;
  }
  function safeToCross(c,agents) {
    return !agents.some(a=>a.type!=='walk' && Math.hypot(a.x-c.j.x,a.z-c.j.z)<c.j.rad+8+a.v*4);
  }
  function prepare(agents, seconds = trafficNow()) {
    queues.clear();tails.clear();loads.clear();
    for(const s of state.values()){s.approaching.length=0;if(s.progressAt==null)s.progressAt=seconds;}
    for(const a of agents) {
      if(a.type==='walk')continue;
      const key=a.e*2+a.dir, front=queues.get(key), tail=tails.get(key);loads.set(key,(loads.get(key)||0)+1);
      // s increases toward the edge end; the largest s is the vehicle
      // nearest the junction and therefore the relevant queue front.
      if(!front || a.s>front.s)queues.set(key,a);
      if(!tail || a.s<tail.s)tails.set(key,a);
      const c=controls.get(a.e*2+a.dir);
      if(c && c.stop-a.s>0 && c.stop-a.s<20)state.get(c.j).approaching.push(a);
    }
    for(const s of state.values()) {
      if(seconds<s.progressAt || !Number.isFinite(s.progressAt))s.progressAt=seconds;
      if(s.approaching.some(a=>(a.stationary||0)<1 || a.v>.5))s.progressAt=seconds;
      if(seconds-s.progressAt>15&&s.approaching.length){s.deadlocks++;for(const a of s.approaching)if((a.holdReason==='exitFull'||a.holdReason==='noExit')&&a.stationary>20)a.replanRequest=true;s.progressAt=seconds;}
    }
  }
  function uncontrolledApproaches(){
    const bad=[];
    for(let ei=0;ei<graph.edges.length;ei++)for(const dir of [0,1]){
      const e=graph.edges[ei];if(!directionAllowed(e,e.oneway?dir:dir)){continue;} edgePoint(e,dir,e.L,p);
      const endX=e.xs[dir?e.xs.length-1:0],endZ=e.zs[dir?e.zs.length-1:0];
      for(const j of state.keys())if(j.signal && !(e.ys && Math.abs((dir?e.ys[0]:e.ys[e.ys.length-1])-(j.h??2)-.11)>1) && Math.hypot(p.x-j.x,p.z-j.z)<=j.rad+2 && Math.hypot(endX-j.x,endZ-j.z)>j.rad && !controls.has(ei*2+dir))bad.push({ei,dir,j});
    } return bad;
  }
  return { controls, limit, state, safeToCross, prepare, loads, queues, tails, exitArm, uncontrolledApproaches, conflictTable, movementConflict, exitRoom };
}
