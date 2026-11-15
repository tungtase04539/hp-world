// Resolve coplanar paint and shared junctions in this campus only. Later faces
// retain their material; earlier faces are physically cut around them.
import {clip,signedArea} from './thptnq_geometry.js';
export function finishCampusMesh(B,features){
  const planes=new Map(),records=[];
  for(const [key,b]of B.bufs)for(let j=0;j<b.i.length;j+=3){
    const ids=b.i.slice(j,j+3),p=ids.map(i=>b.p.slice(i*3,i*3+3));
    const a=p[1].map((v,i)=>v-p[0][i]),c=p[2].map((v,i)=>v-p[0][i]);
    let n=[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]],len=Math.hypot(...n);if(len<1e-10)continue;n=n.map(v=>v/len);
    const axis=n.reduce((k,v,i)=>Math.abs(v)>Math.abs(n[k])?i:k,0);if(n[axis]<0)n=n.map(v=>-v);
    const axes=[0,1,2].filter(i=>i!==axis),q=p.map(v=>axes.map(i=>v[i])),d=n.reduce((s,v,i)=>s+v*p[0][i],0);
    const plane=n.map(v=>Math.round(v*1e6)).join(',')+','+Math.round(d*1e5);
    const rec={key,b,j,ids,p,q,axes,n,axis,d,fragments:[q]},list=planes.get(plane)||[];list.push(rec);planes.set(plane,list);records.push(rec);
  }
  const box=P=>[Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
  for(const list of planes.values()){
    for(let i=list.length-1;i>=0;i--){const r=list[i],bb=box(r.q);
      for(let j=i+1;j<list.length&&r.fragments.length;j++){
        const h=list[j],hb=box(h.q);if(bb[0]>=hb[2]-1e-7||bb[2]<=hb[0]+1e-7||bb[1]>=hb[3]-1e-7||bb[3]<=hb[1]+1e-7)continue;
        const H=signedArea(h.q)>0?h.q:h.q.slice().reverse(),out=[];
        let intersection=r.q;
        for(let edge=0;edge<3&&intersection.length>=3;edge++){
          const a=H[edge],b=H[(edge+1)%3];
          intersection=clip(intersection,p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),true);
        }
        if(intersection.length<3||Math.abs(signedArea(intersection))<1e-9)continue;
        for(const P of r.fragments){let rest=P;
          for(let edge=0;edge<3&&rest.length>=3;edge++){
            const a=H[edge],b=H[(edge+1)%3],f=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
            const outside=clip(rest,f,false);if(outside.length>=3&&Math.abs(signedArea(outside))>1e-9)out.push(outside);rest=clip(rest,f,true);
          }
        }r.fragments=out;
      }
    }
  }
  const next=new Map([...B.bufs].map(([key,b])=>[key,{indices:[],map:new Map(),b}]));
  for(const r of records){const out=next.get(r.key),start=out.indices.length;
    const [a,b,c]=r.q,den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
    for(const P of r.fragments){const ids=[];
      for(const q of P){const w0=((b[1]-c[1])*(q[0]-c[0])+(c[0]-b[0])*(q[1]-c[1]))/den,w1=((c[1]-a[1])*(q[0]-c[0])+(a[0]-c[0])*(q[1]-c[1]))/den,w=[w0,w1,1-w0-w1],id=r.b.p.length/3;
        for(const [name,size]of [['p',3],['n',3],['c',3],['u',2],['e',2]])if(r.b[name])for(let k=0;k<size;k++)r.b[name].push(r.ids.reduce((s,idx,i)=>s+w[i]*r.b[name][idx*size+k],0));ids.push(id);
      }
      const reverse=signedArea(P)*signedArea(r.q)<0;for(let i=1;i<ids.length-1;i++){const a=P[0],b=P[i],c=P[i+1];if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-8)out.indices.push(ids[0],ids[reverse?i+1:i],ids[reverse?i:i+1]);}
    }
    out.map.set(r.j,{start,count:out.indices.length-start});
  }
  for(const f of features){const ranges=[];
    for(const old of f.ranges){const out=next.get(old.key);for(let j=old.start;j<old.start+old.count;j+=3){const r=out.map.get(j);if(!r?.count)continue;const last=ranges.at(-1);if(last?.key===old.key&&last.start+last.count===r.start)last.count+=r.count;else ranges.push({key:old.key,...r});}}
    f.ranges=ranges;
  }
  B.tris=0;for(const out of next.values()){out.b.i=out.indices;B.tris+=out.indices.length/3;}
}
