import {points} from './layout_probe.mjs';
export function overlapAudit(built,{limit=100}={}){
  const T=built.T,planes=new Map(),hits=[],features=built.info.campus.features;
  const owner=(key,j)=>features.filter(f=>f.ranges.some(r=>r.key===key&&j>=r.start&&j<r.start+r.count)).map(f=>f.id);
  const overlap=(a,b)=>[a,b].every(p=>p.every((v,i)=>{
    const next=p[(i+1)%3],dx=next[0]-v[0],dy=next[1]-v[1],len=Math.hypot(dx,dy);if(len<1e-8)return true;
    const project=q=>(-dy*q[0]+dx*q[1])/len,aa=a.map(project),bb=b.map(project);
    return Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))>1e-6;
  }));
  for(const [key,b]of built.buffers)for(let j=0;j<b.i.length;j+=3){
    const tri=b.i.slice(j,j+3).map(i=>b.p.slice(i*3,i*3+3)),p=tri.map(p=>new T.Vector3(...p)),n=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    const components=n.toArray(),axis=components.reduce((k,x,i)=>Math.abs(x)>Math.abs(components[k])?i:k,0);if(components[axis]<0)n.negate();
    const plane=n.toArray().map(v=>Math.round(v*1e6)).join(',')+','+Math.round(n.dot(p[0])*1e5),axes=[0,1,2].filter(i=>i!==axis),q=tri.map(p=>axes.map(i=>p[i]));
    const bb={x0:Math.min(...q.map(p=>p[0])),x1:Math.max(...q.map(p=>p[0])),y0:Math.min(...q.map(p=>p[1])),y1:Math.max(...q.map(p=>p[1]))};
    const prev=planes.get(plane)||[];
    for(const a of prev)if(a.bb.x0<bb.x1-1e-6&&a.bb.x1>bb.x0+1e-6&&a.bb.y0<bb.y1-1e-6&&a.bb.y1>bb.y0+1e-6&&overlap(a.q,q)){
      hits.push({a:owner(a.key,a.j),b:owner(key,j),key,j,aKey:a.key,aJ:a.j,plane});if(hits.length>=limit)return hits;
    }
    prev.push({bb,q,key,j});planes.set(plane,prev);
  }return hits;
}
