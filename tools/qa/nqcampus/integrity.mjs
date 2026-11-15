import {area,mid,ringDist,points,distance} from './layout_probe.mjs';

// Compare projected campus triangles with the installed road renderer's
// triangles, including vertical walls (whose projection is a segment).
export function streetAudit(b,streets){
  const cross=(a,c,p)=>(c[0]-a[0])*(p[1]-a[1])-(c[1]-a[1])*(p[0]-a[0]);
  const box=P=>[Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
  const rows=streets.map(q=>({...q,box:box(q.P),P:cross(...q.P)>0?q.P:q.P.slice().reverse()})),hits=[];let tested=0;
  for(const [key,bb]of b.buffers)for(let i=0;i<bb.i.length;i+=3){
    const P=bb.i.slice(i,i+3).map(j=>[bb.p[j*3],bb.p[j*3+2]]),B=box(P),flat=area(P)<1e-8;tested++;
    for(const q of rows){const C=q.box;if(B[0]>C[2]||B[2]<C[0]||B[1]>C[3]||B[3]<C[1])continue;let overlap=0;
      if(flat){
        for(let j=0;j<3;j++){const a=P[j],c=P[(j+1)%3];let lo=0,hi=1;
          for(let e=0;e<3;e++){const f=p=>cross(q.P[e],q.P[(e+1)%3],p),v=f(a)-1e-6,d=f(c)-f(a);if(Math.abs(d)<1e-12){if(v<0)hi=-1;}else if(d>0)lo=Math.max(lo,-v/d);else hi=Math.min(hi,-v/d);}
          overlap=Math.max(overlap,Math.max(0,hi-lo)*Math.hypot(c[0]-a[0],c[1]-a[1]));
        }
      }else{
        let part=P;
        for(let e=0;e<3&&part.length;e++){const out=[],f=p=>cross(q.P[e],q.P[(e+1)%3],p);for(let j=0;j<part.length;j++){const a=part[j],c=part[(j+1)%part.length],fa=f(a),fc=f(c),ina=fa>=0,inc=fc>=0;if(ina)out.push(a);if(ina!==inc){const t=fa/(fa-fc);out.push(a.map((v,k)=>v+(c[k]-v)*t));}}part=out;}
        overlap=part.length>=3?area(part):0;
      }
      if(overlap>1e-6)hits.push({key,triangle:i/3,street:q.name,streetTriangle:q.index,measure:flat?'length':'area',overlap});
    }
  }
  return {tier:b.k.tier,tested,streetTriangles:streets.length,hits};
}

// Independent scan-line integration of a polygon union. Boundary crossings
// partition z into intervals in which union width is linear.
export function unionArea(polys){
  const edges=polys.flatMap(P=>P.map((p,i)=>[p,P[(i+1)%P.length]])),cuts=polys.flatMap(P=>P.map(p=>p[1]));
  const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>a.map((v,i)=>v-b[i]);
  for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
    const [a,b]=edges[i],[c,d]=edges[j],u=sub(b,a),v=sub(d,c),den=cross(u,v);if(Math.abs(den)<1e-9)continue;
    const t=cross(sub(c,a),v)/den,s=cross(sub(c,a),u)/den;if(t>0&&t<1&&s>0&&s<1)cuts.push(a[1]+t*u[1]);
  }
  const zs=[...new Set(cuts)].sort((a,b)=>a-b),width=z=>{
    const spans=polys.flatMap(P=>{const xs=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];if((a[1]>z)!==(b[1]>z))xs.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));}xs.sort((a,b)=>a-b);return xs.filter((_,i)=>i%2===0).map((x,i)=>[x,xs[i*2+1]]);}).sort((a,b)=>a[0]-b[0]);
    let total=0,end=-Infinity;for(const [a,b]of spans){total+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);}return total;
  };
  return zs.slice(1).reduce((s,z,i)=>s+(z-zs[i])*width((z+zs[i])/2),0);
}
export function integrityAudit(b,E,lot){
  const buildings=['D1','D2','D3','D4','D6','D7','D8','D9','J1','J2','G1a','G1b','N1','P1','H1','H2','H3','H4'];
  const holes=buildings.map(id=>E[id].poly).concat([E.D4.loggia]);
  const lotArea=area(lot),expectedGround=lotArea-unionArea(holes);
  const ground=b.info.campus.features.find(f=>f.id==='Y1'),P=points(b,ground);let actualGround=0;
  for(let i=0;i<P.length;i+=3)actualGround+=area(P.slice(i,i+3).map(p=>[p[0],p[2]]));
  const lineAtZ=(P,z)=>{const [a,c]=P;return a[0]+(c[0]-a[0])*(z-a[1])/(c[1]-a[1]);};
  const east=[E.D8.poly[1],E.D8.poly[2]],west=[E.D4.poly[2],E.D4.poly[3]],lo=Math.max(Math.min(...east.map(p=>p[1])),Math.min(...west.map(p=>p[1]))),hi=Math.min(Math.max(...east.map(p=>p[1])),Math.max(...west.map(p=>p[1])));
  const lane=Array.from({length:101},(_,i)=>{const z=lo+(hi-lo)*i/100;return {z,width:lineAtZ(west,z)-lineAtZ(east,z)};});
  const n1Front=E.N1.poly.map((p,i)=>[p,E.N1.poly[(i+1)%E.N1.poly.length]]).sort((a,b)=>mid(a)[1]-mid(b)[1])[0];
  const strip=Math.min(...Array.from({length:101},(_,i)=>{const p=n1Front[0].map((v,k)=>v+(n1Front[1][k]-v)*i/100);return ringDist(p,E.D8.poly);}));
  const roots=['T20','T21','T22'].filter(id=>E[id]?.include!==0).map(id=>({id,wallDistance:ringDist(E[id].point,E.D8.poly)}));
  const bases=b.info.campus.features.filter(f=>['building','shed','lamp','pole','bed','corner-bed','front-planter','gate'].includes(f.kind)).map(f=>{
    const p=points(b,f),minimum=Math.min(...p.map(p=>p[1])),support=f.id==='F1'?2.8:2.08;return {id:f.id,minimum,support,error:minimum-support};
  });
  return {lotArea,expectedGround,actualGround,groundErrorShare:Math.abs(actualGround-expectedGround)/lotArea,D4lane:{north:lane[0].width,south:lane.at(-1).width,min:Math.min(...lane.map(q=>q.width)),zRange:[lo,hi]},D8_N1_strip:strip,roots,bases};
}
