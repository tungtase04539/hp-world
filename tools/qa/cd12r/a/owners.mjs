// CD12Ra census. Adapted from cd12b/owners.mjs, with ALL mutable API reads removed.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {half,ref,lane,pose,bodyInBox,movementPosition,cannotSweepOldCell} from './geometry.mjs';
const fields=['leader','slotBlocker','mergeBlocker','kinematicBlocker','rollbackBlocker','parkedBlocker','pathBlocker','conflictBlocker','yieldBlocker'];
const classes=['RC-exit','RC-claim','RC-cycle','RC-geom','RC-other'];
const all=[];
const sampleSeconds=Number(process.env.CD12RA_SAMPLE||5),ownerOver=Number(process.env.CD12RA_OWNER||60),stationaryOver=Number(process.env.CD12RA_STATIONARY||120);
const output=process.env.CD12RA_CENSUS;
function save(){if(output)fs.writeFileSync(output,zlib.gzipSync(JSON.stringify({schema:1,source:process.env.CD12RA_SOURCE,observer:import.meta.url,rows:all.filter(r=>r.updates).map(r=>r.output())})));}
process.once('beforeExit',save);
export function observeCensus(t){
  const jc=t.junctionControl,G=t.graph;
  const members=new Map(),closed=[],drains=new Map(),intervals=[],rootTotals=new Map();
  const row={center:null,updates:0,prepares:0,now:0,maxOwnerHold:0,maxNativeStationary:0,ownerSeconds:0,blockingClaimSeconds:0,classes:Object.fromEntries(classes.map(k=>[k,{ownerSeconds:0,stationarySeconds:0,ownerSamples:0,stationarySamples:0}])),tailResets:{},intervals,sampleCount:0};
  all.push(row);let now=0,lastSample=-Infinity,lastUpdate=null,ownerMap=new Map(),electionLookup=new Map();
  const keyJ=j=>`${j.x},${j.z}`;
  const jd=j=>({x:j.x,z:j.z,signal:!!j.signal,cycle:j.plan?.C??null});
  const getMembers=j=>{let m=members.get(j);if(!m)members.set(j,m=new Map());return m;};
  const finish=(r,why)=>{r.end=now;r.duration=now-r.start;r.ended=why;const {a,j,m,...plain}=r;closed.push(plain);};
  function membership(stage){
    ownerMap=new Map();electionLookup=new Map();
    for(const [j,s]of jc.state){const open=getMembers(j);
      for(const [a,b]of s.electionBlockers||[]){let es=electionLookup.get(a);if(!es)electionLookup.set(a,es=[]);es.push({kind:"electionBlockers",b,j});}
      for(const a of s.owners){const m=s.movements.get(a);let r=open.get(a);
        // Continuous Set membership, including movement replacement: never reset on m alone.
        if(!r){r={a,j,m,id:a.audioId,junction:jd(j),start:Math.min(now,m?.grantAt??now),end:now,duration:0,claimSeconds:0,first:pose(a),last:pose(a),movementChanges:0,open:true};open.set(a,r);}
        else if(r.m!==m){r.m=m;r.movementChanges++;}
        r.end=now;r.duration=now-r.start;row.maxOwnerHold=Math.max(row.maxOwnerHold,r.duration);
        let list=ownerMap.get(a);if(!list)ownerMap.set(a,list=[]);list.push({j,s,m,r});
      }
      for(const [a,r]of open)if(!s.owners.has(a)){r.open=false;finish(r,stage+': left owners Set');open.delete(a);}
    }
  }
  function blockers(a){
    const bs=[];
    for(const k of fields){const b=a[k];if(b&&!b.kill)bs.push({kind:k,b});}
    if(a.playerBlocker)bs.push({kind:'playerBlocker',b:a.playerBlocker});
    for(const e of electionLookup.get(a)||[])if(e.b&&!e.b.kill)bs.push(e);
    return bs;
  }
  const waiting=a=>a.type!=='walk'&&(a.v??0)<=.1&&(a.lim??0)<=.1||a.type!=='walk'&&(a.stationary??0)>1&&(a.v??0)<.1;
  const agent=a=>Number.isInteger(a.e)&&a.audioId!=null;
  const committed=a=>!!a.controlPassed||(ownerMap.get(a)||[]).some(o=>o.m?.active);
  function rootWalk(start){
    const nodes=[],edges=[],terminals=[],cycles=[],done=new Set(),active=new Set(),stack=[];
    function visit(a){
      if(active.has(a)){const cyc=stack.slice(stack.indexOf(a));cycles.push({ids:cyc.map(b=>b.audioId),committed:cyc.every(committed),bodies:cyc.map(pose)});return;}
      if(done.has(a))return;
      done.add(a);nodes.push(pose(a));
      if(!agent(a)){terminals.push({kind:'geometry/footprint',body:pose(a)});return;}
      if(a.type==='walk'||!waiting(a)){terminals.push({kind:'moving/non-waiting',body:pose(a)});return;}
      if(a.holdReason==='red'||a.holdReason==='amber'){terminals.push({kind:a.holdReason,body:pose(a)});return;}
      active.add(a);stack.push(a);const bs=blockers(a);
      // Exit storage can expose a tail without invoking routeFor/exitRoom.
      if(a.holdReason==='exitFull'||a.next?.blocked){const m=a.controlMovement??a.movement;
        const last=m?.chain?.at(-1);if(last){const tail=laneTail.get(last.ref*8+last.lane);if(tail&&tail!==a&&!bs.some(x=>x.b===tail))bs.push({kind:'exit lane tail',b:tail});}
      }
      if(!bs.length)terminals.push({kind:a.holdReason==='exitFull'?'exit storage (no recorded agent)':a.next?.blocked?'blocked route':a.holdReason||'no recorded blocker',body:pose(a)});
      for(const {kind,b}of bs){edges.push({from:a.audioId,to:b.audioId??null,kind,body:pose(b)});visit(b);}
      stack.pop();active.delete(a);
    }
    visit(start);return {nodes,edges,terminals,cycles};
  }
  const laneTail=new Map();
  function closeDrain(d,why){intervals.push({junction:jd(d.j),exitRef:d.exitRef,lane:d.lane,tailId:d.tail.audioId,anchorId:d.anchor.audioId,start:d.start,end:now,duration:now-d.start,advance:d.tail.s-d.s,bodyLength:2*half(d.tail),first:d.first,last:pose(d.tail),reason:why,open:why==='end'});row.tailResets[why]=(row.tailResets[why]||0)+1;}
  function drainage(agents){
    laneTail.clear();for(const a of agents){if(a.type==='walk')continue;const k=ref(a)*8+lane(a,G),old=laneTail.get(k);if(!old||a.s<old.s)laneTail.set(k,a);}
    const live=new Set();
    for(const [j,s]of jc.state){const exits=new Map();
      for(const a of s.owners){const m=s.movements.get(a),last=m?.chain?.at(-1);if((a.v??0)>=.1||!m||!last)continue;
        const k=last.ref*8+last.lane;if(!exits.has(k))exits.set(k,{a,m,last});
      }
      for(const [k,{a,m,last}]of exits){const key=keyJ(j)+':'+k,tail=laneTail.get(k);if(!tail||tail===a)continue;live.add(key);
        const route=m.approach+':'+m.chain.map(l=>l.ref+','+l.lane).join('/');let d=drains.get(key),why=null;
        if(d){if(d.tail!==tail)why='tail swap';else if(d.anchor!==a||d.route!==route)why='owner/route change';else if(tail.s<d.s-1e-8)why='backward/reset';else if(tail.s-d.s>=1)why='advanced >=1m';}
        if(why){closeDrain(d,why);drains.delete(key);d=null;}
        if(!d){d={j,exitRef:last.ref,lane:last.lane,tail,anchor:a,route,start:now,s:tail.s,first:pose(tail)};drains.set(key,d);}
      }
    }
    for(const [key,d]of drains)if(!live.has(key)){closeDrain(d,'no stopped owner/tail');drains.delete(key);}
  }
  function claims(){
    const held=new Map();
    for(const b of t.agents){if(b.kill||b.type==='walk'||!waiting(b))continue;
      for(const {kind,b:a,j}of blockers(b)){
        if(!['conflictBlocker','electionBlockers','mergeBlocker'].includes(kind))continue;
        for(const o of ownerMap.get(a)||[]){if(j&&o.j!==j)continue;
          const c=jc.controls.get(ref(b));if(c?.j!==o.j&&b.movement?.junction!==o.j)continue;
          let rows=held.get(o.r);if(!rows)held.set(o.r,rows=[]);
          rows.push({candidate:b,kind,crossing:ref(b)!==o.m?.approach&&(b.controlMovement?.approach??ref(b))!==o.m?.approach});
        }
      }
    }
    return held;
  }
  function classify(a,o,walk,held){
    const related=o?[o]:(ownerMap.get(a)||[]);
    // RC-exit needs the actual stalled lane tail in the recorded blocker chain,
    // a stopped committed owner and a crossing candidate blocked by that owner.
    for(const v of related){const last=v.m?.chain?.at(-1),d=last&&drains.get(keyJ(v.j)+':'+(last.ref*8+last.lane));
      const cross=(held.get(v.r)||[]).filter(x=>x.crossing);
      if(d&&now-d.start>=sampleSeconds-1e-8&&committed(a)&&(a.v??0)<.1&&cross.length&&walk.nodes.some(n=>n.id===d.tail.audioId))return {class:'RC-exit',evidence:{junction:jd(v.j),exitRef:d.exitRef,lane:d.lane,tail:pose(d.tail),noDrain:now-d.start,crossers:cross.map(x=>({via:x.kind,body:pose(x.candidate)}))}};
    }
    for(const edge of walk.edges){if(!['conflictBlocker','electionBlockers','mergeBlocker'].includes(edge.kind))continue;
      const b=t.agents.find(x=>x.audioId===edge.to);if(!b)continue;
      for(const v of ownerMap.get(b)||[])if(cannotSweepOldCell(b,v.m,v.j,G))return {class:'RC-claim',evidence:{owner:pose(b),junction:jd(v.j),oldApproach:v.m?.approach,currentApproach:b.movement?.approach,bound:'body + conservative complete current committed route hull disjoint from old box'}};
    }
    if(walk.cycles.some(c=>c.committed))return {class:'RC-cycle',evidence:{cycles:walk.cycles.filter(c=>c.committed)}};
    if(walk.terminals.some(x=>x.kind==='geometry/footprint'))return {class:'RC-geom',evidence:{terminals:walk.terminals.filter(x=>x.kind==='geometry/footprint')}};
    return {class:'RC-other',evidence:{terminals:walk.terminals,uncommittedCycles:walk.cycles.filter(c=>!c.committed)}};
  }
  function sample(held){
    if(now-lastSample<sampleSeconds-1e-7)return;lastSample=now;const batch=[];
    for(const a of t.agents){if(a.type==='walk'||a.kill)continue;const own=(ownerMap.get(a)||[]).filter(o=>o.r.duration>ownerOver),stationary=(a.stationary||0)>stationaryOver;
      if(!own.length&&!stationary)continue;
      const walk=rootWalk(a),records=own.length?own:[null];
      for(let i=0;i<records.length;i++){const o=records[i],cl=classify(a,o,walk,held),ownerWeight=o?Math.min(sampleSeconds,o.r.duration-ownerOver):0,statWeight=stationary&&i===0?Math.min(sampleSeconds,a.stationary-stationaryOver):0;
        const totals=row.classes[cl.class];totals.ownerSeconds+=ownerWeight;totals.stationarySeconds+=statWeight;totals.ownerSamples+=!!o;totals.stationarySamples+=statWeight>0;
        const terminalKey=JSON.stringify([cl.class,cl.evidence.exitRef,walk.terminals.map(x=>[x.kind,x.body.id]),walk.cycles.map(x=>x.ids)]);
        let rt=rootTotals.get(terminalKey);if(!rt){rt={class:cl.class,ownerSeconds:0,stationarySeconds:0,first:now,last:now,example:null};rootTotals.set(terminalKey,rt);}
        rt.ownerSeconds+=ownerWeight;rt.stationarySeconds+=statWeight;rt.last=now;
        const s={time:now,subject:pose(a),junction:o?jd(o.j):null,ownerDuration:o?.r.duration??0,bodyMargin0:o?bodyInBox(o.j,a):null,bodyMargin2:o?bodyInBox(o.j,a,2):null,movement:o?{approach:o.m?.approach,chain:o.m?.chain,position:movementPosition(a,o.m,G,jc.controls)}:null,ownerWeight,stationaryWeight:statWeight,...cl,walk};
        rt.example??=s;batch.push(s);row.sampleCount++;
      }
    }
    if(batch.length&&output)fs.appendFileSync(output+'.events.jsonl.gz',zlib.gzipSync(batch.map(s=>JSON.stringify({center:row.center,...s})).join('\n')+'\n'));
  }
  const prepare=jc.prepare;
  jc.prepare=function(...args){const value=prepare.apply(jc,args);row.prepares++;membership('prepare');drainage(args[0]);return value;};
  const update=t.update;
  t.update=function(...args){now=args[1];const value=update.apply(t,args);row.now=now;row.updates++;row.center??=[args[2].x,args[2].z];membership('update');const held=claims();
    const dt=lastUpdate==null?0:Math.max(0,now-lastUpdate);lastUpdate=now;
    for(const lists of ownerMap.values())for(const {r}of lists){row.ownerSeconds+=dt;r.last=pose(r.a);if(held.has(r)){r.claimSeconds+=dt;row.blockingClaimSeconds+=dt;}}
    for(const a of t.agents)if(a.type!=='walk')row.maxNativeStationary=Math.max(row.maxNativeStationary,a.stationary||0);
    sample(held);return value;};
  row.output=()=>({...row,output:undefined,roots:[...rootTotals.values()].sort((a,b)=>b.ownerSeconds-a.ownerSeconds||b.stationarySeconds-a.stationarySeconds),owners:[...closed,...[...members.values()].flatMap(m=>[...m.values()].map(({a,j,m,...r})=>({...r,ended:'still held at end'})))],intervals:[...intervals,...[...drains.values()].map(d=>({junction:jd(d.j),exitRef:d.exitRef,lane:d.lane,tailId:d.tail.audioId,anchorId:d.anchor.audioId,start:d.start,end:now,duration:now-d.start,advance:d.tail.s-d.s,bodyLength:2*half(d.tail),first:d.first,last:pose(d.tail),reason:'end',open:true}))]});
  return t;
}
