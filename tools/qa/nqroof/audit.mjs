// NQROOF1: independent probes of the emitted surfaces, in world metres.
import {triangles,summary} from '../nqcampus/probe.mjs';
import {rayScene} from '../nqfinal/audit.mjs';
import {inside,basis,at,uv,rect,centre,signedArea} from '../../../js/lm/thptnq_geometry.js';

export const IDS=['D1','D2','D4','D3','D6','D7','D8','J1','J2','S2','S8','S9','G1','G1_side_5.875','G1_side_13.325','G2','G1a','G1b','N1','H1','H2','H3','H4','D9','D6_stage_canopy','detail_Y5_canopy'];
const frame=q=>{let f=basis(...(q.yard_face||q.poly));return q.yard_face&&uv(f,centre(q.poly))[1]>0?basis(q.yard_face[1],q.yard_face[0]):f;};
export function auditRegions(built){
  const C=built.info.campus,E=C.elements,F=C.features,regions=[];
  for(const id of IDS){
    const q=E[id],f=F.find(f=>f.id===id+'_roof');let polygons=[],holes=[];
    if(q)polygons=[q.poly];
    if(f?.eavePolygon)polygons.push(f.eavePolygon);
    if(id==='D4')polygons.push(E.D4.loggia);
    if(id==='D2'){
      const P=E.D2.poly,R=P.map((a,i)=>[a,P[(i+1)%P.length]]).sort((a,b)=>centre(a)[1]-centre(b)[1])[0];
      let ff=basis(...R);if(uv(ff,centre(P))[1]>0)ff=basis(R[1],R[0]);
      polygons.push(rect(ff,0,ff.L,0,E.D2.slabDepth));
    }
    if(id==='G1'||id==='G2')polygons=F.filter(f=>f.eavePolygon&&(f.id===id+'_roof'||f.id.startsWith(id+'_side_'))).map(f=>f.eavePolygon);
    if(id==='J1'){const ff=frame(q);holes=[rect(ff,.7,Math.min(ff.L-.5,3.7),-10.2,-2.2)];}
    if(id==='J2')holes=[rect(frame(E.D6),...q.terraceBox)];
    if(id==='D6_stage_canopy'){const ff=frame(E.D6);polygons=[rect(ff,ff.L/3,2*ff.L/3,E.D6.projection,E.D6.projection+E.D6.canopyDepth)];}
    if(id==='detail_Y5_canopy'){
      const R=signedArea(E.D1.poly)<0?E.D1.poly:E.D1.poly.slice().reverse(),ff=R.map((p,i)=>basis(p,R[(i+1)%R.length])).sort((a,b)=>b.n[1]-a.n[1])[0];
      polygons=[rect(ff,0,Math.min(13.8,ff.L*.36),0,3.68)];
    }
    regions.push({id,polygons,holes,pitched:!/^H[1-4]$|^D9$|^D6_stage_canopy$|^N1$/.test(id)});
  }
  return regions;
}

export function roofAudit(built,{step=.25}={}){
  const F=built.info.campus.features,ray=rayScene(built),regions=auditRegions(built);
  const owners=new Map();
  for(const f of F)for(const r of f.ranges)for(let j=r.start;j<r.start+r.count;j+=3){
    const key=r.key+':'+j/3;if(!owners.has(key))owners.set(key,[]);owners.get(key).push(f);
  }
  const rows=regions.map(region=>{
    const {id,polygons,holes}=region,P=polygons.flat(),row={id,samples:0,covered:0,slabs:0,missing:[],slabExamples:[]};
    for(let x=Math.min(...P.map(p=>p[0]))+step/2;x<Math.max(...P.map(p=>p[0]));x+=step)
      for(let z=Math.min(...P.map(p=>p[1]))+step/2;z<Math.max(...P.map(p=>p[1]));z+=step){
        if(!polygons.some(P=>inside([x,z],P))||holes.some(P=>inside([x,z],P)))continue;
        row.samples++;
        // Isolate the subject's roof layers: a taller adjoining gate pier
        // can occlude a guard-room roof without making a hole in that roof.
        const host={S2:'D7',S8:'D7',S9:'D8'}[id]||id;
        const own=r=>(owners.get(r.key+':'+r.j/3)||[]).some(f=>
          f.id===host||f.id.startsWith(host+'_')||host==='D6'&&f.id==='C2_tile_planes'||host==='D9'&&f.id==='ground_D9');
        const hit=ray([x,45,z],[0,-1,0],300,{filter:own}),fs=hit?owners.get(hit.key+':'+hit.triangle)||[]:[];
        const roof=hit&&(hit.key.startsWith('tileFR|')||fs.some(f=>/roof|parapet|canopy|pediment|rake/.test(f.kind)||f.id==='detail_Y5_canopy'||id==='D9'&&/^(ground_)?D9$/.test(f.id)));
        // A permitted flat surface must actually be a finished roof, not a
        // grey veranda slab or the back of an interior ceiling.
        const slab=roof&&region.pitched&&!hit.key.startsWith('tileFR|')&&fs.some(f=>f.kind==='roof'&&f.roofKind!==0&&!f.finished);
        if(roof&&!slab)row.covered++;else if(row.missing.length<8)row.missing.push({x,z,features:fs.map(f=>f.id),key:hit?.key});
        if(slab){row.slabs++;if(row.slabExamples.length<4)row.slabExamples.push({x,z,features:fs.map(f=>f.id)});}
      }
    row.coverage=row.covered/row.samples;
    return row;
  });
  return {summary:summary(built),step,rows};
}

// Roof-layer components must touch a tile/finished-roof face. Contacts may
// lie in a face or on an edge; exact shared vertex indices are not required.
export function attachmentAudit(built){
  const T=built.T,F=built.info.campus.features,V=p=>new T.Vector3(...p),records=[];
  for(const f of F.filter(f=>/roof|parapet|pediment|rake/.test(f.kind)||f.id==='detail_Y5_canopy'))for(const r of f.ranges){
    const b=built.buffers.get(r.key);
    for(let j=r.start;j<r.start+r.count;j+=3){const ps=b.i.slice(j,j+3).map(i=>b.p.slice(i*3,i*3+3));
      if(records.some(t=>t.key===r.key&&t.j===j))continue;
      records.push({id:f.id,key:r.key,j,ps,tri:new T.Triangle(...ps.map(V))});
    }
  }
  const parent=records.map((_,i)=>i),root=i=>parent[i]===i?i:(parent[i]=root(parent[i])),temp=new T.Vector3();
  const gap=(a,b)=>{
    let distance=Math.min(...a.ps.map(p=>b.tri.closestPointToPoint(V(p),temp).distanceTo(V(p))),...b.ps.map(p=>a.tri.closestPointToPoint(V(p),temp).distanceTo(V(p))));
    if(distance<=.045)return distance;
    for(const [x,y]of [[a,b],[b,a]])for(let i=0;i<3;i++){
      const start=V(x.ps[i]),end=V(x.ps[(i+1)%3]),length=start.distanceTo(end),direction=end.sub(start).normalize();
      const hit=new T.Ray(start,direction).intersectTriangle(y.tri.a,y.tri.b,y.tri.c,false,temp);
      if(hit&&hit.distanceTo(start)<=length+.001)return 0;
    }
    return distance;
  };
  const separate=(a,b)=>[0,1,2].some(k=>Math.min(...a.ps.map(p=>p[k]))>Math.max(...b.ps.map(p=>p[k]))+.045||Math.min(...b.ps.map(p=>p[k]))>Math.max(...a.ps.map(p=>p[k]))+.045);
  for(let i=0;i<records.length;i++)for(let j=0;j<i;j++){
    const a=records[i],b=records[j];if(root(i)===root(j))continue;
    if(separate(a,b))continue;
    if(gap(a,b)<=.045)parent[root(i)]=root(j);
  }
  const components=new Map();records.forEach((r,i)=>{const key=root(i);if(!components.has(key))components.set(key,[]);components.get(key).push(r);});
  const supports=F.filter(f=>/^(building|inward|arcade-pier|gate|shed|upper-wall|ramp|interior-ceiling)$/.test(f.kind)).flatMap(f=>f.ranges.length?triangles(built,f).map(ps=>({ps,tri:new T.Triangle(...ps.map(V))})):[]);
  return {triangles:records.length,components:components.size,unattached:[...components.values()].filter(rs=>!rs.some(r=>supports.some(s=>!separate(r,s)&&gap(r,s)<=.045))).map(rs=>({ids:[...new Set(rs.map(r=>r.id))],triangles:rs.length,point:rs[0].ps[0]}))};
}
