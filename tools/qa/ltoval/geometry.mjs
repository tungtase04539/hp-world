// Independent numerical acceptance helpers, shared by Node gate and receipts.
export function densify(ring,step=.5) {
  const points=[];
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step);
    for(let j=0;j<n;j++)points.push(a.map((x,k)=>x+(b[k]-x)*j/n));
  }
  return points;
}
export function fitOval(points,start) {
  let v=[start.u,start.d,start.s,start.R];
  const residual=(p,v)=>Math.hypot(Math.max(Math.abs(p.u-v[0])-v[2],0),p.d-v[1])-v[3];
  for(let iter=0;iter<30;iter++) {
    const A=Array.from({length:4},()=>Array(5).fill(0));
    for(const p of points) {
      const r=residual(p,v),j=v.map((_,i)=>{const q=v.slice();q[i]+=.0001;return (residual(p,q)-r)/.0001;});
      for(let a=0;a<4;a++){for(let b=0;b<4;b++)A[a][b]+=j[a]*j[b];A[a][4]-=j[a]*r;}
    }
    for(let a=0;a<4;a++) {const pivot=A[a][a];for(let b=a;b<5;b++)A[a][b]/=pivot;for(let k=0;k<4;k++)if(k!==a){const x=A[k][a];for(let b=a;b<5;b++)A[k][b]-=x*A[a][b];}}
    const delta=A.map(r=>r[4]);v=v.map((x,i)=>x+delta[i]);if(Math.max(...delta.map(Math.abs))<1e-9)break;
  }
  const stats=v=>{const r=points.map(p=>residual(p,v));return {rms:Math.sqrt(r.reduce((a,x)=>a+x*x,0)/r.length),max:Math.max(...r.map(Math.abs))};};
  return {oval:Object.fromEntries(['u','d','s','R'].map((k,i)=>[k,v[i]])),fit:stats(v),pinned:stats([start.u,start.d,start.s,start.R]),samples:points.length};
}
export function apronRays(track,zones,count=720) {
  const {TRACK_OVAL:o,toField,sdTrack}=track,stands=Object.fromEntries(zones.map(s=>[s.id,{rays:0,eligible:0,frontMin:Infinity,backMin:Infinity,failures:[]} ])),gaps=[];
  for(let k=0;k<count;k++) {
    // Uniform arclength on lane-6 outer edge; rays follow its outward normal.
    const r=o.R+o.width,L=2*Math.PI*r+4*o.s,a=k/count*L;
    let theta,base;
    if(a<Math.PI*r){theta=-Math.PI/2+a/r;base=[o.s,0];}
    else if(a<Math.PI*r+2*o.s){theta=Math.PI/2;base=[o.s-(a-Math.PI*r),0];}
    else if(a<2*Math.PI*r+2*o.s){theta=Math.PI/2+(a-Math.PI*r-2*o.s)/r;base=[-o.s,0];}
    else {theta=3*Math.PI/2;base=[-o.s+(a-2*Math.PI*r-2*o.s),0];}
    const n=[Math.cos(theta),Math.sin(theta)],origin=[o.u+base[0],o.d+base[1]];
    const at=t=>({u:origin[0]+n[0]*t,d:origin[1]+n[1]*t});
    const hitSD=target=>{let lo=0,hi=200;for(let j=0;j<48;j++){const m=(lo+hi)/2,p=at(m);if(sdTrack(p.u,p.d)>target)hi=m;else lo=m;}return (lo+hi)/2;};
    const edge=hitSD(o.width),apron=hitSD(o.width+o.KA);let hits=0;
    for(const zone of zones) {
      const P=zone.ring.map(p=>{const q=toField(...p);return [q.u-origin[0],q.d-origin[1]];}),ts=[];
      for(let i=0;i<P.length;i++) {
        const a=P[i],b=P[(i+1)%P.length],v=[b[0]-a[0],b[1]-a[1]],det=n[0]*v[1]-n[1]*v[0];
        if(Math.abs(det)<1e-9)continue;
        const t=(a[0]*v[1]-a[1]*v[0])/det,h=(a[0]*n[1]-a[1]*n[0])/det;
        if(t>edge&&h>=0&&h<=1)ts.push(t);
      }
      ts.sort((a,b)=>a-b);if(ts.length<2)continue;hits++;
      const front=ts[0],back=ts.at(-1),r=stands[zone.id];r.rays++;
      if(back-front<4)continue;
      r.eligible++;r.frontMin=Math.min(r.frontMin,apron-front);r.backMin=Math.min(r.backMin,back-apron);
      if(apron-front<.25-1e-7||back-apron<1-1e-7)r.failures.push({ray:k,theta,front:front-edge,back:back-edge,apron:apron-edge,frontMargin:apron-front,backMargin:back-apron,point:at(front)});
    }
    if(!hits)gaps.push(k);
  }
  return {count,KA:o.KA,stands,gapRays:gaps.length};
}
