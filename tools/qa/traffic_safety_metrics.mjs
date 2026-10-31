// Read-only observer shared by both revisions. Counts transitions into violations at every step.
export function safetyStep(memory,agents,edges,{vehicleOverlap,directionAllowed}){
  const cells=new Map(),pairs=new Set(),wrong=new Set();let overlap=0,wrongWay=0;
  for(const a of agents){if(a.kill||a.type==='walk')continue;
    if(!directionAllowed(edges[a.e],a.dir)){wrong.add(a.audioId);wrongWay++;}
    const x=Math.floor(a.x/8),z=Math.floor(a.z/8);
    for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)for(const b of cells.get((x+i)+','+(z+k))||[]){
      if(a.y!=null&&b.y!=null&&Math.abs(a.y-b.y)>2.5)continue;
      if(vehicleOverlap(a,b)){overlap++;pairs.add(Math.min(a.audioId,b.audioId)+':'+Math.max(a.audioId,b.audioId));}
    }
    const key=x+','+z;let list=cells.get(key);if(!list)cells.set(key,list=[]);list.push(a);
  }
  let events=0,wrongEvents=0;
  for(const key of pairs)if(!memory.pairs?.has(key))events++;
  for(const id of wrong)if(!memory.wrong?.has(id))wrongEvents++;
  memory.pairs=pairs;memory.wrong=wrong;
  return {overlap,wrongWay,events,wrongEvents,pairs:[...pairs]};
}

export function conflictingGreenSeconds({duration,dt,movement,phaseMovements,conflict,green}){
  if(duration<=2||!movement)return 0;
  for(const [control,movements] of phaseMovements)if(green(control))for(const other of movements)if(conflict(movement,other))return dt;
  return 0;
}

// Released grants describe a previous junction. For a vehicle still in a turn
// use that turn's incoming ref, rather than reviving an inactive reservation.
export function metricMovement(a,origin){
  const motion=a.movement?.active?a.movement:null;
  if(motion?.approach!=null)return motion;
  const current=a.e*2+a.dir,ref=motion?motion.e*2+motion.dir:origin;
  const next=motion?motion.next*2+(motion.nextDir||0):ref!==current?current:a.next?a.next.e*2+a.next.dir:-1;
  return next<0?null:{approach:ref,e:ref>>1,dir:ref&1,next,nextE:next>>1,nextDir:next&1};
}
