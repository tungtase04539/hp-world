// Read-only observer: never calls traffic.check(), rebuilds product hashes or alters poses.
export function createSafetyObserver(edges,{vehicleOverlap,directionAllowed}) {
  const result={steps:0,overlapPairSteps:0,overlapEpisodes:0,wrongWayVehicleSteps:0,overlapMax:0,wrongWayMax:0,examples:[]};
  let previous=new Set();
  function sample(agents,now) {
    const grid=new Map(),pairs=new Set();let overlap=0,wrongWay=0;
    for(const a of agents){
      if(a.type==='walk'||a.kill)continue;
      if(!directionAllowed(edges[a.e],a.dir))wrongWay++;
      const x=Math.floor(a.x/8),z=Math.floor(a.z/8);
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const b of grid.get(`${x+dx}/${z+dz}`)||[]){
        if(a.y!=null&&b.y!=null&&Math.abs(a.y-b.y)>2.5)continue;
        if(!vehicleOverlap(a,b))continue;
        overlap++;const key=a.audioId<b.audioId?`${a.audioId}/${b.audioId}`:`${b.audioId}/${a.audioId}`;pairs.add(key);
        if(!previous.has(key)){
          result.overlapEpisodes++;
          if(result.examples.length<100)result.examples.push({t:now,pair:[a,b].map(v=>({id:v.audioId,e:v.e,dir:v.dir,s:v.s,x:v.x,z:v.z,h:v.h,v:v.v,lat:v.latCur,next:v.next&&{...v.next},prev:v.prev&&{...v.prev}}))});
        }
      }
      const key=`${x}/${z}`;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(a);
    }
    result.steps++;result.overlapPairSteps+=overlap;result.wrongWayVehicleSteps+=wrongWay;
    result.overlapMax=Math.max(result.overlapMax,overlap);result.wrongWayMax=Math.max(result.wrongWayMax,wrongWay);
    previous=pairs;return result;
  }
  return {result,sample};
}
