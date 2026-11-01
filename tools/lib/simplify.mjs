// Deterministic quadric edge collapse for static indexed triangle meshes.
// Geometry is welded separately from UV wedges. Collapses follow UV chart seams
// and open borders; junctions, non-manifold vertices and six bounds are pinned.
// No random sampling, dependencies, coordinate rescaling or texture rebaking.

class Heap {
  a = [];
  less(a, b) { return a.cost < b.cost || (a.cost === b.cost && (a.a < b.a || (a.a === b.a && a.b < b.b))); }
  push(x) { const a = this.a; let i = a.length; a.push(x); while (i) { const p = (i - 1) >> 1; if (!this.less(x, a[p])) break; a[i] = a[p]; i = p; } a[i] = x; }
  pop() { const a = this.a, first = a[0], last = a.pop(); if (a.length) { let i = 0; while (i * 2 + 1 < a.length) { let c = i * 2 + 1; if (c + 1 < a.length && this.less(a[c + 1], a[c])) c++; if (!this.less(a[c], last)) break; a[i] = a[c]; i = c; } a[i] = last; } return first; }
}
function plane(q, x, y, z, d, w = 1) {
  const p = [x, y, z, d]; let k = 0;
  for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) q[k++] += w * p[i] * p[j];
}
const value = (q, p) => q[0]*p[0]*p[0]+2*q[1]*p[0]*p[1]+2*q[2]*p[0]*p[2]+2*q[3]*p[0]+q[4]*p[1]*p[1]+2*q[5]*p[1]*p[2]+2*q[6]*p[1]+q[7]*p[2]*p[2]+2*q[8]*p[2]+q[9];
const cross = (a, b, c) => {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  return [y*w-z*v,z*u-x*w,x*v-y*u];
};
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

export function simplify(mesh, target, { onProgress = () => {}, headWeight = 3 } = {}) {
  if (!Number.isInteger(target) || target < 4) throw Error('Triangle target must be an integer >= 4');
  const {position:P, normal:N, uv:U, indices:I} = mesh;
  if (!N || !U || P.length / 3 !== U.length / 2 || P.length !== N.length || I.length % 3) throw Error('Expected POSITION/NORMAL/TEXCOORD_0 triangles');
  const count=P.length/3, parents=Int32Array.from({length:count},(_,i)=>i);
  const find=(i)=>{let r=i;while(parents[r]!==r)r=parents[r];while(parents[i]!==i){const n=parents[i];parents[i]=r;i=n;}return r;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parents[Math.max(a,b)]=Math.min(a,b);};
  for(let i=0;i<I.length;i+=3){union(I[i],I[i+1]);union(I[i],I[i+2]);}
  const vertices=[], welded=new Map(), remap=new Uint32Array(count);
  for(let i=0;i<count;i++){
    const p=Array.from(P.subarray(i*3,i*3+3)); if(p.some(x=>!Number.isFinite(x)))throw Error('Non-finite position');
    const key=p.join(','); let id=welded.get(key);
    if(id===undefined){id=vertices.length;welded.set(key,id);vertices.push({p,q:new Float64Array(10),faces:new Set(),wedges:new Map(),v:0,alive:true,pin:false,border:false,ambiguous:false});}
    remap[i]=id;const v=vertices[id],chart=find(i),w=[U[i*2],U[i*2+1],...N.subarray(i*3,i*3+3)],old=v.wedges.get(chart);
    if(old && (Math.abs(old[0]-w[0])+Math.abs(old[1]-w[1])>1e-7))v.ambiguous=true;
    else v.wedges.set(chart,w);
  }
  const faces=[], edges=new Map(); let remaining=0;
  const edgeKey=(a,b)=>a<b?a*vertices.length+b:b*vertices.length+a;
  const extrema=Array(6).fill(0);
  for(let i=0;i<vertices.length;i++)for(let c=0;c<3;c++){
    if(vertices[i].p[c]<vertices[extrema[c]].p[c])extrema[c]=i;
    if(vertices[i].p[c]>vertices[extrema[c+3]].p[c])extrema[c+3]=i;
  }
  for(const i of extrema)vertices[i].pin=true;
  for(let i=0;i<I.length;i+=3){
    const ids=[remap[I[i]],remap[I[i+1]],remap[I[i+2]]];if(new Set(ids).size<3)continue;
    const n=cross(...ids.map(v=>vertices[v].p)),len=Math.hypot(...n);if(len<1e-16)continue;
    const f={ids,chart:find(I[i]),alive:true,w:[0,1,2].map(c=>{const k=I[i+c];return [U[k*2],U[k*2+1],...N.subarray(k*3,k*3+3)];})},fi=faces.length;
    faces.push(f);remaining++;
    const unit=n.map(x=>x/len),d=-dot(unit,vertices[ids[0]].p);
    const weight=ids.some(v=>vertices[v].p[1]>0.45)?headWeight:1;
    for(const v of ids){vertices[v].faces.add(fi);plane(vertices[v].q,...unit,d,weight);}
    for(let c=0;c<3;c++){
      const a=ids[c],b=ids[(c+1)%3],key=edgeKey(a,b);let e=edges.get(key);
      if(!e){e={a:Math.min(a,b),b:Math.max(a,b),faces:[]};edges.set(key,e);}e.faces.push(fi);
    }
  }
  const featureNeighbors=Array.from({length:vertices.length},()=>new Set());
  let openEdges=0,seamEdges=0,nonManifold=0;
  for(const e of edges.values()){
    const a=vertices[e.a],b=vertices[e.b],fs=e.faces;
    const seam=fs.length===2 && faces[fs[0]].chart!==faces[fs[1]].chart;
    if(fs.length===1){a.border=b.border=true;openEdges++;}
    if(fs.length>2){a.pin=b.pin=true;nonManifold++;}
    if(seam)seamEdges++;
    if(fs.length===1||seam){
      featureNeighbors[e.a].add(e.b);featureNeighbors[e.b].add(e.a);
      const dir=b.p.map((x,i)=>x-a.p[i]);
      for(const fi of fs){const norm=cross(...faces[fi].ids.map(v=>vertices[v].p));const n=cross([0,0,0],dir,norm),len=Math.hypot(...n);
        if(len>1e-20){const unit=n.map(x=>x/len),d=-dot(unit,a.p);plane(a.q,...unit,d,40);plane(b.q,...unit,d,40);}}
    }
  }
  for(let i=0;i<vertices.length;i++){
    const v=vertices[i],fn=featureNeighbors[i];
    if(v.ambiguous || fn.size>2 || fn.size===1)v.pin=true;
    // Preserve true corners of open rims. Smooth chart boundaries may shorten.
    if(v.border && fn.size===2){const [a,b]=[...fn].map(k=>vertices[k].p.map((x,c)=>x-v.p[c]));if(dot(a,b)/Math.hypot(...a)/Math.hypot(...b)>-0.8)v.pin=true;}
  }
  const isFeature=v=>v.border||v.wedges.size>1;
  function candidate(ai,bi){
    if(ai>bi)[ai,bi]=[bi,ai];const a=vertices[ai],b=vertices[bi];
    if(!a.alive||!b.alive||a.ambiguous||b.ambiguous||(a.pin&&b.pin))return null;
    const common=[];for(const f of a.faces)if(b.faces.has(f))common.push(f);
    if(common.length<1||common.length>2)return null;
    const af=isFeature(a),bf=isFeature(b);
    let fixed=a.pin?0:b.pin?1:null;
    if(af&&bf){
      if(a.border!==b.border)return null;
      const aInB=[...a.wedges.keys()].every(k=>b.wedges.has(k)),bInA=[...b.wedges.keys()].every(k=>a.wedges.has(k));
      if(!aInB||!bInA){
        // A pinned chart junction may absorb the next vertex on one of its
        // seams. Keep the junction position and every UV wedge exactly.
        if(bInA&&a.pin&&!b.pin)fixed=0;
        else if(aInB&&b.pin&&!a.pin)fixed=1;
        else return null;
      }
      if(a.border&&common.length!==1)return null;
      if(Math.min(a.wedges.size,b.wedges.size)>1 && new Set(common.map(f=>faces[f].chart)).size!==Math.min(a.wedges.size,b.wedges.size))return null;
    }else if(af){if(fixed===1)return null;fixed=0;}else if(bf){if(fixed===0)return null;fixed=1;}
    if(!af&&!bf&&[...a.wedges.keys()][0]!==[...b.wedges.keys()][0])return null;
    const q=Float64Array.from(a.q,(x,i)=>x+b.q[i]),d=b.p.map((x,i)=>x-a.p[i]);
    const qa=value(q,a.p),qb=value(q,b.p),mid=a.p.map((x,i)=>x+d[i]*0.5),qm=value(q,mid);
    const A=2*(qa+qb-2*qm),B=qb-qa-A;
    let t=fixed??(A>1e-20?Math.max(0,Math.min(1,-B/(2*A))):(qa<=qb?0:1));
    const p=a.p.map((x,i)=>x+d[i]*t),cost=Math.max(0,value(q,p));
    return {a:ai,b:bi,va:a.v,vb:b.v,t,p,cost,q,common,fixed};
  }
  const heap=new Heap();
  // Heap entries intentionally hold no quadrics, positions or face arrays.
  // Stale candidates dominate an edge-collapse queue; retaining those arrays
  // costs gigabytes on a 330k mesh for no useful work.
  const compact=e=>({a:e.a,b:e.b,va:e.va,vb:e.vb,t:e.t,cost:e.cost,retry:e.retry});
  const enqueue=(a,b)=>{const e=candidate(a,b);if(e)heap.push(compact(e));};
  for(const e of edges.values())enqueue(e.a,e.b);
  edges.clear();welded.clear();
  const stats={sourceTriangles:I.length/3,weldedVertices:vertices.length,charts:new Set(faces.map(f=>f.chart)).size,openEdges,seamEdges,nonManifold,pinned:vertices.filter(v=>v.pin).length,collapses:0,rejected:0};
  onProgress({...stats,triangles:remaining});let checkpoint=remaining-25000;
  while(remaining>target && heap.a.length){
    const entry=heap.pop(),a=vertices[entry.a],b=vertices[entry.b];
    if(!a.alive||!b.alive||a.v!==entry.va||b.v!==entry.vb)continue;
    const e=candidate(entry.a,entry.b);if(!e)continue;
    if(entry.retry){e.t=entry.t;e.p=a.p.map((x,i)=>x+(b.p[i]-x)*e.t);e.cost=entry.cost;e.retry=true;}
    // Link condition: never join unrelated fans, make a hole or pinch a handle.
    const an=new Set(),bn=new Set();for(const f of a.faces)for(const i of faces[f].ids)an.add(i);for(const f of b.faces)for(const i of faces[f].ids)bn.add(i);
    an.delete(e.a);an.delete(e.b);bn.delete(e.a);bn.delete(e.b);
    const opposites=new Set(e.common.flatMap(f=>faces[f].ids).filter(i=>i!==e.a&&i!==e.b));
    if([...an].filter(i=>bn.has(i)).some(i=>!opposites.has(i))){stats.rejected++;continue;}
    if(remaining-e.common.length<target)continue;
    const affected=new Set([...a.faces,...b.faces]);
    const validate=(t,p)=>{
      const newW=new Map();for(const k of new Set([...a.wedges.keys(),...b.wedges.keys()])){
        const aw=a.wedges.get(k),bw=b.wedges.get(k);newW.set(k,aw&&bw?aw.map((x,i)=>x+(bw[i]-x)*t):(aw||bw));
      }
      let valid=true;
      for(const fi of affected){
      const f=faces[fi];if(e.common.includes(fi))continue;
      const oldP=f.ids.map(i=>vertices[i].p),newP=f.ids.map(i=>i===e.a||i===e.b?p:vertices[i].p),n=cross(...oldP),nn=cross(...newP);
      if(dot(n,nn)<=0.15*Math.hypot(...n)*Math.hypot(...nn)||Math.hypot(...nn)<1e-14){valid=false;break;}
      const uv=f.w.map((w,i)=>f.ids[i]===e.a||f.ids[i]===e.b?newW.get(f.chart):w);
      const area=w=>(w[1][0]-w[0][0])*(w[2][1]-w[0][1])-(w[1][1]-w[0][1])*(w[2][0]-w[0][0]);
      if(Math.abs(area(f.w))>1e-12 && area(f.w)*area(uv)<=0){valid=false;break;}
      }
      return {newW,valid};
    };
    const {newW,valid}=validate(e.t,e.p);
    // A geometric optimum can lie outside a valid UV fan. Try endpoint/midpoint
    // contractions before giving up; requeue at their real cost to retain QEM order.
    if(!valid && e.fixed===null && !e.retry){
      let best=null;
      for(const t of [0,1,.5]){
        if(Math.abs(t-e.t)<1e-9)continue;
        const p=a.p.map((x,i)=>x+(b.p[i]-x)*t),cost=Math.max(0,value(e.q,p));
        if((!best||cost<best.cost)&&validate(t,p).valid)best={...e,t,p,cost,retry:true};
      }
      if(best){heap.push(compact(best));continue;}
    }
    if(!valid){stats.rejected++;continue;}
    for(const fi of affected){const f=faces[fi];for(const i of f.ids)vertices[i].faces.delete(fi);
      if(e.common.includes(fi)){f.alive=false;remaining--;continue;}
      for(let c=0;c<3;c++)if(f.ids[c]===e.a||f.ids[c]===e.b){f.ids[c]=e.a;f.w[c]=newW.get(f.chart);}
      for(const i of f.ids)vertices[i].faces.add(fi);
    }
    a.p=e.p;a.q=e.q;a.wedges=newW;a.pin ||= b.pin;a.border ||= b.border;a.v++;b.alive=false;b.v++;
    stats.collapses++;
    // Neighbour topology changed as well: invalidate and revisit rejected edges.
    const near=new Set([...an,...bn,e.a]);for(const i of near)if(i!==e.a)vertices[i].v++;
    const updated=new Set();for(const i of near)if(vertices[i].alive)for(const fi of vertices[i].faces)for(const j of faces[fi].ids)if(i!==j){const key=edgeKey(i,j);if(!updated.has(key)){updated.add(key);enqueue(i,j);}}
    if(remaining<=checkpoint){onProgress({...stats,triangles:remaining,queue:heap.a.length});checkpoint=remaining-25000;}
    // Drop obsolete entries before they dominate memory on large source meshes.
    if(heap.a.length>Math.max(10000,remaining*3)){const keep=heap.a.filter(x=>vertices[x.a].alive&&vertices[x.b].alive&&vertices[x.a].v===x.va&&vertices[x.b].v===x.vb);heap.a=[];for(const x of keep)heap.push(x);}
  }
  const outP=[],outN=[],outU=[],outI=[],outputMap=new Map();
  for(const f of faces)if(f.alive)for(let c=0;c<3;c++){
    const v=vertices[f.ids[c]],w=f.w[c],key=f.ids[c]+':'+w.join(',');let id=outputMap.get(key);
    if(id===undefined){id=outP.length/3;outputMap.set(key,id);outP.push(...v.p);outU.push(w[0],w[1]);const len=Math.hypot(w[2],w[3],w[4])||1;outN.push(w[2]/len,w[3]/len,w[4]/len);}
    outI.push(id);
  }
  stats.triangles=outI.length/3;stats.vertices=outP.length/3;stats.target=target;stats.reached=stats.triangles<=target;onProgress(stats);
  return {position:Float32Array.from(outP),normal:Float32Array.from(outN),uv:Float32Array.from(outU),indices:Uint32Array.from(outI),material:mesh.material,stats};
}
