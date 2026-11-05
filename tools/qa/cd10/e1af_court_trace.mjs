// Host console: const trace = (await import('/tools/qa/cd10/e1af_court_trace.mjs'))
//   .traceCourt(__hp.traffic); ... follow the same walker through both stops ...
// trace.stop(); copy(JSON.stringify(trace.rows));
// No automatic upload, runtime mutation, timeout changes or agent filtering.
export function traceCourt(traffic,{clock=()=>performance.now()/1000,intervalMs=50,maxRows=200000}={}) {
  if(!traffic?.agents||!traffic.graph)throw Error('Pass the live createTraffic instance');
  const rows=[],seen=new Set(),last=new Map();
  const sample=()=>{
    const time=clock();
    for(const a of traffic.agents){
      if(a.type!=='walk')continue;
      const near=Math.hypot(a.x-670.0823529411765,a.z-24.929411764705883)<60;
      if(!near&&!seen.has(a.audioId))continue;
      seen.add(a.audioId);
      const row={time,id:a.audioId,v:a.v,walkV:a.walkV,roundWaitAt:a.roundWaitAt??null,
        edge:a.e,osmId:traffic.graph.edges[a.e].osmId,dir:a.dir,s:a.s,x:a.x,z:a.z,
        crossing:!!a.crossing,mouthCross:!!a.mouthCross,nextOsmId:a.next&&traffic.graph.edges[a.next.e].osmId};
      const signature=JSON.stringify([row.v<=.05,row.roundWaitAt,row.edge,row.dir,row.crossing,row.mouthCross]);
      const old=last.get(row.id);
      if(!old||old.signature!==signature||time-old.time>=1){
        rows.push(row);last.set(row.id,{time,signature});
      }
    }
    if(rows.length>=maxRows)stop();
  };
  const timer=setInterval(sample,intervalMs);
  const stop=()=>{clearInterval(timer);return rows;};
  return {rows,sample,stop};
}
