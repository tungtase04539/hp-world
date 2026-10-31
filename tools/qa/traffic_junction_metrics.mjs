// Optional read-only spatial attribution; official bubble totals are unchanged.
import {compoundBoxes,insideBox} from '../../js/traffic_boxes.js';
const r=v=>Math.round(v*10)/10;
const stats=values=>{const a=values.toSorted((a,b)=>a-b);return {n:a.length,mean:r(a.reduce((s,v)=>s+v,0)/Math.max(1,a.length)),p90:r(a[Math.floor(a.length*.9)]||0),max:r(a.at(-1)||0)};};
export function junctionMetrics({graph,net,control,center,radius=300}) {
  const boxes=compoundBoxes(net.junctions||[]);
  for(const node of graph.nodes||[]){
    const out=node.out.filter(ref=>{const e=graph.edges[ref>>1];return !e.oneway||(e.oneway===1)===(!(ref&1));});
    const incoming=node.out.filter(ref=>{const e=graph.edges[ref>>1];return !e.oneway||(e.oneway===1)===!!(ref&1);});
    if((out.length<3&&!(incoming.length>=2&&out.length===1))||boxes.some(j=>insideBox(j,node.x,node.z,2)))continue;
    boxes.push({x:node.x,z:node.z,rad:Math.max(8,...node.out.map(ref=>graph.edges[ref>>1].hw+3)),signal:false,virtual:true,merge:incoming.length>=2&&out.length===1,arms:[]});
  }
  const rows=boxes.filter(j=>Math.hypot(j.x-center[0],j.z-center[1])<=radius).map((j,i)=>({
    id:i,j,x:r(j.x),z:r(j.z),signal:!!j.signal,virtual:!!j.virtual,merge:!!j.merge,
    members:(j.members||[j]).map(m=>[r(m.x),r(m.z),r(m.rad)]),
    D2:0,D3:0,D3VehS:0,D3ProxyVehS:0,D3StoppedVehS:0,D4GreenS:0,D4HeldS:0,D6:0,D8:0,
    physicalBoxEpisodes10:0,physicalStoppedVehS:0,physicalCrossings:0,waits:[],approaches:[],stoppedReasons:{},chainHeads:{},stalls:[],heat:new Map(),
  }));
  const nearest=(x,z)=>{let best=null,d=Infinity;for(const row of rows){const ds=Math.hypot(row.x-x,row.z-z);if(ds<d){d=ds;best=row;}}return d<90?best:null;};
  const byJ=new Map();
  const rowFor=j=>{if(!j)return null;if(!byJ.has(j))byJ.set(j,nearest(j.x,j.z));return byJ.get(j);};
  const physical=new Map(),snapshots=[],globalHeat=new Map();let lastSample=-Infinity;
  function addBox(j,{dt,exact,proxy,episode}){const row=rowFor(j);if(!row)return;row.D3StoppedVehS+=dt;row.D3VehS+=exact;row.D3ProxyVehS+=proxy;if(episode)row.D3++;}
  function step(agents,now,dt){
    const alive=new Set();
    for(const a of agents){if(a.type==='walk')continue;alive.add(a);
      let st=physical.get(a);if(!st){st={key:a.e*2+a.dir,box:null,since:null,counted:false};physical.set(a,st);}
      const key=a.e*2+a.dir;
      if(key!==st.key){const e=graph.edges[st.key>>1],node=graph.nodes[st.key&1?e.a:e.b],row=nearest(node.x,node.z);if(row&&insideBox(row.j,node.x,node.z,2))row.physicalCrossings++;st.key=key;}
      let box=null;for(const row of rows)if(insideBox(row.j,a.x,a.z)){box=row;break;}
      if(box&&a.v<.1){box.physicalStoppedVehS+=dt;if(st.box!==box){st.box=box;st.since=now;st.counted=false;}if(!st.counted&&now-st.since>=10){box.physicalBoxEpisodes10++;st.counted=true;}}
      else{st.box=null;st.since=null;st.counted=false;}
    }
    for(const a of physical.keys())if(!alive.has(a))physical.delete(a);
    if(now-lastSample<.999)return;lastSample=now;
    for(const a of agents){if(a.type==='walk'||a.v>=.1)continue;
      const c=control.controls.get(a.e*2+a.dir),row=(c&&rowFor(c.j))||(a.movement?.active&&rowFor(a.movement.junction))||nearest(a.x,a.z),key=Math.round(a.x/2)*2+','+Math.round(a.z/2)*2;
      if(Math.hypot(a.x-center[0],a.z-center[1])<300)globalHeat.set(key,(globalHeat.get(key)||0)+1);
      if(row){row.heat.set(key,(row.heat.get(key)||0)+1);const reason=a.holdReason||(a.rollbackBlocker?'rollback':a.slotBlocker?'slot':a.kinematicBlocker?'kinematic':a.leader?'leader':'other');row.stoppedReasons[reason]=(row.stoppedReasons[reason]||0)+1;}
    }
    if(Math.round(now)%60===0)snapshots.push({time:r(now),vehicles:agents.filter(a=>a.type!=='walk'&&Math.hypot(a.x-center[0],a.z-center[1])<300).map(a=>({
      id:a.audioId,type:a.type,e:a.e,dir:a.dir,s:r(a.s),x:r(a.x),z:r(a.z),h:a.h,v:r(a.v),lim:r(a.lim||0),lat:a.latCur,lane:a.lane,lat01:a.lat01,routeLane:a.routeLane,laneCarry:a.laneCarry,stationary:r(a.stationary||0),next:a.next&&structuredClone(a.next),prev:a.prev,rb:a.rb,prevRb:a.prevRb,prevLat:a.prevLat,hold:a.holdReason,stopAt:a.stopAt,curveStopAt:a.curveStopAt,
      storage:a.next&&(()=>{const v=control.exitRoom?.(a);return v&&{ok:v.ok,free:v.free,need:v.need,tail:v.tail?.audioId,ref:v.ref,lane:v.lane};})(),route:control.routeFor?.(a),control:(()=>{const c=control.controls.get(a.e*2+a.dir);return c&&{x:c.j.x,z:c.j.z,stop:c.stop,phase:c.phase};})(),
      leader:a.leader?.audioId,kinematic:a.kinematicBlocker?.audioId,rollback:a.rollbackBlocker?.audioId,slot:a.slotBlocker?.audioId,passed:!!a.controlPassed,movement:a.movement&&{approach:a.movement.approach,next:a.movement.next,chain:a.movement.chain,active:a.movement.active,grantAt:a.movement.grantAt,j:[a.movement.junction.x,a.movement.junction.z]},
    })),pedestrians:agents.filter(a=>a.type==='walk'&&Math.hypot(a.x-center[0],a.z-center[1])<300).map(a=>({id:a.audioId,e:a.e,dir:a.dir,s:r(a.s),x:r(a.x),z:r(a.z),v:r(a.v),lat:a.latCur,side:a.side,next:a.next&&structuredClone(a.next),crossing:a.crossing&&{...a.crossing},mouthCross:a.mouthCross&&{e:a.mouthCross.e,margin:a.mouthCross.margin,j:[a.mouthCross.c.j.x,a.mouthCross.c.j.z]}}))});
  }
  function finish({junctions,waitsByJ,stuck,kills}){
    for(const J of junctions.values()){const row=rowFor(J.j);if(!row)continue;
      for(const a of J.approaches){row.D4GreenS+=a.greenT;row.D4HeldS+=a.greenHeld+a.greenStillNotHeld;row.D6+=a.crossings[0]+a.crossings[1]+a.crossings[2];row.approaches.push({ref:a.key,phase:a.phase,angle:a.ang,greenS:r(a.greenT),heldS:r(a.greenHeld+a.greenStillNotHeld),heldReasons:a.greenHeldFlags,crossings:a.crossings,queueMax:a.queueMax});}
      row.waits.push(...(waitsByJ.get(J.j)||[]));
    }
    for(const ep of stuck){const row=ep.controlJ?nearest(...ep.controlJ):nearest(ep.x,ep.z);if(!row)continue;row.D2++;row.stalls.push(ep);if(ep.chain)row.chainHeads[ep.chain.head]=(row.chainHeads[ep.chain.head]||0)+1;}
    for(const ep of kills){const row=ep.controlJ?nearest(...ep.controlJ):nearest(ep.x,ep.z);if(row)row.D8++;}
    return {radius,definition:'D2/D3/D4/D5/D6/D8 attribute the unchanged official bubble observer; physical* additionally observes all union/yield boxes geometrically. D4/D5/D6 are signal metrics. Stalls and recoveries use nearest box within 90m; remote events remain only in bubble totals.',
      junctions:rows.map(({j,waits,heat,...row})=>({...row,D3VehS:r(row.D3VehS),D3ProxyVehS:r(row.D3ProxyVehS),D3StoppedVehS:r(row.D3StoppedVehS),D4GreenS:r(row.D4GreenS),D4HeldS:r(row.D4HeldS),D4:row.D4GreenS?row.D4HeldS/row.D4GreenS:null,D5:stats(waits),physicalStoppedVehS:r(row.physicalStoppedVehS),heat:[...heat]})),snapshots,heat:[...globalHeat]};
  }
  return {step,addBox,finish};
}
