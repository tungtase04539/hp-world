import {triangles} from '../nqcampus/probe.mjs';

// Every gable top must meet actual tiles or fascia, including skewed end faces.
// Testing emitted triangle distance catches unsupported bounding-box end caps.
export function gableAudit(built){
  const T=built.T,rows=[];
  for(const f of built.info.campus.features.filter(f=>f.roofKind===1)){
    const fascia=built.info.campus.features.find(g=>g.id===f.id+'_fascia');
    const tiles=triangles(built,{ranges:[...f.ranges.filter(r=>r.key.startsWith('tileFR|')),...(fascia?.ranges??[])]}).map(t=>new T.Triangle(...t.map(p=>new T.Vector3(...p))));
    const columns=new Map();
    for(const r of f.ranges.filter(r=>r.key.startsWith('stucco|'))){
      const b=built.buffers.get(r.key);
      for(const index of new Set(b.i.slice(r.start,r.start+r.count))){
        const p=new T.Vector3(...b.p.slice(index*3,index*3+3));if(p.y<=2+f.eave+.002)continue;
        const column=[p.x,p.z].map(v=>v.toFixed(6)).join(',');
        if((columns.get(column)?.point[1]??-Infinity)>=p.y)continue;
        const gap=Math.min(...tiles.map(t=>t.closestPointToPoint(p,new T.Vector3()).distanceTo(p)));
        columns.set(column,{key:r.key,index,point:p.toArray(),gap});
      }
    }
    // Fascia subtraction can add lower vertices on the same vertical edge.
    const points=[...columns.values()];
    rows.push({id:f.id,tested:points.length,failures:points.filter(p=>p.gap>.006),points});
  }
  return {tested:rows.reduce((s,r)=>s+r.tested,0),failures:rows.reduce((s,r)=>s+r.failures.length,0),rows};
}
